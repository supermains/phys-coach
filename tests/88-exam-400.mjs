// 考试 320→400：一开始只有理论320；实验解锁后理论320+实验80；模块考/市预赛保持理论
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
const MODS=C.MODULES, EXP=C.EXPERIMENT.module;
const sum=a=>a.reduce((n,q)=>n+q.points,0);
G.reset({ neutral: true });
const st=G.getState();
// 实验解锁前：理论320 only
check(API.experimentAvailable()===false, '开局不该已解锁实验考试');
const before=API.makePaper(MODS.slice(),'semi',{contest:true});
check(API.paperMax(before)===320 && !API.paperHasExperiment(before), '解锁前应只有理论320');
check(API.paperTheoryMax(before)===320 && API.paperExperimentMax(before)===0, '解锁前理论/实验满分不对');
// 实验解锁后：理论320 + 实验80 = 400（不是理论240）
st.week=API.effectiveWeekOfGen(2)+1;
check(API.experimentAvailable()===true, '第2代后实验应可考');
const after=API.makePaper(MODS.slice(),'semi',{contest:true});
check(API.paperHasExperiment(after) && API.paperMax(after)===400, '解锁后综合卷应为400含实验');
check(API.paperTheoryMax(after)===320, '解锁后理论仍应是320：'+API.paperTheoryMax(after));
check(API.paperExperimentMax(after)===80, '实验应为80：'+API.paperExperimentMax(after));
check(sum(after.filter(q=>q.section==='experiment'))===80, '实验小问总分不是80');
check(after.filter(q=>q.section==='experiment').every(q=>q.module===EXP && q.style==null), '实验题模块/风格不对');
// 模块考/市预赛：noExperiment 保持理论320
const modPe=API.makePaper(['力学'],'semi',{noExperiment:true});
check(API.paperMax(modPe)===320 && !API.paperHasExperiment(modPe), '模块考不应有实验');
check(modPe.every(q=>q.module==='力学'), '模块考不应出现其他模块');
const cityPe=API.makePaper(MODS.slice(),'prelim',{contest:true,noExperiment:true});
check(API.paperMax(cityPe)===320 && !API.paperHasExperiment(cityPe), '市预赛不应有实验');
// 分数上限与返回字段
const stu=st.students[0]; stu.stress=0;
const scored=API.scorePaper(stu, after, false);
check(scored.max===400 && scored.total>=0 && scored.total<=400, 'scorePaper 满分/得分越界：'+JSON.stringify({max:scored.max,total:scored.total}));
check(scored.theoryScore>=0 && scored.theoryScore<=320 && scored.experimentScore>=0 && scored.experimentScore<=80, '分区得分越界');
check(scored.questions.every(q=>q.section==='theory'||q.section==='experiment'), '评分后缺少 section');
// withTags 保留大题/小问定位
const tagged=API.withTags(stu, scored.questions);
check(tagged.every(q=>q.parentNo!=null && q.subNo!=null && q.exp!=null), 'withTags 丢掉了 parentNo/subNo/exp');
// 模拟考排名按满分同比例缩放
check(API.mockRankOf(200,'prelim',320).rank === API.mockRankOf(250,'prelim',400).rank, '模拟考400分制排名没有按满分缩放');
if(fail.length){ console.error('FAIL 320→400 考试：\n - '+fail.join('\n - ')); process.exit(1); }
console.log('PASS 320→400：解锁前理论320 / 解锁后320+80 / 模块考与市预赛320 / 评分/回放字段/排名缩放 全部通过');
