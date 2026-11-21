// 高三出口：课内准备度、冲刺、集训队 top2、大学档位、top2 奖励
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

/* 课内辅导提升准备度 */
G.reset({neutral:true});
let st=G.getState();
const s0=st.students[0];
const r0=s0.academicReady || 50;
check(G.academicCram()===true,'课内辅导失败');
check(G.getState().students[0].academicReady>r0,'课内辅导没有提升准备度');

/* 高三集训队 → top2 + 奖励 */
G.reset({neutral:true});
st=G.getState();
st.week=60; st.schoolClass=3; st.coach.xp=0;
st.contract={id:'sibokairui',dueWeek:100,lastSwitchWeek:1,graceLeft:0};
const stu=st.students[0];
stu.joinWeek=1; stu.disposition=0.4; stu.academicReady=90;
stu.xp={力学:2000,电磁学:2000,热学:2000,光学:2000,近代物理:2000};
stu.academicLog=[{week:58,score:660},{week:60,score:665}];
stu.contestLog=[{week:57,id:'nation',award:'金牌',qualified:true,team:true}];
st.money=100000; st.reputation=10; st.fame=10;
G.retire(stu.id,'测试毕业');
const after=G.getState();
check(after.alumni.length===1,'没有写入校友记录');
const a=after.alumni[0];
check(a.university==='top2','集训队没有保送 top2：'+a.university);
check(after.money===113000,'top2 经费奖励+校友捐赠不对：'+after.money);
check(after.reputation===14 && after.fame===18,'top2 关系点/名声奖励不对');
check(after.coach.xp>=35,'top2 没有给教练经验');

/* 非集训队按折算档位 */
G.reset({neutral:true});
st=G.getState(); st.week=60; st.schoolClass=1;
const stu2=st.students[0]; stu2.joinWeek=1; stu2.disposition=1; stu2.academicReady=20;
stu2.academicLog=[{week:58,score:580}];
stu2.contestLog=[];
G.retire(stu2.id,'测试毕业');
const a2=G.getState().alumni[0];
check(a2 && a2.university==='211','低分没有落到 211：'+(a2&&a2.university));

if(fail.length){console.error('FAIL:\n'+fail.join('\n'));process.exit(1);}
console.log('PASS: 高三出口（准备度/冲刺/集训队 top2/奖励/大学档位）');
