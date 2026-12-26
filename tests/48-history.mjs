// 年度小结 / 校史馆：快照、奖项汇总、去重、趋势 SVG
// 奖项口径以真实比赛契约为准：
//   省一 = awards['一等']，省二 = awards['二等']，省队 = qualifiedIds 长度，
//   金牌/银牌/铜牌 = awards，集训队 = teamIds 长度。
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
// 第 1 学年：省复赛（市预赛没有奖项，不进统计）+ 全国决赛
st.contestHistory=[
  { week:6, id:'prov', fieldSize:400,
    results:[{sid:'s1',name:'甲',total:200,award:'一等'},{sid:'s2',name:'乙',total:180,award:'一等'},{sid:'s3',name:'丙',total:120,award:'二等'}],
    awards:{ 一等:['s1','s2'], 二等:['s3'] },
    qualifiedIds:['s1','s2'], teamIds:[] },
  { week:9, id:'nation', fieldSize:200,
    results:[{sid:'s1',name:'甲',total:210,award:'金牌'},{sid:'s2',name:'乙',total:190,award:'银牌'},{sid:'s3',name:'丙',total:150,award:'铜牌'}],
    awards:{ 金牌:['s1'], 银牌:['s2'], 铜牌:['s3'] },
    qualifiedIds:[], teamIds:['s1'] }
];
// 用真实结构：awards[奖项名] = 学生 id 数组
st.students.forEach(s=>Object.keys(s.xp).forEach(m=>s.xp[m]=G.constants.TIER_XP[4]));
check(G.recordYearReport(1)===true,'第 1 学年记录失败');
check(st.yearly.length===1,'没有写入年度报告');
let r=st.yearly[0];
const expected1={省一:2,省二:1,省队:2,金牌:1,银牌:1,铜牌:1,集训队:1};
for(const k of Object.keys(expected1)) check(r.awards[k]===expected1[k],`第 1 学年 ${k} 统计错误：${r.awards[k]}，应为 ${expected1[k]}（${JSON.stringify(r.awards)}）`);
check(r.summary.includes('省一 2')&&r.summary.includes('省队 2')&&r.summary.includes('集训队 1'),'年度摘要没有用统一口径：'+r.summary);
check(r.allS===st.students.length,'全 S 统计不对：'+r.allS);
check(G.recordYearReport(1)===false,'同一学年重复记录');
check(st.yearly.length===1,'重复记录没有去重');

// 第 2 学年：只有省复赛，奖项口径仍应正确
st.contestHistory.push({ week:43, id:'prov', results:[], awards:{ 一等:['s1'], 二等:[] }, qualifiedIds:['s1'], teamIds:[] });
check(G.recordYearReport(2)===true,'第 2 学年记录失败');
check(st.yearly.length===2,'第 2 学年没有写入');
check(st.yearly[1].awards.省一===1&&st.yearly[1].awards.省二===0&&st.yearly[1].awards.省队===1,'第 2 学年奖项汇总不对：'+JSON.stringify(st.yearly[1].awards));

st.ui.historyOpen=true; st.ui.historyYear=2;
sb.GameUI.render();
const html=els.get('app').innerHTML;
check(html.includes('校史馆')&&html.includes('第 2 学年'),'校史馆没有渲染');
check(html.includes('trend-svg'),'校史馆没有趋势图');
check(html.includes('省一')&&html.includes('集训队'),'校史馆缺少奖项信息');
// 详情页展示的年度数据应与快照一致（省一 2、省队 2、集训队 1）
const y1=st.yearly[0];
check(html.includes(`>${y1.awards.省一}</b>`),'校史馆省一数值没有渲染：'+y1.awards.省一);

if(fail.length){console.error('FAIL:\n'+fail.join('\n'));process.exit(1);}
console.log('PASS: 年度报告（真实奖项口径 / 快照 / 去重 / 校史馆 / 趋势图）');
