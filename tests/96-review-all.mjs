// 全科复习：复习的全模块槽位可保存进课表并实际对五科生效
import fs from 'node:fs'; import vm from 'node:vm';
const code=['rng','data','help','events','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const els=new Map(); const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];}};
const store=new Map(); const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},confirm:()=>true,console,location:{search:'',hash:''},navigator:{userAgent:'node'},URLSearchParams}; sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach, C=G.constants; const fail=[]; const check=(ok,m)=>{if(!ok)fail.push(m);};
G.reset({neutral:true,seed:68}); const st=G.getState(); st.eventsEnabled=false; st.attention=C.ATTENTION.start; st.groups[0].stamina=3;
const before=Object.fromEntries(st.students.map(s=>[s.id,Object.fromEntries(C.MODULES.map(m=>[m,s.xp[m]||0]))]));
const r=G.setSchedule('g1',[
  {act:'self',mod:C.CAMP_ALL_MODULE},{act:'self',mod:C.CAMP_ALL_MODULE},{act:'self',mod:C.CAMP_ALL_MODULE}
]);
check(r&&r.ok,'全科复习课表应能保存：'+JSON.stringify(r));
const sch=G.getSchedule('g1');
check(sch.every(x=>x.act==='self'&&x.mod===C.CAMP_ALL_MODULE),'全科复习槽位被归一化丢了：'+JSON.stringify(sch));
const rr=G.runSchedule('g1');
check(rr,'全科复习课表应能执行');
check(st.students.every(s=>C.MODULES.every(m=>(s.xp[m]||0)>before[s.id][m])),'全科复习应对五科都增加 XP');
if(fail.length){console.error('FAIL 全科复习：\n - '+fail.join('\n - '));process.exit(1);}
console.log('PASS 全科复习：课表可保存全模块复习选项，执行后五科知识均增长');
