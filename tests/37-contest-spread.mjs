// 赛场分布护栏（E6.5 标定）：实测 sd 必须等于标称值；省/全国切线钉在 E6.5 的目标分数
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

/* 2) 切线：E6.5 标定（省赛普通 78/21、精英 222/26、省队 1.5%；全国 208/28） */
function cutAvgs(mk, ps, runs) {
  const acc = ps.map(() => []);
  for (let r = 0; r < runs; r++) {
    const f = mk().sort((a, b) => b - a);
    ps.forEach((p, i) => acc[i].push(f[Math.max(0, Math.floor(f.length * p) - 1)]));
  }
  return acc.map(avg);
}
{
  const mkProv = () => virtual(F.prov.n, F.prov.mean, F.prov.sd)
    .concat(virtual(F.prov.elite.n, F.prov.elite.mean, F.prov.elite.sd));
  const [c10, c25, c2p5] = cutAvgs(mkProv, [0.10, 0.25, F.prov.advance], 400);
  check(Math.abs(c10 - 215.4) < 4, `省一切线漂了：${c10.toFixed(1)}（目标 215.4）`);
  check(Math.abs(c25 - 105.5) < 4, `省二切线漂了：${c25.toFixed(1)}（目标 105.5）`);
  check(Math.abs(c2p5 - 257.9) < 4.5, `省队切线漂了：${c2p5.toFixed(1)}（目标 257.9）`);

  const mkNat = () => virtual(F.nation.n, F.nation.mean, F.nation.sd);
  const [gold, silver, team] = cutAvgs(mkNat, [0.30, 0.733, F.nation.advance], 400);
  check(Math.abs(gold - 223.3) < 4, `金牌切线漂了：${gold.toFixed(1)}（目标 223.3）`);
  check(Math.abs(silver - 190.2) < 4, `银牌切线漂了：${silver.toFixed(1)}（目标 190.2）`);
  check(Math.abs(team - 244.7) < 5, `集训队切线漂了：${team.toFixed(1)}（目标 244.7）`);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 赛场分布（sd 标定 / 省与全国切线护栏）');
