import fs from 'node:fs';
const PORT = 9333;
const URL_GAME = new URL('../../index.html', import.meta.url).href;
const created = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(created.webSocketDebuggerUrl);
let seq = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
const send = (m, p = {}) => new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method: m, params: p })); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception));
  return r.result.result.value;
};
const fails = []; const check = (ok, msg) => { if (!ok) fails.push(msg); };

await send('Page.enable'); await send('Runtime.enable');
await send('Page.navigate', { url: URL_GAME }); await sleep(1200);
await ev(`localStorage.clear(); 1`); await sleep(100);
await ev(`location.reload(); 1`).catch(() => {}); await sleep(1500);

await ev(`PhysCoach.getState().money = 5000; PhysCoach.recruit(); 1`);
check(await ev(`document.querySelector('[data-move="s1"]').disabled`) === false, '行动前下拉就置灰了');

await ev(`PhysCoach.act('walk', '力学', 's1'); 1`);
await sleep(150);

const s1Locked = await ev(`document.querySelector('[data-move="s1"]').disabled`);
const s2Locked = await ev(`document.querySelector('[data-move="s2"]').disabled`);
check(s1Locked === true, '被安排的学生下拉没有置灰');
check(s2Locked === true, '顺带自习的学生下拉没有置灰');

const tip = await ev(`document.querySelector('[data-move="s1"]').title`);
check(/下周/.test(tip), '置灰下拉缺少提示：' + tip);

const before = await ev(`PhysCoach.getState().students.find(s => s.id === 's2').groupId`);
await ev(`PhysCoach.move('s2', 'g2'); 1`);
const after = await ev(`PhysCoach.getState().students.find(s => s.id === 's2').groupId`);
check(before === after, '顺带自习的学生仍被换组');

await ev(`document.querySelector('[data-advance]').click(); 1`);
await sleep(120);
check(await ev(`document.querySelector('[data-move="s1"]').disabled`) === false, '新一周下拉没有解锁');

check(!/undefined|NaN/.test(await ev(`document.body.innerText`)), '页面出现 undefined/NaN');
if (fails.length) { console.error('FAIL:\n' + fails.join('\n')); process.exit(1); }
console.log('PASS: 顺带自习也锁换组（置灰 / 提示 / 拒绝 / 新周解锁）');
ws.close(); process.exit(0);
