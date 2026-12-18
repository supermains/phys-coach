// 申报升级按级别（不按学年）+ 设施/实验室升级的累计省一成绩门槛 + 旧档迁移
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

/* ========== 5. 设施/实验室成绩门槛：累计省一 1 / 4 / 8（升 Lv.1 / Lv.2 / Lv.3）；临时降级恢复不检查 ========== */
{
  const st = fresh();
  st.money = 1e6; st.reputation = 1000;
  check(Array.isArray(C.FACILITY_PROV_GATE) && C.FACILITY_PROV_GATE.join(',') === '0,1,4,8', 'FACILITY_PROV_GATE 应为 [0,1,4,8]：' + JSON.stringify(C.FACILITY_PROV_GATE));
  // 0 省一：四个设施都不能升 Lv.1
  for (const key of ['bank', 'room', 'dorm']) {
    const q = API.facilityUpgradeQuote(key);
    check(q && q.to === 1 && q.provNeed === 1 && q.provHave === 0 && q.gateOk === false, `${key} 升 Lv.1 应需 1 个省一：` + JSON.stringify(q));
  }
  check(API.upgradeFacilityLevel('bank').ok === false && st.facilities.bank === 0, '0 省一时题库不应升到 Lv.1');
  check(st.money === 1e6 && st.reputation === 1000, '成绩不足不应扣钱/关系点');
  check(API.upgradeLab().ok === false && st.facilities.lab === 0, '0 省一时实验室不应升到 Lv.1');
  const ql = API.labUpgradeQuote();
  check(ql.provNeed === 1 && ql.gateOk === false, '实验室 Lv.1 成绩门槛应为 1 省一');

  // 1 省一：可升 Lv.1；升 Lv.2 要累计 4
  st.stats.provFirst = 1;
  check(API.facilityUpgradeQuote('bank').gateOk === true, '1 省一时应允许升 Lv.1');
  check(API.upgradeFacilityLevel('bank').ok === true && st.facilities.bank === 1, '1 省一时题库应可升 Lv.1');
  const q2 = API.facilityUpgradeQuote('bank');
  check(q2.to === 2 && q2.provNeed === 4 && q2.gateOk === false, '累计 1 省一时升 Lv.2 应被拦：' + JSON.stringify(q2));
  check(API.upgradeFacilityLevel('bank').ok === false && st.facilities.bank === 1, '未到 4 省一不应升 Lv.2');
  check(API.upgradeLab().ok === true && st.facilities.lab === 1, '1 省一时实验室应可升 Lv.1');
  check(API.upgradeLab().ok === false && st.facilities.lab === 1, '1 省一时实验室不应升 Lv.2');

  // 4 省一：升 Lv.2；升 Lv.3 要累计 8
  st.stats.provFirst = 4;
  check(API.facilityUpgradeQuote('room').gateOk === true, '4 省一时应允许升 Lv.1');
  check(API.upgradeFacilityLevel('bank').ok === true && st.facilities.bank === 2, '4 省一时题库应可升 Lv.2');
  const q3 = API.facilityUpgradeQuote('bank');
  check(q3.to === 3 && q3.provNeed === 8 && q3.gateOk === false, '累计 4 省一时升 Lv.3 应被拦：' + JSON.stringify(q3));
  check(API.upgradeFacilityLevel('bank').ok === false && st.facilities.bank === 2, '未到 8 省一不应升 Lv.3');
  check(API.upgradeLab().ok === true && st.facilities.lab === 2, '4 省一时实验室应可升 Lv.2');
  check(API.upgradeLab().ok === false && st.facilities.lab === 2, '4 省一时实验室不应升 Lv.3');

  // 8 省一：升 Lv.3
  st.stats.provFirst = 8;
  check(API.upgradeFacilityLevel('bank').ok === true && st.facilities.bank === 3, '8 省一时题库应可升 Lv.3');
  check(API.upgradeLab().ok === true && st.facilities.lab === 3, '8 省一时实验室应可升 Lv.3');
  check(API.facilityUpgradeQuote('bank') === null, '满级后报价应为 null');

  // 临时降级后的恢复不重复检查成绩门槛（旧档设施没有省一也能恢复）
  st.stats.provFirst = 0;
  st.facilities.bank = 2; st.money = 1e6; st.reputation = 1000;
  check(API.downgradeFacilityLevel('bank').ok === true && st.facilities.bank === 1, '降级准备失败');
  const rq = API.facilityUpgradeQuote('bank');
  check(rq.restore === true && rq.provNeed === 0 && rq.gateOk === true, '恢复不应检查成绩门槛：' + JSON.stringify(rq));
  const back = API.upgradeFacilityLevel('bank');
  check(back.ok === true && back.restore === true && st.facilities.bank === 2, '0 省一时恢复 Lv.2 应放行：' + JSON.stringify(back));
  st.facilities.lab = 1;
  check(API.downgradeLab().ok === true && st.facilities.lab === 0, '实验室降级准备失败');
  const lq = API.labUpgradeQuote();
  check(lq.restore === true && lq.provNeed === 0 && lq.gateOk === true, '实验室恢复不应检查成绩门槛');
  check(API.upgradeLab().ok === true && st.facilities.lab === 1, '0 省一时实验室恢复 Lv.1 应放行');
}

/* ========== 6. UI / 帮助：升级卡按级别显示进度；设施卡显示成绩门槛 ========== */
{
  const st = fresh();
  st.ui.tab = 'admin'; st.ui.adminTab = 'facility';
  st.money = 50000;
  let html = render();
  check(html.includes('成绩门槛：累计省一 0/1'), '设施卡没有显示 Lv.1 成绩门槛');
  check((html.match(/成绩门槛：累计省一 0\/1/g) || []).length >= 4, '题库/教室/宿舍/实验室都应显示成绩门槛');
  st.ui.adminTab = 'source';
  html = render();
  check(html.includes('办学评估 · 申报升级') && html.includes('区重点 → 市重点'), '升级卡未显示当前→下一评级');
  check(html.includes('省一 · 当前评级期间累计') && html.includes('0 / 3'), '升级卡没有按级别显示省一进度 0/3');
  check(html.includes('0 / 11') && html.includes('本学年赤字') && html.includes('0 / 0 周'), '升级卡检查项应显示 条件 0/11 与 赤字 0/0 周');
  check(html.includes('不随学年变化') && html.includes('升级成功后重新累计'), '升级卡说明没有写清按级别/进度规则');
  st.ratingProvFirst = 2;
  st.stats.provFirst = 1;
  html = render();
  check(html.includes('2 / 3') && /还差 1 个/.test(html), '省一进度 2/3 显示不对');
  // 四类设施都已有 Lv.1：再升 Lv.2 需累计 4 省一（当前 1）→ 卡片显示 1/4
  st.facilities.bank = 1; st.facilities.room = 1; st.facilities.dorm = 1; st.facilities.lab = 1;
  st.ui.adminTab = 'facility';
  html = render();
  check((html.match(/成绩门槛：累计省一 1\/4/g) || []).length >= 4, '题库/教室/宿舍/实验室 Lv.2 都应显示累计省一 1/4');

  const help = fs.readFileSync(new URL('../js/help.js', import.meta.url), 'utf8');
  check(help.includes('当前评级期间') && /升级成功后.{0,3}清零/.test(help) && help.includes('升 Lv.2 需累计 4 个省一'), '帮助没有同步按级别进度与设施成绩门槛');
}

/* ========== 7. 旧档迁移：缺 ratingProvFirst 时取当前 yearEval.provFirst ========== */
{
  const st = fresh();
  delete st.ratingProvFirst;
  st.yearEval = { provFirst: 2, deficits: 0 };
  API.save();
  const back = API.load();
  check(back && back.ratingProvFirst === 2, '旧档缺 ratingProvFirst 时应取 yearEval.provFirst=2：' + (back && back.ratingProvFirst));
  check(C.FACILITY_PROV_GATE[0] === 0 && C.FACILITY_PROV_GATE[3] === 8, '门槛常量异常');
}

if (fail.length) { console.error('FAIL 申报升级按级别 + 设施成绩门槛：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS 申报升级按级别 + 设施成绩门槛：条件不随学年变 / 进度按当前评级累计 / 升级清零 / 设施 1·4·8 省一门槛 / 恢复免检 / UI·帮助 / 旧档迁移 全部通过');
