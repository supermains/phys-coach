// 路线提醒不是开局弹出，而是在学年中的某一天；日志趣味事件随机出现
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

G.reset({ neutral: true });
let st = G.getState();
check(st.routeNudgeWeek === 4, '路线提醒没有安排在学年中：' + st.routeNudgeWeek);
check(!st.log.some(l => l.text.includes('教务处提醒')), '开局就弹了路线提醒');

while (G.getState().week < 4) G.advance();
check(G.getState().log.some(l => l.text.includes('教务处提醒')), '第 4 周没有路线提醒');
check(G.getState().routeNudgeWeek === 0, '提醒触发后没有清除');

// 趣味事件：跑满一年，至少出现一条（确定性伪随机）
G.reset({ neutral: true });
for (let i = 0; i < 24; i++) G.advance();
const flavorTexts = ['食堂今天加鸡腿', '教学楼跳闸', '橘猫', '黑板上画了教练', '橘子', '水火箭', '绿萝', '门卫大爷', '操场积了水', '周记', '辣条', '隔壁学校', '教育局的车', '成绩单背面'];
const got = G.getState().log.some(l => flavorTexts.some(t => l.text.includes(t)));
check(got, '一年内没有出现任何趣味事件');

if (fail.length) { console.log('FAIL:'); fail.forEach(f => console.log(' - ' + f)); process.exit(1); }
console.log('PASS: 路线提醒时机 / 日志趣味事件');
