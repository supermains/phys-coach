// 校友 UI：统计、筛选、毕业去向列表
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
const st=G.getState();
st.alumni=[
 {season:1,name:'校友甲',award:'省一',academicAvg:660,sprint:30,finalAcademic:690,university:'C9',selfAdmit:false},
 {season:2,name:'校友乙',award:'金牌',academicAvg:670,sprint:35,finalAcademic:705,university:'top2',selfAdmit:true},
 {season:2,name:'校友丙',award:'省队',academicAvg:640,sprint:30,finalAcademic:670,university:'顶尖 985',selfAdmit:false},
 {season:3,name:'校友丁',award:'无',academicAvg:600,sprint:20,finalAcademic:620,university:'211',selfAdmit:false}
];
G.openAlumni();
let html=els.get('app').innerHTML;
check(html.includes('alumni-overlay')&&html.includes('校友'),'校友弹窗没有渲染');
check(html.includes('top2')&&html.includes('校友乙')&&html.includes('校友丁'),'校友名单不完整');
check(html.includes('top2</span><b>1')||html.includes('top2</span><b>1</b>'),'top2 统计不对');
st.ui.alumniFilter='top2'; sb.GameUI.render();
html=els.get('app').innerHTML;
check(html.includes('校友乙')&&!html.includes('校友甲'),'校友筛选没有生效');
st.ui.alumniFilter='all'; sb.GameUI.render();
html=els.get('app').innerHTML;
check(html.includes('校友甲')&&html.includes('校友乙'),'取消筛选失败');
if(fail.length){console.error('FAIL:\n'+fail.join('\n'));process.exit(1);}
console.log('PASS: 校友 UI（统计/筛选/名单/关闭）');
