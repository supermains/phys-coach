// 补充截图：行政楼 / 教学楼 / 高三名单（带退役概率）/ 行动卡局部。
import fs from 'node:fs/promises';

const BASE = 'http://127.0.0.1:9333';
const PAGE = 'http://127.0.0.1:8899/index.html';
const SNAPS = new URL('../assets/sim/snaps/', import.meta.url).pathname;
const OUT = new URL('../assets/stage/', import.meta.url).pathname;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const target = await (await fetch(`${BASE}/json/new?url=about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
let seq = 0; const pending = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); p(m); } });
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++seq;
  pending.set(id, m => (m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
};

await fs.mkdir(OUT, { recursive: true });
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: PAGE });
await sleep(1200);

async function load(snap) {
  const json = await fs.readFile(`${SNAPS}${snap}.json`, 'utf8');
  await ev(`localStorage.setItem('phys-coach-sim-v1', ${JSON.stringify(json)})`);
  await send('Page.reload', {});
  await sleep(900);
  for (let i = 0; i < 40; i++) { if (await ev('typeof PhysCoach === "object"')) break; await sleep(150); }
}

async function shot(name, sel) {
  let clip = null;
  if (sel) {
    clip = await ev(sel.startsWith('CARD:') ? `(() => {
      const needle = ${JSON.stringify(sel.slice(5))};
      const el = [...document.querySelectorAll('.card')].find(c => {
        const t = c.querySelector('.card-title');
        return t && t.textContent.includes(needle);
      });
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height };
    })()` : `(() => {
      const el = document.querySelector(${JSON.stringify(sel)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height };
    })()`);
    if (!clip) { console.log('missing', name); return; }
  }
  await sleep(120);
  const params = { format: 'png', captureBeyondViewport: true };
  if (clip) params.clip = { x: Math.max(0, clip.x - 10), y: Math.max(0, clip.y - 10), width: clip.w + 20, height: clip.h + 20, scale: 1 };
  else params.clip = { x: 0, y: 0, width: 1440, height: 900, scale: 1 };
  const r = await send('Page.captureScreenshot', params);
  await fs.writeFile(`${OUT}${name}.png`, Buffer.from(r.data, 'base64'));
  console.log('shot', name, clip ? `${Math.round(clip.w)}x${Math.round(clip.h)}` : 'viewport');
}

// 行政楼
await load('c6-run2');
await ev(`document.querySelector('[data-tab="admin"]').click()`);
await sleep(300);
await shot('admin-viewport');
await shot('admin-sources', 'CARD:招生生源');
await shot('admin-fac', 'CARD:设施投资');
await shot('admin-method', 'CARD:方法论');
await ev(`document.querySelector('[data-tab="academic"]').click()`);
await sleep(300);
await shot('academic-viewport');

// 高三名单（带退役概率）
await load('c54-run2');
await ev(`document.querySelector('[data-tab="coach"]').click()`);
await sleep(300);
await shot('c54-roster', 'CARD:学生与知识模块');
await shot('c54-viewport');
ws.close();
