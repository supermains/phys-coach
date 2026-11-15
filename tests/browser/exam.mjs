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

/* 1) 自习：全队 */
await ev(`document.querySelector('[data-act="self"]').click(); 1`);
const prev = await ev(`document.querySelector('.preview').innerText`);
check(/全体 \d+ 人/.test(prev), '自习预览不是全队：' + prev);
check(/等级/.test(prev), "自习预览没有说明等级影响：" + prev);

const b1 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
await ev(`document.querySelector('[data-exec]').click(); 1`);
await sleep(150);
const a1 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(a1.groups[0].stamina === b1.groups[0].stamina - 1, '自习没有只扣 1 体力');
check(a1.students.every((s, i) => s.xp['力学'] > b1.students[i].xp['力学']), '自习没有覆盖全队');

/* 2) 综合考试：难度选择 */
await ev(`PhysCoach.reset(); 1`);
await ev(`document.querySelector('[data-act="fullExam"]').click(); 1`);
const diffBtns = await ev(`document.querySelectorAll('[data-diff]').length`);
check(diffBtns === 3, '难度选择器不是 3 档：' + diffBtns);
const defaultDiff = await ev(`PhysCoach.getState().ui.diff`);
check(defaultDiff === 'prelim', '默认难度不是预赛：' + defaultDiff);

await ev(`document.querySelector('[data-diff="final"]').click(); 1`);
await sleep(100);
const diffNow = await ev(`PhysCoach.getState().ui.diff`);
check(diffNow === 'final', '切换难度失败');
const fee = await ev(`[...document.querySelectorAll('.act')].find(b => b.dataset.act === 'fullExam').innerText`);
check(/¥230/.test(fee), '决赛价格没有生效：' + fee.replace(/\n/g, '|'));
const prev2 = await ev(`document.querySelector('.preview').innerText`);
check(/决赛卷/.test(prev2), '预览没有显示决赛卷：' + prev2);
check(/预计得分/.test(prev2) && /压力/.test(prev2), '预览缺少得分/压力预估');

const b2 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
await ev(`document.querySelector('[data-exec]').click(); 1`);
await sleep(150);
const a2 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(a2.money === b2.money - 230, `决赛未扣 ¥230：${b2.money}→${a2.money}`);
check(a2.lastExam.diff === 'final', '考试记录难度不对');
check(/决赛/.test(a2.lastExam.title), '成绩标题没有难度：' + a2.lastExam.title);
check(a2.lastExam.paper.every(q => ['B','A','S'].includes(q.tier)), '决赛卷混进了低难度题');

/* 3) 模拟考：入学两个月后开始，每届第 1~4 次考预赛 */
await ev(`(() => {
  PhysCoach.reset();
  for (let i = 0; i < 6; i++) {
    PhysCoach.getState().students.forEach(s => { s.stress = 0; s.sick = false; });
    PhysCoach.advance();
  }
  return 1;
})()`);
await sleep(200);
const st = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(st.lastExam && st.lastExam.kind === 'mock', '第 6 回合没有模拟考');
const grp = st.lastExam.groups[0];
check(grp.diff === 'prelim', '第一次模拟考不是预赛：' + grp.diff);
check(/预赛/.test(st.lastExam.title), '模拟考标题没有难度：' + st.lastExam.title);

/* 4) 刷新持久化 */
await ev(`location.reload(); 1`).catch(() => {});
await sleep(1600);
const r = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(JSON.stringify(r.lastExam) === JSON.stringify(st.lastExam), '刷新后考试记录丢失');
check(!/undefined|NaN/.test(await ev(`document.body.innerText`)), '页面出现 undefined/NaN');

const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
fs.writeFileSync('/tmp/e2e5.png', Buffer.from(shot.result.data, 'base64'));

console.log('周次', r.week, '| 最近考试', r.lastExam.title, '| 分组数', (r.lastExam.groups || []).length);
if (fails.length) { console.error('FAIL:\n' + fails.join('\n')); process.exit(1); }
console.log('PASS: 全队自习 / 难度选择 / 模拟考节奏 / 存档 全部通过');
ws.close(); process.exit(0);
