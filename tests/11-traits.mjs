// 隐藏属性：学习能力 × 勤奋 → 学习收益；勤奋 → 学习压力；放松不受影响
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
const setApt = (id, val) => { const stu = G.getState().students.find(s => s.id === id); stu.apt = Object.fromEntries(MODS.map(m => [m, val])); };
const setDil = (id, val) => { G.getState().students.find(s => s.id === id).dil = val; };

/* 初始 8 名学生，人人有 5 项学习能力 + 勤奋 */
{
  G.reset();  // 包装过的 reset：中性
  const st = G.getState();
  check(st.students.length >= 4 && st.students.length <= 5, '初始学生数不是 4~5：' + st.students.length);
  check(st.students.every(s => MODS.every(m => typeof s.apt[m] === 'number')), '缺少学习能力');
  check(st.students.every(s => s.apt['力学'] >= 0.5 && s.apt['力学'] <= 1.5), '学习能力越界');
  check(st.students.every(s => s.dil >= 0.5 && s.dil <= 1.5), '勤奋指数越界');
}

/* 天赋×勤奋 放大学习收益 */
{
  const gainOf = (aptVal, dilVal) => {
    const arr = [];
    for (let i = 0; i < 30; i++) {
      G.reset();
      const st = G.getState();
      st.students.forEach(s => { s.stress = 0; s.xp = Object.fromEntries(MODS.map(m => [m, 0])); });
      setApt('s1', aptVal); setDil('s1', dilVal);
      const b = st.students[0].xp['力学'];
      G.act('self', '力学', 's1');
      arr.push(G.getState().students[0].xp['力学'] - b);
    }
    return avg(arr);
  };
  const base = gainOf(1, 1);
  const strong = gainOf(1.3, 1.3);
  const weak = gainOf(0.7, 0.7);
  check(strong > base * 1.3, `高天赋收益不够高：${strong.toFixed(1)} vs ${base.toFixed(1)}`);
  check(weak < base * 0.75, `低天赋收益不够低：${weak.toFixed(1)} vs ${base.toFixed(1)}`);
}

/* 勤奋降低学习压力 */
{
  const stressOf = (dil) => {
    const arr = [];
    for (let i = 0; i < 25; i++) {
      G.reset();
      const st = G.getState();
      st.students.forEach(s => { s.stress = 0; });
      setDil('s1', dil);
      G.act('self', '力学', 's1');
      arr.push(G.getState().students[0].stress);
    }
    return avg(arr);
  };
  const lazy = stressOf(0.7);
  const diligent = stressOf(1.3);
  check(lazy > diligent, `勤奋没有降低压力：${lazy.toFixed(1)} vs ${diligent.toFixed(1)}`);
  check(diligent >= 3, '勤奋过高导致压力为 0：' + diligent.toFixed(1));
}

/* 放松不受勤奋影响：散步大幅降压 */
{
  const dropOf = (dil) => {
    const arr = [];
    for (let i = 0; i < 41; i++) {
      G.reset();
      const st = G.getState();
      st.students.forEach(s => { s.stress = 80; });
      setDil('s1', dil);
      G.act('walk', '力学', 's1');
      arr.push(80 - G.getState().students[0].stress);
    }
    const sorted = [...arr].sort((x, y) => x - y);
    return sorted[Math.floor(sorted.length / 2)];
  };
  const a = dropOf(0.7), b = dropOf(1.3);
  check(Math.abs(a - b) <= 3, `放松被勤奋影响了：${a.toFixed(1)} vs ${b.toFixed(1)}`);
  check(a > 35, '散步降压没有大幅提高：' + a.toFixed(1));
}

/* 考试收益：sqrt(勤奋 × 学习能力)，综合卷取五科平均 */
{
  const examGain = (aptVal, dilVal) => {
    const arr = [];
    for (let i = 0; i < 16; i++) {
      G.reset();
      const st = G.getState();
      st.money = 9000;
      st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 350])); s.stress = 0; });
      setApt('s1', aptVal); setDil('s1', dilVal);
      G.act('fullExam', '力学', 's1');
      const e = G.getState().lastExam.entries.find(x => x.name === st.students[0].name);
      arr.push(e.gain);
    }
    return avg(arr);
  };
  const loApt = examGain(0.7, 1);
  const hiApt = examGain(1.3, 1);
  check(hiApt > loApt * 1.15, `考试收益没吃学习能力：${loApt.toFixed(1)} vs ${hiApt.toFixed(1)}`);

  const loDil = examGain(1, 0.7);
  const hiDil = examGain(1, 1.3);
  check(hiDil > loDil * 1.1, `考试收益没吃勤奋：${loDil.toFixed(1)} vs ${hiDil.toFixed(1)}`);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 学习能力 / 勤奋 / 放松不变 / 考试修正');
