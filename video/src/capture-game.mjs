// 用 CDP 驱动 headless Edge，把真实游戏界面拍成截图。
// 用法：node video/capture-game.mjs
import fs from 'node:fs/promises';

const BASE = 'http://127.0.0.1:9333';
const PAGE = 'http://127.0.0.1:8899/index.html';
const OUT = new URL('../assets/shots/', import.meta.url).pathname;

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

const evaluate = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
};

const rect = sel => evaluate(`(() => {
  const e = ${sel ? `document.querySelector(${JSON.stringify(sel)})` : 'null'};
  if (!e) return null;
  const r = e.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
})()`);

const cardRect = needle => evaluate(`(() => {
  const card = [...document.querySelectorAll('.card')].find(c => c.textContent.includes(${JSON.stringify(needle)}));
  if (!card) return null;
  const r = card.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
})()`);

async function shot(name, clip) {
  const params = { format: 'png', captureBeyondViewport: true };
  if (clip) {
    const pad = 12;
    params.clip = { x: Math.max(0, clip.x - pad), y: Math.max(0, clip.y - pad), width: clip.w + pad * 2, height: clip.h + pad * 2, scale: 1 };
  }
  const r = await send('Page.captureScreenshot', params);
  const file = `${OUT}${name}.png`;
  await fs.writeFile(file, Buffer.from(r.data, 'base64'));
  console.log('shot', name, params.clip ? `${Math.round(params.clip.width)}x${Math.round(params.clip.height)}` : 'full');
}

await fs.mkdir(OUT, { recursive: true });
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: PAGE });
await sleep(1500);

for (let i = 0; i < 20; i++) {
  if (await evaluate('typeof PhysCoach === "object"')) break;
  await sleep(200);
}

// —— 场景 1：开局（凑满 5 人全 D）——
for (let i = 0; i < 30; i++) {
  await evaluate('PhysCoach.reset({ neutral: true })');
  const n = await evaluate('PhysCoach.getState().students.length');
  if (n === 5) break;
  await sleep(80);
}
await sleep(400);
await evaluate(`document.querySelector('[data-tab="coach"]').click()`);
await sleep(250);
await shot('01-wide');
await shot('02-stats', await rect('.stats'));
await shot('03-roster', await cardRect('学生与知识模块'));
await shot('04-contest', await cardRect('市预赛'));
await shot('05-row', await rect('.row[data-sid]'));

// —— 场景 2：一名高三学生，压力 92 ——
await evaluate(`(() => {
  const s = PhysCoach.getState();
  const stu = s.students[0];
  stu.joinWeek = s.week - 60;   // 高三
  stu.stress = 92;
  document.querySelector('[data-tab="coach"]').click();
})()`);
await sleep(300);
await shot('06-row-senior', await rect('.row[data-sid]'));

// —— 场景 3：压力破 100（红色预警）——
await evaluate(`(() => {
  const s = PhysCoach.getState();
  s.students[0].stress = 104;
  document.querySelector('[data-tab="coach"]').click();
})()`);
await sleep(300);
await shot('07-row-critical', await rect('.row[data-sid]'));
await shot('08-status', await evaluate(`(() => {
  const cards = [...document.querySelectorAll('.stats .card')];
  const c = cards[cards.length - 1];
  const r = c.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
})()`));

const info = await evaluate(`(() => {
  const s = PhysCoach.getState();
  return { week: s.week, students: s.students.length, names: s.students.map(x => x.name), money: s.money };
})()`);
console.log('state', JSON.stringify(info, null, 2));
ws.close();
