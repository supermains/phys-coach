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

/* 0) 新开局外培是锁定的：先用关系点解锁（真实入口），再测外培 UI */
check(await ev(`PhysCoach.getState().campUnlocked`) === false, '新开局外培应为锁定状态');
await ev(`PhysCoach.getState().reputation = 35; PhysCoach.unlockCamp(); 1`);
await sleep(200);
check(await ev(`PhysCoach.getState().campUnlocked`) === true, '35 关系点没有解锁外培');

/* 1) 外培难度 + 全模块 */
await ev(`document.querySelector('[data-act="camp"]').click(); 1`);
const campDiffBtns = await ev(`document.querySelectorAll('[data-campdiff]').length`);
check(campDiffBtns === 5, '外培难度不是 5 档：' + campDiffBtns);
const allChip = await ev(`[...document.querySelectorAll('[data-mod]')].some(b => b.dataset.mod === '全模块')`);
check(allChip, '外培没有“全模块”选项');

await ev(`PhysCoach.getState().money = 3000; document.querySelector('[data-mod="全模块"]').click(); 1`);
await sleep(100);
const campText = await ev(`[...document.querySelectorAll('.act')].find(b => b.dataset.act === 'camp').innerText`);
const heads = await ev(`PhysCoach.getState().students.length`);
check(campText.includes(`¥${220 * heads}`), `全模块价格没变成 ¥${220 * heads}：` + campText.replace(/\n/g, '|'));
const campPrev = await ev(`document.querySelector('.preview').innerText`);
check(/全模块/.test(campPrev) && /五科合计/.test(campPrev), '全模块预览不对：' + campPrev);

const b1 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
await ev(`document.querySelector('[data-exec]').click(); 1`);
await sleep(150);
const a1 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(a1.money === b1.money - 220 * heads, `全模块未扣 ¥${220 * heads}：${b1.money}→${a1.money}`);
const grown = ['力学','电磁学','热学','光学','近代物理'].filter(m => a1.students[0].xp[m] > b1.students[0].xp[m]);
check(grown.length === 5, '全模块没有训练五科：' + grown.join('、'));
check(/实际 [DCBAS]/.test(a1.log[a1.log.length - 1].text), '日志没写实际难度：' + a1.log[a1.log.length - 1].text);

/* 2) 外培换难度 */
await ev(`document.querySelector('[data-campdiff="S"]').click(); 1`);
await sleep(100);
check(await ev(`PhysCoach.getState().ui.campDiff`) === 'S', '外培难度切换失败');

/* 3) 考试价格冷却 */
await ev(`PhysCoach.reset(); 1`);
await ev(`document.querySelector('[data-act="fullExam"]').click(); 1`);
await sleep(100);
const p1 = await ev(`[...document.querySelectorAll('.act')].find(b => b.dataset.act === 'fullExam').innerText.match(/¥(\\d+)/)[1]`);
await ev(`PhysCoach.getState().stamina = 3; document.querySelector('[data-exec]').click(); 1`);
await sleep(150);
const p2 = await ev(`[...document.querySelectorAll('.act')].find(b => b.dataset.act === 'fullExam').innerText.match(/¥(\\d+)/)[1]`);
check(Number(p2) > Number(p1), `连考没有涨价：${p1} → ${p2}`);
const prevHeat = await ev(`document.querySelector('.preview').innerText`);
check(/同档连考/.test(prevHeat), '预览没有提示涨价：' + prevHeat);

await ev(`document.querySelector('[data-advance]').click(); 1`);
await sleep(150);
const p3 = await ev(`[...document.querySelectorAll('.act')].find(b => b.dataset.act === 'fullExam').innerText.match(/¥(\\d+)/)[1]`);
check(Number(p3) < Number(p2), `过周没有回落：${p2} → ${p3}`);

/* 4) 无 NaN */
check(!/undefined|NaN/.test(await ev(`document.body.innerText`)), '页面出现 undefined/NaN');

console.log('价格：', p1, '→', p2, '→', p3);
if (fails.length) { console.error('FAIL:\n' + fails.join('\n')); process.exit(1); }
console.log('PASS: 外培难度 / 全模块 / 价格冷却 全部通过');
ws.close(); process.exit(0);
