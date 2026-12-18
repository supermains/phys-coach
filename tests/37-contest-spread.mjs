// 赛场分布护栏（2024 第41届多省参考线）：实测 sd 必须等于标称值；理论/400 分制切线钉在参考目标
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {},
  querySelector() { return null; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const C = G.constants;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const sdOf = a => { const m = avg(a); return Math.sqrt(avg(a.map(x => (x - m) ** 2))); };
const virtual = sb.virtualScores;
const F = C.CONTEST_FIELDS;

/* 1) 标定：实测 sd ≈ 标称 sd */
{
  check(typeof C.FIELD_BELL_SCALE === 'number', 'FIELD_BELL_SCALE 没有导出');
  for (const [mean, sd] of [[120, 18], [150, 26], [150, 30]]) {
    const got = sdOf(virtual(20000, mean, sd));
    check(Math.abs(got - sd) / sd < 0.06, `名义 sd ${sd} 实测 ${got.toFixed(2)}，偏差超过 6%`);
  }
}

/* 2) 切线：2024 第41届参考线（400 分制含实验 / 320 分制理论-only） */
function cutAvgs(mk, ps, runs) {
  const acc = ps.map(() => []);
  for (let r = 0; r < runs; r++) {
    const f = mk().sort((a, b) => b - a);
    ps.forEach((p, i) => acc[i].push(f[Math.max(0, Math.floor(f.length * p) - 1)]));
  }
  return acc.map(avg);
}
{
  // 复赛：实验解锁后 400 分制（普通1000人 100/45 + 精英200人 154/30）
  const mkProv = () => virtual(F.prov.n, F.prov.mean, F.prov.sd, 400)
    .concat(virtual(F.prov.elite.n, F.prov.elite.mean, F.prov.elite.sd, 400));
  const [c10, c25, c1p5] = cutAvgs(mkProv, [0.10, 0.25, F.prov.advance], 400);
  check(Math.abs(c10 - 170) < 4, `省一切线漂了：${c10.toFixed(1)}（目标 170）`);
  check(Math.abs(c25 - 143) < 4, `省二切线漂了：${c25.toFixed(1)}（目标 143）`);
  check(Math.abs(c1p5 - 205) < 4.5, `省队切线漂了：${c1p5.toFixed(1)}（目标 205）`);

  // 复赛：实验解锁前 320 分制（普通1000人 40/40 + 精英200人 118/46）
  const T = F.prov.theory;
  const mkTheory = () => virtual(T.n, T.mean, T.sd, 320)
    .concat(virtual(T.elite.n, T.elite.mean, T.elite.sd, 320));
  const [t10, t25, t1p5] = cutAvgs(mkTheory, [0.10, 0.25, F.prov.advance], 400);
  check(Math.abs(t10 - 120) < 4, `理论省一切线漂了：${t10.toFixed(1)}（目标 120）`);
  check(Math.abs(t25 - 82.5) < 4, `理论省二切线漂了：${t25.toFixed(1)}（目标 82.5）`);
  check(Math.abs(t1p5 - 180) < 4.5, `理论省队切线漂了：${t1p5.toFixed(1)}（目标 180）`);

  // 国赛：400 分制，单一连续分布（500 人 157/64；不再双峰）；三线近似 2024 参考
  const mkNat = () => virtual(F.nation.n, F.nation.mean, F.nation.sd, 400);
  const [gold, silver, team] = cutAvgs(mkNat, [0.30, 0.733, F.nation.advance], 400);
  check(!F.nation.elite, '全国决赛池不应再使用精英/双峰子群体');
  check(Math.abs(gold - 190.6) < 5, `金牌切线漂了：${gold.toFixed(1)}（单峰标定目标约190.6，2024参考183.5）`);
  check(Math.abs(silver - 117.2) < 5, `银牌切线漂了：${silver.toFixed(1)}（目标约117.2，2024参考119）`);
  check(Math.abs(team - 239.0) < 6, `集训队切线漂了：${team.toFixed(1)}（目标约239，2024参考242）`);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 赛场分布（sd 标定 / 2024 参考线：理论320、全能400 切线护栏 / 全国单峰）');
