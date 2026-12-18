// 生源档位：县开局 6 档；每级档位不设上限（不再被 99 截断）；读档保留已买档数
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const store = new Map();
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
function boot() {
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
    addEventListener() {},
    querySelector() { return null; }
  };
  const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
  sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
  return { G: sb.window.PhysCoach, els };
}

/* 开局：县 6 档，其余 0 */
{
  const { G } = boot();
  G.reset({ neutral: true }); G.getState().schoolRating = 4;
  const st = G.getState();
  check(st.scout[0] === 6, '县级开局不是 6 档：' + st.scout[0]);
  check(st.scout[1] === 1 && st.scout[2] === 0 && st.scout[3] === 0, '市开局应为 1 档、省/全国为 0 档：' + JSON.stringify(st.scout));
}

/* 市：连买 120 档不被截断，价格线性 */
{
  const { G, els } = boot();
  G.reset({ neutral: true }); G.getState().schoolRating = 4;
  const st = G.getState();
  st.money = 1e9; st.reputation = 9999; st.ui.tab = 'admin';
  for (let i = 0; i < 120; i++) G.scout(1);
  check(st.scout[1] === 121, '连买 120 档后档位不对（开局1+120）：' + st.scout[1]);
  check(st.money === 1e9 - 120 * 1200, '连买扣钱不对：' + st.money);
  check(st.reputation === 9999 - 120 * 5, '连买扣关系点不对：' + st.reputation);
  const html = els.get('app').innerHTML;
  check(!html.includes('undefined'), '界面出现 undefined');
  check(html.includes('121 档'), '界面没显示 121 档');
  check(html.includes('+109'), '超出 12 格没有显示 +109：' + (html.match(/coach-tag[^>]*>[^<]+/g) || []).slice(0, 3));
  check(html.includes('每年 121 人'), '招生额度没跟着涨到 121');
}

/* 读档：不因刷新回到 6，也不截断到 99 */
{
  const { G } = boot();
  const st = G.getState();
  check(st.scout[0] === 6, '读档后县档位不是 6：' + st.scout[0]);
  check(st.scout[1] === 121, '读档后市档位丢失：' + st.scout[1]);
}

/* 旧存档：已经买到 8 档的县不应被降回 6 */
{
  const raw = JSON.parse(store.get('phys-coach-sim-v1'));
  raw.scout[0] = 8;
  store.set('phys-coach-sim-v1', JSON.stringify(raw));
  const { G } = boot();
  check(G.getState().scout[0] === 8, '旧存档的县 8 档被降级：' + G.getState().scout[0]);
}

/* 省级/全国也可以连续加档，只受资源限制 */
{
  const { G } = boot();
  const st = G.getState();
  st.money = 1e9; st.reputation = 9999; st.fame = 999;
  for (let i = 0; i < 10; i++) G.scout(2);   // 市 ≥4 已解锁
  for (let i = 0; i < 10; i++) G.scout(3);   // 省 ≥4 + 名声 120
  check(st.scout[2] === 10, '省级连买 10 档失败：' + st.scout[2]);
  check(st.scout[3] === 10, '全国连买 10 档失败：' + st.scout[3]);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 生源档位（县开局 6 / 市开局 1 / 连买 120 档不截断 / 读档保留 / 省与全国可连续加档）');
