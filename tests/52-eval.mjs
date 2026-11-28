// 教育局年度评估：三项判定 / 信任增减 / 评级门槛 / 失败结局
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }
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
  check(st.eduTrust === 50, '初始信任不是 50：' + st.eduTrust);
  check(G.rating().name === '区重点', '初始评级不是区重点：' + G.rating().name);
}

/* 第 1 学年竞赛豁免：不要求省一，仍评估办学条件/财务 */
{
  const st = fresh();
  st.yearEval = { provFirst: 0, deficits: 0 };
  const ev = G.evaluate(1);
  check(ev.checks[0].exempt === true, '第 1 学年竞赛项没有豁免');
  check(ev.result === 'pass', '第 1 学年豁免省一后应为合格：' + ev.result);
  check(ev.trustAfter === 55, '合格信任应为 55：' + ev.trustAfter);
  check(st.yearEval.provFirst === 0 && st.yearEval.deficits === 0, '评估后年度计数没清零');
}

/* 第 2 学年起恢复省一要求；1 项达标 → 警示，信任 -10 */
{
  const st = fresh();
  st.yearEval = { provFirst: 0, deficits: 0 };
  const ev = G.evaluate(2);
  check(ev.result === 'warn', '第 2 学年 1 项达标应为警示：' + ev.result);
  check(ev.trustAfter === 40, '警示信任应为 40：' + ev.trustAfter);
  check(ev.checks[0].exempt !== true, '第 2 学年不应再豁免省一');
}

/* 3 项达标 → 优秀，发奖金与评级拨款 */
{
  const st = fresh();
  st.yearEval = { provFirst: 4, deficits: 0 };
  st.facilities.bank = 3; st.facilities.room = 3; st.facilities.dorm = 3;
  st.coachList = [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }];
  st.schoolClass = 2;
  const money = st.money;
  const ev = G.evaluate(3);
  check(ev.result === 'excellent', '3 项达标应为优秀：' + ev.result);
  check(ev.trustAfter === 65, '优秀信任应为 65：' + ev.trustAfter);
  check(ev.rating === '市重点', '65 信任应升到市重点：' + ev.rating);
  check(st.money - money === 8000 + 6000, '奖金+拨款金额不对：' + (st.money - money));
}

/* 评级门槛：省重点 / 全国 */
{
  const st = fresh();
  st.scout = [8, 4, 4, 0]; st.money = 1e9; st.reputation = 9999; st.fame = 999;
  st.eduTrust = 50;
  G.scout(2);
  check(st.scout[2] === 4, '区重点不该能买省级：' + st.scout[2]);
  st.eduTrust = 60;
  G.scout(2);
  check(st.scout[2] === 5, '市重点应能买省级：' + st.scout[2]);
  st.eduTrust = 79;
  G.scout(3);
  check(st.scout[3] === 0, '市重点不该能买全国：' + st.scout[3]);
  st.eduTrust = 80;
  G.scout(3);
  check(st.scout[3] === 1, '省示范应能买全国：' + st.scout[3]);
}

/* 信任归零 → 直接结局 */
{
  const st = fresh();
  st.eduTrust = 5;
  st.yearEval = { provFirst: 0, deficits: 3 };
  const ev = G.evaluate(3);
  check(ev.result === 'fail', '全不达标应为不合格：' + ev.result);
  check(st.eduTrust === 0, '不合格后信任应为 0：' + st.eduTrust);
  check(!!st.ended, '信任归零应触发结局');
}

if (fail.length) { console.log('FAIL:'); fail.forEach(f => console.log(' - ' + f)); process.exit(1); }
console.log('PASS: 教育局评估（三项判定 / 信任 / 评级门槛 / 结局）');
