// 竞赛班建制：开局兴趣小组、一次性升级、学习/压力/退役倍率
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data','help','events','art','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code,sb);
const G=sb.window.PhysCoach; const C=G.constants;
const fail=[]; const check=(ok,msg)=>{if(!ok)fail.push(msg);};

G.reset({neutral:true});
let st=G.getState();
check(st.schoolClass===1,'开局不是兴趣小组：'+st.schoolClass);
check(G.classLearnMul()===0.94 && G.classPressureMul()===1.2 && G.classRetireMul()===1.05,'兴趣小组倍率不对');
check(!G.upgradeSchoolClass(),'资源不足却升级成功');

const stu=st.students[0];
const before=C.estimateStudyGain(C.ACTS.self,stu,'力学');
st.money=1300000; st.reputation=1300; st.fame=300;
check(G.upgradeSchoolClass()===true,'竞赛班升级失败');
st=G.getState();
check(st.schoolClass===2,'没有升到竞赛班');
check(G.classLearnMul()===1.0 && G.classPressureMul()===1.0 && G.classRetireMul()===1.0,'竞赛班倍率不对');
check(C.groupStaminaMax(st.groups[0])===4,'竞赛班没有给每组 +1 体力：'+C.groupStaminaMax(st.groups[0]));
const after=C.estimateStudyGain(C.ACTS.self,stu,'力学');
check(after>before,'竞赛班没有提升学习收益：'+before+' → '+after);

check(G.upgradeSchoolClass()===true,'拔尖班升级失败');
check(G.getState().schoolClass===3,'没有升到拔尖班');
check(G.classLearnMul()===1.05 && G.classPressureMul()===0.85 && G.classRetireMul()===0.85,'拔尖班倍率不对');
check(C.groupStaminaMax(st.groups[0])===5,'拔尖班没有给每组 +2 体力：'+C.groupStaminaMax(st.groups[0]));
check(!G.upgradeSchoolClass(),'满级还能升级');

st=G.getState(); st.ui.tab='admin'; st.ui.adminTab='facility'; sb.GameUI.render();
check(els.get('app').innerHTML.includes('学校支持 · 竞赛班建制'),'行政楼没有竞赛班卡');

if(fail.length){console.error('FAIL:\n'+fail.join('\n'));process.exit(1);}
console.log('PASS: 竞赛班建制（兴趣小组/竞赛班/拔尖班/新一次性投入/三处倍率/体力 +1·+2）');
