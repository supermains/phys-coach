// v11 考纲降权：模块/风格权重、gen3/4成长倍率、决赛难度封顶（含模拟考同步）
import fs from 'node:fs'; import vm from 'node:vm';
const code=['rng','data','help','events','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const els=new Map(); const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];}};
const store=new Map(); const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},confirm:()=>true,console,location:{search:'',hash:''},navigator:{userAgent:'node'},URLSearchParams}; sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach, API=sb.window.GameEngine.api, C=G.constants; const fail=[]; const check=(ok,m)=>{if(!ok)fail.push(m);};
const close=(a,b)=>Math.abs(a-b)<0.011;
// weights
{
 const M=C.MODULE_WEIGHTS.nation;
 check(close(M['力学'],0.20)&&close(M['电磁学'],0.20)&&close(M['热学'],0.14)&&close(M['光学'],0.14)&&close(M['近代物理'],0.14),'基础五科权重不对');
 check(close(M['理论力学'],0.06)&&close(M['统计力学'],0.06)&&close(M['电动力学'],0.03)&&close(M['量子力学'],0.03),'gen3/gen4模块权重不对');
 const base=M['力学']+M['电磁学']+M['热学']+M['光学']+M['近代物理'];
 check(Math.abs(base-0.82)<1e-9,'基础五科权重和应为0.82: '+base);
 const F=C.STYLE_WEIGHTS.final;
 check(close(F.est,0.17)&&close(F.sym,0.23)&&close(F.crit,0.18)&&close(F.math,0.22)&&close(F.calc,0.10)&&close(F.approx,0.06)&&close(F.var,0.04),'final风格权重不对');
 const sum=Object.values(F).reduce((a,b)=>a+b,0);check(Math.abs(sum-1)<0.002,'final风格权重和应约1: '+sum);
 check(close(C.STYLE_WEIGHTS.prelim.approx,0.0122)&&close(C.STYLE_WEIGHTS.prelim.var,0.0091),'prelim gen3/gen4风格权重未归一');
 // growth
 check(Math.abs(API.moduleGainMul('理论力学')-0.80)<1e-9,'gen3成长倍率应为0.80');
 check(Math.abs(API.moduleGainMul('量子力学')-0.70)<1e-9,'gen4成长倍率应为0.70');
 check(Math.abs(C.REFORM.gainMul[2]-0.85)<1e-9,'gen2成长倍率应保持0.85');
}
// difficulty cap in final papers (contest + non-contest training papers)
{
 G.reset({neutral:true,seed:31}); const st=G.getState(); st.week=API.effectiveWeekOfGen(4)+1;
 check(JSON.stringify(API.paperTierPoolForModule('量子力学','final'))===JSON.stringify(['B']),'gen4题库应只有B');
 const p3=API.paperTierPoolForModule('理论力学','final');check(p3.includes('B')&&p3.includes('A')&&!p3.includes('S'),'gen3题库应只含B/A: '+p3);
 const p1=API.paperTierPoolForModule('力学','final');check(p1.includes('B')&&p1.includes('A')&&p1.includes('S'),'基础模块应仍含B/A/S');
 const pool=C.MODULES.concat(C.EXTRA_MODULES.map(x=>x.id));
 let seen3=false,seen4=false,seenBaseS=false,bad3=false,bad4=false,badNonContest=false;
 for(let i=0;i<160;i++){
   for(const contest of [true,false]){
     const p=API.makePaper(pool,'final',contest?{contest:true}:{});
     p.filter(q=>q.section==='theory').forEach(q=>{
       if(C.EXTRA_MODULES.find(x=>x.id===q.module&&x.gen===3)){seen3=true;if(!['A','B'].includes(q.tier))bad3=true;}
       if(C.EXTRA_MODULES.find(x=>x.id===q.module&&x.gen===4)){seen4=true;if(q.tier!=='B'){ if(contest)bad4=true; else badNonContest=true;}}
       if(C.MODULES.includes(q.module)&&q.tier==='S')seenBaseS=true;
     });
   }
 }
 check(seen3&&seen4,'决赛卷应能抽到gen3/gen4模块');
 check(seenBaseS,'基础模块仍应出现S难度');
 check(!bad3,'gen3模块出现S难度');
 check(!bad4,'正式决赛gen4模块出现非B难度');
 check(!badNonContest,'非正式决赛模拟/综合卷未同步gen4=只B封顶');
}
if(fail.length){console.error('FAIL 考纲降权：\n - '+fail.join('\n - '));process.exit(1);}
console.log('PASS 考纲降权：模块/风格权重、gen3/gen4成长倍率、决赛gen3 B/A与gen4 B难度封顶（含模拟考同步）全部通过');
