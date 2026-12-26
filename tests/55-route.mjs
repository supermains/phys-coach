// 学生路线：默认推导 / 指定 / 阳奉阴违 / 窗口 / 批量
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
let s = st.students[0];
const oldRoute = G.effectiveRoute(s.id);
check(Math.abs(oldRoute - ((1.4 - (s.disposition || 1)) / 1.2)) < 1e-9, '旧存档路线推导变了');

st.week = 1; // 7 月，窗口开放
s.disposition = 1.8;
const r1 = G.setRoute(s.id, 'comp');
check(r1.ok, '窗口内设置竞赛失败：' + r1.msg);
check(!G.getState().log.slice(-3).some(l => /走神|偷偷|不太上心/.test(l.text)), '改路线当场就弹了学生反应');
check(G.getState().students[0].routeWeek === 1, '没有记录改路线的时间');
const eff = G.effectiveRoute(s.id);
check(eff > 0.5 && eff < 1, '高退役倾向读竞赛应被拉向均衡：' + eff);
check(G.getState().students[0].stress >= 8, '改路线没有加压力');

s.disposition = 0.2;
s.route = null;
st.week = 19; // 1 月，窗口开放
const r2 = G.setRoute(s.id, 'gao');
check(r2.ok, '1 月设置高考失败：' + r2.msg);
check(G.effectiveRoute(s.id) > 0 && G.effectiveRoute(s.id) < 0.5, '低退役倾向读高考应被拉向均衡：' + G.effectiveRoute(s.id));

st.week = 6; // 8 月，窗口关闭
const r3 = G.setRoute(s.id, 'comp');
check(!r3.ok, '非窗口期不该允许改路线');

st.week = 1;
const before = G.getState().students.length;
const r4 = G.setGroupRoute(G.getState().groups[0].id, 'bal');
check(r4.ok && r4.count === before, '批量设置失败：' + JSON.stringify(r4));

// 高三决赛后锁定（全国决赛11月第1回合之后）
st.week = 80;
const h3 = G.getState().students[0];
h3.joinWeek = 1;
const r5 = G.setRoute(h3.id, 'comp');
check(!r5.ok, '高三决赛后还能改路线');

if (fail.length) { console.log('FAIL:'); fail.forEach(f => console.log(' - ' + f)); process.exit(1); }
console.log('PASS: 学生路线（推导 / 指定 / 阳奉阴违 / 窗口 / 批量）');
