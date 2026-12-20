// 同周多组综合考试都必须进入直播队列；考试记录带唯一 examId/组名
import fs from 'node:fs'; import vm from 'node:vm';
const code=['rng','data','help','events','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const els=new Map(); const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];}};
const store=new Map(); const sb={document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},confirm:()=>true,console,location:{search:'',hash:''},navigator:{userAgent:'node'},URLSearchParams}; sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach, API=sb.window.GameEngine.api, C=G.constants; const fail=[]; const check=(ok,msg)=>{if(!ok)fail.push(msg);};
G.reset({neutral:true,seed:44}); const st=G.getState(); st.eventsEnabled=false; st.money=20000;
const g2={id:'g2',name:'2 组',stamina:C.MAX_STAMINA,capacity:st.capacity,schedule:C.SCHEDULE_DEFAULT.map(x=>({...x})),scheduleSig:''};
st.groups.push(g2); st.students[2].groupId='g2'; st.students[3].groupId='g2';
// 进阶模块也应拥有自己的学习能力/潜力上限（v11.9 修复：此前缺失会误显示 S/标准）
{
  const s0=st.students[0];
  check(C.EXTRA_MODULES.every(e=>typeof s0.apt[e.id]==='number'), '进阶模块缺少学习能力 apt');
  check(C.EXTRA_MODULES.every(e=>typeof s0.ceil[e.id]==='string' && ['B','A','S'].includes(s0.ceil[e.id])), '进阶模块缺少潜力上限 ceil');
}
// 两个组各考一场综合考试（同周）
for (const gid of ['g1','g2']) {
  G.switchGroup(gid);
  const g=st.groups.find(x=>x.id===gid); g.stamina=C.MAX_STAMINA_TOTAL;
  const student=st.students.find(s=>s.groupId===gid);
  const ok=G.act('fullExam', C.MODULES[0], student.id);
  check(ok===true, gid+' 综合考试应成功执行');
}
check((st.weekExams||[]).length===2, '同周两场考试应保留两条记录，实际 '+((st.weekExams||[]).length));
check(new Set(st.weekExams.map(e=>e.examId)).size===2, '两场考试 examId 应不同');
check(st.weekExams.map(e=>e.groupId).join(',')==='g1,g2', '考试队列应按执行顺序记录组别');
check(st.lastExam && st.lastExam.examId===st.weekExams[1].examId, 'lastExam 应仍指向最后一场');
check(st.weekExams.every(e=>Array.isArray(e.entries)&&e.entries.length>0&&Array.isArray(e.paper)), '考试记录缺少 entries/paper，无法回放');
// 主页成绩卡：同周两场都要显示，且得分细则默认收起
{
  const html=sb.window.GameUI.renderExamCard();
  check((html.match(/class="exam-block"/g)||[]).length===2, '主页成绩卡应显示两场考试，实际 '+(html.match(/class="exam-block"/g)||[]).length);
  check(html.includes('1 组') && html.includes('2 组'), '主页成绩卡缺少组别区分');
  check((html.match(/<details class="exam-detail">/g)||[]).length===2, '每场考试应有默认收起的得分细则', (html.match(/<details/g)||[]).length);
  check((html.match(/data-live-replay=/g)||[]).length===2, '两场考试都应能回看直播');
  check((html.match(/<details class="exam-big">/g)||[]).length>0, '成绩卡应显示可点击的大题摘要');
}
// 模拟高三退队后的过滤原则（自动直播 filters entries to current students）
st.students=st.students.filter(s=>s.groupId!=='g2');
const alive=st.weekExams[1].entries.filter(en=>st.students.some(s=>s.id===en.sid));
check(alive.length===0, '被退队组不应再有存活参赛者（测试前提）');
if(fail.length){console.error('FAIL 多场直播队列：\n - '+fail.join('\n - '));process.exit(1);}
console.log('PASS 多场直播队列：同周两组考试各保留独立 examId/组别/entries，lastExam 不覆盖队列');
