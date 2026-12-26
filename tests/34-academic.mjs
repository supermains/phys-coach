// 课内考试：750 分制、每学年 4 次、年级目标线、拨款与轻量后果、决赛免考
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data','engine','ui','main'].map(f => fs.readFileSync(new URL('../js/'+f+'.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
// 课内考试的分数/压力/倾向都受随机影响；注入固定种子随机避免偶发失败
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const SEED = 20260101;   // 固定种子：整份测试的随机序列可复现
const M = Object.create(Math);
M.random = mulberry32(SEED);
const sb = { document, Math: M, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const MODS = G.constants.MODULES;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

/* 750 分制 + 年级目标线 + 个人轻量后果 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  const strong = st.students[0];
  const weak = st.students[1];
  MODS.forEach(m => { strong.apt[m] = 1.5; weak.apt[m] = 0.95; });
  Object.assign(strong, { dil: 1.2, disposition: 0.3, stress: 0, sick: false });
  Object.assign(weak, { dil: 0.5, disposition: 1.9, stress: 90, sick: false });
  const wb = { stress: weak.stress, disp: weak.disposition };
  st.week = 15;  // 11 月第1回合
  G.advance();
  const ac = G.getState().lastAcademic;
  check(ac, '第 9 回合没有进行课内考试');
  check(ac.avg >= 550 && ac.avg <= 750, '平均分越界：' + ac.avg);
  check(ac.entries.every(e => e.exempt || (e.score >= 550 && e.score <= 750)), '分数越界：' + JSON.stringify(ac.entries.map(e => e.score)));
  check(ac.byGrade && ac.byGrade['高一'], '缺少年级汇总');
  check(ac.byGrade['高一'].target === 660, '高一目标线不是 660：' + ac.byGrade['高一'].target);
  const we = ac.entries.find(e => e.sid === weak.id);
  const se = ac.entries.find(e => e.sid === strong.id);
  check(we && (we.state === '偏低' || we.state === '落后'), '弱生没有被判偏低/落后：' + (we && we.state));
  check(weak.stress > wb.stress, '弱生没有加压力');
  check(weak.disposition > wb.disp, '弱生没有加退役倾向');
  check(se.state === '优秀' || se.state === '达标', '强生状态不对：' + (se && se.state));
  check(weak.academicMul === 1 && weak.academicWeeks === 0, '课内仍在改学习倍率');
  check(strong.academicMul === 1 && strong.academicWeeks === 0, '课内仍在改学习倍率');
}

/* 年级达标：拨款 +¥25/人 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.students.forEach(s => {
    MODS.forEach(m => { s.apt[m] = 1.5; });
    Object.assign(s, { dil: 1.2, disposition: 0.3, stress: 0, sick: false });
  });
  st.week = 15;
  G.advance();
  const ac = G.getState().lastAcademic;
  check(ac.fund > 0, '年级达标却没有拨款');
  const expected = ac.byGrade['高一'].pass ? st.students.filter(s => !s.sick && s.joinWeek === 1).length * 25 : 0;
  check(ac.fund === expected, '拨款金额不对：' + ac.fund + '，应为 ' + expected);
}

/* 11 月决赛选手免考 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.week = 15;
  const finalist = st.students[0];
  st.contests['1:prov'] = { done: true, qualifiedIds: [finalist.id], teamIds: [], passedIds: [] };
  G.advance();
  const ac = G.getState().lastAcademic;
  check(ac, '第二次课内考试没有进行');
  const en = ac.entries.find(e => e.sid === finalist.id);
  check(en && en.exempt === true, '决赛选手 11 月没有免考');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 课内考试（750 分制 / 每学年 4 次 / 年级目标线 / 拨款 / 轻量后果 / 决赛免考）');
