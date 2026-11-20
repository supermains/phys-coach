// 把存档快照灌回游戏，截取真实界面（全屏 / 卡片特写）。
// 用法：node video/stage.mjs
import fs from 'node:fs/promises';

const BASE = 'http://127.0.0.1:9333';
const PAGE = 'http://127.0.0.1:8899/index.html';
const SNAPS = new URL('../assets/sim/snaps/', import.meta.url).pathname;
const OUT = new URL('../assets/stage/', import.meta.url).pathname;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// snapshot 文件 → 要截的画面
const PLAN = [
  { snap: 'c6-run2', shots: [['viewport', null], ['stats', '.stats'], ['roster', 'CARD:学生与知识模块'], ['contest', '.card.contest-result'], ['actions', 'CARD:本周安排'], ['exam', 'CARD:模拟考']] },
  { snap: 'c30-run2', shots: [['viewport', null], ['roster', 'CARD:学生与知识模块'], ['contest', '.card.contest-result']] },
  { snap: 'y2-34-run2', shots: [['roster', 'CARD:学生与知识模块'], ['contest', '.card.contest-result']] },
  { snap: 'c54-run2', shots: [['viewport', null], ['contest', '.card.contest-result']] },
  { snap: 'c57-run2', shots: [['contest', '.card.contest-result'], ['roster', 'CARD:学生与知识模块']] },
  { snap: 'y3-58-run2', shots: [['viewport', null], ['stats', '.stats'], ['roster', 'CARD:学生与知识模块']] },
  { snap: 'final-run2', shots: [['roster', 'CARD:学生与知识模块'], ['stats', '.stats']] },
];

const target = await (await fetch(`${BASE}/json/new?url=about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
let seq = 0; const pending = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); p(m); } });
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++seq;
  pending.set(id, m => (m.error ? rej(new Error(`${method}: ${JSON.stringify(m.error)}`)) : res(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400));
  return r.result.value;
};

await fs.mkdir(OUT, { recursive: true });
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: PAGE });
await sleep(1200);

const waitGame = async () => {
  for (let i = 0; i < 40; i++) {
    const v = await ev('typeof PhysCoach === "object"').catch(() => false);
    if (v) return true;
    await sleep(150);
  }
  return false;
};

const findCard = needle => `(() => {
  const el = [...document.querySelectorAll('.card')].find(c => (c.querySelector('.card-title')||{}).textContent && c.querySelector('.card-title').textContent.includes(${JSON.stringify(needle)}));
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height };
})()`;

for (const item of PLAN) {
  const json = await fs.readFile(`${SNAPS}${item.snap}.json`, 'utf8');
  await ev(`localStorage.setItem('phys-coach-sim-v1', ${JSON.stringify(json)})`);
  await send('Page.reload', {});
  await sleep(900);
  if (!(await waitGame())) { console.log('game not ready for', item.snap); continue; }

  for (const [name, sel] of item.shots) {
    let clip = null;
    if (sel) {
      if (sel.startsWith('CARD:')) clip = await ev(findCard(sel.slice(5)));
      else {
        clip = await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height }; })()`);
      }
      if (!clip) { console.log('no element', item.snap, name); continue; }
    }
    await sleep(120);
    const params = { format: 'png', captureBeyondViewport: true };
    if (clip) {
      const pad = 10;
      params.clip = { x: Math.max(0, clip.x - pad), y: Math.max(0, clip.y - pad), width: clip.w + pad * 2, height: clip.h + pad * 2, scale: 1 };
    } else {
      params.clip = { x: 0, y: 0, width: 1440, height: 900, scale: 1 };
    }
    const r = await send('Page.captureScreenshot', params);
    await fs.writeFile(`${OUT}${item.snap}-${name}.png`, Buffer.from(r.data, 'base64'));
    console.log('shot', item.snap, name, clip ? `${Math.round(clip.w)}x${Math.round(clip.h)}` : 'viewport');
  }
}
ws.close();
