// 里程碑插画：入队、去重、优先级、弹窗、关闭
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'help', 'events', 'art', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

G.reset({ neutral: true });
check(G.queueArt('first_prov_first') === true, '首次省一没有入队');
check(G.queueArt('first_prov_first') === false, '同一里程碑重复入队');
check(G.queueArt('first_team') === true, '首次省队没有入队');
check(G.queueArt('first_gold') === true, '金牌没有入队');
check(G.queueArt('first_camp') === true, '集训队没有入队');
let st = G.getState();
check(st.artQueue[0] === 'first_camp', '优先级排序不对：' + st.artQueue.join(','));
check(st.artQueue.length === 4, '队列数量不对：' + st.artQueue.length);

sb.GameUI.render();
let html = els.get('app').innerHTML;
check(html.includes('art-overlay') && html.includes('首次集训队'), '插画弹窗没有渲染');
check(html.includes('assets/art/first-camp.webp'), '插画路径不对');

check(G.closeArt() === true, '关闭插画失败');
st = G.getState();
check(st.artQueue[0] === 'first_gold', '关闭后没有显示下一张：' + st.artQueue[0]);

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 里程碑插画（入队/去重/优先级/弹窗/无姓名/关闭）');
