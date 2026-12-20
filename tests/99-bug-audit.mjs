// v11.20 综合Bug回归：空名单平均压力不NaN；读档失败不覆盖旧档并提示
import fs from 'node:fs'; import vm from 'node:vm';
const code=['rng','data','help','events','art','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const fail=[]; const check=(ok,m)=>{if(!ok)fail.push(m);};
function boot(store){
  const els=new Map(); const body={appendChild(){}};
  const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{},scrollHeight:0,scrollTop:0});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];},createElement(){return {innerHTML:'',querySelector(){return null;},firstElementChild:null,remove(){}};},documentElement:{getAttribute(){return null;},setAttribute(){},removeAttribute(){}},body};
  const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  const sb={document,localStorage,confirm:()=>true,console,location:{search:'',hash:''},navigator:{userAgent:'node'},URLSearchParams,setTimeout:()=>1,setInterval:()=>1,clearInterval:()=>{},requestAnimationFrame:()=>1}; sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
  return {G:sb.window.PhysCoach,UI:sb.window.GameUI,E:sb.window.GameEngine.api,C:sb.window.PhysCoach.constants,store};
}
{
  const h=boot(new Map()); const {G,UI,E,C}=h; G.reset({neutral:true,seed:11}); const st=G.getState();
  st.ui.act='self'; st.ui.mod=C.CAMP_ALL_MODULE; E.save();
  const loaded=E.load(); check(!!loaded,'保存后应能读档');
  check(loaded && loaded.week===st.week,'读档后周次不一致');
  st.students=[]; check(UI.avgStress()===0,'空名单平均压力应为0而不是NaN：'+UI.avgStress());
  UI.render(); // 空名单渲染不报错
}
{
  const store=new Map([['phys-coach-sim-v1','{坏的存档']]);
  const h=boot(store); const G=h.G;
  check(store.get('phys-coach-sim-v1')==='{坏的存档','读档失败后启动流程覆盖了原始存档');
  check(store.has('phys-coach-sim-v1.corrupt'),'无效存档没有保留到 .corrupt');
  check(G.getState().ui && G.getState().ui.loadFailed===true,'读档失败未标记 loadFailed（无法提示玩家）');
  check(G.getState().week===1,'读档失败后应处于新局初始周');
}
if(fail.length){console.error('FAIL 综合Bug审计：\n - '+fail.join('\n - '));process.exit(1);}
console.log('PASS 综合Bug审计：空名单压力不NaN / 坏档不覆盖并提示');
