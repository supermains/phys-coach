// v9.39 校本教辅：解锁/编研/灵感融合/质量门槛/日常教材/研习/突破/年度名额/作者收益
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
  st.schoolRating=4; st.fame=1000; st.money=2000000;
  st.coachList=[{id:'c1',name:'陈老师',level:3,groupId:'g1',training:null},{id:'c2',name:'林老师',level:3,groupId:null,training:null}];
  st.coach.level=4; st.coach.skills.teaching=3;
  const s=st.students[0];
  s.xp[MOD]=2050; s.prof[MOD]=80; s.styleProf.est=70; s.styleProf.sym=70;
  st.groups[0].stamina=7;
  return {st,s};
}
// 1 解锁与门槛
{
  G.reset({neutral:true, seed:1}); const st=G.getState();
  check(API.textbookUnlocked()===false, '初始不应解锁校本教辅');
  const {st:st2,s}=setup();
  check(API.textbookUnlocked()===true, '省示范+名声600+2名Lv3教练应解锁');
  s.xp[MOD]=0; s.prof[MOD]=0;
  check(API.textbookAuthorEligible(s,MOD)===false, '0基础学生不应能当助编');
  let r=API.startTextbookProject({module:MOD,style:'est',leadId:'c1',studentIds:[s.id]});
  check(r.ok===false, '作者门槛未达时不能开始编研');
  s.xp[MOD]=1250; s.prof[MOD]=65;
  check(API.textbookAuthorEligible(s,MOD)===true, 'A档+熟练60应可作为助编');
}
// 2 无灵感编研：质量上限75、作者收益、无S助编则无突破名额
{
  const {st,s}=setup(); s.xp[MOD]=1500; // A档助编，不是 S
  let r=API.startTextbookProject({module:MOD,style:'est',leadId:'c1',studentIds:[s.id]});
  check(r.ok===true, '合格作者应能开始编研: '+JSON.stringify(r));
  check(st.money===2000000-C.TEXTBOOK.createCost, '编研应扣经费');
  const before={xp:s.xp[MOD],prof:s.prof[MOD],style:s.styleProf.est,author:s.textbookAuthorCount||0};
  for(let i=0;i<C.TEXTBOOK.createWeeks;i++) API.tickTextbookProject();
  const b=st.textbooks[0];
  check(!!b && st.textbookProject===null, '编研应按周完成并生成教辅');
  check(b.quality<=C.TEXTBOOK.noInspirationCap, '无灵感质量不应超过75: '+b.quality);
  check(b.breakthroughCapable===true && b.breakthroughsLeft>=1, '质量≥60即可有突破名额，不要求 S 档助编');
  check(s.xp[MOD]>before.xp && s.prof[MOD]>before.prof && s.styleProf.est>before.style, '作者应获得编写期收益');
  check((s.textbookAuthorCount||0)===1, '作者收益记录缺失');
}
// 3 灵感融合 + 质量突破 + 日常教材从零基础生效
{
  const {st,s}=setup();
  let r=API.startTextbookProject({module:MOD,style:'est',leadId:'c2',studentIds:[s.id]}); check(r.ok,'第二次编研开始');
  const beforeStyle=s.styleProf.est;
  st.pendingIdea={group:'g1',sid:s.id,name:s.name,style:'est',styleName:C.STYLE_DEFS[0].name,module:MOD,chance:0.6,week:st.week,expire:st.week+8};
  const fr=API.useIdeaForTextbook();
  check(fr.ok && fr.match && fr.bonus>=20 && fr.bonus<=30, '灵感融合应成功并给高契合质量加成: '+JSON.stringify(fr));
  check(st.pendingIdea===null, '灵感投入后应被消耗');
  check(st.epiphany && st.epiphany[API.affinityKey ? API.affinityKey('est',MOD) : ('est|'+MOD)] === true, '提案者应获得顿悟');
  check(s.styleProf.est>beforeStyle, '提案者应获得约70%风格熟练');
  check(st.textbookProject.ideas.length===1 && st.textbookProject.inspirationBonus>=20, '项目应记录灵感加成');
  for(let i=0;i<C.TEXTBOOK.createWeeks;i++) API.tickTextbookProject();
  const b=st.textbooks[st.textbooks.length-1];
  check(b.quality>=85 && b.quality<=100, '灵感教辅应可到经典质量区间: '+b.quality);
  check(b.breakthroughCapable===true && (b.breakthroughsLeft||0)>=1, '质量≥60应有突破名额: '+JSON.stringify({cap:b.breakthroughCapable,slots:b.breakthroughsLeft,q:b.quality}));
  // 日常教材：一个 0 XP 学生也可以享受（用户确认取消已有基础上限）
  const zero=st.students[1]; zero.xp[MOD]=0; zero.prof[MOD]=0; zero.groupId='g1';
  const a=API.assignTextbook('g1',MOD,b.id);
  check(a.ok && API.textbookDailyBonus(zero,MOD,'study')>0, '0基础在读学生日常上课应能享受配发教材加成');
  check(API.textbookDailyBonus(zero,MOD,'study')<=C.TEXTBOOK.dailyMaxBonus, '日常加成不应超过18%');
  check(API.textbookDailyBonus(zero,'光学','study')===0, '不匹配模块不应享受日常加成');
  // 实验尚未解锁时应拒配实验教材
  const exp=API.assignTextbook('g1',C.EXPERIMENT.module,b.id); check(!exp.ok,'非实验教辅不能配到实验模块');
}
// 4 普通研习 → 突破研习；作者专用名额；年度刷新
{
  const {st,s}=setup();
  let r=API.startTextbookProject({module:MOD,style:'est',leadId:'c1',studentIds:[s.id]}); check(r.ok,'突破书项目开始');
  for(let i=0;i<C.TEXTBOOK.createWeeks;i++) API.tickTextbookProject();
  const b=st.textbooks[st.textbooks.length-1];
  check(b.breakthroughCapable && b.breakthroughsLeft>=1, '高质量书应有突破资格');
  // 模拟已确认 S 上限、A 档前50%、熟练65
  s.ceil=Object.fromEntries(MODS.map(m=>[m,'S'])); s.scout=C.SCOUT.obsConfirm;
  s.xp[MOD]=1700; s.prof[MOD]=70; s.styleProf.est=70; st.groups[0].stamina=7;
  let stinfo=API.textbookStudyInfo(s.id,b.id);
  check(stinfo && stinfo.normal===true && stinfo.breakthrough===true && stinfo.read===false, '研习门槛状态异常: '+JSON.stringify(stinfo));
  r=API.startTextbookStudy(b.id,s.id,'breakthrough'); check(!r.ok, '未完成普通研习不能直接突破');
  r=API.startTextbookStudy(b.id,s.id,'normal'); check(r.ok, '普通研习应可开始: '+JSON.stringify(r));
  for(let i=0;i<C.TEXTBOOK.ordinaryStudyWeeks;i++) API.tickTextbookStudies();
  check(s.textbookReads && s.textbookReads[b.id], '普通研习完成应记录已读');
  const xpBefore=s.xp[MOD], profBefore=s.prof[MOD];
  r=API.startTextbookStudy(b.id,s.id,'breakthrough'); check(r.ok, '完成普通研习后应可突破: '+JSON.stringify(r));
  for(let i=0;i<C.TEXTBOOK.breakthroughStudyWeeks;i++) API.tickTextbookStudies();
  check(s.xp[MOD]===C.TIER_XP[4], '突破应将 A 档推到 S 档起点 2050: '+s.xp[MOD]);
  check(s.prof[MOD]>profBefore, '突破应附带给熟练收益');
  check((b.authorQuotaUsed||[]).includes(s.id), '作者应使用专用名额，不占普通名额');
  const slotsBefore=b.breakthroughsLeft;
  API.resetTextbookYearSlots();
  check(b.breakthroughsLeft>=slotsBefore && b.breakthroughsLeft===API.textbookSlotCap(b.quality), '年度应重置突破名额');
  // 跨届（换掉原学生）书仍在，但后来者仍需满足读者门槛
  const later=st.students[1]; later.xp[MOD]=0; later.prof[MOD]=0;
  check(API.textbookNormalEligible(later,b)===false, '后来学生仍需达到普通研习门槛');
}
// 5 灵感库：成功讨论自动入库，成熟灵感可用于教辅并消耗次数
{
  const {st,s}=setup();
  st.pendingIdea={group:'g1',sid:s.id,name:s.name,style:'est',styleName:C.STYLE_DEFS[0].name,module:MOD,chance:1,week:st.week,expire:st.week+8};
  const ok=API.resolveIdea('accept'); check(ok===true, '灵感讨论应成功');
  const entry=(st.ideaLibrary||[]).find(e=>e.style==='est'&&e.module===MOD);
  check(entry && entry.uses>=1, '成功讨论应自动沉淀到灵感库: '+JSON.stringify(st.ideaLibrary));
  const r=API.startTextbookProject({module:MOD,style:'est',leadId:'c1',studentIds:[s.id]});
  check(r.ok,'准备灵感库教辅项目: '+JSON.stringify(r));
  const uses0=entry.uses;
  const res=API.useLibraryIdea(entry.id);
  check(res.ok && res.match==='exact' && res.bonus>=20, '成熟灵感应用于完美契合教辅: '+JSON.stringify(res));
  check(entry.uses===uses0-1, '使用成熟灵感应扣1次可用次数');
  check(st.textbookProject.inspirationBonus===res.bonus, '成熟灵感加成应记录到项目');
  const res2=API.useLibraryIdea(entry.id);
  check(res2.ok===false, '同一项目不能重复使用同一条灵感');
}
// 6 经典版竞赛级：质量≥85 经典书可让 S 段后继续增长；全国决赛系数0.94
{
  const {st,s}=setup();
  let r=API.startTextbookProject({module:MOD,style:'est',leadId:'c1',studentIds:[s.id]});
  check(r.ok,'经典书项目开始');
  st.pendingIdea={group:'g1',sid:s.id,name:s.name,style:'est',styleName:C.STYLE_DEFS[0].name,module:MOD,chance:0.6,week:st.week,expire:st.week+8};
  const fr=API.useIdeaForTextbook(); check(fr.ok,'经典书灵感融合');
  for(let i=0;i<C.TEXTBOOK.createWeeks;i++) API.tickTextbookProject();
  const b=st.textbooks[st.textbooks.length-1];
  check(b.quality>=C.TEXTBOOK.classicQuality,'经典书质量应≥85: '+b.quality);
  s.textbookReads={[b.id]:true}; s.xp[MOD]=2050; s.prof[MOD]=90; st.groups[0].stamina=7;
  let inf=API.textbookStudyInfo(s.id,b.id);
  check(inf && inf.mastery===true && (b.masteriesLeft||0)>=1,'经典书应解锁竞赛级研习: '+JSON.stringify({q:b.quality,inf,left:b.masteriesLeft}));
  check(API.ceilFactor(s,MOD)>0.01,'S 档之后普通训练应保留低但真实的成长系数，而非只剩1%');
  const k0=API.knowledgeRate(s,MOD);
  r=API.startTextbookStudy(b.id,s.id,'mastery'); check(r.ok,'竞赛级研习应可开始: '+JSON.stringify(r));
  for(let i=0;i<C.TEXTBOOK.masteryStudyWeeks;i++) API.tickTextbookStudies();
  check(s.xp[MOD]===2350 && API.knowledgeRate(s,MOD)>k0,'S 后竞赛级研习应 +300 XP 并提高知识得分率: '+JSON.stringify({xp:s.xp[MOD],k0,k:API.knowledgeRate(s,MOD)}));
  API.resetTextbookYearSlots(); st.groups[0].stamina=7;
  r=API.startTextbookStudy(b.id,s.id,'mastery'); check(r.ok,'第二次竞赛级应可开始: '+JSON.stringify(r));
  for(let i=0;i<C.TEXTBOOK.masteryStudyWeeks;i++) API.tickTextbookStudies();
  check(s.xp[MOD]===2650 && API.knowledgeRate(s,MOD)>0.95,'S 后最多到 2650 XP，知识得分率约0.96: '+JSON.stringify({xp:s.xp[MOD],k:API.knowledgeRate(s,MOD)}));
  st.groups[0].stamina=7;
  r=API.startTextbookStudy(b.id,s.id,'mastery'); check(!r.ok,'S+ 满 2650 后不能再竞赛级研习');
  check(C.NATION_FINAL_SCALE===0.94,'全国决赛卷面系数应为0.94: '+C.NATION_FINAL_SCALE);
}
// 7 质量反馈：A/S 使用者首次使用 +1质量；反馈可把59推到60并解锁突破资格
{
  const {st,s}=setup();
  s.xp[MOD]=1500; s.prof[MOD]=65;
  let r=API.startTextbookProject({module:MOD,style:'est',leadId:'c1',studentIds:[s.id]}); check(r.ok,'反馈测试编研开始');
  for(let i=0;i<C.TEXTBOOK.createWeeks;i++) API.tickTextbookProject();
  const b=st.textbooks[st.textbooks.length-1];
  b.quality=59; b.breakthroughCapable=false; b.breakthroughsLeft=0;
  API.assignTextbook('g1',MOD,b.id);
  const s2=st.students[1]; s2.groupId='g1'; s2.xp[MOD]=1250; s2.prof[MOD]=60;
  API.noteTextbookDailyUse(s2,MOD);
  check(b.quality===60 && b.feedbackTotal===1 && b.feedbackBonus===1,'A档首次使用应+1质量并记录反馈');
  check(b.breakthroughCapable===true && b.breakthroughsLeft>=1,'反馈跨过60应解锁突破资格');
  API.noteTextbookDailyUse(s2,MOD);
  check(b.feedbackTotal===1,'同一学生同版本不应无限刷反馈');
  const s3=st.students[2]; s3.groupId='g1'; s3.xp[MOD]=2050; s3.prof[MOD]=60;
  API.noteTextbookDailyUse(s3,MOD);
  check(b.quality===61 && b.feedbackTotal===2,'S档使用者应再次+1质量');
}
if(fail.length){ console.error('FAIL 校本教辅：\n - '+fail.join('\n - ')); process.exit(1); }
console.log('PASS 校本教辅：解锁/作者门槛/质量上限/灵感融合/灵感库/日常从零生效/普通与突破研习/经典竞赛级/作者名额/年度刷新 全部通过');
