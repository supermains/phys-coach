// 成长曲线：早熟/标准/晚成；废牌筛除规则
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
const MODS = G.constants.MODULES;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const avg = a => a.reduce((x,y)=>x+y,0)/a.length;

const gainAt = (curve, week) => {
  const arr = [];
  for (let i = 0; i < 30; i++) {
    G.reset({ neutral: true });
    const st = G.getState();
    st.students.forEach(s => { s.stress = 0; s.talents = []; s.xp = Object.fromEntries(MODS.map(m => [m, 0])); });
    st.students[0].curve = curve;
    st.week = week;
    G.act('self', '力学', 's1');
    arr.push(G.getState().students[0].xp['力学']);
  }
  return avg(arr);
};

/* 早熟：前期快、后期慢 */
{
  const early5 = gainAt('early', 5), early25 = gainAt('early', 25);
  check(early5 > early25 * 1.15, `早熟曲线没有前高后低：${early5.toFixed(1)} vs ${early25.toFixed(1)}`);
}

/* 晚成：前期慢、后期快 */
{
  const late5 = gainAt('late', 5), late25 = gainAt('late', 25);
  check(late25 > late5 * 1.15, `晚成曲线没有前低后高：${late5.toFixed(1)} vs ${late25.toFixed(1)}`);
}

/* 标准：前后一致 */
{
  const n5 = gainAt('normal', 5), n25 = gainAt('normal', 25);
  check(Math.abs(n5 - n25) < Math.max(n5, n25) * 0.12, `标准曲线前后差太多：${n5.toFixed(1)} vs ${n25.toFixed(1)}`);
}

/* 曲线按个人入学周算：同一个全局周，不同入学时间应落在不同阶段 */
{
  const f = sb.curveFactor;
  check(f({ curve: 'early', joinWeek: 33 }, 38) === 1.25, '新学年7月入学的早熟生8月不是前期');
  check(f({ curve: 'early', joinWeek: 1 }, 38) === 0.9, '开局早熟生第2学年8月不是后期');
  check(f({ curve: 'late', joinWeek: 33 }, 38) === 0.85, '新学年7月入学的晚成生8月不是前期');
  check(f({ curve: 'late', joinWeek: 1 }, 38) === 1.25, '开局晚成生第2学年8月不是后期');
  check(f({ curve: 'early', joinWeek: 33 }, 56) === 1.25, '入学第8个月（2月）应仍算前期');
  check(f({ curve: 'early', joinWeek: 33 }, 57) === 0.9, '入学第9个月（3月）应转后期');
}

/* 同一全局周：新招的早熟生还在前期，老生已进后期，收益应明显更高 */
{
  const gainAfterJoin = (curve, joinWeek, weeksAfter) => {
    const arr = [];
    for (let i = 0; i < 30; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      st.students.forEach(s => { s.stress = 0; s.talents = []; s.xp = Object.fromEntries(MODS.map(m => [m, 0])); });
      st.week = joinWeek + weeksAfter;
      st.students[0].joinWeek = joinWeek;
      st.students[0].curve = curve;
      G.act('self', '力学', 's1');
      arr.push(G.getState().students[0].xp['力学']);
    }
    return avg(arr);
  };
  const fresh = gainAfterJoin('early', 33, 5);    // 全局第 38 周，入学第 6 回合 → 前期
  const veteran = gainAfterJoin('early', 1, 37);  // 全局第 38 周，已入学一年多 → 后期
  check(fresh > veteran * 1.15, `早熟曲线没按入学周算：新招 ${fresh.toFixed(1)} vs 老生 ${veteran.toFixed(1)}`);
}

/* 随机开局：曲线取值合法；市及以上生源保证没有废牌 */
{
  for (let i = 0; i < 25; i++) {
    G.reset();
    const st = G.getState();
    if (!st.students.every(s => ['early','normal','late'].includes(s.curve))) { fail.push('曲线取值非法'); break; }
  }
  // 市级生源：每个新生至少一个亮点（S 上限或高学习能力）
  for (let i = 0; i < 10; i++) {
    G.reset();
    const st = G.getState();
    st.capacity = 12;
    st.scout = [4, 4, 0, 0];    // 县 4 档、市 4 档
    st.money = 999999;
    st.reputation = 999;
    st.fame = 999;
    st.week = 32;
    G.advance();                // 第 33 回合招生季
    G.autoRecruit();
    const recruits = G.getState().students.filter(s => s.joinWeek === 33 && s.sourceName === '市');
    if (!recruits.length) { fail.push('高生源招生没有成功'); break; }
    if (!recruits.every(s => MODS.some(m => s.ceil[m] === 'S') || MODS.some(m => s.apt[m] >= 1.25))) {
      fail.push('高生源出现了没有亮点的废牌：' + recruits.map(s => s.name).join(',')); break;
    }
    if (!recruits.every(s => s.curve !== 'late' || MODS.some(m => s.ceil[m] === 'S'))) {
      fail.push('高生源晚成型没有 S 上限'); break;
    }
  }
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 成长曲线（早熟/标准/晚成）+ 废牌筛除');
