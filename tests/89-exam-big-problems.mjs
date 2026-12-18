// 综合大题：理论5~8道，每道2~4小问，每题总分为5的倍数，合计320；实验2×40=80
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
G.reset({ neutral: true });
G.getState().week = API.effectiveWeekOfGen(2) + 1;   // 实验解锁后：检查理论大题 + 实验 2×40
let counts=new Set();
function checkTheory(p, label){
  const th=p.filter(q=>q.section==='theory'); const nos=[...new Set(th.map(q=>q.parentNo))];
  counts.add(nos.length);
  check(nos.length>=5&&nos.length<=8, `${label} 理论大题数不在5~8：${nos.length}`);
  check(th.reduce((n,q)=>n+q.points,0)===320, `${label} 理论总分不是320`);
  nos.forEach(no=>{
    const qs=th.filter(q=>q.parentNo===no); const tot=qs.reduce((n,q)=>n+q.points,0);
    check(qs.length>=2&&qs.length<=4, `${label} 第${no}题小问数不在2~4：${qs.length}`);
    check(tot>0&&tot%5===0, `${label} 第${no}题总分不是5的倍数：${tot}`);
    check(new Set(qs.map(q=>q.subNo)).size===qs.length, `${label} 第${no}题 subNo 重复`);
  });
  check(th.every(q=>Number.isInteger(q.points)&&q.points>0&&q.points%5===0), `${label} 小问分值不是正的5倍数`);
}
for(const diff of ['prelim','semi','final']){
  for(let i=0;i<60;i++){
    const p=API.makePaper(MODS.slice(),diff,{contest:true});
    checkTheory(p,diff);
    const exp=p.filter(q=>q.section==='experiment');
    check(exp.length===4 && new Set(exp.map(q=>q.parentNo)).size===2, `${diff} 实验不是2道大题×2小问`);
    if(exp.length){
      const by={}; exp.forEach(q=>{by[q.parentNo]=(by[q.parentNo]||0)+q.points;});
      check(Object.values(by).every(v=>v===40), `${diff} 实验大题不是各40分：`+JSON.stringify(by));
      check(exp.every(q=>q.style==null), `${diff} 实验题不应有风格`);
    }
  }
}
check(counts.size>=3, '理论大题数没有随机变化（应覆盖5~8的多数）：'+JSON.stringify([...counts]));
// 模块考：只抽该模块，但仍是综合大题
const mp=API.makePaper(['力学'],'semi',{noExperiment:true});
check(mp.every(q=>q.module==='力学'), '模块考模板出现了其他模块');
checkTheory(mp,'模块考');
if(fail.length){ console.error('FAIL 综合大题：\n - '+fail.join('\n - ')); process.exit(1); }
console.log('PASS 综合大题：理论5~8道/每道2~4小问/每题总分5的倍数/合计320；实验2×40=80；模块考与随机覆盖 全部通过');
