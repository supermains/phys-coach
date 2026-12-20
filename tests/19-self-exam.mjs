// v12 自命题系统：解锁、命题项目、质量/倍率、经验成长、自命题考试、旧档迁移、UI
import fs from 'node:fs'; import vm from 'node:vm';
const code=['rng','data','help','events','art','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const fail=[]; const check=(ok,m)=>{if(!ok)fail.push(m);};
function boot(){
  const els=new Map(); const body={appendChild(){}};
  const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{},scrollHeight:0,scrollTop:0});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];},createElement(){return {innerHTML:'',querySelector(){return null;},firstElementChild:null,remove(){},style:{}};},documentElement:{getAttribute(){return null;},setAttribute(){},removeAttribute(){}},body};
  const store=new Map(); const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  const sb={document,localStorage,confirm:()=>true,console,location:{search:'',hash:''},navigator:{userAgent:'node'},URLSearchParams,setTimeout:()=>1,setInterval:()=>1,clearInterval:()=>{},requestAnimationFrame:()=>1}; sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
  return {G:sb.window.PhysCoach, UI:sb.window.GameUI, E:sb.window.GameEngine.api, C:sb.window.PhysCoach.constants, els, store};
}
function setup(h, opts={}){
  const {G,E}=h; G.reset({neutral:true,seed:opts.seed||31});
  const st=G.getState(); st.eventsEnabled=false; st.money=500000; st.schoolRating=opts.rating??3;
  st.coach.level=opts.mainLevel??3; st.coach.skills.teaching=opts.teaching??2;
  const ctId=opts.contractor||'tianli';
  st.contract = opts.noContract ? null : { id: ctId, lastSwitchWeek: 1 };
  if (!opts.noCoach) {
    st.coachList=[{id:'c1',name:'李老师',level:opts.coachLevel??1,groupId:'g1',training:null,degraded:false}];
    const c=st.coachList[0]; E.ensureSelfCoachSetting(c);
    c.setting.xp=opts.xp??0; c.setting.level=E.selfSettingLevel(c.setting.xp);
  } else st.coachList=[];
  st.ui.tab='admin'; st.ui.adminTab='exam'; st.stamina=3;
  return st;
}
function makePaper(h, opts={}){
  const {E}=h; const r=E.startSelfPaperProject({authorCoachId:'c1',scope:opts.scope||'full',module:opts.module||'力学',styleFocus:opts.styleFocus||'balanced',difficulty:opts.difficulty||'prelim'});
  if(!r.ok) throw new Error('start project failed: '+r.msg);
  E.tickSelfPaperProject(); E.tickSelfPaperProject(); E.tickSelfPaperProject();
  return h.G.getState().authoredPapers[h.G.getState().authoredPapers.length-1];
}
{
  const h=boot(); const {G,E,C,els}=h;
  const st=setup(h,{noContract:true,noCoach:true});
  check(E.selfExamUnlocked()===false,'无机构/无教练不应解锁');
  let r=E.startSelfPaperProject({authorCoachId:'c1',scope:'full',difficulty:'prelim'});
  check(!r.ok,'未解锁时开始命题应失败');
  st.contract={id:'tianli'};
  check(E.selfExamUnlocked()===false,'只有机构、无外校教练不应解锁');
  st.coachList=[{id:'c1',name:'李老师',level:1,groupId:'g1',training:null,degraded:false}];
  check(E.selfExamUnlocked()===true,'签约机构+外校教练应解锁');
  check(C.SELF_EXAM.thresholds.join(',')==='0,90,230,470,820','命题门槛常量不符');
  check(C.SELF_EXAM.promoMul.join(',')==='1,1.28,1.64','升级倍率常量不符');
  check(C.SELF_EXAM.coachGrowthMul.join(',')==='1,1.45,1.85','成长倍率常量不符');

  // UI：未解锁、无卷时不应出现命题室页签；解锁后出现
  st.ui.tab='admin'; st.ui.adminTab='source'; h.UI.render();
  // 刚才是无机构/无教练的状态，恢复后应出现
  st.coachList=[{id:'c1',name:'李老师',level:1,groupId:'g1',training:null,degraded:false}]; E.ensureSelfCoachSetting(st.coachList[0]);
  h.UI.render();
  check(els.get('app').innerHTML.includes('命题室'),'解锁后行政楼应出现命题室页签');

  // 难度门槛
  st.ui.selfAuthorId='c1';
  check(!E.startSelfPaperProject({authorCoachId:'c1',scope:'full',difficulty:'semi'}).ok,'命题Lv1不能出复赛卷');
  check(!E.startSelfPaperProject({authorCoachId:'c1',scope:'full',difficulty:'final'}).ok,'命题Lv1不能出决赛卷');
  st.coachList[0].setting.xp=90; st.coachList[0].setting.level=E.selfSettingLevel(90);
  check(E.startSelfPaperProject({authorCoachId:'c1',scope:'module',module:'力学',difficulty:'semi',styleFocus:'balanced'}).ok,'命题Lv2应能出复赛卷');
  const moneyBefore=st.money;
  check(!!st.examPaperProject,'开始后应有进行中项目');
  check(st.money===moneyBefore,'自命题出卷不应花经费');
  check(st.examPaperProject.leftWeeks===3,'出卷周期应为3回合');
  check(!E.startSelfPaperProject({authorCoachId:'c1',scope:'full',difficulty:'prelim'}).ok,'同时只能一个命题项目');
  // 暂停与恢复（契约中断）
  E.tickSelfPaperProject(); check(st.examPaperProject && st.examPaperProject.leftWeeks===2,'第一回合后剩余2回合');
  const keepContract=st.contract; st.contract=null; E.tickSelfPaperProject();
  check(st.examPaperProject && st.examPaperProject.leftWeeks===2 && st.examPaperProject.paused===true,'失去机构后项目应暂停');
  st.contract=keepContract; E.tickSelfPaperProject();
  check(st.examPaperProject && st.examPaperProject.leftWeeks===1 && st.examPaperProject.paused===false,'恢复机构后项目继续');
  E.tickSelfPaperProject();
  check(st.examPaperProject===null && st.authoredPapers.length===1,'3回合后应完成出卷');
  check(st.authoredPapers[0].uses===0 && st.coachList[0].setting.papers===1,'新卷 uses=0、作者出卷数+1');
  check(st.money===moneyBefore,'完成出卷也不应扣经费');
  // 作者离队：未完成项目取消，不卡槽
  const r2=E.startSelfPaperProject({authorCoachId:'c1',scope:'full',difficulty:'prelim'});
  check(r2.ok,'应能开始第二个项目');
  const savedCoach=st.coachList[0]; st.coachList=[]; E.tickSelfPaperProject();
  check(st.examPaperProject===null,'作者离队后未完成项目应取消');
  st.coachList=[savedCoach]; E.ensureSelfCoachSetting(savedCoach);
}
{
  const h=boot(); const st=setup(h,{coachLevel:1,xp:0});
  const p=makePaper(h,{scope:'module',module:'力学',styleFocus:'est',difficulty:'prelim'});
  const big=new Set(p.paper.map(q=>q.parentNo)).size;
  check(big>=5 && big<=8,`自命题大题数应5~8：${big}`);
  check(p.paper.reduce((n,q)=>n+q.points,0)===320,'自命题理论总分应320');
  check(p.paper.every(q=>q.section==='theory'),'MVP自命题不应有实验题');
  check(p.paper.every(q=>q.style==='est'),'指定风格时理论题应集中该风格');
  check(p.paper.every(q=>q.module==='力学'),'单科卷应只考所学科');
  check(p.quality<=55,'新手（xp<60）自命题质量应≤55');
  check(p.uses===0,'新卷未使用');
  check(st.coachList[0].setting.xp===0,'出卷本身不应给命题经验');
  // 高等级教练写决赛综合卷
  h.E.reset; // no-op; keep
  const st2=setup(h,{coachLevel:3,xp:230,mainLevel:5,teaching:5,rating:4,contractor:'bozhihui'});
  st2.coachList[0].setting.level=h.E.selfSettingLevel(230);
  const p2=makePaper(h,{scope:'full',styleFocus:'balanced',difficulty:'final'});
  check(p2.paper.every(q=>q.section==='theory'),'自命题决赛卷仍不应有实验题');
  check(p2.paper.reduce((n,q)=>n+q.points,0)===320,'自命题决赛卷总分应320');
  check(p2.quality>60,'高配Lv3教练决赛卷应高于外购基准');
  check(p2.paper.length>=10,'综合卷应有多个小问');
}
{
  const h=boot(); const st=setup(h,{coachLevel:1,xp:0}); const c=st.coachList[0];
  // 新手封顶
  const novice=h.E.selfCoachQualityRange(c,'prelim');
  check(novice.lo<=55 && novice.hi<=55,'新手范围应封顶55');
  // 公式校验（随机取0）
  c.setting.xp=60; c.setting.level=h.E.selfSettingLevel(60);
  const raw=h.E.selfQualityForRaw(c,'prelim',0);
  const rawVal=34+(h.E.selfSettingLevel(60)-1)*6 + h.E.selfXpProgress(60)*8 + (c.level-1)*3;
  const base=Math.max(20,Math.min(50,Math.round(rawVal)));
  const expect=Math.max(20,Math.min(96,Math.round(base*h.E.selfPromoMul(c)*h.E.selfHeadCoachMul()*h.E.selfSchoolMul())));
  check(raw===expect,`质量公式不一致：实际${raw} 期望${expect}`);
  // 主教练/学校只做倍率：提升主教练/学校/机构后质量应放大
  const before=h.E.selfQualityForRaw(c,'prelim',0);
  st.coach.skills.teaching=5; st.coach.level=5; st.schoolRating=4; st.contract={id:'bozhihui'};
  const after=h.E.selfQualityForRaw(c,'prelim',0);
  check(after>before,`主教练/学校倍率应提高质量：${before}→${after}`);
  check(Math.abs(h.E.selfHeadCoachMul()-1.115)<1e-9,'主教练倍率公式错误');
  check(Math.abs(h.E.selfSchoolMul()-1.07)<1e-9,'学校倍率公式错误');
  // 教练升级倍率（只影响之后新卷，旧卷不变）
  const p=makePaper(h,{scope:'full',difficulty:'prelim'});
  const oldQ=p.quality;
  c.level=3; h.E.ensureSelfCoachSetting(c);
  check(p.quality===oldQ,'教练升级不应改变已有旧卷质量');
  check(Math.abs(h.E.selfPromoMul(c)-1.64)<1e-9,'Lv3教练升级倍率应为1.64');
  // 新卷质量上限/提升（同一状态，升级后新卷应高于旧卷，用范围验证）
  const oldRangeAtLv1={...h.E.selfCoachQualityRange({...c, level:1, setting:{...c.setting}}, 'prelim')};
  const newRange=h.E.selfCoachQualityRange(c,'prelim');
  check(newRange.lo>=oldRangeAtLv1.lo,'Lv3新卷范围不应低于Lv1同状态新卷范围');
  // 复用衰减与质量倍率
  check(h.E.selfUseFactor(0)===1 && h.E.selfUseFactor(1)===0.75 && h.E.selfUseFactor(4)===0.35,'复用衰减表错误');
  check(h.E.selfUseFactor(99)===0.35,'复用衰减应封底0.35');
  check(h.E.selfQualityMul(60)===1,'质量60应=×1.00');
  check(h.E.selfQualityMul(96)>h.E.selfQualityMul(80) && h.E.selfQualityMul(80)>h.E.selfQualityMul(60),'质量倍率应随质量上升');
  check(h.E.selfQualityMul(30)<1,'低于60的质量倍率应<1');
}
{
  const h=boot(); const st=setup(h,{coachLevel:1,xp:0,mainLevel:3,teaching:2,rating:3}); const c=st.coachList[0];
  const p=makePaper(h,{scope:'module',module:'力学',difficulty:'prelim'});
  const n=h.E.selfCoachQualityRange(c,'prelim'); // current after maybe xp0
  // 进行自命题考试
  st.ui.selfPaperId=p.id; st.ui.act='selfExam'; st.stamina=3;
  const money=st.money; const heatBefore=JSON.stringify(st.heat||{});
  const ok=h.G.act('selfExam','力学',st.students[0].id);
  check(ok===true,'自命题考试动作应成功');
  check(st.stamina===1,'自命题考试消耗2点体力');
  check(st.money===money,'自命题考试不应花经费');
  check(p.uses===1,'自命题考试后 paper.uses=1');
  check(st.lastExam && st.lastExam.kind==='self','考试成绩记录 kind 应为 self');
  check(st.lastExam.selfMeta && st.lastExam.selfMeta.useNo===1 && st.lastExam.selfMeta.useFactor===1,'自命题首用元数据错误');
  check(st.lastExam.selfMeta.gainXp>0,'作者应获得首次命题经验');
  check(c.setting.uses===st.lastExam.entries.length,'被考人次应按实际参考人数累加');
  check(JSON.stringify(st.heat||{})===heatBefore,'自命题考试不计入外购卷热度');
  const xp1=c.setting.xp;
  const expectXp=Math.round((h.C.SELF_EXAM.xpBase + p.quality*h.C.SELF_EXAM.xpQualityMul)*st.lastExam.entries.length*h.E.selfCoachGrowthMul(c)*1);
  check(Math.abs(xp1-expectXp)<=1,`首次命题经验公式不符：实际${xp1} 期望${expectXp}`);
  const firstGain=st.lastExam.entries.reduce((n,e)=>n+e.gain,0);
  // 第二次同卷：经验与收益衰减
  st.stamina=3; st.ui.selfPaperId=p.id;
  const xpBefore2=c.setting.xp;
  const ok2=h.G.act('selfExam','力学',st.students[0].id);
  check(ok2===true,'第二次自命题考试应成功');
  check(p.uses===2,'第二次后 uses=2');
  check(st.lastExam.selfMeta.useNo===2 && st.lastExam.selfMeta.useFactor===0.75,'第二次复用倍率应为0.75');
  const gain2=st.lastExam.selfMeta.gainXp;
  check(gain2>0 && gain2< (xp1 || 0),'第二次经验应低于按同倍率计算的首用');
  const secondGain=st.lastExam.entries.reduce((n,e)=>n+e.gain,0);
  check(secondGain<=firstGain,'同卷第二次考试总收益不应高于首次');
  // 低质量自命题：质量倍率<1，条目应带 selfMeta 质量
  check(st.lastExam.selfMeta.qualityMul<1,'新手低质量卷的练习倍率应<1');
  // 失去机构+教练后，已有旧卷仍可用（作者不在岗则无经验）
  st.contract=null; st.coachList=[]; st.stamina=3; st.ui.selfPaperId=p.id;
  const xpBefore3=st.lastExam.selfMeta ? c.setting.xp : 0;
  const ok3=h.G.act('selfExam','力学',st.students[0].id);
  check(ok3===true,'失去机构/教练后已有自命题卷仍应可使用');
  check(st.lastExam.selfMeta.gainXp===0,'作者不在岗时不应获得命题经验');
}
{
  // 作者成长速度：同一张质量固定的卷，Lv3 教练获得更多经验
  const h=boot(); const st=setup(h,{coachLevel:1,xp:0}); const c=st.coachList[0];
  const p=makePaper(h,{scope:'full',difficulty:'prelim'});
  st.ui.selfPaperId=p.id; st.stamina=3; h.G.act('selfExam','力学',st.students[0].id);
  const g1=st.lastExam.selfMeta.gainXp;
  // 新建状态复制同卷质量，把教练等级设为3（旧卷质量固定）
  const st2=setup(h,{coachLevel:3,xp:0}); const c2=st2.coachList[0];
  st2.authoredPapers=[JSON.parse(JSON.stringify(p))]; st2.authoredPapers[0].uses=0; st2.authoredPapers[0].quality=p.quality;
  st2.ui.selfPaperId=st2.authoredPapers[0].id; st2.stamina=3;
  h.G.act('selfExam','力学',st2.students[0].id);
  const g3=st2.lastExam.selfMeta.gainXp;
  check(g3>g1,`Lv3教练同质量卷应获得更多经验：Lv1 ${g1} vs Lv3 ${g3}`);
}
{
  // 旧档迁移 + UI 冒烟
  const h=boot(); const st=setup(h,{coachLevel:3,xp:230}); const c=st.coachList[0];
  const p=makePaper(h,{scope:'full',difficulty:'semi'});
  // UI：命题室、新建表单、试卷库、行动面板、预览、结果卡、帮助
  st.ui.tab='admin'; st.ui.adminTab='exam'; h.UI.render();
  let html=h.els.get('app').innerHTML;
  check(html.includes('命题室') && html.includes('命题能力') && html.includes('试卷库'),'命题室 UI 缺少关键区块');
  check(html.includes('开始命题') && html.includes('免费'),'命题室新建表单/免费提示缺失');
  check(html.includes('未使用 · 首次倍率') && html.includes('安排考试'),'试卷库缺少安排考试信息');
  st.ui.selfPaperId=p.id; st.ui.act='selfExam'; st.ui.tab='coach'; st.stamina=3; h.UI.render();
  html=h.els.get('app').innerHTML;
  check(html.includes('自命题考试') && html.includes('选择自命题卷'),'行动面板缺少自命题考试/选卷');
  check(html.includes('本次 ×'),'自命题预览缺少收益倍率');
  h.G.act('selfExam','力学',st.students[0].id); h.UI.render();
  html=h.els.get('app').innerHTML;
  check(html.includes('自命题') && html.includes('作者命题经验'),'结果卡缺少自命题/作者经验信息');
  const replay=h.E.buildLiveReplay('exam',st.lastExam);
  check(replay && replay.students.length===st.lastExam.entries.length,'自命题应支持直播回放');
  st.ui.helpOpen=true; st.ui.helpSection='selfExam'; h.UI.render();
  check(h.els.get('app').innerHTML.includes('培养外校教练出卷'),'帮助缺少自命题章节');
  st.ui.helpOpen=false;
  // 旧档缺少自命题字段/教练 setting 时迁移补齐
  h.E.save();
  const key='phys-coach-sim-v1';
  const raw=JSON.parse(h.store.get(key));
  delete raw.authoredPapers; delete raw.examPaperProject; delete raw.nextSelfPaperId; delete raw.lastSelfPaperResult;
  (raw.coachList||[]).forEach(x=>{ delete x.setting; });
  h.store.set(key, JSON.stringify(raw));
  const loaded=h.E.load();
  check(!!loaded,'旧档应能读档');
  check(Array.isArray(loaded.authoredPapers) && loaded.authoredPapers.length===0,'旧档迁移应补 authoredPapers=[]');
  check(loaded.examPaperProject===null,'旧档迁移应补 examPaperProject=null');
  check(loaded.coachList.every(x=>x.setting && x.setting.level>=1 && typeof x.setting.xp==='number'),'旧档迁移应为外校教练补 setting');
}
if(fail.length){console.error('FAIL 自命题系统：\n - '+fail.join('\n - '));process.exit(1);}
console.log('PASS 自命题系统：解锁/免费项目/质量倍率/新手与旧卷/用卷经验/复用衰减/行动与UI/旧档迁移');
