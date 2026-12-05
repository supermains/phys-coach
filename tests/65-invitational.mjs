// 季度邀请赛：时间点 / 资格 / 消耗全部体力 / 奖励 / 只有一次 / 月度成长评审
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
const MODS = G.constants.MODULES;

/* ---------- 时间点 ---------- */
G.reset();
check(G.invitationAt(4) && G.invitationAt(4).id === 'gold', '8 月下半月应是金牌联盟');
check(G.invitationAt(14) && G.invitationAt(14).id === 'qihui', '1 月下半月应是启慧邀请赛');
check(G.invitationAt(20) && G.invitationAt(20).id === 'panzhu', '4 月下半月应是泛珠联赛');
check(G.invitationAt(5) === null, '9 月上半月不应有邀请赛');
check(G.invitationAt(6) === null, '比赛周之外不应有邀请赛');

/* ---------- 金牌联盟资格门 ---------- */
{
  G.reset();
  const st = G.getState();
  st.week = 4;
  const info = G.invitationInfo();
  check(info && info.inv.id === 'gold', '第 4 周应看到金牌联盟');
  check(info.list.length >= 1 && info.list.length <= 2, `资格门生效时最多放行队内前 2，实际 ${info.list.length}`);
}

/* ---------- 参赛：消耗全部体力 + 奖励 + 熟练 ---------- */
{
  G.reset();
  const st = G.getState();
  st.week = 4;
  st.students.forEach(s => {
    s.joinWeek = -40; s.sick = false; s.leave = false; s.stress = 0;
    s.xp = Object.fromEntries(MODS.map(m => [m, 1500]));
    s.prof = Object.fromEntries(MODS.map(m => [m, 50]));
  });
  st.stamina = G.constants.MAX_STAMINA;
  const money0 = st.money, rep0 = st.reputation, fame0 = st.fame;
  const prof0 = MODS.map(m => st.students[0].prof[m]);
  const ok = G.runInvitational('gold');
  check(ok === true, '参赛应成功');
  check(st.stamina === 0, `参赛后体力应清空，实际 ${st.stamina}`);
  check(st.money > money0, '应获得奖金');
  check(st.reputation >= rep0, '应获得关系点');
  check(st.fame >= fame0, '应获得名声');
  const profUp = MODS.some(m => st.students[0].prof[m] > 50);
  check(profUp, '应随机抬升一个模块的熟练');
  check(st.lastInvite && st.lastInvite.id === 'gold', '应记录 lastInvite');
  check(st.inviteDone === 4, '应记录本周已参赛');

  const again = G.runInvitational('gold');
  check(again === false, '同一周不能参赛两次');
}

/* ---------- 体力不满不能参赛 ---------- */
{
  G.reset();
  const st = G.getState();
  st.week = 4;
  st.students.forEach(s => { s.joinWeek = -40; s.sick = false; s.leave = false; s.stress = 0; });
  st.stamina = 1;
  check(G.runInvitational('gold') === false, '体力不满时不能参赛');
}

/* ---------- 月度成长评审 ---------- */
{
  G.reset();
  const st = G.getState();
  st.students.forEach(s => { s.joinWeek = -40; s.sick = false; s.leave = false; s.stress = 0; });
  G.runMonthlyReview();                    // 建立基线
  const repBefore = st.reputation;
  st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 1200])); });
  G.runMonthlyReview();
  check(st.reputation > repBefore, `成长评审应发关系点，实际 +${st.reputation - repBefore}`);
  check(st.log.some(l => l.text.includes('月度评审')), '日志应有月度评审记录');
}

if (fail.length) {
  console.error('FAIL 邀请赛/成长评审：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 邀请赛/成长评审：时间点/资格/消耗/奖励/熟练/一次/评审 全部通过');
