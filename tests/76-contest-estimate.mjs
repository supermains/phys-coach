// 赛场预估：按比赛赛场分布 + 观测估计给出分数/名次区间
import fs from 'node:fs';
import vm from 'node:vm';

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
  return { sandbox, els };
}

const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };
const env = makeEnv();
const G = env.sandbox.window.PhysCoach;
const C = G.constants;

G.reset({ neutral: true });
const st = G.getState();
st.week = 5;
const s = st.students[0];
const setEst = (est, recent) => C.MODULES.forEach(m => {
  s.measure[m] = { obs: [{ w: st.week - (recent ? 0 : 9), k: 1, daily: false }], est, peak: est, bad: 0 };
});

/* 1. 强度越高，预计名次越好（区间上界更小） */
const results = [0.55, 0.65, 0.75, 0.85, 0.95].map(est => {
  setEst(est, true);
  return { est, prov: G.contestEstimate(s.id, 'prov'), nation: G.contestEstimate(s.id, 'nation'), city: G.contestEstimate(s.id, 'city') };
});
for (let i = 1; i < results.length; i++) {
  check(results[i].prov.rankHi <= results[i - 1].prov.rankHi, `prov 名次应随估计提升：${results[i].est}`);
  check(results[i].nation.rankHi <= results[i - 1].nation.rankHi, `nation 名次应随估计提升：${results[i].est}`);
}
for (const r of results) {
  check(r.prov.rankLo >= 1 && r.prov.rankHi >= r.prov.rankLo, 'prov 名次区间无效：' + JSON.stringify(r.prov));
  check(r.prov.lo <= r.prov.score && r.prov.score <= r.prov.hi, 'prov 分数区间应包含估计分');
  check(['精确', '大概', '粗估', '印象'].includes(r.prov.conf), '置信标签不对：' + r.prov.conf);
}

/* 2. 观测过期（印象）→ 区间更宽；近考（大概）→ 区间更窄 */
setEst(0.85, false);
const stale = G.contestEstimate(s.id, 'prov');
setEst(0.85, true);
const fresh = G.contestEstimate(s.id, 'prov');
check(stale.hi - stale.lo > fresh.hi - fresh.lo, '印象区间应比近期考试更宽');

/* 3. 市预赛：给出分数区间与达标概率 */
setEst(0.85, true);
const city = G.contestEstimate(s.id, 'city');
check(city.kind === 'city' && city.pass >= 0 && city.pass <= 1, 'city 达标率无效：' + JSON.stringify(city));
check(city.pass > 0.5, '高估计分应大概率达标：' + city.pass);
setEst(0.15, true);
check(G.contestEstimate(s.id, 'city').pass < 0.5, '低估计分不应大概率达标');

/* 4. 赛季赛事卡显示区间（省复赛需要市预赛晋级名单） */
{
  G.reset({ neutral: true });
  const s2 = G.getState();
  s2.week = 5;
  const stu = s2.students[0];
  C.MODULES.forEach(m => { stu.measure[m] = { obs: [{ w: 5, k: 1, daily: false }], est: 0.85, peak: 0.85, bad: 0 }; });
  s2.contests = { '1:city': { done: true, passedIds: [stu.id] } };
  s2.ui.tab = 'coach';
  env.sandbox.GameUI.render();
  const html = env.els.get('app').innerHTML;
  check(/预计 第 \d+~\d+ 名/.test(html), '赛季赛事卡应显示预计名次区间');
  check(html.includes('省复赛'), '赛季赛事卡应包含省复赛格')
}

if (fail.length) {
  console.error('FAIL 赛场预估：');
  fail.forEach(f => console.error(' - ' + f));
  process.exit(1);
}
console.log('PASS 赛场预估：名次随估计提升 / 区间有效 / 置信度影响宽度 / 市预赛达标率 / 卡片展示');
