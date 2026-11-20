// 把 trailer.html 按 30fps 逐帧截下来（真实浏览器渲染，非录屏）。
// node video/render-frames.mjs             → 全片 450 帧到 video/frames/
// node video/render-frames.mjs --preview   → 只出 7 张预览到 video/preview/
import fs from 'node:fs/promises';

const BASE = 'http://127.0.0.1:9333';
const URL_ = process.env.PAGE || 'http://127.0.0.1:8899/video/src/trailer.html';
const FPS = 30;
const SCALE = Number(process.env.SCALE || 1);
const QUALITY = Number(process.env.QUALITY || 90);
const DUR = Number(process.env.DUR || 15);
const preview = process.argv.includes('--preview');
const OUT = process.env.OUTDIR ? process.env.OUTDIR : new URL(preview ? '../build/preview/' : '../build/frames/', import.meta.url).pathname;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const target = await (await fetch(`${BASE}/json/new?url=about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });

let seq = 0;
const pending = new Map();
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); p(m); }
});
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++seq;
  pending.set(id, m => (m.error ? rej(new Error(`${method}: ${JSON.stringify(m.error)}`)) : res(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400));
  return r.result.value;
};

await fs.mkdir(OUT, { recursive: true });
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: SCALE, mobile: false });
await send('Page.navigate', { url: URL_ });
await sleep(1200);

// 等字体与图片
await evaluate('document.fonts.ready.then(() => 1)');
for (let i = 0; i < 40; i++) {
  const ok = await evaluate(`[...document.images].every(i => i.complete && i.naturalWidth > 0)`);
  if (ok) break;
  await sleep(150);
}

const clip = { x: 0, y: 0, width: 1920, height: 1080, scale: 1 };

if (preview) {
  const times = (process.env.TIMES ? process.env.TIMES.split(',').map(Number) : [0.6, 1.8, 3.4, 6.0, 8.6, 11.6, 14.3]);
  for (const t of times) {
    await evaluate(`seek(${t})`);
    await sleep(60);
    const r = await send('Page.captureScreenshot', { format: 'png', clip });
    await fs.writeFile(`${OUT}p_${t.toFixed(1)}.png`, Buffer.from(r.data, 'base64'));
    console.log('preview', t);
  }
} else {
  const N = FPS * DUR;
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    await evaluate(`seek(${i / FPS})`);
    const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: QUALITY, clip });
    await fs.writeFile(`${OUT}f_${String(i).padStart(5, '0')}.jpg`, Buffer.from(r.data, 'base64'));
    if (i % 30 === 0) process.stdout.write(`${i}/${N} ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);
  }
  console.log('done', N, 'frames in', ((Date.now() - t0) / 1000).toFixed(1), 's');
}
ws.close();
