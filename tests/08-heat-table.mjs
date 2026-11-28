// 热度表：打印三档连续买卷的价格序列，并断言价格单调/衰减方向正确
import fs from 'node:fs'; import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url),'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els=new Map();
const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id)},addEventListener(){}};
const store=new Map();
const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},confirm:()=>true,console};
sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach;
const fail=[];const check=(ok,msg)=>{if(!ok)fail.push(msg);};
const calm=st=>st.students.forEach(s=>{s.stress=0;s.sick=false;});

function series(diffId, weeks = 6) {
  G.reset();
  G.getState().money = 50000;
  G.getState().ui.diff = diffId;
  const prices = [];
  for (let w = 0; w < weeks; w++) {
    const st = G.getState();
    st.stamina = 3; calm(st);   // 只观察价格，不让病假提前中断
    const b = st.money;
    G.act('fullExam', '力学', 's1');
    prices.push(b - G.getState().money);
    G.advance();
  }
  return prices;
}
const out = {};
for (const d of ['prelim', 'semi', 'final']) {
  const p = series(d);
  out[d] = p;
  const inc = p.slice(1).map((v, i) => v - p[i]);
  console.log(d.padEnd(7), p.join(' → '), ' | 每步增量:', inc.join(','));
}

/* 断言：价格是有限正整数，买完会涨价（同档连考） */
for (const d of ['prelim', 'semi', 'final']) {
  const p = out[d];
  check(p.length === 6, `${d} 价格序列长度不对：${p.length}`);
  p.forEach((v, i) => check(Number.isFinite(v) && Number.isInteger(v) && v > 0, `${d} 第 ${i} 次价格不是正整数：${v}`));
  const inc = p.slice(1).map((v, i) => v - p[i]);
  check(p[1] > p[0], `${d} 买完第一张没有涨价：${p[0]} → ${p[1]}`);
  check(inc.every(v => v > 0), `${d} 连续买卷价格没有持续上涨：${inc.join(',')}`);
}
/* 基础价：决赛 > 复赛 > 预赛 */
check(out.final[0] > out.semi[0] && out.semi[0] > out.prelim[0],
  `基础价顺序不对：预赛 ${out.prelim[0]} / 复赛 ${out.semi[0]} / 决赛 ${out.final[0]}`);

/* 衰减方向：预赛“每周明显回落”，连续买的增量应递减；决赛“越考越贵”，增量应放大 */
const incOf = p => p.slice(1).map((v, i) => v - p[i]);
const prelimInc = incOf(out.prelim);
check(prelimInc.every((v, i) => i === 0 || v <= prelimInc[i - 1]), `预赛热度没有衰减（增量未递减）：${prelimInc.join(',')}`);
const finalInc = incOf(out.final);
check(finalInc[finalInc.length - 1] > finalInc[0], `决赛热度没有加速：${finalInc.join(',')}`);
const semiInc = incOf(out.semi);
check(Math.abs(semiInc[semiInc.length - 1] - semiInc[0]) <= semiInc[0] * 0.5, `复赛热度应缓慢线性下降：${semiInc.join(',')}`);

/* 停买后回落：连续 4 周不买卷，再买一张应便宜于上一张连买价 */
function restedPrice(diffId) {
  const st = G.getState();
  st.stamina = 3; calm(st);
  const b = st.money;
  G.act('fullExam', '力学', 's1');
  return b - G.getState().money;
}
for (const d of ['prelim', 'semi', 'final']) {
  const peak = out[d][out[d].length - 1];
  for (let i = 0; i < 4; i++) {
    const st = G.getState();
    st.stamina = 3; calm(st);
    G.advance();
  }
  // 上一轮循环最后已经 advance 过一次；这里再做一次同档购买读价
  const st = G.getState();
  st.ui.diff = d;
  st.stamina = 3; calm(st);
  const b = st.money;
  G.act('fullExam', '力学', 's1');
  const rested = b - G.getState().money;
  check(rested < peak, `${d} 停买后价格没有回落：峰值 ${peak} → 回落 ${rested}`);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 热度表（正整数 / 连考涨价 / 基础价顺序 / 预赛衰减·决赛加速 / 停买回落）');
