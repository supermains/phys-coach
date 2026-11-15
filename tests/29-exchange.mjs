// 生源额度折算：关系点抵钱 / 钱抵关系点，各自最多 50%
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){} };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const C = G.constants;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const setup = (money, rep) => {
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = money;
  st.reputation = rep;
  st.fame = 999;
  st.scout = [6, 0, 0, 0];   // 市已解锁
  return st;
};

/* 正常：两种都够 */
{
  const st = setup(10000, 100);
  G.scout(1);
  const a = G.getState();
  check(a.scout[1] === 1, '正常升级失败');
  check(a.money === 7900, '正常扣钱不对：' + a.money);
  check(a.reputation === 90, '正常扣关系点不对：' + a.reputation);
}

/* 钱不够：用关系点抵（最多 50%） */
{
  const st = setup(2000, 100);
  G.scout(1);
  const a = G.getState();
  check(a.scout[1] === 1, '关系点抵钱后仍失败');
  check(a.money === 150, '抵钱后余额不对：' + a.money);
  check(a.reputation === 89, '关系点抵扣数量不对：' + a.reputation);
}

/* 关系点不够：用钱抵（最多 50%） */
{
  const st = setup(100000, 10);
  G.scout(1);
  const a = G.getState();
  check(a.scout[1] === 1, '钱抵关系点后失败');
  check(a.money === 97900, '钱抵后余额不对：' + a.money);
  check(a.reputation === 0, '关系点余额不对：' + a.reputation);
}

/* 钱为 0：关系点最多抵 50%，买不起 */
{
  const st = setup(0, 1000);
  const before = JSON.stringify(G.getState().scout);
  G.scout(1);
  check(JSON.stringify(G.getState().scout) === before, '钱为 0 却买成了');
}

/* 两种都不够：买不起 */
{
  const st = setup(100, 1);
  const before = JSON.stringify(G.getState().scout);
  G.scout(1);
  check(JSON.stringify(G.getState().scout) === before, '资源不足却买成了');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 生源额度折算（正常 / 关系点抵钱 / 钱抵关系点 / 50% 上限 / 不足拦截）');
