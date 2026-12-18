// 赤字时自动提前兑现待发奖金补齐：默认开启、全额/部分补齐、关闭后照旧记赤字、按到期先后、预检/暂停/信息条/设置开关
import fs from 'node:fs';
import vm from 'node:vm';

const code = ['rng', 'data', 'help', 'events', 'engine', 'ui', 'main']
  .map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
};
const store = new Map();
const sb = {
  document,
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
  confirm: () => true, console, location: { search: '', hash: '' }, navigator: { userAgent: 'node' }, URLSearchParams
};
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach, API = sb.window.GameEngine.api;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const reset = () => { G.reset({ neutral: true }); const st = G.getState(); st.eventsEnabled = false; st.students.forEach(s => { s.stress = 0; s.sick = false; s.leave = false; }); return st; };
const render = () => { sb.GameUI.render(); return els.get('app').innerHTML; };
const noPause = (extra = {}) => Object.assign({ contest: false, academic: false, eval: false, money: true, stress: false, retire: false, reform: false, summary: false }, extra);
/** 造一个“本周必亏”的开支结构：4 生 + 1 名 Lv3 教练 + 题库 Lv3 + 教室 Lv3，并砍掉补贴、清空现金 */
function makeGapEnv(st) {
  st.money = 0;
  st.coachList = [{ id: 'c1', name: '教练', level: 3, groupId: null, training: null, degraded: false }];
  st.facilities.bank = 3; st.facilities.room = 3;
  st.incomeCut = { pct: 0.99, weeks: 2 };
  st.clock.pauseSettings = noPause();
}
const logsOf = st => st.log.map(l => l.text).join('\n');

/* ========== 1. 默认开启 + 全额补齐：不记赤字、待发奖金减少、写日志 ========== */
{
  reset();
  const st = G.getState();
  check(st.bonusAutoCover === true, '默认应开启“赤字时自动提前兑现待发奖金”');
  st.week = 4;
  const plan = API.payBonus(1000, '测试奖金', {});
  check(plan.immediate === 400 && st.bonusQueue[0].remaining === 600, '准备奖金队列失败');
  st.bonusQueue[0].startWeek = 99;      // 本周没有分期到期，纯粹靠“提前兑现”补缺口
  makeGapEnv(st);
  st.week = 7;
  const before = API.bonusPending();
  G.advance();
  check(st.yearEval.deficits === 0, '开启时应由待发奖金补齐，不应记赤字周：' + st.yearEval.deficits);
  check(st.money === 0 || st.money < 1, '补齐后经费应不为负：' + st.money);
  check(API.bonusPending() < before && API.bonusPending() > 0, `待发奖金应减少且仍有剩余：${before} → ${API.bonusPending()}`);
  check(st.bonusQueue.length === 1 && st.bonusQueue[0].remaining === API.bonusPending(), '待发奖金剩余应与队列一致');
  const txt = logsOf(st);
  check(/奖金提前兑现/.test(txt) && /自动提前兑现待发奖金/.test(txt), '没有写“奖金提前兑现”日志');
  check(/本周不计赤字/.test(txt), '日志没有说明本周不计赤字');
  check(!/经费不足/.test(txt), '已全额补齐不应出现“经费不足”警告');
  check(/待发奖金剩余/.test(txt), '日志没有写剩余待发奖金');
}

/* ========== 2. 部分补齐：待发奖金不够 → 补完仍缺的部分记 1 个赤字周 ========== */
{
  reset();
  const st = G.getState();
  st.week = 4;
  API.payBonus(130, '小额奖金', {});     // 即发 52，待发 78
  check(st.bonusQueue[0].remaining === 78, '准备小额待发奖金失败');
  st.bonusQueue[0].startWeek = 99;
  makeGapEnv(st);
  st.week = 7;
  G.advance();
  check(st.yearEval.deficits === 1, '待发奖金不足时仍应记 1 个赤字周：' + st.yearEval.deficits);
  check(API.bonusPending() === 0 && st.bonusQueue.length === 0, '待发奖金应被全部提前兑现');
  check(st.money === 0, '经费应归零');
  const txt = logsOf(st);
  check(/奖金提前兑现/.test(txt) && /仍缺/.test(txt) && /记 1 个赤字周/.test(txt), '部分补齐日志没有写明“仍缺/记 1 个赤字周”');
  check(/经费不足/.test(txt), '仍有缺口时应照常写“经费不足”警告');
}

/* ========== 3. 关闭开关：不提前兑现，照常记赤字、待发奖金不动 ========== */
{
  reset();
  const st = G.getState();
  st.week = 4;
  API.payBonus(1000, '测试奖金', {});
  st.bonusQueue[0].startWeek = 99;
  makeGapEnv(st);
  st.bonusAutoCover = false;
  st.week = 7;
  G.advance();
  check(st.yearEval.deficits === 1, '关闭后应照常记 1 个赤字周：' + st.yearEval.deficits);
  check(API.bonusPending() === 600 && st.bonusQueue.length === 1, '关闭后不应动用待发奖金：' + API.bonusPending());
  check(!/奖金提前兑现/.test(logsOf(st)), '关闭后不应出现“奖金提前兑现”日志');
  check(/经费不足/.test(logsOf(st)), '关闭后应照常写经费不足');
}

/* ========== 4. 按到期先后提前兑现：先用最早到期的 A，不够再用 B ========== */
{
  reset();
  const st = G.getState();
  st.week = 4; API.payBonus(1000, 'A 奖金', {});      // 待发 600，startWeek 5
  st.week = 6; API.payBonus(2000, 'B 奖金', {});      // 待发 1200，startWeek 7
  st.bonusQueue.forEach(it => { it.startWeek = 99; }); // 本周都不到期，只看提前兑现顺序
  st.money = 0;
  st.coachList = [
    { id: 'c1', name: '教练1', level: 3, groupId: null, training: null, degraded: false },
    { id: 'c2', name: '教练2', level: 3, groupId: null, training: null, degraded: false }
  ];
  st.facilities.bank = 3; st.facilities.room = 3; st.facilities.lab = 3;
  st.incomeCut = { pct: 0.99, weeks: 2 };
  st.week = 7;
  G.advance();
  check(st.yearEval.deficits === 0, '两笔待发奖金应能补齐本周缺口');
  const remA = st.bonusQueue.find(x => /A 奖金/.test(x.label));
  const remB = st.bonusQueue.find(x => /B 奖金/.test(x.label));
  check(!remA, 'A 奖金（更早到期）应被先用完：' + JSON.stringify(st.bonusQueue.map(x => [x.label, x.remaining])));
  const txt = logsOf(st);
  const mTake = /自动提前兑现待发奖金 .*?\+¥([\d,]+)/.exec(txt);
  const taken = mTake ? +mTake[1].replace(/,/g, '') : 0;
  check(taken > 600 && taken < 1200, '提前兑现总额应大于 A 的 600 且小于 A+B：' + taken);
  check(remB && remB.remaining === 1200 - (taken - 600), `B 奖金剩余应为 ${1200 - (taken - 600)}（1200 - (${taken} - 600)）：` + (remB && remB.remaining));
  check(/A 奖金 ¥600/.test(txt) && new RegExp('B 奖金 ¥' + (taken - 600)).test(txt), '提前兑现日志应按到期先后列出明细：' + (txt.match(/自动提前兑现[^\n]{0,120}/) || [''])[0]);
  check(API.bonusPending() === remB.remaining, '待发奖金合计应等于 B 的剩余：' + API.bonusPending());
}

/* ========== 5. 预检/暂停/信息条：开启时待发奖金可垫付，不误报“经费将不足” ========== */
{
  reset();
  const st = G.getState();
  st.week = 4;
  API.payBonus(1000, '测试奖金', {});
  st.bonusQueue[0].startWeek = 99;
  makeGapEnv(st);
  st.week = 7;
  // 开启：预计缺口可由待发奖金垫付 → 不应被 money 暂停拦住
  const pOn = API.autoBlockReason();
  check(pOn === null, '开启自动提前兑现时，可由待发奖金补齐的预计缺口不应暂停：' + JSON.stringify(pOn));
  // 信息条：写明待发奖金提前兑现，且不标红“本周预计缺口”
  st.ui.tab = 'coach';
  let html = render();
  check(/待发奖金提前兑现 ¥\d+/.test(html), '信息条没有写明将由待发奖金提前兑现补齐');
  check(/本周缺口 ¥\d+（待发奖金提前兑现/.test(html), '信息条应写“本周缺口…由待发奖金提前兑现补齐”');
  check(/赤字垫付/.test(html) && /本周不计赤字/.test(html), '信息条没有显示“赤字垫付 ¥X · 本周不计赤字”');
  check(!/本周预计缺口/.test(html), '可被待发奖金补齐时不应显示“本周预计缺口”');
  check(!/is-zero/.test((html.match(/class="is-item[^"]*"[^>]*>[\s\S]{0,80}?经费/) || [''])[0]), '可补齐时经费不应标红为“已归零”');
  // 关闭：同样的预计缺口会被 money 暂停拦住
  st.bonusAutoCover = false;
  const pOff = API.autoBlockReason();
  check(pOff && pOff.key === 'money', '关闭自动提前兑现后，预计赤字应被拦住：' + JSON.stringify(pOff));
  // 待发奖金不足：暂停文案写明可提前兑现的金额与仍缺
  st.bonusAutoCover = true;
  st.bonusQueue[0].remaining = 78;
  const pPart = API.autoBlockReason();
  check(pPart && pPart.key === 'money', '待发奖金不足时仍应拦住：' + JSON.stringify(pPart));
  html = render();
  check(/赤字垫付/.test(html) && /仍缺 ¥\d+/.test(html), '部分补齐时信息条应显示“赤字垫付 ¥X · 仍缺 ¥Y”');
  check(/待发奖金提前兑现 ¥78/.test(pPart.text || ''), '暂停文案没有写可提前兑现的金额：' + (pPart && pPart.text));
  check(/¥-\d+/.test(pPart.text || ''), '暂停文案应给出垫付后的仍缺金额：' + (pPart && pPart.text));
}

/* ========== 6. 设置开关 / 帮助 / 待发奖金 title ========== */
{
  reset();
  const st = G.getState();
  st.ui.tab = 'coach';
  st.week = 4;
  API.payBonus(1000, '测试奖金', {});
  let html = render();
  check(/待发奖金/.test(html) && /自动提前兑现补齐/.test(html), '待发奖金 chip 的说明没有提到“赤字时自动提前兑现”');
  st.ui.clockSettingsOpen = true;
  html = render();
  check(html.includes('data-bonus-cover="1"') && html.includes('data-bonus-cover="0"'), '⚙ 设置里没有“赤字时提前兑现奖金”开关');
  check(/赤字时提前兑现奖金/.test(html), '⚙ 设置里缺少开关标题');
  st.ui.clockSettingsOpen = false;
  const helpCond = (sb.window.HELP_SECTIONS || []).find(x => x.id === 'contest');
  const helpHtml = helpCond ? helpCond.render() : '';
  check(helpHtml.includes('自动提前兑现') && helpHtml.includes('待发奖金'), '帮助没有说明赤字自动提前兑现规则');
}

if (fail.length) { console.error('FAIL 奖金自动提前兑现：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS 奖金自动提前兑现：默认开启 / 全额补齐不计赤字 / 部分补齐仍记 / 关闭照旧 / 按到期先后 / 预检暂停信息条 / 设置与帮助 全部通过');
