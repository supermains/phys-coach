// 模拟/综合考在考纲预告年提前引入下一代实验、新模块、新风格（正式比赛不提前）
import fs from 'node:fs'; import vm from 'node:vm';
const code=['rng','data','help','events','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const els=new Map(); const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];}};
const store=new Map(); const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},confirm:()=>true,console,location:{search:'',hash:''},navigator:{userAgent:'node'},URLSearchParams}; sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach, API=sb.window.GameEngine.api, C=G.constants; const fail=[]; const check=(ok,m)=>{if(!ok)fail.push(m);};
G.reset({neutral:true,seed:54}); const st=G.getState();
// gen2预告年：预览卷应含实验，非预览不含
st.week=API.effectiveWeekOfGen(2)-1;
const noExp=API.makePaper(C.MODULES.slice(),'semi',{});
check(!noExp.some(q=>q.special==='experiment'),'非预览半卷不应含实验');
const expPrev=API.makePaper(C.MODULES.slice(),'semi',{preview:true});
check(expPrev.some(q=>q.special==='experiment'),'预告年模拟/综合考应提前含实验');
check(expPrev.reduce((n,q)=>n+q.points,0)===400,'预告年含实验后满分应为400');
// gen3预告年：预览卷可出gen3模块/gen3风格；正式gen2卷不提前
st.week=API.effectiveWeekOfGen(3)-1;
const pool=C.MODULES.concat(C.EXTRA_MODULES.map(x=>x.id));
let prevExtra=false, normalExtra=false, prevNewStyle=false, normalNewStyle=false;
for(let i=0;i<120;i++){
  const a=API.makePaper(pool,'final',{preview:true});
  const b=API.makePaper(pool,'final',{contest:true});
  a.forEach(q=>{ if(C.EXTRA_MODULES.some(x=>x.id===q.module&&x.gen===3))prevExtra=true; if(q.style && C.STYLE_DEFS.find(x=>x.id===q.style&&(x.gen||1)===3))prevNewStyle=true; });
  b.forEach(q=>{ if(C.EXTRA_MODULES.some(x=>x.id===q.module&&x.gen===3))normalExtra=true; if(q.style && C.STYLE_DEFS.find(x=>x.id===q.style&&(x.gen||1)===3))normalNewStyle=true; });
}
check(prevExtra,'gen3预告年模拟考未引入理论力学/统计力学');
check(!normalExtra,'正式gen2决赛不应提前出gen3模块');
check(prevNewStyle,'gen3预告年模拟考未引入近似渐近风格');
check(!normalNewStyle,'正式gen2决赛不应提前出gen3风格');
if(fail.length){console.error('FAIL 考纲预告模拟卷：\n - '+fail.join('\n - '));process.exit(1);}
console.log('PASS 考纲预告模拟卷：预告年实验/新模块/新风格提前进入模拟与综合考，正式赛不提前');
