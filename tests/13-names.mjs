// 随机姓名：不重名、来自姓名池、每次开局不同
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

G.reset({ neutral: true });
const names = G.getState().students.map(s => s.name);
check(names.length >= 4 && names.length <= 5, '学生数不是 4~5：' + names.length);
check(new Set(names).size === names.length, '姓名有重复：' + names.join('、'));
check(names.every(n => n.length >= 2 && n.length <= 3), '姓名长度异常：' + names.join('、'));
check(names.every(n => /[\u4e00-\u9fa5]+/.test(n)), '姓名包含非中文：' + names.join('、'));

// 换一局，姓名组合应当不同
const sets = new Set([names.join(',')]);
for (let i = 0; i < 5; i++) {
  G.reset({ neutral: true });
  sets.add(G.getState().students.map(s => s.name).join(','));
}
check(sets.size >= 5, '多次开局出现了大量相同名单');

// 读档后姓名保持不变
G.reset({ neutral: true });
const before = G.getState().students.map(s => s.name);
const els2 = new Map();
const doc2 = { getElementById(id){ if(!els2.has(id)) els2.set(id,{innerHTML:'',textContent:'',style:{}}); return els2.get(id); }, addEventListener(){} };
const sb2 = { document: doc2, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb2.window=sb2; sb2.globalThis=sb2; vm.createContext(sb2); vm.runInContext(code, sb2);
const after = sb2.window.PhysCoach.getState().students.map(s => s.name);
check(JSON.stringify(before) === JSON.stringify(after), '读档后姓名变了');

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 随机姓名（不重名 / 长度 / 每局不同 / 读档保持）');
