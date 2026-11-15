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

/* 自习全模块 */
await ev(`document.querySelector('[data-act="self"]').click(); 1`);
check(await ev(`[...document.querySelectorAll('[data-mod]')].some(b => b.dataset.mod === '全模块')`), '自习没有全模块选项');
await ev(`document.querySelector('[data-mod="全模块"]').click(); 1`);
await sleep(100);
const prev = await ev(`document.querySelector('.preview').innerText`);
check(/五科/.test(prev), '自习全模块预览缺失五科说明：' + prev);

const b1 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
await ev(`document.querySelector('[data-exec]').click(); 1`);
await sleep(150);
const a1 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
const MODS = ['力学','电磁学','热学','光学','近代物理'];
check(a1.students.every((s, i) => MODS.every(m => s.xp[m] > b1.students[i].xp[m])), '自习全模块没有让全队五科都涨');
check(a1.money === b1.money, '自习不应花钱');

/* 散步时其他人按全模块自习 */
await ev(`PhysCoach.reset(); 1`);
await ev(`document.querySelector('[data-act="walk"]').click(); 1`);
await ev(`document.querySelector('[data-sid="s2"]').click(); 1`);
await sleep(100);
const prev2 = await ev(`document.querySelector('.preview').innerText`);
check(/顺带自习「全模块」/.test(prev2), '散步预览没有写全模块顺带：' + prev2);

const b2 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
await ev(`document.querySelector('[data-exec]').click(); 1`);
await sleep(150);
const a2 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
[0, 2].forEach(i => {
  const grown = MODS.filter(m => a2.students[i].xp[m] > b2.students[i].xp[m]);
  check(grown.length === 5, `散步时第${i}人顺带自习没有覆盖五科：` + grown.join('、'));
});
check(a2.students[1].stress < b2.students[1].stress, '散步没有降压');

/* 价格随周缓慢回落 */
await ev(`PhysCoach.reset(); PhysCoach.getState().money = 8000; 1`);
const chipPrice = () => ev(`[...document.querySelectorAll('.act')].find(b => b.dataset.act === 'fullExam').innerText.match(/¥(\\d+)/)[1]`);
const p0 = Number(await chipPrice());
await ev(`document.querySelector('[data-act="fullExam"]').click(); 1`);
await ev(`PhysCoach.getState().stamina = 3; document.querySelector('[data-exec]').click(); 1`);
await sleep(120);
const p1 = Number(await chipPrice());
await ev(`document.querySelector('[data-advance]').click(); 1`);
await sleep(120);
const p2 = Number(await chipPrice());
check(p1 > p0, '买完没有涨价：' + p0 + '→' + p1);
check(p2 > p0 && p2 < p1, `过一周没有缓慢回落：${p0}/${p1}/${p2}`);

check(!/undefined|NaN/.test(await ev(`document.body.innerText`)), '页面出现 undefined/NaN');
console.log('价格：', p0, '→', p1, '→', p2);
if (fails.length) { console.error('FAIL:\n' + fails.join('\n')); process.exit(1); }
console.log('PASS: 自习全模块 / 散步全模块顺带 / 价格缓慢回落');
ws.close(); process.exit(0);
