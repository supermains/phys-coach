// 年级：初三（7~8 月）→ 高一 → 高二 → 高三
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
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const calm = () => { G.getState().students.forEach(s => { s.stress = 0; s.sick = false; }); G.getState().retire = null; };
const killContests = () => ['1:city','1:prov','1:nation','2:city','2:prov','2:nation'].forEach(k => { G.getState().contests[k] = { done: true, results: [] }; });

G.reset({ neutral: true });
check(G.grade('s1') === '初三', '第 1 回合不是初三：' + G.grade('s1'));
check(els.get('app').innerHTML.includes('class="grade"'), '名单里没有渲染年级标签');

killContests();
for (let i = 0; i < 8; i++) { calm(); G.advance(); }          // 到第 9 回合（9 月第1回合）
check(G.getState().week === 9, '推进 8 回合后不是第 9 回合：' + G.getState().week);
check(G.grade('s1') === '高一', '第 9 回合不是高一：' + G.grade('s1'));

for (let i = 9; i < 41; i++) { calm(); G.advance(); }          // 到第 41 回合（第二学年 9 月第1回合）
check(G.grade('s1') === '高二', '第 41 回合不是高二：' + G.grade('s1'));

for (let i = 41; i < 73; i++) { calm(); G.advance(); }         // 到第 73 回合（第三学年 9 月第1回合）
check(G.grade('s1') === '高三', '第 73 回合不是高三：' + G.grade('s1'));

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 年级（初三 / 高一 / 高二）');
