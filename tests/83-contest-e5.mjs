// 2024 第41届多省参考标定 + 经济补偿；卷面为理论综合大题（320）；省队 1.5%；奖金/40% 即发
import fs from 'node:fs';
import vm from 'node:vm';

const code = ['rng', 'data', 'help', 'events', 'engine', 'ui', 'main']
  .map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
};
const store = new Map();
const sb = {
  document,
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
  confirm: () => true, console, location: { search: '', hash: '' }, navigator: { userAgent: 'node' }, URLSearchParams
};
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach, API = sb.window.GameEngine.api, C = G.constants;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const MODS = ['力学', '电磁学', '热学', '光学', '近代物理'];
const strong = st => st.students.forEach(s => {
  s.joinWeek = 1; s.sick = false; s.leave = false; s.stress = 0;
  s.xp = Object.fromEntries(MODS.map(m => [m, 1250]));
  s.prof = Object.fromEntries(MODS.map(m => [m, 100]));
  s.styleProf = { est: 100, sym: 100, crit: 100, math: 100 };
});
function runProv(seed) {
  G.reset({ seed });
  const st = G.getState(); st.eventsEnabled = false;
  strong(st);
  st.week = 6; st.money = 50000; st.reputation = 40;
  st.contests['1:city'] = { done: true, passedIds: st.students.map(s => s.id) };
  API.runContest('prov');
  return { st, rec: st.lastContest };
}

/* ========== 1. 赛场字段（E5）与奖励补偿（+30%）已落到常量 ========== */
{
  const F = C.CONTEST_FIELDS, R = C.CONTEST_REWARD;
  check(F.prov.n === 1000 && F.prov.mean === 100 && F.prov.sd === 45, '400 省赛普通池应为 1000 人 / 100 / 45：' + JSON.stringify(F.prov));
  check(F.prov.elite.n === 200 && F.prov.elite.mean === 154 && F.prov.elite.sd === 30, '400 省赛精英池应为 200 人 / 154 / 30：' + JSON.stringify(F.prov.elite));
  check(F.prov.theory.n === 1000 && F.prov.theory.mean === 40 && F.prov.theory.sd === 40 && F.prov.theory.elite.mean === 118, '320 理论省赛池应为 40/40 + 118/46：' + JSON.stringify(F.prov.theory));
  check(F.prov.cuts[0][1] === 0.10 && F.prov.cuts[1][1] === 0.25, '省一/省二名额应保持 10% / 25%');
  check(Math.abs(F.prov.advance - 0.015) < 1e-9, '省队名额应为 1.5%：' + F.prov.advance);
  check(F.nation.n === 500 && F.nation.mean === 157 && F.nation.sd === 64 && !F.nation.elite, '全国 400 池应为单一分布 500人157/64（无双峰）：' + JSON.stringify(F.nation));
  check(F.nation.theory && F.nation.theory.n === 500 && F.nation.theory.mean === 126 && F.nation.theory.sd === 51 && !F.nation.theory.elite, '全国理论320池应为单一分布 500人126/51：' + JSON.stringify(F.nation.theory));
  check(F.nation.advance === 0.10 && F.nation.medal[0][1] === 0.30 && F.nation.medal[1][1] === 0.733, '全国金/银/集训队比例不应改变');
  check(C.EXAM_CALIBRATION && C.EXAM_CALIBRATION.year === 2024 && C.EXAM_CALIBRATION.edition === 41, '缺少 2024 第41届 EXAM_CALIBRATION');
  // 奖励 +30%（基础值，结算再 ×1.25）
  const want = { 一等: 4700, 二等: 2600, 金牌: 13000, 银牌: 6200, 铜牌: 2900, 集训队: 26000 };
  Object.entries(want).forEach(([k, v]) => check(R[k] === v, `奖金补偿 ${k} 应为 ${v}，实际 ${R[k]}`));
  const old = { 一等: 3600, 二等: 1700, 金牌: 10000, 银牌: 4800, 铜牌: 2200, 集训队: 20000 };
  const ratios = Object.keys(old).map(k => R[k] / old[k]);
  check(ratios.every(r => r >= 1.28 && r <= 1.56), '奖金应不低于旧版的 130%（省二单独提到约153%）：' + ratios.map(r => r.toFixed(2)).join('/'));
  check(Math.abs(R['二等'] - 1700 * 1.53) < 30, '省二奖励应提高到约 ¥2,600：' + R['二等']);
}

/* ========== 2. 正式比赛卷面：理论 5~8 道综合大题、每题总分 5 的倍数；整卷难度档位均衡 ========== */
{
  for (let seed = 1; seed <= 6; seed++) {
    const { rec } = runProv(seed);
    const qs = rec.results[0].qs.filter(q => !q.special);
    const n = qs.length;
    const nos = [...new Set(qs.map(q => q.parentNo))];
    const cnt = { C: 0, B: 0, A: 0 };
    qs.forEach(q => { cnt[q.tier] = (cnt[q.tier] || 0) + 1; });
    const vals = Object.values(cnt);
    check(nos.length >= 5 && nos.length <= 8, `理论大题数应 5~8：${nos.length}`);
    check(qs.reduce((a, q) => a + q.points, 0) === 320, '理论总分不是 320');
    nos.forEach(no => {
      const sum = qs.filter(q => q.parentNo === no).reduce((a, q) => a + q.points, 0);
      check(sum % 5 === 0 && sum > 0, `seed ${seed} 第${no}大题总分不是 5 的倍数：${sum}`);
    });
    check(Math.max(...vals) - Math.min(...vals) <= 1, `seed ${seed} 理论小问难度档位不均衡：${JSON.stringify(cnt)}`);
    check(cnt.C >= 2 && cnt.B >= 2 && cnt.A >= 2, `seed ${seed} 三种难度档位都应出现：${JSON.stringify(cnt)}`);
    check(qs.every(q => ['C', 'B', 'A'].includes(q.tier)), '省赛只应出现 C/B/A 难度档位');
  }
}

/* ========== 3. 省队名额收紧为 1.5%（1200 人 → 18 人）；切线落在 E5 目标附近；奖励按新值计算 ========== */
{
  let rewardChecked = false;
  for (let seed = 1; seed <= 6; seed++) {
    const { st, rec } = runProv(seed);
    check(rec.fieldSize === 1204, `省赛虚拟场应为 1200 + 4 名本校参赛 = 1204 人：${rec.fieldSize}`);
    const cutRank = Math.max(1, Math.round(rec.fieldSize * 0.015));
    check(cutRank === 18, '省队名额应为 18：' + cutRank);
    check((rec.qualifiedIds || []).length <= 18, '晋级省队人数不应超过 18：' + (rec.qualifiedIds || []).length);
    const lines = Object.fromEntries((rec.lines || []).map(l => [l.name, l.score]));
    check(['省一', '省二', '省队'].every(k => typeof lines[k] === 'number'), '缺少省赛切线：' + JSON.stringify(rec.lines));
    check(lines['省一'] >= 112 && lines['省一'] <= 128, `理论省一切线偏离 2024 参考目标（120）：${lines['省一']}`);
    check(lines['省二'] >= 75 && lines['省二'] <= 90, `理论省二切线偏离目标（82.5）：${lines['省二']}`);
    check(lines['省队'] >= 172 && lines['省队'] <= 188, `理论省队切线偏离 2024 参考目标（180）：${lines['省队']}`);
    check(lines['省一'] < lines['省二'] === false, '省一/省二切线顺序异常');
    check(lines['省队'] > lines['省一'], '省队切线应高于省一');
    // 奖励：结算 = round(Σ 奖项 × 新基础值 × 1.25)；即发 30% / 待发 70%
    const base = Object.entries(rec.awards || {}).reduce((n, [k, list]) => n + (C.CONTEST_REWARD[k] || 0) * list.length, 0);
    const expected = Math.round(base * 1.25);
    check(rec.reward === expected, `省赛奖金结算不对：${rec.reward}，应为 ${expected}（按新奖金基础值 ×1.25）`);
    if (rec.reward > 0) {
      rewardChecked = true;
      check(rec.bonus && rec.bonus.immediate === Math.round(rec.reward * 0.4), '奖金应 40% 即发：' + JSON.stringify(rec.bonus));
      check(rec.bonus.pool === rec.reward - rec.bonus.immediate, '待发奖金应为 60%');
    }
  }
  check(rewardChecked, '强学生样本里应至少有奖励可校验');
}

/* ========== 4. 帮助已同步 E5 + 补偿说明 ========== */
{
  const help = fs.readFileSync(new URL('../js/help.js', import.meta.url), 'utf8');
  check(help.includes('整卷均衡') && help.includes('1.5%') && help.includes('2024'), '帮助没有同步 2024 标定与难度说明');
}

if (fail.length) { console.error('FAIL 2024 参考标定 + 综合大题卷：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
  console.log('PASS 2024 参考标定 + 综合大题卷：省/国赛场字段、5~8 道大题、5 分倍数、切线、奖金与 40% 即发 全部通过');
