// api/probe.js — 임시 진단용: 어떤 NVIDIA 모델이 지금 응답하는지 확인 (확인 후 삭제)
export const config = { maxDuration: 60 };

const CHAT = [
  ['nvidia/nemotron-3.5-lightning-30b-a3b', null],
  ['nvidia/nemotron-3.5-lightning-30b-a3b', { chat_template_kwargs: { enable_thinking: false } }],
  ['nvidia/nemotron-3.5-bolt-e4b', null],
  ['z-ai/glm-5.3-flash', null],
  ['z-ai/glm-5.3-flash', { chat_template_kwargs: { enable_thinking: false } }],
  ['minimaxai/minimax-m3.1-flash', null],
  ['google/gemma-3-12b-it', null],
  ['thinkingmachines/inkling-2-small', null],
  ['mistralai/mistral-large-4-1t-a52b', null],
];

export default async function handler(req, res) {
  if (req.query.t !== 'oc-probe-1212') return res.status(404).end();
  const apiKey = process.env.NVIDIA_API_KEY;
  const messages = [
    { role: 'system', content: '너는 한국어 글을 정확히 3줄로 요약한다. JSON으로만 답해: {"lines":["...","...","..."],"keywords":["..."]}' },
    { role: 'user', content: '인공지능은 인간의 학습능력, 추론능력, 지각능력을 인공적으로 구현하려는 컴퓨터 과학의 세부분야 중 하나이다. 최근에는 생성형 인공지능이 널리 쓰이면서 대학생들도 과제와 공부에 활용하고 있다. 다만 수업마다 사용 규정이 달라 주의가 필요하다.' }
  ];
  const chat = CHAT.map(async ([model, extra]) => {
    const t = Date.now();
    try {
      const r = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 1500, stream: false, ...(extra || {}) }),
        signal: AbortSignal.timeout(45000)
      });
      const txt = await r.text();
      let content = txt;
      try { content = JSON.parse(txt)?.choices?.[0]?.message?.content ?? txt; } catch {}
      return { model, extra: !!extra, status: r.status, ms: Date.now() - t, out: String(content).replace(/\s+/g, ' ').slice(0, 120) };
    } catch (e) {
      return { model, extra: !!extra, status: 'ERR', ms: Date.now() - t, out: e.message.slice(0, 120) };
    }
  });
  const flux = (async () => {
    const t = Date.now();
    try {
      const r = await fetch('https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-dev', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({ prompt: 'a snowy university campus, clean flat poster', mode: 'base', cfg_scale: 3.5, width: 768, height: 768, seed: 1, steps: 8 }),
        signal: AbortSignal.timeout(45000)
      });
      const txt = await r.text();
      return { model: 'flux.1-dev', status: r.status, ms: Date.now() - t, out: r.ok ? 'image ok' : txt.slice(0, 160) };
    } catch (e) {
      return { model: 'flux.1-dev', status: 'ERR', ms: Date.now() - t, out: e.message.slice(0, 120) };
    }
  })();
  const results = await Promise.all([...chat, flux]);
  return res.status(200).json(results);
}
