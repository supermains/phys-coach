// 公开对手成长 v9.37.3：无隐藏追赶、公开实力榜范围、同辖区/实力接近、入省队才具名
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
check(C.RIVAL_PUBLIC_BAND===8 && C.RIVAL_STYLE_BASE && Math.abs(C.RIVAL_ENV_BASE-0.20)<1e-9, '公开成长常量/范围不对');
// 1) 成长分解守恒；同一学年幂等
{
  G.reset({neutral:true, seed:12345});
  const st=G.getState(); st.week=25;
  const before=st.schools.list.map(x=>x.strength);
  API.updateSchoolsYearly();
  const logs=st.schools.list.map(x=>(x.growthLog||[]).slice(-1)[0]);
  check(logs.every(g=>g && ['base','aceBonus','env','noise','delta'].every(k=>typeof g[k]==='number')), '成长日志字段不全');
  check(st.schools.list.every((x,i)=>Math.abs((x.strength-before[i])-logs[i].delta)<1e-6), '成长 delta 与实力差不对');
  const nBefore=logs.length;
  st.week=48;
  API.updateSchoolsYearly(); // 同一 endedSeason? week48 => seasonOf47=1? 按结束学年；至少不重复旧季节
  check(st.schools.list.every(x=>x.growthLog.length<=12), '成长日志没有上限');
  // 明确同季节幂等：保存当前 lastGrowthSeason 后再调用
  const sw=st.schools; const s0=sw.lastGrowthSeason; const snap=sw.list.map(x=>x.growthLog.length);
  API.updateSchoolsYearly();
  if (sw.lastGrowthSeason===s0) check(sw.list.every((x,i)=>x.growthLog.length===snap[i]), '同一学年重复成长');
}
// 2) 玩家实力不影响对手成长（无 chase）
{
  G.reset({neutral:true, seed:12345});
  const st=G.getState(); st.week=25;
  const baseline=JSON.parse(JSON.stringify(st.schools));
  // 固定到“高一/固定王牌”，避免跨次 reset 的初始随机学校不同干扰；严格只看成长公式是否读玩家实力
  baseline.list.forEach((x,i)=>{ x.ace.grade='高一'; x.ace.power=55+i*2; });
  baseline.lastGrowthSeason=undefined; baseline.growthVersion=0;
  const run=(me)=>{
    st.playerStrength=me; st.schools=JSON.parse(JSON.stringify(baseline));
    API.updateSchoolsYearly();
    return st.schools.list.map(x=>({delta:x.lastGrowth.delta,base:x.lastGrowth.base,aceBonus:x.lastGrowth.aceBonus,env:x.lastGrowth.env,noise:x.lastGrowth.noise}));
  };
  const a=run(10), b=run(95);
  check(JSON.stringify(a)===JSON.stringify(b), '对手成长仍随玩家实力变化（存在隐藏追赶）');
}
// 3) 公开榜单只含同辖区且实力接近
{
  G.reset({neutral:true}); const st=G.getState(); st.playerStrength=50;
  st.schools.list.forEach((x,i)=>{x.strength=[10,43,46,56,70,80,45,60][i]??45;});
  const peers=API.publicPeers();
  check(peers.every(x=>Math.abs(x.strength-50)<=C.RIVAL_PUBLIC_BAND), '公开榜单含实力不接近学校');
  check(!peers.some(x=>x.strength===10||x.strength===70||x.strength===80), '公开榜单含远距离学校');
  check(peers.some(x=>x.strength===46||x.strength===56||x.strength===45), '实力接近的同辖区学校没有进榜');
}
// 4) 省赛 ace 只有公开范围内且进省队才具名；nation 也只沿用这些具名省队 ace
{
  G.reset({neutral:true, seed:7}); const st=G.getState();
  st.week=6; st.money=50000;
  st.students.forEach(s=>{s.xp=Object.fromEntries(MODS.map(m=>[m,1500])); s.stress=0; s.sick=false;});
  st.contests['1:city']={done:true,passedIds:st.students.map(s=>s.id)};
  const peers=API.publicPeers().map(x=>x.id);
  API.runContest('prov');
  const rec=st.lastContest;
  if (rec.aces && rec.aces.length) {
    check(rec.aces.every(a=>peers.includes(a.schoolId)), '省赛具名了公开范围外的学校');
    check(rec.aces.every(a=>a.rank<=Math.max(1,Math.round(rec.fieldSize*0.015))), '省赛具名了没进省队的学校');
    check(rec.peerAces && rec.peerAces.length===rec.aces.length, '省赛 peerAces 没保存');
  }
  // nation：无上一场具名省队 ace 时不应凭空出现 names；有人则沿用并给排名
  G.reset({neutral:true, seed:7}); const s2=G.getState();
  s2.week=9; s2.money=50000;
  s2.students.forEach(s=>{s.xp=Object.fromEntries(MODS.map(m=>[m,1500])); s.stress=0; s.sick=false;});
  s2.contests['1:prov']={done:true, qualifiedIds:s2.students.map(s=>s.id), peerAces:[]};
  API.runContest('nation'); check(!(s2.lastContest.aces && s2.lastContest.aces.length), '全国决赛在无省队具名对手时凭空出现 ace');
  G.reset({neutral:true, seed:7}); const s3=G.getState();
  s3.week=9; s3.money=50000;
  s3.students.forEach(s=>{s.xp=Object.fromEntries(MODS.map(m=>[m,1500])); s.stress=0; s.sick=false;});
  s3.contests['1:prov']={done:true, qualifiedIds:s3.students.map(s=>s.id), peerAces:[{schoolId:'sc0',name:'测试王牌',school:'省实验',power:90}]};
  API.runContest('nation');
  check(s3.lastContest.aces && s3.lastContest.aces.length===1 && s3.lastContest.aces[0].name==='测试王牌', '全国决赛没有沿用上一场具名省队对手');
}
if(fail.length){ console.error('FAIL 公开对手成长：\n - '+fail.join('\n - ')); process.exit(1); }
console.log('PASS 公开对手成长：无隐藏追赶/公开分解/同辖区实力接近榜单/入省队才具名/全国只沿用具名省队对手 全部通过');
