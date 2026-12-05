// 全省名次常驻面板：初始化 / 随实力升降 / 毕业下跌 / 历史容量
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function makeEnv() {
  const els = new Map();
  const el = () => ({ innerHTML: '', textContent: '', style: {} });
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, el()); return els.get(id); },
    addEventListener() {}
  };
  const store = new Map();
  const sandbox = {
    document,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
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

const MODS = G.constants.MODULES;
const T = G.constants.TIERS;

/* ---------- 开局即有常驻名次 ---------- */
G.reset();
{
  const st = G.getState();
  check(st.standing && typeof st.standing.rank === 'number', '开局应有当前名次');
  check(st.standing.rank >= 1 && st.standing.rank <= st.standing.total, '名次应在 1~总校数之间');
  check(Array.isArray(st.standingHistory) && st.standingHistory.length === 1, '开局应有一条历史记录');
  const best = st.students.map(x => G.studentStandingOf(x.id, 'prelim')).sort((a, b) => a.rank - b.rank)[0];
  check(st.standing.name === best.name, `面板应取最强学生（期望 ${best.name}，实际 ${st.standing.name}）`);
  check(st.standing.rank === best.rank, '面板名次应等于最强学生的个体名次');
  check(st.students.some(x => x.name === st.standing.name), '面板上的名字应是在队学生');
}

/* ---------- 训练后：实力分上升、名次不下降 ---------- */
{
  const st = G.getState();
  st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 900])); });
  const before = st.standing.rank;
  G.updateStanding();
  check(st.standing.score > 0, '实力分应大于 0');
  check(st.standing.rank <= before, `变强之后名次不应变差（${before} → ${st.standing.rank}）`);
}

/* ---------- 毕业（学生离队）后：实力分下降、名次变差 ---------- */
{
  const st = G.getState();
  const keep = st.students[0];
  st.students = [keep];
  keep.xp = Object.fromEntries(MODS.map(m => [m, 100]));
  G.updateStanding();
  const weak = st.standing.rank;
  st.students = st.students.concat([]);
  st.standingHistory = st.standingHistory || [];
  // 加回一个强学生，再移除，验证排名随平均分回落
  const saved = JSON.parse(JSON.stringify(keep));
  keep.xp = Object.fromEntries(MODS.map(m => [m, 1500]));
  G.updateStanding();
  const strong = st.standing.rank;
  st.students = [saved];
  G.updateStanding();
  check(st.standing.rank >= strong, `强学生离队后名次应变差或持平（${strong} → ${st.standing.rank}）`);
  check(weak >= strong, '弱队名次应不优于强队');
}

/* ---------- 历史容量：最多保留 60 条 ---------- */
{
  const st = G.getState();
  st.week = 1;
  st.standingHistory = [];
  for (let i = 0; i < 80; i++) { st.week = i + 1; G.updateStanding(); }
  check(st.standingHistory.length === 60, `历史应封顶 60 条，实际 ${st.standingHistory.length}`);
  check(st.standingHistory[59].w === 80, `最后一条应是第 80 周，实际 ${st.standingHistory[59].w}`);
}

if (fail.length) {
  console.error('FAIL 全省名次：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 全省名次：初始化/提升/下跌/历史容量 全部通过');
