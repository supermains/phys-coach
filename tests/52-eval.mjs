// 办学评估：主动申请升级 / 实力门槛 / 检查项 / 冷却 / 评级与同区间切换 / 迁移
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }, body: { appendChild() {} }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const fresh = () => { G.reset({ neutral: true }); return G.getState(); };

/* 初始评级 */
{
  const st = fresh();
  check(st.schoolRating === 2, '初始评级不是区重点(2)：' + st.schoolRating);
  check(G.rating().name === '区重点', '评级名称不对：' + G.rating().name);
}

/* 需求：区重点 → 市重点需要实力 60 */
{
  const st = fresh();
  const req = G.upgradeRequirements();
  check(req.next === 3 && req.rating.name === '市重点', '下一级不是市重点：' + JSON.stringify(req.rating));
  check(req.strengthNeed === 60, '实力门槛不是 60：' + req.strengthNeed);
}

/* 实力不足不能申请 */
{
  const st = fresh();
  st.playerStrength = 30;
  check(G.evaluate() === false, '实力不足时不应通过');
  check(st.schoolRating === 2, '实力不足却升了评级');
}

/* 检查项不满足 → 失败 + 冷却 12 周 */
{
  const st = fresh();
  st.playerStrength = 70;
  st.yearEval = { provFirst: 0, deficits: 0 };
  const before = st.upgradeCd;
  check(G.evaluate() === false, '检查项不足时不应通过');
  check(st.schoolRating === 2, '失败却升了评级');
  check(st.upgradeCd === st.week + 12, '失败冷却不是 12 周：' + st.upgradeCd + ' vs ' + (st.week + 12));
  // 冷却期内不能再次申请
  check(G.evaluate() === false, '冷却期内不应能再次申请');
}

/* 满足条件 → 通过，评级 +1 且同区间切到市级 */
{
  const st = fresh();
  st.playerStrength = 80;
  st.yearEval = { provFirst: 3, deficits: 0 };
  st.facilities.bank = 3; st.facilities.room = 3; st.facilities.dorm = 3;
  st.coachList = [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }];
  st.schoolClass = 3;
  check(st.schools.level === 'county', '开局不是区级');
  check(G.evaluate() === true, '条件满足时评估应通过');
  check(st.schoolRating === 3, '通过后评级应为市重点(3)：' + st.schoolRating);
  check(st.schools.level === 'city', '升市重点后同区间应切换到市级：' + st.schools.level);
  check(st.schools.list.length >= 6, '升格后学校列表异常');
}

/* 最高评级 */
{
  const st = fresh();
  st.schoolRating = 4;
  const req = G.upgradeRequirements();
  check(req.max === true, '最高评级应返回 max');
  check(G.evaluate() === false, '最高评级仍能申请');
}

/* 迁移：旧档 eduTrust → schoolRating */
{
  const st = fresh();
  delete st.schoolRating;
  st.eduTrust = 65;
  const API = sb.window.GameEngine.api;
  API.save();
  const back = API.load();
  check(back && back.schoolRating === 3, '旧档 eduTrust 没有迁移成 schoolRating：' + (back && back.schoolRating));
}

if (fail.length) {
  console.error('FAIL 办学评估：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 办学评估：实力门槛 / 检查项 / 冷却 / 升格切区 / 最高评级 / 迁移 全部通过');
