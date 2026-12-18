// 县生源上限 A（无 S）、天赋上限平滑递减、触顶后仅保留 1% 象征性慢速增长、取消小/大天才、重点培养提价
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['rng', 'data', 'help', 'events', 'art', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const API = sb.window.GameEngine.api;
const C = G.constants;
const MODS = C.MODULES;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

/* 1. 县生源档位：B/A，无 S */
{
  const county = C.SOURCE_TIERS[0];
  check(!county.ceil.some(([tier]) => tier === 'S'), '县生源 ceil 仍含 S：' + JSON.stringify(county.ceil));
  check(Math.abs(county.ceil.reduce((n, [, w]) => n + w, 0) - 1) < 1e-9, '县生源 ceil 权重和不为 1');
  for (let seed = 1; seed <= 40; seed++) {
    G.reset({ seed });
    const st = G.getState();
    for (const s of st.students) {
      if (MODS.some(m => s.ceil[m] === 'S')) { fail.push(`seed ${seed} 初始学生 ${s.name} 出现 S 上限`); break; }
      if (MODS.some(m => !['B', 'A'].includes(s.ceil[m]))) { fail.push('初始县生源出现 B/A 之外的上限：' + s.name); break; }
      if ('genius' in s) { fail.push('初始学生仍带已经取消的 genius 字段：' + s.name); break; }
    }
  }
  // 后续县招生也不能出 S
  G.reset({ seed: 7 });
  let st = G.getState();
  st.capacity = 12; st.scout = [4, 0, 0, 0]; st.money = 999999; st.reputation = 999; st.fame = 999; st.week = 24;
  G.advance(); G.autoRecruit();
  const countyRecruits = G.getState().students.filter(s => s.joinWeek === 25 && s.sourceName === '县');
  check(countyRecruits.length > 0, '县招生样本为空');
  check(countyRecruits.every(s => MODS.every(m => s.ceil[m] !== 'S')), '县招生出现 S 上限');
  check(!('GENIUS_MINOR_CHANCE' in C) && !('GENIUS_MAJOR_CHANCE' in C), '天才拖尾常量仍在 constants 中');
  check(!('genius_minor' in G.achievements().unlocked) && !('genius_major' in G.achievements().unlocked), '天才成就仍存在');
  check(C.TRAIN_PROGRAM.cost === 200000, '重点培养新成本不是 ¥200,000：' + C.TRAIN_PROGRAM.cost);
}

/* 2. 平滑递减：未到上限就变慢，到上限后保留 1% 的象征性增长，连续无断点 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  const stu = st.students[0];
  stu.ceil = Object.fromEntries(MODS.map(m => [m, 'A']));
  const factor = xp => { stu.xp['力学'] = xp; return API.ceilFactor(stu, '力学'); };
  const cap = C.TIER_XP[3];           // A 档阈值 1250
  check(cap === 1250, 'A 档阈值变了：' + cap);
  const f0 = factor(0), fHalf = factor(Math.round(cap * 0.5)), f80 = factor(Math.round(cap * 0.8)), fNear = factor(cap - 1), fCap = factor(cap), fOver = factor(cap + 300);
  check(Math.abs(f0 - 1) < 1e-9, 'xp=0 时系数应为 1：' + f0);
  check(fHalf > 0.8 && fHalf < 0.99, '到一半上限前应已开始减速：' + fHalf);
  check(f80 < fHalf - 0.15, '接近上限前减速不够明显：' + fHalf + ' → ' + f80);
  check(fNear < 0.02 && Math.abs(fNear - fCap) < 0.02, '上限处出现断点：' + fNear + ' → ' + fCap);
  check(fCap > 0 && fCap <= 0.02, '触顶后不是约 1% 的象征性增长：' + fCap);
  check(Math.abs(fCap - C.CEIL_SOFT) < 1e-12 && fOver === fCap, '触顶后系数不是恒定的 CEIL_SOFT：' + fCap + '/' + fOver);
  check(factor(0) > factor(300) && factor(300) > factor(600) && factor(600) > factor(900) && factor(900) > factor(1100), '递减不是单调的');
  // 重点培养是唯一临时解除上限的路线
  stu.xp['力学'] = cap;
  stu.train = { mod: '力学', left: 1 };
  check(API.ceilFactor(stu, '力学') === 1, '重点培养期间没有解除上限');
  stu.train = null;
  // 真正通过行动验证：到 A 上限后做复习，仍保留至少 1 点的极慢增长，但不会明显上涨
  stu.xp = Object.fromEntries(MODS.map(m => [m, cap]));
  const before = stu.xp['力学'];
  G.getState().stamina = 3;
  G.act('self', '力学', stu.id);
  const after = G.getState().students[0].xp['力学'];
  check(after - before >= 1 && after - before <= 3, '到上限后复习的慢速增长异常：' + (after - before));
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 县生源上限 A（无 S）/ 平滑递减 + 触顶后 1% 慢速增长 / 取消天才拖尾 / 重点培养 ¥200,000');
