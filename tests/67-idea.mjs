// 创意讨论：触发/冷却/上限/成功率区间/成功顿悟/失败代价/放弃/加成分层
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
const setRandom = v => vm.runInContext('Math.random = () => ' + v, env.sandbox);

function prep(st) {
  st.students.forEach(s => { s.joinWeek = -40; s.sick = false; s.leave = false; s.stress = 10; });
  st.week = 18;                    // 3 月下半月：非邀请赛周
  st.groups.forEach(g => { g.ideaCooldown = -999; });
  st.trainedThisWeek = {};
  st.trainedThisWeek[st.groups[0].id] = true;
  st.pendingIdea = null;
  st.ideaCount = {};
}

/* ---------- 触发 + 成功率区间 ---------- */
G.reset();
setRandom(0.001);   // 必定触发
{
  const st = G.getState();
  prep(st);
  const p = G.maybeTriggerIdea();
  check(p && p.module && p.style, '应生成待处理创意');
  check(p.chance >= C.IDEA.minChance && p.chance <= C.IDEA.maxChance, `成功率应夹在区间内，实际 ${p.chance}`);
  check(st.pendingIdea === p, 'pendingIdea 应写入状态');
  check(st.groups[0].ideaCooldown === 18, '应写入组冷却');

  // 冷却内不再触发
  st.trainedThisWeek[st.groups[0].id] = true;
  check(G.maybeTriggerIdea() === null, '冷却期内不应再次触发');

  // 待处理时不叠加
  st.groups[0].ideaCooldown = -999;
  st.trainedThisWeek[st.groups[0].id] = true;
  check(G.maybeTriggerIdea() === null, '已有待处理创意时不应触发新的');
}

/* ---------- 回归：真实「知识课」应写入训练标记并触发创意（旧 bug：只认 knowledge / camp） ---------- */
G.reset();
setRandom(0.001);
{
  const st = G.getState();
  prep(st);
  st.trainedThisWeek = {};          // 不手工塞标记，靠真实行动
  st.pendingIdea = null; st.ideaCount = {};
  st.groups.forEach(g => { g.ideaCooldown = -999; });
  const gid = st.groups[0].id, sid = st.students[0].id;
  G.switchGroup(gid);
  check(G.act('class', '力学', sid) === true, '知识课执行失败');
  check(st.trainedThisWeek && st.trainedThisWeek[gid] === true, '知识课没有写入 trainedThisWeek（触发标记丢失）');
  const p = G.maybeTriggerIdea();
  check(p && p.module && p.style, '知识课后应能触发创意讨论');
  check(st.pendingIdea === p, '知识课触发的创意没有写入 pendingIdea');

  // 复习/习题课不应触发（仍只认知识课与外培）
  st.pendingIdea = null; st.ideaCount = {}; st.trainedThisWeek = {};
  st.groups.forEach(g => { g.ideaCooldown = -999; });
  G.act('self', '力学');
  check(G.maybeTriggerIdea() === null, '复习不应触发创意讨论');
}

/* ---------- 成功：顿悟 + 熟练/关系点 ---------- */
G.reset();
setRandom(0.001);
{
  const st = G.getState();
  prep(st);
  const p = G.maybeTriggerIdea();
  st.stamina = C.MAX_STAMINA;
  const prof0 = st.students[0].prof[p.module];
  const rep0 = st.reputation;
  const ok = G.resolveIdea('accept');
  check(ok === true, '讨论应成功执行');
  check(st.stamina === C.MAX_STAMINA - C.IDEA.cost, `讨论后体力应只扣 ${C.IDEA.cost} 点，实际 ${st.stamina}`);
  const key = p.style + '|' + p.module;
  check(st.epiphany && st.epiphany[key], '成功应写入顿悟标记');
  check(G.affinityBonusOf(p.style, p.module) === C.EPIPHANY_BONUS, '顿悟后加成应为 5%');
  check(st.students.some(s => s.prof[p.module] > prof0), '成功应提升该模块熟练');
  check(st.reputation > rep0, '成功应给关系点');
  check(st.pendingIdea === null, '处理后应清空 pendingIdea');
}

/* ---------- 失败：熟练下降 + 压力上升 ---------- */
G.reset();
setRandom(0.001);
{
  const st = G.getState();
  prep(st);
  const p = G.maybeTriggerIdea();
  st.stamina = C.MAX_STAMINA;
  const stu = st.students[0];
  stu.prof[p.module] = 50;
  stu.stress = 10;
  setRandom(0.999);   // 必定失败
  G.resolveIdea('accept');
  check(stu.prof[p.module] < 50, '失败应扣熟练');
  check(stu.stress > 10, '失败应涨压力');
  check(!st.epiphany || !st.epiphany[p.style + '|' + p.module], '失败不应解锁顿悟');
}

/* ---------- 放弃 ---------- */
G.reset();
setRandom(0.001);
{
  const st = G.getState();
  prep(st);
  G.maybeTriggerIdea();
  check(G.resolveIdea('decline') === true, '放弃应成功');
  check(st.pendingIdea === null, '放弃后应清空 pendingIdea');
}

/* ---------- 加成分层 ---------- */
{
  const st = G.getState();
  st.epiphany = {};
  st.affinityPractice = {};
  check(G.affinityBonusOf('sym', 'em') === 0, '未确认组合加成为 0');
  st.affinityPractice['sym|em'] = 3;
  check(G.affinityBonusOf('sym', 'em') === C.AFFINITY_EXAM_BONUS, '普通确认加成为 1.5%');
  st.epiphany['sym|em'] = true;
  check(G.affinityBonusOf('sym', 'em') === C.EPIPHANY_BONUS, '顿悟加成为 5%');
}

if (fail.length) {
  console.error('FAIL 创意讨论：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 创意讨论：触发/冷却/上限/成功率/顿悟/失败/放弃/加成分层 全部通过');
