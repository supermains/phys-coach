// 渲染完整性：属性引号成对、天赋词条结构正确（防止 data-tip 截断整页）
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

G.reset();
const out = els.get('app').innerHTML;

const quotes = (out.match(/"/g) || []).length;
check(quotes % 2 === 0, '渲染结果里的双引号不成对：' + quotes);

const chips = (out.match(/class="tal (good|bad)"/g) || []).length;
const tips = (out.match(/class="tal (?:good|bad)" data-tip="[^"]*">/g) || []).length;
check(chips > 0, '没有渲染出天赋词条');
check(tips === chips, `天赋词条的 data-tip 没有正确闭合：${tips}/${chips}`);

check(!/data-tip="[^"]*<span/.test(out), 'data-tip 吞掉了后面的标签（属性未闭合）');

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 渲染标记完整（引号成对 / 天赋词条闭合）');
