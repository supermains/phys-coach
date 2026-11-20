// 招生签约：候选池 / 星级 / 早熟加成 / 县级免溢价 / 签约扣费 / 自动签满
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const KEY = 'phys-coach-sim-v1';
const store = new Map();
function boot() {
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
    addEventListener() {},
    querySelector() { return null; }
  };
  const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
  sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
  return { G: sb.window.PhysCoach, els, sb };
}
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

/* 候选池：档位、星级、价格 */
{
  const { G } = boot();
  G.reset();
  const st = G.getState();
  st.week = 24; st.capacity = 12; st.money = 50000; st.reputation = 999;
  st.scout = [6, 4, 0, 0];
  G.advance();
  const s2 = G.getState();
  check(s2.recruitPending, '第 25 回合没有进入招生季');
  check(Array.isArray(s2.recruitPool) && s2.recruitPool.length > 0, '没有生成候选池');
  check(s2.recruitPool.length <= G.constants.RECRUIT_POOL_CAP, '候选池超过上限');
  check(s2.recruitPool.some(c => c.tierIndex === 0), '候选池没有县级');
  check(s2.recruitPool.some(c => c.tierIndex === 1), '候选池没有市级');
  check(s2.recruitPool.every(c => c.stars >= 1 && c.stars <= 5), '星级越界');
  check(s2.recruitPool.filter(c => c.tierIndex === 0).every(c => c.signCost === 0), '县级收了溢价');
  check(s2.recruitPool.filter(c => c.tierIndex > 0).every(c => c.signCost === SOURCE_BASE(G, c.tierIndex) + G.constants.RECRUIT_PREMIUM[c.stars]), '市/省/全国溢价不对');
}

/* 星级：早熟生平均高约 1 星 */
{
  const { G } = boot();
  const mk = curve => ({
    curve,
    apt: Object.fromEntries(G.constants.MODULES.map(m => [m, 1.0])),
    ceil: Object.fromEntries(G.constants.MODULES.map(m => [m, 'A'])),
    xp: Object.fromEntries(G.constants.MODULES.map(m => [m, 600]))
  });
  let n = 0, e = 0;
  for (let i = 0; i < 200; i++) {
    n += G.constants.scoutStars(mk('normal'));
    e += G.constants.scoutStars(mk('early'));
  }
  check(e / 200 >= n / 200 + 0.6, `早熟生星级加成不足：普通 ${(n / 200).toFixed(2)} / 早熟 ${(e / 200).toFixed(2)}`);
}

/* 签约：县级免费；市级按溢价扣费；占名额 */
{
  const { G } = boot();
  G.reset();
  const st = G.getState();
  st.week = 24; st.capacity = 12; st.money = 50000; st.reputation = 999; st.scout = [6, 4, 0, 0];
  G.advance();
  const pool = G.getState().recruitPool;
  const county = pool.find(c => c.tierIndex === 0 && !c.signed);
  const city = pool.find(c => c.tierIndex === 1 && !c.signed);
  check(county && city, '候选池缺少县级或市级');
  const before = G.getState().students.length;
  const money0 = G.getState().money;
  check(G.signRecruit(county.id) === true, '县级签约失败');
  check(G.getState().students.length === before + 1, '签约后学生数没增加');
  check(G.getState().money === money0, '县级签约扣钱了：' + (money0 - G.getState().money));
  check(G.getState().recruitPool.find(c => c.id === county.id).signed === true, '候选没有标记已签约');

  const money1 = G.getState().money;
  check(G.signRecruit(city.id) === true, '市级签约失败');
  check(G.getState().money === money1 - city.signCost, '市级签约扣费不对');
}

/* 自动签满：清空池子、离开招生季 */
{
  const { G } = boot();
  G.reset();
  const st = G.getState();
  st.week = 24; st.capacity = 12; st.money = 50000; st.reputation = 999;
  G.advance();
  const before = G.getState().students.length;
  G.autoRecruit();
  const s2 = G.getState();
  check(s2.recruitPending === false, '自动签满后仍在招生季');
  check(s2.recruitPool.length === 0, '自动签满后候选池没清空');
  check(s2.students.length >= before, '自动签满后学生数异常');
  check(s2.students.length - before <= 6, '自动签约超过县级名额：' + (s2.students.length - before));
}

/* 候选池存档 */
{
  const { G } = boot();
  G.reset();
  const st = G.getState();
  st.week = 24; st.capacity = 12; st.money = 50000; st.reputation = 999;
  G.advance();
  const n = G.getState().recruitPool.length;
  const { G: G2 } = boot();
  check(G2.getState().recruitPending === true, '读档后不在招生季');
  check(G2.getState().recruitPool.length === n, '读档后候选池丢失：' + G2.getState().recruitPool.length + '/' + n);
}

function SOURCE_BASE(G, ti) { return G.constants.SOURCE_TIERS[ti].recruitCost; }

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 招生签约（候选池 / 星级与早熟 / 县级免溢价 / 签约扣费 / 自动签满 / 存档）');
