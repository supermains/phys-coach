// 退役机制：第二学年落榜 3 周后判定，前两周可谈话/家访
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
const calm = () => G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });

/* 第一学年：落榜不进入退役 */
{
  G.reset({ neutral: true });
  const n0 = G.getState().students.length;
  G.getState().students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 0])); s.disposition = 1; });
  for (let i = 0; i < 9; i++) { calm(); G.advance(); }   // 第 9 回合市预赛已结算
  check(G.getState().contests['1:city'].done, '第一学年市预赛没举行');
  check(!G.getState().retire, '高一学生不该进入退役判定');
  check(G.getState().students.length === n0, '高一学生不该退役');
}

/* 第二学年：落榜后第 3 周判定，中间有两次机会 */
{
  G.reset({ neutral: true });
  G.getState().students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 0])); s.disposition = 1; });
  G.getState().week = 40;
  calm();
  G.advance();            // 第 41 回合：第二学年市预赛
  calm();
  G.advance();            // 结算第 41 回合市预赛
  const st = G.getState();
  check(st.contests['2:city'] && st.contests['2:city'].done, '第二学年市预赛没举行');
  const list = st.retire;
  check(list && list.list.length > 0, '第二学年落榜没有进入退役判定');
  check(list.list.every(x => x.due === 44), `判定周不是落榜后第 3 周：` + list.list.map(x => x.due).join(','));

  const item = list.list[0];
  const before = item.chance;
  G.getState().stamina = 3;
  const logStart = G.getState().log.length;
  G.act('talk', '力学', item.sid);
  const after = G.getState().retire.list.find(x => x.sid === item.sid).chance;
  check(after < before, `谈话没有降低概率：${before} -> ${after}`);

  // 只应产生一条“谈话”日志，且界面提示保留具体概率
  const talkLogs = G.getState().log.slice(logStart).map(l => l.text);
  check(talkLogs.length === 1, '退役谈话产生了多余日志：' + JSON.stringify(talkLogs));
  check(talkLogs[0].includes('退役概率'), '谈话日志没有写出概率：' + talkLogs[0]);
  const talkHtml = els.get('app').innerHTML;
  check(talkHtml.includes('退役概率'), '界面提示没有显示退役概率');
  check(!talkHtml.includes('退役谈话 true'), '界面仍出现“退役谈话 true”');

  // 推进到判定周，强制全部退役
  const pendingIds = G.getState().retire.list.filter(x => x.due === 44).map(x => x.sid);
  G.getState().retire.list.forEach(x => { if (x.due === 44) x.chance = 1; });
  for (let i = 0; i < 4; i++) { calm(); G.advance(); }
  const st2 = G.getState();
  const left = pendingIds.filter(id => st2.students.some(s => s.id === id));
  check(left.length === 0, '判定周没有执行退役，仍在队：' + left.join(','));
}

/* 谈话把概率压到 <10% 时直接归 0（不再被 2% 下限覆盖） */
{
  G.reset({ neutral: true });
  const st = G.getState();
  const sid = st.students[0].id;
  st.retire = { list: [{ sid, chance: 0.11, due: 99 }] };
  G.getState().stamina = 3;
  G.act('talk', '力学', sid);
  const item = G.getState().retire.list.find(x => x.sid === sid);
  check(item && item.chance === 0, '谈话压到 <10% 后概率没有归 0：' + (item && item.chance));
  // 判定周到达后应直接留队，而不是按 2% 再抽一次
  item.due = G.getState().week + 1;
  const n0 = G.getState().students.length;
  for (let i = 0; i < 2; i++) { calm(); G.advance(); }
  const st2 = G.getState();
  check(st2.students.some(x => x.id === sid), '概率归 0 的学生仍然退役了');
  check(st2.students.length >= n0 - 1, '概率归 0 后学生数异常：' + st2.students.length + '/' + n0);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 退役（高一不判定 / 高二落榜 3 周后判定 / 谈话有效 / 谈话归零）');
