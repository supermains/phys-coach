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
// 评估要有可见反馈：徽章 + 潜力状态
st.ui.tab = 'admin'; st.ui.adminTab = 'source';
env.sandbox.GameUI.render();
let cardHtml = env.sandbox.document.getElementById('app').innerHTML;
check(cardHtml.includes('已评估 1/2'), '评估后卡片应显示 1/2 进度');
check(cardHtml.includes('潜力：部分确认'), '评估后潜力应变为「部分确认」');
st.week += C.SCOUT.assessCooldown;
st.attention = C.ATTENTION.cap;
check(G.assessCandidate(c0.id) === true, '第二次评估应成功');
check(c0.scout === 2, '观测应到 2');
env.sandbox.GameUI.render();
cardHtml = env.sandbox.document.getElementById('app').innerHTML;
check(cardHtml.includes('已看清'), '第二次评估后应显示已看清');
check(cardHtml.includes('潜力：已确认'), '第二次评估后潜力应显示已确认');
st.week += C.SCOUT.assessCooldown;
st.attention = C.ATTENTION.cap;
check(G.assessCandidate(c0.id) === false, '候选人最多看到 2/2');

/* 勾选入学 */
st.recruitPending = true;
st.recruitPool = {};
G.buildRecruitPool();
const pool2 = G.buildRecruitPool();
const ids = (pool2[0] || []).filter(x => !x.contested).slice(0, 2).map(x => x.id);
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


/* 抢生源：未锁定会在确认时被对方签走；锁定后正常入学 */
{
  G.reset();
  const s5 = G.getState();
  s5.recruitPending = true;
  s5.money = 50000;
  s5.reputation = 999;
  s5.recruitPool = {};
  const pool3 = G.buildRecruitPool();
  const contested = Object.values(pool3).flat().find(x => x.contested);
  check(!!contested, '候选池里应有一名被抢的候选人');
  const rival = s5.schools.list.find(x => x.id === contested.contested.schoolId);
  const str0 = rival.strength;
  // 不锁定直接确认：被抢走
  const beforeLen = s5.students.length;
  check(G.recruitSelected([contested.id]) === false, '候选人都被抢走时应返回失败');
  check(s5.students.length === beforeLen, '被抢的候选人不应入学');
  check(rival.strength > str0, '对方签下候选人后实力应上升');

  // 锁定后可以正常入学
  G.reset();
  const s6 = G.getState();
  s6.recruitPending = true;
  s6.money = 50000;
  s6.reputation = 999;
  s6.recruitPool = {};
  const pool4 = G.buildRecruitPool();
  const c4 = Object.values(pool4).flat().find(x => x.contested);
  const money0 = s6.money;
  check(G.lockCandidate(c4.id) === true, '锁定应成功');
  check(s6.money === money0 - 3000, '锁定应扣 ¥3,000');
  check(c4.contested.locked === true, '锁定标记未生效');
  const n0 = s6.students.length;
  check(G.recruitSelected([c4.id]) === true, '锁定后应能入学');
  check(s6.students.length === n0 + 1, '锁定后候选人没有入学');
}


/* UI：未锁定的被抢候选人，「选」按钮应禁用 */
{
  G.reset();
  const s7 = G.getState();
  s7.recruitPending = true;
  s7.money = 50000;
  s7.reputation = 999;
  s7.recruitPool = {};
  s7.ui.tab = 'admin';
  const pool5 = G.buildRecruitPool();
  const c5 = Object.values(pool5).flat().find(x => x.contested);
  env.sandbox.GameUI.render();
  const html = env.sandbox.document.getElementById('app').innerHTML;
  check(html.includes('被 ') && html.includes('接触过'), '候选卡没有“被抢”标记');
  check(html.includes(`锁定 ¥3,000`), '缺少锁定按钮');
  // 选中前：该候选人没有可点的“选”按钮（禁用形态）
  check(!html.includes(`data-recpick="${c5.id}"`), '未锁定候选人仍露出可点的选按钮');
}


/* 招生季招进来的学生：入学记录应记为「当前周」，而不是永远第 1 周 */
{
  G.reset();
  const s8 = G.getState();
  s8.week = 30;
  s8.recruitPending = true;
  s8.money = 50000;
  s8.reputation = 999;
  s8.recruitPool = {};
  const p6 = G.buildRecruitPool();
  const cand = Object.values(p6).flat().find(x => !x.contested);
  G.recruitSelected([cand.id]);
  const stu = G.getState().students.find(x => x.id === cand.id);
  check(!!stu, '新生没有入学');
  const m = G.measureDisplay(stu.id, '力学');
  check(m.lastWeek === 30, `新生入学观测应记为第 30 周，实际 ${m.lastWeek}`);
  check(m.state !== 'none', '新生刚入学不应显示已过期：' + m.state);
}

if (fail.length) {
  console.error('FAIL 招生候选池：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 招生候选池：池/评估/勾选/名额上限/评估上限/抢生源 全部通过');
