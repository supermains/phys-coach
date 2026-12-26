// 最高奖项识别：省赛 qualified = 省队，决赛 team = 集训队；真实比赛路径 + 毕业保送回归
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'help', 'events', 'art', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const api = sb.window.GameEngine.api;
const C = G.constants;
const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };

/* ---- 1. 最高奖项读字段：省赛看 qualified，决赛看 team ---- */
G.reset({ neutral: true });
let st = G.getState();
const s = st.students[0];
s.contestLog = [{ week: 30, id: 'prov', award: '一等', qualified: false, team: false }];
check(api.studentBestAward(s) === '省一', '省赛一等奖被误判：' + api.studentBestAward(s));
s.contestLog = [{ week: 30, id: 'prov', award: '一等', qualified: true, team: false }];
check(api.studentBestAward(s) === '省队', '省队没有按 qualified 识别：' + api.studentBestAward(s));
s.contestLog = [{ week: 54, id: 'nation', award: '金牌', qualified: false, team: false }];
check(api.studentBestAward(s) === '金牌', '决赛金牌被误判：' + api.studentBestAward(s));
s.contestLog = [{ week: 54, id: 'nation', award: '金牌', qualified: false, team: true }];
check(api.studentBestAward(s) === '集训队', '集训队没有按 team 识别：' + api.studentBestAward(s));

/* ---- 2. 真实 runContest：决赛记录 team=true、qualified=false，最高奖应为集训队 ---- */
{
  const origNation = C.CONTEST_FIELDS.nation;
  C.CONTEST_FIELDS.nation = { n: 0, mean: 0, sd: 0, medal: [['金牌', 1.0]], advance: 1.0 };
  G.reset({ neutral: true });
  st = G.getState();
  st.money = 50000;
  st.week = 15;
  const ids = st.students.map(x => x.id);
  st.students.forEach(x => {
    x.xp = Object.fromEntries(C.MODULES.map(m => [m, 0]));
    x.stress = 0; x.sick = false; x.leave = 0;
  });
  st.contests['1:prov'] = { done: true, qualifiedIds: ids, results: [] };
  G.advance();
  C.CONTEST_FIELDS.nation = origNation;
  st = G.getState();
  const nat = st.contests['1:nation'];
  check(nat && nat.done, '真实决赛没有结算');
  check((nat.teamIds || []).length === ids.length, `真实决赛集训队人数不对：${(nat.teamIds || []).length}/${ids.length}`);
  const bad = [];
  st.students.forEach(x => {
    const l = (x.contestLog || []).filter(y => y.id === 'nation').pop();
    if (!l || l.team !== true || l.qualified !== false || api.studentBestAward(x) !== '集训队') {
      bad.push(x.name + ':' + JSON.stringify(l) + '→' + api.studentBestAward(x));
    }
  });
  check(!bad.length, '真实决赛记录未识别为集训队：' + bad.slice(0, 2).join('；'));

  /* 毕业出口：集训队 → 最高奖项“集训队”、加分 45、保送 top2（即使课内分很低） */
  const stu = st.students[0];
  st.week = 79;
  stu.academicReady = 0;
  stu.academicLog = [{ week: 58, score: 500 }, { week: 60, score: 500 }];
  G.retire(stu.id, '测试毕业');
  const a = (st.alumni || [])[st.alumni.length - 1];
  check(a && a.award === '集训队', '毕业校友最高奖项不是集训队：' + (a && a.award));
  check(a && a.awardBonus === 45, '集训队奖项加分不对：' + (a && a.awardBonus));
  check(a && a.university === 'top2', '集训队没有保送 top2：' + (a && a.university));
}

/* ---- 3. 省队毕业：最高奖项“省队”、加分 18 ---- */
{
  G.reset({ neutral: true });
  st = G.getState();
  st.week = 79;
  const stu = st.students[0];
  stu.academicReady = 0;
  stu.academicLog = [{ week: 58, score: 500 }, { week: 60, score: 500 }];
  stu.contestLog = [{ week: 30, id: 'prov', award: '一等', qualified: true, team: false }];
  G.retire(stu.id, '测试毕业');
  const a = (st.alumni || [])[st.alumni.length - 1];
  check(a && a.award === '省队', '毕业校友最高奖项不是省队：' + (a && a.award));
  check(a && a.awardBonus === 18, '省队奖项加分不对：' + (a && a.awardBonus));
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 最高奖项识别（省队 qualified / 集训队 team、毕业加分与保送）');
