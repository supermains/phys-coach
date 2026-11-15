import fs from 'node:fs'; import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url),'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els=new Map();
const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id)},addEventListener(){}};
const store=new Map();
const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},confirm:()=>true,console};
sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach;
const fail=[]; const check=(ok,msg)=>{ if(!ok) fail.push(msg); };

const series = (diffId, weeks) => {
  G.reset(); G.getState().money = 99999; G.getState().ui.diff = diffId;
  const prices = [];
  for (let w = 0; w < weeks; w++) {
    G.getState().stamina = 3;
    G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });
    const b = G.getState().money;
    G.act('fullExam', '力学', 's1');
    prices.push(b - G.getState().money);
    G.advance();
  }
  return prices;
};

const pre = series('prelim', 6);
const semi = series('semi', 6);
const fin = series('final', 6);

const inc = p => p.slice(1).map((v, i) => v - p[i]);

// 预赛：增量递减，最终趋于稳定
const pi = inc(pre);
check(pi.every((v, i) => i === 0 || v <= pi[i - 1]), '预赛增量没有递减：' + pi.join(','));
check(pre[5] < pre[0] * 1.6, '预赛没有稳定下来：' + pre.join(' → '));

// 复赛：增量大致恒定（线性）
const si = inc(semi);
const spread = Math.max(...si) - Math.min(...si);
check(spread <= 4, '复赛不是线性增长（增量波动 ' + spread + '）：' + si.join(','));
check(semi[5] > semi[0] * 1.3, '复赛涨幅太小：' + semi.join(' → '));

// 决赛：增量递增（越涨越快）
const fi = inc(fin);
check(fi.every((v, i) => i === 0 || v >= fi[i - 1]), '决赛增量没有递增：' + fi.join(','));
check(fin[5] > fin[0] * 1.4, '决赛涨幅不够：' + fin.join(' → '));

// 停手后回落：预赛最快，决赛最慢
const recover = (diffId) => {
  G.reset(); G.getState().money = 99999; G.getState().ui.diff = diffId;
  for (let i = 0; i < 3; i++) {
    G.getState().stamina = 3;
    G.act('fullExam', '力学', 's1');
    G.advance();
  }
  for (let i = 0; i < 4; i++) G.advance();
  G.getState().stamina = 3;
  const b = G.getState().money;
  G.act('fullExam', '力学', 's1');
  return b - G.getState().money;
};
const base = { prelim: 130, semi: 180, final: 230 };
const rp = recover('prelim'), rs = recover('semi'), rf = recover('final');
check(rp < base.prelim * 1.15, '预赛停手后没有明显回落：' + rp);
check(rs > base.semi * 1.1, '复赛热度消失太快：' + rs);
check(rf > base.final * 1.1, '决赛热度消失太快：' + rf);

console.log('预赛', pre.join(' → '));
console.log('复赛', semi.join(' → '));
console.log('决赛', fin.join(' → '));
console.log('停 4 周后：预赛', rp, '复赛', rs, '决赛', rf);
if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 三档价格曲线形状正确');
