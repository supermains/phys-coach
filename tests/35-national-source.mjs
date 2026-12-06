// 全国级生源：省级 4 档解锁 + 名声门槛 + 每档 ¥25000 / 60 关系点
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
const setup = (opts) => {
  G.reset({ neutral: true }); G.getState().schoolRating = 4;
  const st = G.getState();
  st.fame = opts.fame ?? 999;
  st.money = opts.money ?? 1e6;
  st.reputation = opts.rep ?? 999;
  st.scout = opts.scout ?? [8, 4, 4, 0];   // 县满档、市 4 档、省 4 档 → 全国已解锁
  st.ui.tab = 'admin';
  return st;
};

/* 数据表本身：必须有真实价格，不能是 undefined */
{
  check(C.SOURCE_TIERS[3].stepCost === 25000, '全国每档费用不是 25000：' + C.SOURCE_TIERS[3].stepCost);
  check(C.SOURCE_TIERS[3].stepRep === 60, '全国每档关系点不是 60：' + C.SOURCE_TIERS[3].stepRep);
}

/* 省级不足 4 档：不能买 */
{
  const st = setup({ scout: [8, 4, 3, 0] });
  const money = st.money, rep = st.reputation;
  G.scout(3);
  const a = G.getState();
  check(a.scout[3] === 0, '省级 3 档却买到了全国');
  check(a.money === money && a.reputation === rep, '未解锁却扣了资源');
}

/* 名声不足：不能买 */
{
  const st = setup({ fame: 100 });
  const money = st.money;
  G.scout(3);
  const a = G.getState();
  check(a.scout[3] === 0, '名声不足却买到了全国');
  check(a.money === money, '名声不足却扣了钱');
}

/* 正常购买：扣 ¥25000 + 60 关系点 */
{
  const st = setup({ money: 25000, rep: 60 });
  G.scout(3);
  const a = G.getState();
  check(a.scout[3] === 1, '正常购买没涨档：' + a.scout[3]);
  check(a.money === 0, '扣钱不对：' + a.money);
  check(a.reputation === 0, '扣关系点不对：' + a.reputation);
}

/* 连续买两档：额度可继续加，不封顶 */
{
  const st = setup({ money: 60000, rep: 200 });
  G.scout(3);
  G.scout(3);
  const a = G.getState();
  check(a.scout[3] === 2, '连续购买档位不对：' + a.scout[3]);
  check(a.money === 10000, '连续购买扣钱不对：' + a.money);
  check(a.reputation === 80, '连续购买扣关系点不对：' + a.reputation);
}

/* 行政楼界面不再出现 ¥undefined */
{
  const st = setup({});
  G.scout(3);
  const html = els.get('app').innerHTML;
  check(!html.includes('undefined'), '界面上仍有 undefined');
  check(html.includes('¥25000'), '界面上没有全国级的 ¥25000 价格');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 全国级生源（省级 4 档解锁 / 名声门槛 / ¥25000+60 关系点 / 可连续加档）');
