// 存档瘦身 v13.1：同一场比赛不再三处重复；awards 不再复制逐题 qs；旧场只留汇总；读档重建 contests/lastContest
import fs from 'node:fs'; import vm from 'node:vm';
const code=['rng','data','help','events','art','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const KEY='phys-coach-sim-v1';
function boot(initial){
  const els=new Map();
  const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{},dataset:{},querySelector(){return null;}});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];}};
  const store=new Map(initial?Object.entries(initial):[]);
  const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  const sb={document,localStorage,confirm:()=>true,console,location:{search:'',hash:''},navigator:{userAgent:'node'},URLSearchParams,setTimeout:()=>1,setInterval:()=>1,clearInterval:()=>{},requestAnimationFrame:()=>1};
  sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code,sb);
  return {sb,G:sb.window.PhysCoach,API:sb.window.GameEngine.api,store};
}
const fail=[]; const check=(ok,m)=>{if(!ok)fail.push(m);};
const env=boot(); env.G.reset({neutral:true,seed:7});
const st=env.G.getState();
function mk(i,week,id){
  const results=Array.from({length:4},(_,j)=>({sid:'s'+j,name:'同学'+j,total:180-j*7,rank:j+1,totalN:4,award:'一等',qs:[{no:'1(1)',module:'力学',points:20,score:16,style:'est',tier:'B',section:'theory',problemPoints:60,parentNo:1,subNo:1,exp:16,tag:''}]}));
  const awards={'一等':results.map(r=>({...r,qs:r.qs.map(q=>({...q}))}))}; // 模拟旧结构：awards 里复制完整 result
  return {id,name:id==='prov'?'省赛':'市预赛',week,sid:i,results,awards,qualifiedIds:['s0','s1'],teamIds:[],passedIds:['s0','s1'],fieldSize:4,reward:1000,bonus:{immediate:400,pool:600,months:12,per:50,remainder:0},lines:[{name:'省一',score:150,total:4}],max:180,paper:[{no:'1(1)'}],aces:[{name:'a',rank:1,school:'x',score:190}],peerAces:[],done:true,empty:false};
}
for(let i=0;i<5;i++){ const week=10+i*20; const rec=mk(i,week,i%2?'prov':'city'); st.contests[(week<33?'1':week<65?'2':'3')+':'+rec.id]=rec; st.lastContest=rec; st.contestHistory.push(rec); }
const oldRaw=JSON.stringify(st);
const oldKB=oldRaw.length;
const r=env.API.save(); check(r!==false,'save 返回 false');
const raw=env.store.get(KEY); const obj=JSON.parse(raw);
check(obj._saveFormat===2,'存档未写 compact 标记');
check(!('contests' in obj),'compact 存档仍存了一份 contests');
check(!('lastContest' in obj),'compact 存档仍存了一份 lastContest');
check(Array.isArray(obj.contestHistory)&&obj.contestHistory.length===5,'contestHistory 长度不对');
check(raw.length<oldRaw.length*0.55,'瘦身幅度不足：'+Math.round(raw.length/1024)+'KB / 原 '+Math.round(oldKB/1024)+'KB');
// 最近 3 场保留逐题/直播；更早 2 场只留摘要
for(let i=0;i<5;i++){
  const h=obj.contestHistory[i]; const full=i>=2;
  check((h.results||[]).length===4,'第 '+i+' 场 results 人数丢了');
  check((h.results||[]).every(r=>r.sid&&r.name&&Number.isFinite(r.total)&&r.award),'第 '+i+' 场分数/名次/奖项摘要丢了');
  if(full){ check((h.results||[]).every(r=>Array.isArray(r.qs)&&r.qs.length),'最近 3 场缺 qs：第 '+i+' 场'); check(Array.isArray(h.paper)&&h.paper.length,'最近 3 场缺 paper：第 '+i+' 场'); }
  else { check((h.results||[]).every(r=>!r.qs),'旧场仍保留 qs：第 '+i+' 场'); check(!h.paper,'旧场仍保留 paper：第 '+i+' 场'); check(h.detailTrimmed===true,'旧场未标 detailTrimmed'); }
  for(const k of Object.keys(h.awards||{})) check(h.awards[k].every(x=>!x.qs&&x.sid&&x.name&&Number.isFinite(x.total)),'awards 仍带重数据：第 '+i+' 场');
}
// 读档重建
const env2=boot({[KEY]:raw}); const s2=env2.G.getState();
check(Object.keys(s2.contests||{}).length===5,'读档后 contests 没重建');
check(Object.values(s2.contests||{}).every(x=>x.done===true),'重建的 contests 缺 done');
check(Object.keys(s2.contests||{}).sort().join(',')==='1:city,1:prov,2:city,3:city,3:prov','contests key 不对：'+Object.keys(s2.contests||{}).join(','));
check(s2.contestHistory.length===5,'读档后 history 长度不对');
check(s2.lastContest===s2.contestHistory[s2.contestHistory.length-1],'lastContest 没有指向 history 最后一场');
check((s2.lastContest.results||[]).some(r=>Array.isArray(r.qs)&&r.qs.length),'lastContest 最近一场缺 qs');
check(s2.lastContest.qualifiedIds.length===2&&s2.lastContest.awards['一等'].length===4,'最近一场晋级/奖项丢了');
check(!s2.contests['1:city'] || s2.contests['1:city'].done,'旧场 contests 状态丢了');
// 旧档（未 compact）也能读，并在下一次保存时自动瘦身
const env3=boot({[KEY]:oldRaw}); const s3=env3.G.getState(); check(s3.contestHistory.length===5,'旧档读入失败');
env3.API.save(); const raw3=env3.store.get(KEY); const obj3=JSON.parse(raw3);
check(obj3._saveFormat===2&&!('contests' in obj3),'旧档保存后未自动瘦身');
const env4=boot({[KEY]:raw3}); check(env4.G.getState().lastContest&&env4.G.getState().contests['5:prov']===undefined,'旧档瘦身后读档失败');
if(fail.length){ console.error('FAIL 存档瘦身：\n - '+fail.join('\n - ')); process.exit(1); }
console.log('PASS 存档瘦身：去重 contests/lastContest、awards 摘要化、旧场只留汇总、读档重建、旧档自动迁移');
