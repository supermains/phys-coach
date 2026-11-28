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

/* 散步：目标降压，其余人顺带自习 */
await ev(`document.querySelector('[data-act="walk"]').click(); 1`);
await ev(`document.querySelector('[data-sid="s2"]').click(); 1`);
const mod = await ev(`PhysCoach.getState().ui.mod`);   // ui 是非枚举 getter，JSON 快照里没有
const b1 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
await ev(`document.querySelector('[data-exec]').click(); 1`);
await sleep(120);
const a1 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(a1.students[1].stress < b1.students[1].stress, '散步没有降低目标压力');
check(a1.students[0].xp[mod] > b1.students[0].xp[mod], '散步时其他人没有顺带自习');
check(a1.groups[0].stamina === b1.groups[0].stamina - 1, '散步体力消耗不对');

/* 集体吃饭：全员降压、扣钱 */
await ev(`document.querySelector('[data-act="meal"]').click(); 1`);
const b2 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
await ev(`document.querySelector('[data-exec]').click(); 1`);
await sleep(120);
const a2 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(a2.money === b2.money - 180, '集体吃饭未扣 ¥180');
check(a2.students.every((s, i) => s.stress <= b2.students[i].stress), '集体吃饭没有降压');

/* 病假流程 */
await ev(`(() => { PhysCoach.getState().students[0].stress = 118; return 1; })()`);
await ev(`document.querySelector('[data-advance]').click(); 1`);
await sleep(120);
const a3 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(a3.students[0].sick === true, '压力过载没有病假');
check(await ev(`document.querySelector('[data-sid="s1"]').classList.contains('sick')`) === true, '病假学生没有 sick 标记');
check(/病假中/.test(await ev(`document.querySelector('[data-sid="s1"]').innerText`)), '没有病假标记');

/* 刷新持久化 */
await ev(`location.reload(); 1`).catch(() => {});
await sleep(1600);
const r = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
const pick = list => list.map(s => ({ id: s.id, stress: s.stress, sick: s.sick, xp: s.xp, groupId: s.groupId, weekActs: s.weekActs }));
check(JSON.stringify(pick(r.students)) === JSON.stringify(pick(a3.students)), '刷新后状态丢失');
check(!/undefined|NaN/.test(await ev(`document.body.innerText`)), '页面出现 undefined/NaN');

console.log('周次', r.week, '| 压力', r.students.map(s => s.stress).join('/'));
if (fails.length) { console.error('FAIL:\n' + fails.join('\n')); process.exit(1); }
console.log('PASS: 散步/吃饭/顺带自习/病假 全部通过');
ws.close(); process.exit(0);
