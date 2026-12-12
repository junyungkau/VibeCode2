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
  const IMG = [
    'black-forest-labs/flux.1-schnell', 'black-forest-labs/flux.2-klein-4b', 'black-forest-labs/flux.2-klein',
    'black-forest-labs/flux.2-dev', 'black-forest-labs/flux.1-krea-dev', 'stabilityai/stable-diffusion-3.5-large',
    'stabilityai/stable-diffusion-3-medium', 'nvidia/sana', 'nvidia/consistory', 'qwen/qwen-image'
  ];
  const results = await Promise.all(IMG.map(async (m) => {
    const t = Date.now();
    try {
      const r = await fetch(`https://ai.api.nvidia.com/v1/genai/${m}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({ prompt: 'a snowy university campus, clean flat poster', width: 1024, height: 1024, seed: 1, steps: 4 }),
        signal: AbortSignal.timeout(45000)
      });
      const txt = await r.text();
      let ok = false; try { const j = JSON.parse(txt); ok = !!(j?.artifacts?.[0]?.base64 || j?.image || j?.data); } catch {}
      return { model: m, status: r.status, ms: Date.now() - t, out: ok ? 'IMAGE OK' : txt.slice(0, 140) };
    } catch (e) {
      return { model: m, status: 'ERR', ms: Date.now() - t, out: e.message.slice(0, 100) };
    }
  }));
  return res.status(200).json(results);
}
