// 年度小结 / 校史馆：快照、奖项汇总、去重、趋势 SVG
import fs from 'node:fs';
import vm from 'node:vm';
const code=['data','help','events','art','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const els=new Map();
const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id);},addEventListener(){},querySelector(){return null;}};
const store=new Map();
const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},confirm:()=>true,console};
sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach;
const fail=[];const check=(ok,msg)=>{if(!ok)fail.push(msg);};

G.reset({neutral:true});
let st=G.getState();
st.contestHistory=[
  {week:6,awards:{省一:['s1','s2'],省二:['s1'],省队:['s1']}},
  {week:9,awards:{金牌:['s1'],集训队:['s1']}}
];
st.students.forEach(s=>Object.keys(s.xp).forEach(m=>s.xp[m]=2000));
check(G.recordYearReport(1)===true,'第 1 学年记录失败');
check(st.yearly.length===1,'没有写入年度报告');
let r=st.yearly[0];
check(r.awards.省一===2&&r.awards.省队===1&&r.awards.金牌===1&&r.awards.集训队===1,'奖项汇总不对：'+JSON.stringify(r.awards));
check(r.allS===st.students.length,'全 S 统计不对：'+r.allS);
check(G.recordYearReport(1)===false,'同一学年重复记录');
check(st.yearly.length===1,'重复记录没有去重');

st.contestHistory.push({week:31,awards:{省一:['s1']}});
check(G.recordYearReport(2)===true,'第 2 学年记录失败');
check(st.yearly.length===2,'第 2 学年没有写入');

st.ui.historyOpen=true; st.ui.historyYear=2;
sb.GameUI.render();
const html=els.get('app').innerHTML;
check(html.includes('校史馆')&&html.includes('第 2 学年'),'校史馆没有渲染');
check(html.includes('trend-svg'),'校史馆没有趋势图');
check(html.includes('省一')&&html.includes('集训队'),'校史馆缺少奖项信息');

if(fail.length){console.error('FAIL:\n'+fail.join('\n'));process.exit(1);}
console.log('PASS: 年度报告（快照/奖项/去重/校史馆/趋势图）');
