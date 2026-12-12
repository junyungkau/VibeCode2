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
  const P = 'a snowy university campus, clean flat poster';
  const TRIES = [
    { prompt: P },
    { prompt: P, width: 1024, height: 1024 },
    { prompt: P, width: 1024, height: 1024, steps: 4 },
    { prompt: P, width: 1344, height: 768, steps: 4 },
    { prompt: P, width: 768, height: 1344, steps: 4 },
  ];
  const results = await Promise.all(TRIES.map(async (body, i) => {
    const t = Date.now();
    try {
      const r = await fetch('https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.2-klein-4b', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000)
      });
      const txt = await r.text();
      let shape = txt.slice(0, 160);
      try { const j = JSON.parse(txt); const a = j?.artifacts?.[0]; shape = a ? `artifacts[0] keys=${Object.keys(a)} b64len=${(a.base64||'').length} head=${(a.base64||'').slice(0,8)}` : txt.slice(0, 160); } catch {}
      return { i, body: Object.keys(body).join(','), status: r.status, ms: Date.now() - t, out: shape };
    } catch (e) {
      return { i, status: 'ERR', ms: Date.now() - t, out: e.message.slice(0, 100) };
    }
  }));
  return res.status(200).json(results);
}
