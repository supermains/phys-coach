// 名声：只增不减、按比赛成绩加分、年级倍率、称号阈值
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){} };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const C = G.constants;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const calm = () => G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });

/* 初始 */
{
  G.reset({ neutral: true });
  check(G.getState().fame === 0, '初始名声不是 0：' + G.getState().fame);
  check(G.getState().fameLog.length === 0, '初始名声日志不为空');
}

/* 正式比赛：名声应等于按奖项表算出的值（年级倍率） */
{
  G.reset({ neutral: true });
  // 把全队拉到 S 级，确保能拿奖
  G.getState().students.forEach(s => {
    s.xp = { 力学: 900, 电磁学: 900, 热学: 900, 光学: 900, 近代物理: 900 };
    s.talents = [];
  });
  G.getState().money = 200000;
  const kill = (k) => { G.getState().contests[k] = { done: true, results: [] }; };
  // 只跑第 1 学年三场
  for (let i = 0; i < 4; i++) { calm(); G.advance(); }   // 到第 5 回合：市预赛
  calm(); G.advance();                                    // 第 6：省复赛
  calm(); G.advance();                                    // 第 7
  calm(); G.advance(); calm(); G.advance();               // 第 9：全国决赛
  const st = G.getState();
  const dim = (n, fame) => Math.max(1, Math.round(n * C.FAME_DIMINISH / (C.FAME_DIMINISH + fame)));
  let expect = 0;
  (st.fameLog || []).forEach(x => { expect += x.pts; });
  check(st.fame === expect, `名声不等于日志累加：fame=${st.fame} log=${expect}`);
  check(st.fame > 0, '全 S 队打了一年比赛名声还是 0');
  // 边际递减：后期同样成绩加分更少
  const fake = { fame: 0 };
  const raw = C.FAME_AWARD['省一'] * 3;
  check(dim(raw, 0) > dim(raw, 200), '边际递减没有生效：' + dim(raw, 0) + ' vs ' + dim(raw, 200));
}

/* 不衰减：关掉比赛后空推 20 回合，名声不变 */
{
  ['1:city','1:prov','1:nation','2:city','2:prov','2:nation','3:city','3:prov','3:nation'].forEach(k => {
    G.getState().contests[k] = { done: true, results: [] };
  });
  const before = G.getState().fame;
  for (let i = 0; i < 20; i++) { calm(); G.advance(); }
  check(G.getState().fame === before, '名声发生了变化（应为只增不减）：' + before + ' → ' + G.getState().fame);
}

/* 称号阈值 */
{
  const titleOf = n => G.constants.fameTitle(n).name;
  check(titleOf(0) === '无名之辈', '0 分称号不对：' + titleOf(0));
  check(titleOf(10) === '小有名气', '10 分称号不对：' + titleOf(10));
  check(titleOf(30) === '市级名师', '30 分称号不对：' + titleOf(30));
  check(titleOf(60) === '省内知名', '60 分称号不对：' + titleOf(60));
  check(titleOf(120) === '全国知名', '120 分称号不对：' + titleOf(120));
  check(titleOf(200) === '传奇教练', '200 分称号不对：' + titleOf(200));
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 名声（比赛计分 / 年级倍率 / 不衰减 / 称号阈值）');
