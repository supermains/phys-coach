// v9.38 同意项：自动招生回退、20/10年结算触发、省队无S硬门槛、教练助手、赛后诊断
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['rng', 'data', 'help', 'events', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){return null;}, querySelectorAll(){return [];} };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}, confirm:()=>true, console, location:{search:'',hash:''}, navigator:{userAgent:'node'}, URLSearchParams };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code,sb);
const G=sb.window.PhysCoach, API=sb.window.GameEngine.api, C=G.constants;
const fail=[]; const check=(ok,msg)=>{ if(!ok) fail.push(msg); };
const MODS=C.MODULES;
// 1) 自动招生：买不起市/省就回退到县，不整批失败
{
  G.reset({neutral:true, seed:3}); const st=G.getState();
  st.eventsEnabled=false; st.week=33; st.recruitPending=true; st.money=0; st.reputation=0; st.scout=[6,4,0,0];
  API.buildRecruitPool();
  const before=st.students.length;
  const r=API.autoRecruitStudents();
  check(r === true && st.students.length>before, '自动招生没有回退到免费县级生源：'+JSON.stringify(r));
  check(st.money>=0 && st.reputation>=0, '自动招生扣出负数资源');
  check(st.students.length<st.groups.reduce((n,g)=>n+8,0)+before+1, '自动招生人数异常');
}
// 2) 省队不再硬性要求 S 档：A 档学生弱场可进省队
{
  G.reset({neutral:true, seed:5}); const st=G.getState(); st.eventsEnabled=false;
  st.students.forEach(s=>{s.xp=Object.fromEntries(MODS.map(m=>[m,720]));s.prof=Object.fromEntries(MODS.map(m=>[m,100]));s.styleProf=Object.fromEntries(C.STYLE_DEFS.map(x=>[x.id,100]));s.stress=0;s.sick=false;});
  const orig=C.CONTEST_FIELDS.prov;
  C.CONTEST_FIELDS.prov={n:0,mean:0,sd:0,cuts:[['一等',1]],advance:1};
  st.week=11; st.money=50000;
  st.contests['1:city']={done:true,passedIds:st.students.map(s=>s.id)};
  API.runContest('prov');
  const rec=st.lastContest;
  check(rec.qualifiedIds.length===st.students.length, 'A 档（无S）学生应能靠总分进入省队：'+rec.qualifiedIds.length+'/'+st.students.length);
  C.CONTEST_FIELDS.prov=orig;
}
// 3) 20 年 / 10 年结算只触发一次，且不强制结束
{
  G.reset({neutral:true, seed:11}); let st=G.getState(); st.eventsEnabled=false; st.week=640;
  G.advance();
  check(st.careerSummary && st.careerSummary.year===20 && st.careerSummary.dismissed===false, '20年末没有触发生涯结算');
  check(!st.ended, '20年结算不应强制结束游戏');
  st.careerSummary.dismissed=true;
  st.week=672; G.advance();
  check(st.careerSummary.dismissed===true && st.careerSummary.year===20, '20年结算重复触发');
  G.reset({neutral:true, runLength:10, seed:12}); st=G.getState(); st.eventsEnabled=false; st.week=320; G.advance();
  check(st.careerSummary && st.careerSummary.year===10, '10年模式没有在第10年末触发');
}
// 4) 教练助手：开启后可推荐课表并真实写入
{
  G.reset({neutral:true, seed:13}); const st=G.getState(); st.assistant=true;
  const g=st.groups[0]; const before=JSON.stringify(g.schedule||[]);
  const r=API.assistantRecommendSchedule(g.id);
  const after=JSON.stringify(g.schedule||[]);
  check(r && r.ok, '教练助手推荐失败：'+JSON.stringify(r));
  check(before!==after, '教练助手没有写入推荐课表');
  st.assistant=false; check(API.assistantRecommendSchedule(g.id).ok===false, '助手关闭时不应推荐');
}
// 5) 赛后诊断：从卷面和切线生成结构
{
  G.reset({neutral:true, seed:14}); const st=G.getState(); st.eventsEnabled=false;
  st.students.forEach(s=>{s.xp=Object.fromEntries(MODS.map(m=>[m,1500]));s.prof=Object.fromEntries(MODS.map(m=>[m,80]));s.styleProf=Object.fromEntries(C.STYLE_DEFS.map(x=>[x.id,70]));s.stress=0;s.sick=false;});
  st.week=11; st.money=50000; st.contests['1:city']={done:true,passedIds:st.students.map(s=>s.id)};
  API.runContest('prov'); const rec=st.lastContest; const sid=st.students[0].id;
  const diag=API.examDiagnosis(rec,sid);
  check(diag && diag.name && diag.total===rec.results.find(r=>r.sid===sid).total, '赛后诊断基础字段不正确');
  check(Array.isArray(diag.suggestions) && diag.suggestions.length>=1 && diag.suggestions.length<=3, '赛后诊断建议条数异常');
  check(diag.topModules.every(x=>x.loss>=0) && diag.experiment.points>=0, '赛后诊断失分统计异常');
  const old={results:[{sid:'x',total:100}]};
  check(API.examDiagnosis(old,'x')===null, '无小问旧记录应返回 null');
}
if(fail.length){ console.error('FAIL v9.38 同意项：\n - '+fail.join('\n - ')); process.exit(1); }
console.log('PASS v9.38 同意项：自动招生回退 / 省队无S硬门槛 / 10·20年结算触发 / 教练助手 / 赛后诊断 全部通过');
