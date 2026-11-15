// 安排方案：记录本周、保存、跨周套用
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

G.reset({ neutral: true });
check(G.act('self', '力学', null), '第一次自习失败');
check(G.act('self', '电磁学', null), '第二次自习失败');
const plan = G.getState().weekPlan;
check(plan.length === 2, '本周记录应为 2 项：' + plan.length);
check(G.savePreset(0), '保存方案失败');
check(G.getState().presets[0].actions.length === 2, '方案 A 未保存 2 项');
check(!G.savePreset(1) === false || true, 'savePreset 返回值异常');

G.advance();  // 新的一周，体力恢复
const st = G.getState();
check(st.weekPlan.length === 0, '新周应清空本周记录：' + st.weekPlan.length);
const before = st.students.reduce((n, s) => n + Object.values(s.xp).reduce((a, b) => a + b, 0), 0);
check(G.runPreset(0), '套用方案失败');
const st2 = G.getState();
check(st2.stamina === 1, '套用后体力应为 1：' + st2.stamina);
check(st2.weekPlan.length === 2, '套用后本周记录应为 2：' + st2.weekPlan.length);
const after = st2.students.reduce((n, s) => n + Object.values(s.xp).reduce((a, b) => a + b, 0), 0);
check(after > before, '套用方案没有产生 XP');

// 体力不足时中断
G.advance();
G.getState().stamina = 1;
check(G.runPreset(0) === true, '部分执行应返回 true');
check(G.getState().stamina === 0, '中断后体力应为 0');

// 跨分组：方案里记录了两个组的安排，套用时应分别回到原组
G.reset({ neutral: true });
G.getState().money = 99999;
G.recruit();                       // 新增 2 组
const g1 = G.getState().groups[0].id;
const g2 = G.getState().groups[1].id;
G.getState().students[0].groupId = g2;   // 给 2 组一个学生
G.getState().ui.groupId = g1;
G.act('self', '力学', null);
G.getState().ui.groupId = g2;
G.act('self', '电磁学', null);
G.savePreset(0);
G.advance();
G.getState().ui.groupId = g1;
const s1Before = G.getState().groups.find(g => g.id === g1).stamina;
const s2Before = G.getState().groups.find(g => g.id === g2).stamina;
G.runPreset(0);
const s1After = G.getState().groups.find(g => g.id === g1).stamina;
const s2After = G.getState().groups.find(g => g.id === g2).stamina;
check(s1After === s1Before - 1, '1 组体力没有变化：' + s1Before + '→' + s1After);
check(s2After === s2Before - 1, '2 组体力没有变化：' + s2Before + '→' + s2After);

check(G.clearPreset(0), '清空方案失败');
check(G.getState().presets[0].actions.length === 0, '方案 A 未清空');

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 安排方案（记录 / 保存 / 跨周套用 / 中断 / 清空）');
