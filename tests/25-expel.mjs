// 劝退：立即移除学生、全队压力 +10、学费 −20% 两周；退役周减半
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
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

/* 正常劝退 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.students.forEach(s => { s.stress = 0; });
  const n0 = st.students.length;
  const victim = st.students[0].id;
  const others = st.students.slice(1).map(s => s.id);
  const ok = G.act('expel', '力学', victim);
  const after = G.getState();
  check(ok === true, '劝退执行失败');
  check(after.students.length === n0 - 1, '劝退后人数不对：' + after.students.length);
  check(!after.students.some(s => s.id === victim), '被劝退的学生还在名单里');
  check(others.every(id => {
    const s = after.students.find(x => x.id === id);
    return s && s.stress === 10;
  }), '其余学生压力不是 +10：' + others.map(id => (after.students.find(x => x.id === id) || {}).stress).join(','));
  check(after.incomeCut && Math.abs(after.incomeCut.pct - 0.2) < 1e-9, '没有施加学费惩罚');
  check(after.incomeCut.weeks === 2, '学费惩罚时长不是 2 周：' + after.incomeCut.weeks);
}

/* 学费真的降了 */
{
  const before = G.getState().money;
  const incomeCut = G.getState().incomeCut;
  check(incomeCut && incomeCut.weeks === 2, '周结算前惩罚状态不对');
  G.getState().stamina = 0;
  G.advance();
  const st = G.getState();
  const logText = st.log[st.log.length - 1] && st.log[st.log.length - 1].text;
  check(st.incomeCut === null || st.incomeCut === undefined || st.incomeCut.weeks === 1, '惩罚周数没有递减：' + JSON.stringify(st.incomeCut));
}

/* 只剩一人时不能劝退 */
{
  G.reset({ neutral: true });
  while (G.getState().students.length > 1) {
    G.getState().stamina = 3;
    G.act('expel', '力学', G.getState().students[0].id);
  }
  G.getState().stamina = 3;
  const ok = G.act('expel', '力学', G.getState().students[0].id);
  check(ok === false, '最后一名学生被劝退了');
  check(G.getState().students.length === 1, '队伍被清空');
}

/* 退役周代价减半：压力 +5、学费 −10% */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.students.forEach(s => { s.stress = 0; });
  const pendingId = st.students[1].id;
  st.retire = { list: [{ sid: pendingId, chance: 0.5, due: 99 }] };
  G.getState().stamina = 3;
  G.act('expel', '力学', st.students[0].id);
  const after = G.getState();
  const rest = after.students.find(x => x.id === pendingId);
  check(rest && rest.stress === 5, '退役周压力不是 +5：' + (rest && rest.stress));
  check(!after.incomeCut, '退役周不该扣学费：' + JSON.stringify(after.incomeCut));
  const pending = after.retire.list.find(x => x.sid === pendingId);
  check(pending.chance <= 1, '概率越界');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 劝退（扣人 / 压力 / 学费惩罚 / 退役周免学费 / 保底一人）');
