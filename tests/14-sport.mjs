// 体育锻炼：全体降压、习惯类负面天赋削弱效果、小概率改掉习惯类天赋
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
const T = G.constants.TALENTS;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const med = a => { const s = [...a].sort((x,y)=>x-y); return s[Math.floor(s.length/2)]; };

/* 全体降压 + 免费 + 1 体力 */
{
  const drops = [];
  for (let i = 0; i < 21; i++) {
    G.reset({ neutral: true });
    const st = G.getState();
    st.students.forEach(s => { s.stress = 80; s.talents = []; });
    const b = st.students.map(s => s.stress);
    const money = st.money;
    G.act('sport', '力学', 's1');
    const a = G.getState();
    check(a.money === money, '体育锻炼不该花钱');
    check(a.stamina === 2, '体育锻炼该只花 1 点体力');
    drops.push(b[0] - a.students[0].stress);
    check(a.students.every((s, j) => b[j] - s.stress > 0), '体育锻炼没有覆盖全队');
  }
  const d = med(drops);
  check(d >= 28 && d <= 44, '体育锻炼降压值不在 -20 附近：' + d);
}

/* 习惯类负面天赋削弱效果 */
{
  const dropFor = (talents) => {
    const arr = [];
    for (let i = 0; i < 15; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      st.students.forEach(s => { s.stress = 80; s.talents = []; });
      st.students[0].talents = talents.slice();
      G.act('sport', '力学', 's1');
      arr.push(80 - G.getState().students[0].stress);
    }
    return arr.reduce((a,b)=>a+b,0)/arr.length;
  };
  const normal = dropFor([]);
  const one = dropFor(['night_owl']);
  const two = dropFor(['night_owl', 'daiyu']);
  check(one < normal * 0.95, `1 条习惯类负面没有削弱：${normal.toFixed(1)} vs ${one.toFixed(1)}`);
  check(two < one, `2 条习惯类负面削弱不够：${one.toFixed(1)} vs ${two.toFixed(1)}`);
}

/* 小概率改掉习惯类负面 */
{
  let removed = 0;
  for (let i = 0; i < 60; i++) {
    G.reset({ neutral: true });
    const st = G.getState();
    st.students.forEach(s => { s.stress = 80; s.talents = []; });
    st.students[0].talents = ['night_owl'];
    G.act('sport', '力学', 's1');
    if (!G.getState().students[0].talents.includes('night_owl')) removed++;
  }
  check(removed > 0, '体育锻炼从未改掉习惯类负面天赋');
  check(removed < 30, `体育锻炼改掉天赋的概率过高：60 次改了 ${removed} 次`);
}

/* 只有一个学生有天赋时，其他人不受影响（取均值抵消暴击波动） */
{
  let d0 = 0, d1 = 0;
  const N = 40;
  for (let i = 0; i < N; i++) {
    G.reset({ neutral: true });
    const st = G.getState();
    st.students.forEach(s => { s.stress = 80; s.talents = []; });
    st.students[0].talents = ['daiyu'];
    G.act('sport', '力学', 's1');
    const a = G.getState();
    d0 += 80 - a.students[0].stress;
    d1 += 80 - a.students[1].stress;
  }
  d0 /= N; d1 /= N;
  check(d0 < d1, `A 类天赋没有只影响本人：${d0.toFixed(1)} vs ${d1.toFixed(1)}`);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 体育锻炼（全体 -36 / 习惯类削弱 / 小概率改掉）');
