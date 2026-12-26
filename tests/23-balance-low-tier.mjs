// v12.1 低等级补强：D/C 复习不再鸡肋；习题课低等级能练出可观熟练/风格
import fs from 'node:fs'; import vm from 'node:vm';
const code=['rng','data','help','events','art','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const els=new Map(); const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];},createElement(){return {innerHTML:'',querySelector(){return null;}};},documentElement:{getAttribute(){return null;},setAttribute(){},removeAttribute(){}},body:{appendChild(){}}};
const store=new Map(); const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},confirm:()=>true,console,location:{search:'',hash:''},navigator:{userAgent:'node'},URLSearchParams,setTimeout:()=>1,setInterval:()=>1,clearInterval:()=>{},requestAnimationFrame:()=>1}; sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach, C=sb.window.PhysCoach.constants, E=sb.window.GameEngine.api;
const MODS=['力学','电磁学','热学','光学','近代物理']; const fail=[]; const check=(ok,m)=>{if(!ok)fail.push(m);};
const avg=a=>a.reduce((n,v)=>n+v,0)/a.length;
check(C.ACTS.self.levelGain.D===18 && C.ACTS.self.levelGain.C===26 && C.ACTS.self.levelGain.B===28 && C.ACTS.self.levelGain.A===32 && C.ACTS.self.levelGain.S===39,'复习 levelGain 不是 v12.1 数值');
check(C.ACTS.self.stress===7,'复习压力应为7');
check(C.BASE_PROF_GAIN.join(',')==='6,6,6,7,9','BASE_PROF_GAIN 不是 v12.1 数值');
check(C.BASE_STYLE_GAIN.join(',')==='4,4,4,4,5','BASE_STYLE_GAIN 不是 v12.1 数值');
check(C.DRILL_XP_GAIN.join(',')==='10,12,13,15,19','DRILL_XP_GAIN 不是 v12.1 数值');

function prep(tier){
  G.reset({neutral:true,seed:500}); const st=G.getState(); st.eventsEnabled=false; st.stamina=3;
  const xp=tier==='D'?0:240;
  st.students.forEach(s=>{ MODS.forEach(m=>{ s.xp[m]=xp; s.prof[m]=50; }); C.STYLE_DEFS.forEach(x=>{ s.styleProf[x.id]=35; }); s.stress=0; });
  return st;
}
function measure(tier, fn, n=40){
  const out={xp:0,prof:0,style:0,stress:0};
  for(let i=0;i<n;i++){
    const st=prep(tier); const s=st.students[0];
    const bx=MODS.reduce((a,m)=>a+s.xp[m],0), bp=MODS.reduce((a,m)=>a+(s.prof[m]||0),0), bs=Object.values(s.styleProf).reduce((a,v)=>a+v,0);
    fn(st);
    out.xp += MODS.reduce((a,m)=>a+s.xp[m],0)-bx;
    out.prof += MODS.reduce((a,m)=>a+(s.prof[m]||0),0)-bp;
    out.style += Object.values(s.styleProf).reduce((a,v)=>a+v,0)-bs;
    out.stress += s.stress;
  }
  return {xp:out.xp/n,prof:out.prof/n,style:out.style/n,stress:out.stress/n};
}
{
  const revD=measure('D',st=>G.act('self','力学','s1'));
  const revC=measure('C',st=>G.act('self','力学','s1'));
  const allD=measure('D',st=>G.act('self',C.CAMP_ALL_MODULE,'s1'));
  check(revD.prof===2 && revC.prof===2,'复习单科应给熟练 +2：D '+revD.prof+' C '+revC.prof);
  check(allD.prof===10,'全科复习应五科各 +2（共+10）：'+allD.prof);
  check(Math.abs(revD.stress-7)<0.8 && Math.abs(revC.stress-7)<0.8,'复习压力均值应约7：D '+revD.stress.toFixed(1)+' C '+revC.stress.toFixed(1));
  check(revD.xp>=40 && revC.xp>=60,`复习低等级知识收益仍过低：D ${revD.xp.toFixed(1)} C ${revC.xp.toFixed(1)}`);
  check(revD.xp<revC.xp,'复习知识收益应随等级上升');
  const clsD=measure('D',st=>G.act('class','力学','s1'));
  const clsC=measure('C',st=>G.act('class','力学','s1'));
  check(revD.xp>=clsD.xp*0.30 && revD.xp<=clsD.xp*0.55,`D复习/知识课比例异常：${(revD.xp/clsD.xp).toFixed(2)}`);
  check(revC.xp>=clsC.xp*0.45 && revC.xp<=clsC.xp*0.75,`C复习/知识课比例异常：${(revC.xp/clsC.xp).toFixed(2)}`);
  check(allD.xp>revD.xp,'全科复习知识应高于单科复习');
}
{
  const dD=measure('D',st=>G.act('drill','力学','s1',{mode:'combo',style:'est'}));
  const dC=measure('C',st=>G.act('drill','力学','s1',{mode:'combo',style:'est'}));
  check(dD.prof>=4.5,'D 习题课熟练收益仍过低：'+dD.prof.toFixed(1));
  check(dC.prof>=4.5,'C 习题课熟练收益仍过低：'+dC.prof.toFixed(1));
  check(dD.style>=3,'D 习题课风格收益仍过低：'+dD.style.toFixed(1));
  check(dC.style>=3,'C 习题课风格收益仍过低：'+dC.style.toFixed(1));
  check(dD.xp>=15 && dC.xp>=20,`习题课附带知识仍过低：D ${dD.xp.toFixed(1)} C ${dC.xp.toFixed(1)}`);
  check(dD.prof>2.5 && dC.prof>3.5,'习题课低等级熟练没有相对旧版提升');
}
if(fail.length){console.error('FAIL 低等级平衡：\n - '+fail.join('\n - '));process.exit(1);}
console.log('PASS 低等级平衡：复习 +2熟练/压力7/知识提升；D/C 习题课熟练≈6、风格≈4；知识课仍为主粮');
