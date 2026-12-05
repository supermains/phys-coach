// 招生候选池：池大小 / 初步评估 / 勾选入学 / 超额拒绝 / 候选人评估上限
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

G.reset();
const st = G.getState();
st.recruitPending = true;
st.money = 50000;
st.reputation = 999;
st.attention = C.ATTENTION.cap;
st.recruitPool = {};

const pool = G.buildRecruitPool();
const tier0 = pool[0] || [];
check(tier0.length >= 5, `县级候选池应至少 5 人，实际 ${tier0.length}`);
const c0 = tier0[0];
check(c0 && c0.measure, '候选人应带有 measure');
const m = G.measureDisplay(c0.id, C.MODULES[0]);
check(m.state === 'rough', `候选人应是「粗估」，实际 ${m.state}`);

/* 候选人评估：上限 2/2 */
const a0 = st.attention;
check(G.assessCandidate(c0.id) === true, '候选人评估应成功');
check(st.attention === a0 - C.SCOUT.assessAttention, '应扣注意力');
check(c0.scout === 1, '观测应 +1');
st.week += C.SCOUT.assessCooldown;
st.attention = C.ATTENTION.cap;
check(G.assessCandidate(c0.id) === true, '第二次评估应成功');
check(c0.scout === 2, '观测应到 2');
st.week += C.SCOUT.assessCooldown;
st.attention = C.ATTENTION.cap;
check(G.assessCandidate(c0.id) === false, '候选人最多看到 2/2');

/* 勾选入学 */
st.recruitPending = true;
st.recruitPool = {};
G.buildRecruitPool();
const pool2 = G.buildRecruitPool();
const ids = (pool2[0] || []).slice(0, 2).map(x => x.id);
const before = st.students.length;
check(G.recruitSelected(ids) === true, '勾选入学应成功');
check(st.students.length === before + 2, `应入学 2 人，实际 ${st.students.length - before}`);
check(st.recruitPending === false, '招生应结束');
check(Object.keys(st.recruitPool || {}).length === 0, '候选池应清空');
check(st.students.slice(-2).every(x => x.joinWeek === st.week), '新生 joinWeek 应为当周');

/* 超额选择：同一档位选超过名额应失败 */
G.reset();
{
  const s2 = G.getState();
  s2.recruitPending = true;
  s2.money = 999999;
  s2.reputation = 999;
  s2.recruitPool = {};
  const p2 = G.buildRecruitPool();
  const list = (p2[0] || []).map(x => x.id);
  const tooMany = list.slice(0, 20);
  check(G.recruitSelected(tooMany) === false, '超过名额不应入学');
}

if (fail.length) {
  console.error('FAIL 招生候选池：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 招生候选池：池/初步评估/勾选/名额上限/评估上限 全部通过');
