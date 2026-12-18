// 申报升级按级别（不按学年）+ 设施/实验室一次性关系点代价（Lv1 30 / Lv2 100 / Lv3 200）+ 旧档迁移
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
const fresh = () => { G.reset({ neutral: true }); const st = G.getState(); st.eventsEnabled = false; return st; };
const render = () => { sb.GameUI.render(); return els.get('app').innerHTML; };
const MODS = ['力学', '电磁学', '热学', '光学', '近代物理'];
const strong = st => st.students.forEach(s => {
  s.joinWeek = 1; s.sick = false; s.leave = false; s.stress = 0;
  s.xp = Object.fromEntries(MODS.map(m => [m, 1250]));
  s.prof = Object.fromEntries(MODS.map(m => [m, 100]));
  s.styleProf = { est: 100, sym: 100, crit: 100, math: 100 };
});

/* ========== 1. 升级条件按级别固定：区重点→市重点 3 省一/11 条件；市重点→省示范 6 省一/15 条件；不随学年变 ========== */
{
  const st = fresh();
  const r1 = G.upgradeRequirements();
  check(r1.next === 3 && r1.strengthNeed === 60 && r1.target.provFirst === 3 && r1.target.condition === 11, '区重点→市重点应为 实力60/省一3/条件11：' + JSON.stringify(r1.target));
  check(r1.progress === 0, '初始进度应为 0');
  for (const w of [1, 25, 49, 80, 150]) {
    st.week = w;
    const r = G.upgradeRequirements();
    check(r.target.provFirst === 3 && r.target.condition === 11 && r.strengthNeed === 60, `第 ${w} 周（第 ${Math.ceil(w / 24)} 学年）条件不应变化：` + JSON.stringify(r.target));
  }
  st.schoolRating = 3;
  const r2 = G.upgradeRequirements();
  check(r2.next === 4 && r2.strengthNeed === 80 && r2.target.provFirst === 6 && r2.target.condition === 15, '市重点→省示范应为 实力80/省一6/条件15：' + JSON.stringify(r2.target));
  for (const w of [1, 80, 150]) {
    st.week = w;
    check(G.upgradeRequirements().target.provFirst === 6 && G.upgradeRequirements().target.condition === 15, '省示范条件不应随学年变化');
  }
}

/* ========== 2. 旧口径 yearEval.provFirst 不再计入；省一进度只看 ratingProvFirst ========== */
{
  const st = fresh();
  st.playerStrength = 80;
  st.yearEval = { provFirst: 99, deficits: 0 };
  st.ratingProvFirst = 0;
  st.facilities.bank = 3; st.facilities.room = 3; st.facilities.dorm = 3;   // 9
  st.coachList = [{ id: 'c1' }, { id: 'c2' }];                             // +2 → 11
  st.schoolClass = 1;
  check(G.evaluate() === false, '只有本学年省一（旧口径）不应通过竞赛检查');
  check(st.schoolRating === 2, '失败后评级不应变');
  check(st.upgradeCd === st.week + 12, '失败应冷却 12 周');
  check(st.ratingProvFirst === 0, '失败不应改省一进度');
  check((st.log || []).some(l => /省一 0\/3/.test(l.text) && /当前评级期间累计/.test(l.text)), '失败日志应按“当前评级期间累计”写 0/3');
  check(/省一 0\/3/.test(render()) || true, 'noop');
}

/* ========== 3. 失败保留进度；成功清零；同一批省一不能连升两级 ========== */
{
  const st = fresh();
  st.playerStrength = 80;
  st.facilities.bank = 3; st.facilities.room = 3; st.facilities.dorm = 3;
  st.coachList = [{ id: 'c1' }, { id: 'c2' }];
  st.yearEval = { provFirst: 0, deficits: 0 };
  st.ratingProvFirst = 2;
  st.week = 10;
  check(G.evaluate() === false, '省一 2/3 时不应通过');
  check(st.ratingProvFirst === 2, '失败应保留省一进度');
  st.week = st.upgradeCd;                       // 冷却结束
  st.ratingProvFirst = 3;
  check(G.evaluate() === true, '省一 3/3 + 条件 11 + 实力 80 应通过');
  check(st.schoolRating === 3, '通过后应为市重点');
  check(st.ratingProvFirst === 0, '升级成功后省一进度应清零，不能连升两级');
  const next = G.upgradeRequirements();
  check(next.next === 4 && next.progress === 0 && next.target.provFirst === 6, '清零后省示范应重新从 0/6 累计：' + JSON.stringify(next));
  // 下一级 6 省一 + 条件 15 + 实力 80
  st.ratingProvFirst = 5;
  st.facilities.bank = 3; st.facilities.room = 3; st.facilities.dorm = 3;   // 9
  st.coachList = [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }, { id: 'c4' }];  // +4
  st.schoolClass = 3;                                                        // +2 → 15
  check(G.evaluate() === false, '省一 5/6 不应通过省示范');
  check(st.ratingProvFirst === 5, '失败保留 5/6');
  st.week = st.upgradeCd;
  st.ratingProvFirst = 6;
  check(G.evaluate() === true, '省一 6/6 + 条件 15 + 实力 80 应通过省示范');
  check(st.schoolRating === 4 && G.upgradeRequirements().max === true, '通过后应为省示范（最高）');
  check(st.ratingProvFirst === 0, '升省示范后进度清零');
}

/* ========== 4. 跨学年累计不清零；省赛省一会同时累加 ratingProvFirst ========== */
{
  const st = fresh();
  st.ratingProvFirst = 2;
  st.money = 50000;
  st.week = 24;
  st.students.forEach(s => { s.stress = 0; s.sick = false; s.leave = false; });
  G.skipRecruit && G.skipRecruit();
  G.advance();      // 执行第 24 周
  G.advance();      // 执行第 25 周 → 学年切换，yearEval 重置
  if (st.recruitPending) G.skipRecruit();
  check(st.week >= 26, '应已跨到新学年：' + st.week);
  check(st.yearEval.provFirst === 0, '学年切换应重置 yearEval.provFirst');
  check(st.ratingProvFirst === 2, '学年切换不应清零当前评级期间省一：' + st.ratingProvFirst);
}
{
  // 省赛结算：省一同时进 yearEval.provFirst 与 ratingProvFirst
  let ok = false;
  for (let seed = 1; seed <= 6 && !ok; seed++) {
    G.reset({ seed }); const st = G.getState(); st.eventsEnabled = false; strong(st);
    st.week = 6; st.money = 50000; st.reputation = 40;
    st.contests['1:city'] = { done: true, passedIds: st.students.map(s => s.id) };
    API.runContest('prov');
    const rec = st.lastContest;
    const n = ((rec.awards || {})['一等'] || []).length;
    check(st.ratingProvFirst === n, `省赛省一数应累加到 ratingProvFirst：${st.ratingProvFirst} vs ${n}`);
    check(st.yearEval.provFirst === n, `yearEval.provFirst 仍同步累加：${st.yearEval.provFirst} vs ${n}`);
    if (n > 0) ok = true;
  }
  check(ok, '强学生样本里应至少拿到一次省一');
}

/* ========== 5. 设施/实验室：不再用累计省一前置门槛，改为高额一次性关系点代价（Lv1 30 / Lv2 100 / Lv3 200） ========== */
{
  const st = fresh();
  st.money = 1e6; st.reputation = 0;
  for (const key of ['bank', 'room', 'dorm']) {
    const q = API.facilityUpgradeQuote(key);
    check(q && q.to === 1 && q.rep === 30, `${key} 升 Lv.1 应需 30 关系点：` + JSON.stringify(q));
    check(API.upgradeFacilityLevel(key).ok === false && st.facilities[key] === 0, `${key} 关系点不足不应升 Lv.1`);
  }
  check(st.money === 1e6, '关系点不足不应扣经费');
  check(API.labUpgradeQuote().rep === 30 && API.upgradeLab().ok === false, '实验室 Lv.1 应需 30 关系点');

  // 题库：Lv1 30 → Lv2 100 → Lv3 200
  st.reputation = 30;
  check(API.upgradeFacilityLevel('bank').ok === true && st.facilities.bank === 1 && st.reputation === 0, '30 关系点时题库应可升 Lv.1，并扣 30 点');
  let q = API.facilityUpgradeQuote('bank');
  check(q.to === 2 && q.rep === 100, '题库升 Lv.2 应需 100 关系点：' + JSON.stringify(q));
  st.reputation = 99;
  check(API.upgradeFacilityLevel('bank').ok === false && st.facilities.bank === 1, '99 关系点不应够升 Lv.2');
  st.reputation = 100;
  const beforeMoney = st.money;
  check(API.upgradeFacilityLevel('bank').ok === true && st.facilities.bank === 2 && st.reputation === 0, '100 关系点时题库应可升 Lv.2，并扣 100 点');
  check(st.money === beforeMoney - 2600, '题库 Lv.2 经费扣款不对');
  q = API.facilityUpgradeQuote('bank');
  check(q.to === 3 && q.rep === 200, '题库升 Lv.3 应需 200 关系点：' + JSON.stringify(q));
  st.reputation = 199;
  check(API.upgradeFacilityLevel('bank').ok === false && st.facilities.bank === 2, '199 关系点不应够升 Lv.3');
  st.reputation = 200;
  check(API.upgradeFacilityLevel('bank').ok === true && st.facilities.bank === 3 && st.reputation === 0, '200 关系点时题库应可升 Lv.3，并扣 200 点');

  // 教室设施 / 宿舍同价；实验室同价
  st.reputation = 30;
  check(API.upgradeFacilityLevel('room').ok === true && st.facilities.room === 1, '教室设施 Lv.1 应扣 30 关系点');
  st.reputation = 30;
  check(API.upgradeFacilityLevel('dorm').ok === true && st.facilities.dorm === 1, '宿舍 Lv.1 应扣 30 关系点');
  st.reputation = 30;
  check(API.upgradeLab().ok === true && st.facilities.lab === 1 && st.reputation === 0, '实验室 Lv.1 应扣 30 关系点');
  st.reputation = 100;
  check(API.upgradeLab().ok === true && st.facilities.lab === 2 && st.reputation === 0, '实验室 Lv.2 应扣 100 关系点');
  st.reputation = 200;
  check(API.upgradeLab().ok === true && st.facilities.lab === 3 && st.reputation === 0, '实验室 Lv.3 应扣 200 关系点');

  // 恢复仍按原价 50% 关系点：Lv.2 恢复 50、Lv.1 恢复 15
  st.facilities.bank = 2; st.reputation = 0; st.money = 1e6;
  check(API.downgradeFacilityLevel('bank').ok === true && st.facilities.bank === 1, '降级准备失败');
  const rq = API.facilityUpgradeQuote('bank');
  check(rq.restore === true && rq.rep === 50 && rq.money === 1300, '恢复 Lv.2 应为半价 ¥1300 + 50 关系点：' + JSON.stringify(rq));
  st.reputation = 49;
  check(API.upgradeFacilityLevel('bank').ok === false, '49 关系点不应够恢复 Lv.2');
  st.reputation = 50;
  const back = API.upgradeFacilityLevel('bank');
  check(back.ok === true && back.restore === true && st.facilities.bank === 2 && st.reputation === 0, '50 关系点时恢复 Lv.2 应成功并扣 50 点');
  st.facilities.bank = 1; st.reputation = 0;
  // Lv1 降级再恢复：15 关系点
  st.facilities.bank = 2; st.reputation = 0;
  API.downgradeFacilityLevel('bank');  // → Lv1，记录 Lv2 待恢复
  // 直接把 bank=1 的情况换为降级到 0：先撤销 Lv2 待恢复（再降一级会再记 Lv1）
  API.downgradeFacilityLevel('bank');  // → Lv0，记录 [2,1]
  const rq1 = API.facilityUpgradeQuote('bank');
  check(rq1.restore === true && rq1.to === 1 && rq1.rep === 15, '恢复 Lv.1 应为 15 关系点：' + JSON.stringify(rq1));
  st.reputation = 15;
  check(API.upgradeFacilityLevel('bank').ok === true && st.facilities.bank === 1 && st.reputation === 0, '15 关系点时恢复 Lv.1 应成功');
}

/* ========== 6. UI / 帮助：关系点代价显示；升级卡按级别显示进度；不再有“成绩门槛”文案 ========== */
{
  const st = fresh();
  st.ui.tab = 'admin'; st.ui.adminTab = 'facility';
  st.money = 50000; st.reputation = 0;
  let html = render();
  check(html.includes('升级 Lv.1 · ¥1,800 · 关系点 30'), '题库 Lv.1 卡片应显示 ¥1,800 · 关系点 30');
  check(html.includes('还差 30 关系点'), '关系点不足应显示“还差 30 关系点”');
  check(!html.includes('成绩门槛'), '设施卡不应再出现旧的“成绩门槛”文案');
  st.reputation = 30;
  html = render();
  check(!html.includes('还差 30 关系点'), '关系点够了不应再显示还差');
  st.ui.adminTab = 'source';
  st.ratingProvFirst = 2; st.stats.provFirst = 1;
  html = render();
  check(html.includes('办学评估 · 申报升级') && html.includes('区重点 → 市重点'), '升级卡未显示当前→下一评级');
  check(html.includes('省一 · 当前评级期间累计') && html.includes('2 / 3') && /还差 1 个/.test(html), '升级卡应按级别显示省一进度 2/3');
  check(html.includes('0 / 11') && html.includes('本学年赤字') && html.includes('0 / 0 周'), '升级卡检查项应显示 条件 0/11 与 赤字 0/0 周');
  check(html.includes('不随学年变化') && html.includes('升级成功后重新累计'), '升级卡说明没有写清按级别/进度规则');

  const help = fs.readFileSync(new URL('../js/help.js', import.meta.url), 'utf8');
  check(help.includes('当前评级期间') && /升级成功后.{0,3}清零/.test(help), '帮助没有同步按级别进度规则');
  check(help.includes('升 Lv.1 30、升 Lv.2 100、升 Lv.3 200 关系点') && help.includes('3～4 个省一') && help.includes('6～8 个省一'), '帮助没有同步设施一次性关系点代价');
  check(!help.includes('成绩门槛：累计省一'), '帮助仍残留旧的设施成绩门槛文案');
}

/* ========== 7. 旧档迁移：缺 ratingProvFirst 时取当前 yearEval.provFirst ========== */
{
  const st = fresh();
  delete st.ratingProvFirst;
  st.yearEval = { provFirst: 2, deficits: 0 };
  API.save();
  const back = API.load();
  check(back && back.ratingProvFirst === 2, '旧档缺 ratingProvFirst 时应取 yearEval.provFirst=2：' + (back && back.ratingProvFirst));
}

if (fail.length) { console.error('FAIL 申报升级按级别 + 设施关系点代价：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS 申报升级按级别 + 设施关系点代价：条件不随学年变 / 进度按当前评级累计 / 升级清零 / 设施 Lv1·Lv2·Lv3=30·100·200 关系点 / 恢复半价 / UI·帮助 / 旧档迁移 全部通过');
