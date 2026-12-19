// v10 校本教辅：难度三档/作者门槛/成书作者提升/日常感悟自动质变/每周普通研习/难度越级不生效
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
const MODS=C.MODULES, MOD=MODS[0];
function setup(){
  G.reset({neutral:true, seed:17}); const st=G.getState(); st.eventsEnabled=false;
  st.schoolRating=4; st.fame=1000; st.money=3000000;
  st.coachList=[{id:'c1',name:'陈老师',level:3,groupId:'g1',training:null},{id:'c2',name:'林老师',level:3,groupId:null,training:null}];
  st.coach.level=4; st.coach.skills.teaching=3;
  st.students.forEach(s=>{ s.xp[MOD]=1500; s.prof[MOD]=75; s.styleProf.est=70; s.joinWeek=-40; });
  st.groups[0].stamina=7;
  return st;
}
function createBook(st, opts){
  const r=API.startTextbookProject(Object.assign({module:MOD,style:'est',difficulty:'first',leadId:'c1',studentIds:[st.students[0].id]},opts));
  if(!r.ok) return {r};
  for(let i=0;i<(C.TEXTBOOK.createWeeks||4);i++) API.tickTextbookProject();
  return {r,book:st.textbooks[st.textbooks.length-1]};
}
// 1 解锁与作者门槛（无 S 作者也能编高难）
{
  G.reset({neutral:true,seed:1}); check(!API.textbookUnlocked(),'初始不应解锁');
  const st=setup(), s=st.students[0];
  check(API.textbookUnlocked(),'省示范+名声+2Lv3外校教练应解锁');
  s.xp[MOD]=1250; s.prof[MOD]=60; check(API.textbookAuthorEligible(s,MOD,'first'),'一轮：A档起点/熟练60可助编');
  check(!API.textbookAuthorEligible(s,MOD,'second'),'二轮需A进度50%/熟练70');
  s.xp[MOD]=1650; s.prof[MOD]=70; check(API.textbookAuthorEligible(s,MOD,'second'),'二轮门槛');
  check(!API.textbookAuthorEligible(s,MOD,'advanced'),'高难需A进度75%/熟练80');
  s.xp[MOD]=1850; s.prof[MOD]=80; check(API.textbookAuthorEligible(s,MOD,'advanced'),'A档1850/熟练80可编高难（不要求S）');
  check(C.TIERS[API.ceilFactor ? 0 : 0] && API.textbookAuthorEligible(s,MOD,'advanced'),'高难不强制S作者');
  s.xp[MOD]=1500; s.prof[MOD]=75;
  let r=API.startTextbookProject({module:MOD,style:'est',leadId:'c1',studentIds:[s.id]});
  check(!r.ok,'新编研必须选择难度');
  r=API.startTextbookProject({module:MOD,style:'est',difficulty:'advanced',leadId:'c1',studentIds:[s.id]});
  check(!r.ok,'未达高难作者门槛应拒绝');
}
// 2 成书作者提升 + 难度写入 + 作者病假项目暂停
{
  const st=setup(), s=st.students[0]; s.xp[MOD]=1500; s.prof[MOD]=75;
  const r=API.startTextbookProject({module:MOD,style:'est',difficulty:'first',leadId:'c1',studentIds:[s.id]});
  check(r.ok,'一轮项目开始');
  s.leave=1; API.tickTextbookProject(); check(st.textbookProject && st.textbookProject.weeksLeft===4,'作者请假当周项目暂停');
  s.leave=0;
  const beforeXp=s.xp[MOD];
  for(let i=0;i<4;i++) API.tickTextbookProject();
  const b=st.textbooks[st.textbooks.length-1];
  check(b.difficulty==='first','难度写入教辅');
  check(s.xp[MOD]>=beforeXp+100 && s.textbookAuthorBoostCount>=1,'成书作者应立即获得大幅提升（一轮作者已A：+120XP档）');
  check(!('breakthroughsLeft' in b) && !('masteriesLeft' in b),'v10 不应再建突破/竞赛级名额字段');
}
// 3 日常难度适配 + 感悟自动质变；A 用低难不生效、不出现 A→B
{
  const st=setup(); const author=st.students[0]; author.xp[MOD]=1500; author.prof[MOD]=75;
  const {book:b}=createBook(st,{difficulty:'first'}); check(b && b.difficulty==='first','一轮书完成');
  const c=st.students[1], a=st.students[2], d=st.students[3];
  c.groupId='g1'; a.groupId='g1'; d.groupId='g1'; c.sick=false; a.sick=false; d.sick=false;
  c.xp[MOD]=300; c.prof[MOD]=40; c.ceil[MOD]='S';
  a.xp[MOD]=1500; a.prof[MOD]=80; a.ceil[MOD]='S';
  d.xp[MOD]=0; d.prof[MOD]=0; d.ceil[MOD]='S';
  const ar=API.assignTextbook('g1',MOD,b.id); check(ar.ok,'配发一轮书');
  check(API.textbookDailyBonus(d,MOD,'study')>0,'D档学生也能享受一轮教辅日常加成（0基础可）');
  // A档用一轮：越出适用区间（一轮适合D/C/B）；日常不加成、无感悟
  check(API.textbookDailyBonus(a,MOD,'study')===0,'A档学生不应享受低难度一轮教辅');
  const axp0=a.xp[MOD]; for(let i=0;i<6;i++){ st.week+=1; API.noteTextbookDailyUse(a,MOD); }
  check(a.xp[MOD]===axp0 && !(a.textbookInsight&&a.textbookInsight[b.id]>0),'A档用一轮不应产生任何领悟/跃迁（不出现A→B）');
  // C档用一轮：日常感悟累计，自动跃迁到B档600
  let guard=0;
  while(c.xp[MOD]<600 && guard++<80){ st.week+=1; API.noteTextbookDailyUse(c,MOD); }
  check(c.xp[MOD]===600 && c.textbookLeapt[b.id]===true,'C档学生用一轮应自动质变到B档600: '+c.xp[MOD]);
  check(!(c.textbookInsightWeekReset),'');
  // B档用一轮：已在目标B，不应再给予感悟/跃迁
  const bStu=st.students[2]; bStu.xp[MOD]=700; bStu.prof[MOD]=60; bStu.ceil[MOD]='S';
  const bx0=bStu.xp[MOD]; const ins0=bStu.textbookInsight&&bStu.textbookInsight[b.id]||0;
  for(let i=0;i<5;i++){ st.week+=1; API.noteTextbookDailyUse(bStu,MOD); }
  check(bStu.xp[MOD]===bx0 && (bStu.textbookInsight&&bStu.textbookInsight[b.id]||0)===ins0,'B档用一轮已超跃升上限，不应再考虑感悟');
}
// 4 每周普通研习：单个学生生效、1周1体力、不跨周锁定
{
  const st=setup(); const s=st.students[1];
  const {book:b}=createBook(st,{difficulty:'first'});
  s.xp[MOD]=300; s.prof[MOD]=40; s.groupId='g1';
  const stu0=st.students[2]; stu0.xp[MOD]=300; stu0.prof[MOD]=40; stu0.groupId='g1';
  st.groups[0].stamina=5;
  const xp0=s.xp[MOD], prof0=s.prof[MOD], otherXp0=stu0.xp[MOD];
  const r=API.textbookWeeklyStudy(b.id,s.id); check(r.ok,'普通研习应可当周执行');
  check(st.groups[0].stamina===4,'普通研习只扣1点组体力');
  check(s.xp[MOD]>xp0 && s.prof[MOD]>prof0,'被安排学生获得知识/熟练');
  check(stu0.xp[MOD]===otherXp0,'普通研习不应全组生效，另一学生不变');
  const info=API.textbookStudyInfo(s.id,b.id); check(info.canStudy===false,'同一学生同一周应不能再研习同一本');
  const r2=API.textbookWeeklyStudy(b.id,s.id); check(!r2.ok,'同一周重复安排应拒绝');
  st.week+=1; check(API.textbookStudyInfo(s.id,b.id).canStudy===true,'下一周可重新安排，无跨周锁定');
  st.groups[0].stamina=0; check(!API.textbookWeeklyStudy(b.id,stu0.id).ok,'组体力不足应拒绝');
}
// 5 二轮 B→A 与高难 A→S、经典 S→S+；无年度名额
{
  const st=setup(); const author=st.students[0]; author.xp[MOD]=1900; author.prof[MOD]=82;
  const {book:b2}=createBook(st,{difficulty:'second'}); check(b2 && b2.quality>=C.TEXTBOOK_DIFF.second.minQuality,'二轮书质量达标');
  const bs=st.students[1]; bs.groupId='g1'; bs.xp[MOD]=700; bs.prof[MOD]=50; bs.ceil[MOD]='S'; bs.sick=false;
  API.assignTextbook('g1',MOD,b2.id);
  let g=0; while(bs.xp[MOD]<1250&&g++<120){ st.week+=1; API.noteTextbookDailyUse(bs,MOD); }
  check(bs.xp[MOD]===1250,'二轮应把B档拉到A档1250: '+bs.xp[MOD]);
  // 高难 A→S
  const auth2=st.students[2]; auth2.xp[MOD]=1900; auth2.prof[MOD]=85; auth2.sick=false; auth2.styleProf.est=80;
  st.textbookProject=null; // 上一篇项目完成
  const {book:b3}=createBook(st,{difficulty:'advanced',studentIds:[auth2.id]});
  check(b3 && b3.difficulty==='advanced','高难书完成（作者A档不要求S）');
  const as=st.students[2]; // 作者成书提升后可能已经 S；用新学生
  const aStu=st.students[1]; aStu.xp[MOD]=1500; aStu.prof[MOD]=70; aStu.ceil[MOD]='S'; aStu.groupId='g1'; aStu.textbookLeapt={}; aStu.textbookInsight={}; aStu.textbookInsightWeeks={};
  API.assignTextbook('g1',MOD,b3.id);
  g=0; while(aStu.xp[MOD]<2050&&g++<120){ st.week+=1; API.noteTextbookDailyUse(aStu,MOD); }
  check(aStu.xp[MOD]===2050,'高难应把A档拉到S档2050: '+aStu.xp[MOD]);
  check(!('masteriesLeft' in b3),'高难不应有竞赛级年度名额');
}
if(fail.length){ console.error('FAIL 校本教辅：\n - '+fail.join('\n - ')); process.exit(1); }
console.log('PASS 校本教辅 v10：解锁/分档作者门槛/成书作者提升/难度适配/日常随机感悟质变/每周普通研习/无旧名额 全部通过');
