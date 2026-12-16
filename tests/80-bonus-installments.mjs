// 奖金分期：一次性 30% + 按月 70%（12 期；每月 = 2 回合，随月初到账；总额严格守恒）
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
const G = sb.window.PhysCoach, API = sb.window.GameEngine.api, C = G.constants;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const reset = () => { G.reset({ neutral: true }); const st = G.getState(); st.eventsEnabled = false; return st; };
const render = () => { sb.GameUI.render(); return els.get('app').innerHTML; };
const MODS = ['力学', '电磁学', '热学', '光学', '近代物理'];
const strong = st => st.students.forEach(s => {
  s.joinWeek = 1; s.sick = false; s.leave = false; s.stress = 0;
  s.xp = Object.fromEntries(MODS.map(m => [m, 720]));
  s.prof = Object.fromEntries(MODS.map(m => [m, 100]));
  s.styleProf = { est: 100, sym: 100, crit: 100, math: 100 };
});

/* ========== 1. 奖金拆分算法：30% 即发 / 70% 分 12 期，尾差进末期，总额守恒 ========== */
{
  const p = API.bonusPlan(1000);
  check(p.immediate === 300 && p.pool === 700, `1000 应拆成 300/700：${JSON.stringify(p)}`);
  check(p.months === 12 && p.per === 58 && p.remainder === 4, `700/12 应为 58×12+4：${JSON.stringify(p)}`);
  check(p.immediate + p.per * p.months + p.remainder === 1000, '拆分后总额不守恒（1000）');
  const p2 = API.bonusPlan(2125);          // 省二常见档（1700×1.25）
  check(p2.immediate === 638 && p2.pool === 1487, `2125 应拆成 638/1487：${JSON.stringify(p2)}`);
  check(p2.per === 123 && p2.remainder === 11, `1487/12 应为 123×12+11：${JSON.stringify(p2)}`);
  check(p2.immediate + p2.per * p2.months + p2.remainder === 2125, '拆分后总额不守恒（2125）');
}

/* ========== 2. 手动 payBonus / payBonusInstallments：每月 1 期、同一周不重复发、末期尾差、12 期发完 ========== */
{
  reset();
  const st = G.getState();
  st.week = 4;                                  // 偶数周 → 下个月初为第 5 周
  const money0 = st.money;
  const plan = API.payBonus(1000, '测试奖金', { source: 'test' });
  check(st.money === money0 + 300, 'payBonus 应立即到账 30%：' + st.money);
  check(API.bonusPending() === 700, '待发奖金应为 700：' + API.bonusPending());
  check(st.bonusQueue.length === 1, '应生成 1 条分期队列');
  const it = st.bonusQueue[0];
  check(it.startWeek === 5 && it.left === 12 && it.per === 58 && it.remainder === 4, '分期计划字段不对：' + JSON.stringify(it));

  // 非月初（偶数周）不发；月初（奇数周）发；同一周重复调用不重复发
  st.week = 6; check(API.payBonusInstallments() === 0, '偶数周不应发分期');
  st.week = 5;
  const m1 = st.money;
  check(API.payBonusInstallments() === 58 && st.money === m1 + 58, '第 1 期应发 58');
  check(API.payBonusInstallments() === 0, '同一周重复调用不应重复发');
  check(it.left === 11 && API.bonusPending() === 700 - 58, '第 1 期后剩余不对');
  // 后面 10 期各 58，最后一期 58+4=62
  const weeks = [7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27];
  let sum = 58;
  for (const w of weeks) {
    st.week = w;
    const got = API.payBonusInstallments();
    sum += got;
    if (w < 27) check(got === 58, `第 ${w} 周应发 58，实际 ${got}`);
    else check(got === 62, '最后一期应含尾差 62，实际：' + got);
    check(API.payBonusInstallments() === 0, `第 ${w} 周重复调用不应再发`);
  }
  check(sum === 700, '12 期合计应等于 700：' + sum);
  check(API.bonusPending() === 0 && st.bonusQueue.length === 0, '发完后待发奖金/队列应清空');
  check(st.money === money0 + 1000, '累计到账应等于奖金总额 1000：' + st.money);

  // 奇数周发放：startWeek = 当前周 + 2（下个月初）
  reset();
  const s2 = G.getState();
  s2.week = 5;
  API.payBonus(500, '奇数周奖金', {});
  check(s2.bonusQueue[0].startWeek === 7, '奇数周发奖应从下下个奇数周（+2）开始：' + s2.bonusQueue[0].startWeek);
}

/* ========== 3. 省复赛奖金：30% 立即到账、70% 入队；自动月初到账；待发奖金 UI ========== */
{
  reset();
  const st = G.getState();
  strong(st);
  st.week = 6;                                  // 省复赛周
  st.money = 50000;
  st.contests['1:city'] = { done: true, passedIds: st.students.map(s => s.id) };   // 已过市预赛
  API.runContest('prov');
  const rec = st.lastContest;
  check(rec && rec.id === 'prov' && rec.reward > 0, '省复赛没有结算出奖金：' + (rec && rec.reward));
  check(rec.bonus && rec.bonus.months === 12, '省复赛结果缺少分期信息');
  const b = rec.bonus;
  check(b.immediate === Math.round(rec.reward * 0.3), `即发应为总额 30%：${b.immediate} / ${rec.reward}`);
  check(b.pool === rec.reward - b.immediate, '待发池应为 70%：' + b.pool);
  check(b.per === Math.floor(b.pool / 12) && b.remainder === b.pool - b.per * 12, '分期每期/尾差不对：' + JSON.stringify(b));
  check(st.money === 50000 + b.immediate, '结算当期只应到账 30%：' + st.money);
  check(API.bonusPending() === b.pool, '待发奖金应等于 70%：' + API.bonusPending());
  check(st.bonusQueue.length === 1 && /省复赛奖金/.test(st.bonusQueue[0].label), '分期队列没有省复赛奖金');
  check(st.bonusQueue[0].startWeek === 7, '省复赛（第 6 周）首期应在第 7 周：' + st.bonusQueue[0].startWeek);
  const logs = st.log.map(l => l.text).join('\n');
  check(/奖金发放/.test(logs) && /即发 30%/.test(logs), '奖金发放日志缺失');
  check(/奖金分期/.test(logs) === false, '尚未到月初不应有分期日志');
  check(!/奖金 \[\[good:\+¥/.test(logs), '旧的“奖金 +¥（基础值）”日志不应再出现');

  // 顶部信息条：待发奖金
  G.getState().ui.tab = 'coach';
  let html = render();
  check(html.includes('待发奖金') && html.includes('月发约'), '顶部信息条没有显示待发奖金/月发');
  check(html.includes(b.pool.toLocaleString('zh-CN')), '信息条待发金额不对');

  // 自动发放：第 7 周（月初）发第 1 期；第 8 周不发；第 9 周再发
  const qItem = st.bonusQueue[0];
  st.week = 7;
  const before = st.money;
  G.advance();
  check(st.bonusQueue[0] && st.bonusQueue[0].left === 11, '第 7 周推进后应发第 1 期：' + JSON.stringify(st.bonusQueue[0] && st.bonusQueue[0].left));
  check(st.money > before, '第 7 周推进后现金应增加（补贴/拨款/奖金分期）');
  const left7 = st.bonusQueue[0].left;
  G.advance();                                  // 执行第 8 周
  check(st.bonusQueue[0] && st.bonusQueue[0].left === left7, '第 8 周（非月初）不应发分期');
  G.advance();                                  // 执行第 9 周：发第 2 期 + 全国决赛（若有）
  const q1 = st.bonusQueue.find(x => x.id === qItem.id);
  check(q1 && q1.left === 10, '第 9 周应发第 2 期：' + (q1 && q1.left));
  check(st.log.some(l => /奖金分期/.test(l.text) && /省复赛奖金/.test(l.text)), '分期到账日志缺失');
}

/* ========== 4. 邀请赛奖金同样 30% 即发 + 70% 分期；卡片/结果/日志说明 ========== */
{
  reset();
  const st = G.getState();
  strong(st);
  st.week = 4;
  st.students.forEach(s => { s.stress = 0; s.sick = false; s.leave = false; });
  st.stamina = C.MAX_STAMINA;
  // 参赛前卡片写明发放方式
  let html = render();
  check(html.includes('即发 30%') && html.includes('其余 70% 分 12 个月'), '邀请赛卡片没有说明奖金发放方式');
  const money0 = st.money;
  check(G.runInvitational('gold') === true, '邀请赛参赛失败');
  const e = st.lastInvite;
  check(e && e.bonus && e.bonus.months === 12, '邀请赛结果缺少分期信息');
  check(st.money === money0 + e.bonus.immediate, '邀请赛应只即发 30%：' + (st.money - money0));
  check(e.money === e.bonus.immediate + e.bonus.pool, '邀请赛总额应 = 即发 + 待发');
  check(API.bonusPending() === e.bonus.pool, '邀请赛待发奖金不对：' + API.bonusPending());
  check(st.log.some(l => /邀请赛|金牌联盟/.test(l.text) && /即发 30%/.test(l.text)), '邀请赛日志没有说明 30/70');
  // 结果卡（lastInvite）在下一周弹出，显示即发/月发
  st.ui.tab = 'coach';
  st.week = 5;
  html = render();
  check(html.includes('result-overlay') && html.includes('即发 ¥' + e.bonus.immediate) && html.includes('月发 ¥' + e.bonus.per), '邀请赛结果卡没有显示即发/月发');
}


/* ========== 5. 预检/经费暂停要把「本周应发分期」算进去，避免误报缺口 ========== */
{
  reset();
  const st = G.getState();
  strong(st);
  st.week = 6;
  st.money = 50000;
  st.contests['1:city'] = { done: true, passedIds: st.students.map(s => s.id) };
  API.runContest('prov');
  const per = st.lastContest.bonus.per;
  st.money = 0;
  st.week = 7;
  check(API.bonusDueThisWeek() === per, '第 7 周应发分期应为 ' + per + '，实际 ' + API.bonusDueThisWeek());
  // 做高周支出：1 名 Lv3 教练 + 题库 Lv3；并砍掉本周补贴，使“无奖金分期”时预计为负、“有分期”时为正
  st.coachList = [{ id: 'c1', name: '教练', level: 3, groupId: null, training: null, degraded: false }];
  st.facilities.bank = 3;
  st.incomeCut = { pct: 0.99, weeks: 2 };
  st.clock.pauseSettings = { contest: false, academic: false, eval: false, money: true, stress: false, retire: false, reform: false, summary: false };
  // 先临时把分期推迟，验证确实会因“预计赤字”被拦（本节只测“本周分期”预测，先关掉自动提前兑现）
  st.bonusAutoCover = false;
  const item = st.bonusQueue.find(x => x.label === '省复赛奖金');
  const start0 = item.startWeek;
  item.startWeek = 99;
  check(API.bonusDueThisWeek() === 0, '推迟后本周不应有分期');
  const pNo = API.autoBlockReason();
  check(pNo && pNo.key === 'money', '不计分期时应被经费用暂停拦住：' + JSON.stringify(pNo));
  // 恢复本期分期：预检应把它算进去，不再误报
  item.startWeek = start0;
  const pYes = API.autoBlockReason();
  check(pYes === null, '计入本周奖金分期后不应再报经费不足：' + JSON.stringify(pYes));
  // 信息条：悬停说明里包含本周奖金分期，且不显示预计缺口
  st.ui.tab = 'coach';
  const html = render();
  check(html.includes('本周奖金分期 +¥' + per), '信息条没有把本周奖金分期算进预计余额');
  check(!/本周预计缺口/.test(html), '有奖金分期兜底时不应显示“本周预计缺口”');
  // 分期发完后（同一周再检查）不再计入
  API.payBonusInstallments();
  check(API.bonusDueThisWeek() === 0, '本月分期发放后，同一周不应再计入');
}

if (fail.length) { console.error('FAIL 奖金分期：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS 奖金分期：30% 即发 / 70% 分 12 期 / 尾差 / 同周不重发 / 省复赛与邀请赛 / 待发奖金 UI 全部通过');
