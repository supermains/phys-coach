// 隐藏属性侦察：评估成本/冷却/区间收窄/五档词/被动观测/存档迁移
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function makeEnv() {
  const els = new Map();
  const el = () => ({ innerHTML: '', textContent: '', style: {} });
  const document = { getElementById(id) { if (!els.has(id)) els.set(id, el()); return els.get(id); }, addEventListener() {} };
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
const C = G.constants;
const MODS = C.MODULES;

/* ---------- 评估：成本 / 观测 +1 / 冷却 ---------- */
G.reset();
{
  const st = G.getState();
  const stu = st.students[0];
  stu.ceil['力学'] = 'B';
  stu.scout = 0;
  stu.assessWeek = -999;
  st.attention = C.ATTENTION.cap;
  st.money = 5000;
  const att0 = st.attention, money0 = st.money;
  check(G.assessStudent(stu.id) === true, '评估应成功');
  check(st.attention === att0 - C.SCOUT.assessAttention, `应扣 ${C.SCOUT.assessAttention} 点注意力，实际 ${att0 - st.attention}`);
  check(st.money === money0 - C.SCOUT.assessMoney, '应扣评估费');
  check(stu.scout === 1, '观测次数应 +1');
  check(G.assessStudent(stu.id) === false, '冷却期内不能重复评估');

  st.week += C.SCOUT.assessCooldown;
  st.attention = C.ATTENTION.cap;
  st.money = 5000;
  check(G.assessStudent(stu.id) === true, '冷却结束后应能再评估');
  check(stu.scout === 2, '第二次评估后观测应为 2');
}

/* ---------- 区间随观测收窄 ---------- */
G.reset();
{
  const st = G.getState();
  const stu = st.students[0];
  stu.ceil['力学'] = 'B';
  stu.scout = 0;
  const wide = G.ceilingSetOf(stu.id, '力学');
  check(wide.includes('B'), '未知档区间应包含真值 B：' + wide.join('/'));
  check(wide.length === 3, '未知档应给 3 档：' + wide.join('/'));

  stu.scout = 1;
  const mid = G.ceilingSetOf(stu.id, '力学');
  check(mid.includes('B'), '初步档应包含真值');
  check(mid.length === 2, '初步档应给 2 档：' + mid.join('/'));

  stu.scout = C.SCOUT.obsConfirm;
  const exact = G.ceilingSetOf(stu.id, '力学');
  check(exact.length === 1 && exact[0] === 'B', '确认后应只给真值：' + exact.join('/'));
}

/* ---------- 学习能力五档词 ---------- */
G.reset();
{
  const st = G.getState();
  const stu = st.students[0];
  stu.apt['力学'] = 1.05;        // 中上
  stu.scout = 0;
  const wide = G.aptWordOf(stu.id, '力学');
  check(wide.includes('中上'), '未知档应包含真词：' + wide.join('/'));
  check(wide.length >= 2, '未知档应给至少 2 个词');
  stu.scout = C.SCOUT.obsConfirm;
  const exact = G.aptWordOf(stu.id, '力学');
  check(exact.length === 1 && exact[0] === '中上', '确认后应只给真词：' + exact.join('/'));
}

/* ---------- 被动观测：时间每 8 周、封顶 2 次 ---------- */
G.reset();
{
  const st = G.getState();
  st.students.forEach(s => { s.scout = 0; s.timeObs = 0; s.joinWeek = -40; s.sick = false; s.stress = 0; });
  st.recruitPending = false;
  st.contests = {};
  for (let i = 0; i < 8; i++) G.advance();
  const s0 = st.students[0];
  check((s0.timeObs || 0) === 1, `第 8 周应有 1 次时间观测，实际 ${s0.timeObs}`);
  check((s0.scout || 0) >= 1, '时间观测应累加 scout');
}

/* ---------- 存档迁移：旧档补 scout 字段 ---------- */
{
  const st = G.getState();
  delete st.students[0].scout;
  const API = env.sandbox.window.GameEngine.api;
  API.save();
  const back = API.load();
  check(back && typeof back.students[0].scout === 'number', '读档后应补 scout');
}

if (fail.length) {
  console.error('FAIL 隐藏属性侦察：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 隐藏属性侦察：评估/成本/冷却/区间收窄/五档词/被动观测/迁移 全部通过');
