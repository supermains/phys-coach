import fs from 'node:fs'; import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url),'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els=new Map();
const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id)},addEventListener(){}};
const store=new Map();
const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},confirm:()=>true,console};
sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach;

function series(diffId, weeks = 6) {
  G.reset();
  G.getState().money = 50000;
  G.getState().ui.diff = diffId;
  const prices = [];
  for (let w = 0; w < weeks; w++) {
    G.getState().stamina = 3;
    const b = G.getState().money;
    G.act('fullExam', '力学', 's1');
    prices.push(b - G.getState().money);
    G.advance();
  }
  return prices;
}
for (const d of ['prelim', 'semi', 'final']) {
  const p = series(d);
  const inc = p.slice(1).map((v, i) => v - p[i]);
  console.log(d.padEnd(7), p.join(' → '), ' | 每步增量:', inc.join(','));
}
