// 学校生态：生成 / 实力年度更新 / ace 毕业 / 拨款池 / 赛场 ace / 迁移
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function makeEnv() {
  const els = new Map();
  const el = () => ({ innerHTML: '', textContent: '', style: {} });
  const document = { getElementById(id) { if (!els.has(id)) els.set(id, el()); return els.get(id); }, addEventListener() {} , querySelector(){return null;}, body:{appendChild(){}} };
  const store = new Map();
  const sandbox = {
    document,
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    confirm: () => true, console
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'game.js' });
  return { sandbox, store };
}

const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };
const env = makeEnv();
const G = env.sandbox.window.PhysCoach;
const raw = G.reset.bind(G);
G.reset = (opts) => raw(Object.assign({ neutral: true }, opts || {}));

G.reset();
const st = G.getState();
check(st.schools && Array.isArray(st.schools.list), '开局应生成学校列表');
check(st.schools.list.length >= 6, '学校数量不足：' + (st.schools.list || []).length);
check(st.schools.list.every(x => x.name && x.strength > 0 && x.ace && x.ace.name), '学校缺少身份或 ace');
check(typeof st.playerStrength === 'number', '玩家实力未初始化');

/* 年度更新：实力变化、ace 升年级/毕业 */
{
  const sw = st.schools;
  const before = sw.list.map(x => x.strength);
  const grades = sw.list.map(x => x.ace.grade);
  G.updateSchoolsYearly();
  check(sw.list.some((x, i) => x.strength !== before[i]), '年度更新后学校实力没有变化');
  check(sw.list.some((x, i) => x.ace.grade !== grades[i] || x.ace.name !== sw.list[i].ace.name), 'ace 没有升年级');
  // 连续三次应出现毕业换代
  let graduated = false;
  const names = new Set(sw.list.map(x => x.ace.name));
  for (let i = 0; i < 3; i++) { st.week += 24; G.updateSchoolsYearly(); }
  sw.list.forEach(x => { if (!names.has(x.ace.name)) graduated = true; });
  check(graduated, '连续 3 年应有 ace 毕业换代');
}

/* 拨款：每月第1回合发放（8月第1回合=第5回合；7月第1回合除外） */
{
  G.reset();
  const s2 = G.getState();
  s2.money = 5000;
  for (let i = 0; i < 4; i++) G.advance();   // 到第 5 回合（8月第1回合）
  const moneyBefore = G.getState().money;
  G.advance();   // 结算第 5 回合：发8月拨款
  check(G.getState().funding.last > 0, '第 5 回合应有拨款');
  check(G.getState().money > moneyBefore, '拨款没有入账');
  check((G.getState().funding.parts || []).some(p => p.name === '县局'), '缺少县局拨款');
}

/* 赛场 ace：替换精英并带排名 */
{
  G.reset();
  const s3 = G.getState();
  s3.students.forEach(x => { x.xp = Object.fromEntries(G.constants.MODULES.map(m => [m, 1500])); x.grade = 1; });
  s3.week = 10;   // 市预赛后、省复赛前
  s3.money = 50000;
  s3.contests['1:city'] = { done: true, passedIds: s3.students.map(x => x.id), results: [] };
  G.advance();   // 结算第 10 周
  G.advance();   // 结算第 11 周（省复赛，9月第3回合）
  const lc = G.getState().lastContest;
  check(lc && lc.id === 'prov', '第 11 周应触发省复赛');
  check(Array.isArray(lc.aces) && lc.aces.length > 0, '省复赛没有 ace');
  check(lc.aces.every(a => a.rank >= 1 && a.score > 0 && a.school), 'ace 排名/分数异常');
}

/* 迁移：旧档缺 schools */
{
  const s4 = G.getState();
  delete s4.schools;
  delete s4.playerStrength;
  const API = env.sandbox.window.GameEngine.api;
  API.save();
  const back = API.load();
  check(back && back.schools && Array.isArray(back.schools.list), '读档后应补学校列表');
}

if (fail.length) {
  console.error('FAIL 学校生态：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 学校生态：生成 / 实力更新 / ace 换代 / 拨款 / 赛场 ace / 迁移 全部通过');
