// C 方案：本周参与过（含顺带自习）的学生不能换组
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

// 测试用：重置时把学习能力/勤奋固定为 1，避免随机属性影响断言
const _resetRaw = G.reset.bind(G);
G.reset = () => _resetRaw({ neutral: true });
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const groupOf = id => G.getState().students.find(s => s.id === id).groupId;
const acts = id => G.getState().students.find(s => s.id === id).weekActs;

/* 没参与过的学生可以换组 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const g2 = G.getState().groups[1].id;
  G.move('s1', g2);
  check(groupOf('s1') === g2, '未参与的学生不能换组');
  check(acts('s1') === 0, '换组不该增加本周次数');
}

/* 直接安排过之后不能换组 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const g2 = G.getState().groups[1].id;
  G.act('self', '力学', 's1');
  check(acts('s1') === 1, '安排后本周次数不是 1：' + acts('s1'));
  const before = groupOf('s1');
  G.move('s1', g2);
  check(groupOf('s1') === before, '已安排的学生仍被换组');
}

/* 顺带自习也会计入次数并锁住 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const g2 = G.getState().groups[1].id;
  G.move('s3', g2);                   // 先让 s3 去 2 组，且未参与
  G.act('walk', '力学', 's1');        // s1 是被安排者，s2 顺带自习
  check(acts('s2') >= 1, '顺带自习没有计入本周次数：' + acts('s2'));
  G.move('s2', g2);
  check(groupOf('s2') !== g2, '顺带自习的学生仍能换组');
  G.move('s3', 'g1');                 // s3 在别的组且没参与，应仍可换
  check(groupOf('s3') === 'g1', '没参与的学生被误锁');
}

/* 全体行动锁住全部参与者 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const g2 = G.getState().groups[1].id;
  G.act('class', '力学', 's1');
  G.getState().students.forEach(s => { if (s.groupId !== g2) G.move(s.id, g2); });
  check(G.getState().students.every(s => s.groupId !== g2), '统一上课后仍有学生被换组');
}

/* 下周恢复可换组 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const g2 = G.getState().groups[1].id;
  G.act('walk', '力学', 's1');
  G.advance();
  check(G.getState().students.every(s => s.weekActs === 0), '新一周次数没清零');
  G.move('s1', g2);
  check(groupOf('s1') === g2, '新一周仍不能换组');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 换组锁定（含顺带自习）');
