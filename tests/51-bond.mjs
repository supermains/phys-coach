// 师生关系：谈心、事件加成、课内辅导倍率、毕业捐赠
import fs from 'node:fs';
import vm from 'node:vm';
const code=['data','help','events','art','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const els=new Map();
const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id);},addEventListener(){},querySelector(){return null;}};
const store=new Map();
const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},confirm:()=>true,console};
sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach;
const fail=[];const check=(ok,msg)=>{if(!ok)fail.push(msg);};

/* 谈心 */
G.reset({neutral:true});
let st=G.getState();
const stu=st.students[0];
check(stu.bond===50,'初始 bond 不是 50');
check(G.act('heartTalk','力学',stu.id)===true,'谈心执行失败');
st=G.getState();
check(st.students[0].bond===58,'谈心没有 +8：'+st.students[0].bond);
check(st.stamina===2,'谈心没有扣体力');
check(G.act('heartTalk','力学',stu.id)===false,'谈心冷却没有生效');

/* 事件加 bond */
G.reset({neutral:true});
st=G.getState();
st.money=5000;
st.events.pending={id:'family_issue',sid:st.students[0].id,targetType:'student',week:st.week};
const b0=st.students[0].bond;
check(G.resolveEvent('aid')===true,'事件结算失败');
check(G.getState().students[0].bond===b0+5,'事件没有加 bond：'+G.getState().students[0].bond);

/* 课内辅导：高关系收益更高 */
G.reset({neutral:true});
st=G.getState();
st.academicReady=undefined;
const s1=st.students[0], s2=st.students[1];
s1.bond=0; s2.bond=100; s1.academicReady=50; s2.academicReady=50;
G.academicCram();
st=G.getState();
check(st.students[0].academicReady < st.students[1].academicReady,'高关系课内辅导收益没有更高');

/* 毕业捐赠 */
G.reset({neutral:true});
st=G.getState();
st.week=60; st.money=0; st.reputation=0;
const grad=st.students[0];
grad.joinWeek=1; grad.bond=80; grad.academicLog=[{week:58,score:580}]; grad.contestLog=[];
G.retire(grad.id,'测试毕业');
const al=G.getState().alumni[0];
check(al && al.bond===80,'校友没有记录 bond');
check(G.getState().money>=12000,'高关系毕业捐赠没有到账：'+G.getState().money);
check(G.getState().reputation>=2,'高关系捐赠没有加关系点');

/* 名单显示关系 */
st=G.getState(); st.ui.tab='coach'; sb.GameUI.render();
check(els.get('app').innerHTML.includes('bond-tag'),'名单没有关系标签');

if(fail.length){console.error('FAIL:\n'+fail.join('\n'));process.exit(1);}
console.log('PASS: 师生关系（谈心/冷却/事件/课内辅导/毕业捐赠/名单标签）');
