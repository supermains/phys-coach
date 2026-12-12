// 信息泄露：排名/考试预览必须基于观测估计；结果熟练度不得出现长小数
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener(t, f) { this._handler = f; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const click = d => document._handler({ target: { closest: sel => (Object.keys(d).some(k => sel.includes('data-' + k)) ? { dataset: d } : null) } });
const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };

/* 1. 全省名次只读观测估计：真实 XP 变了，但观测不变 → 名次分不变 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  const s = st.students[0];
  s.measure = {};
  st.week = 5;
  G.observeMeasure(s.id, '力学', 0.5, 1.0, true);   // 观测给出 C 档估计
  const before = G.studentStandingOf(s.id, 'prelim').score;
  s.xp = Object.fromEntries(G.constants.MODULES.map(m => [m, 3000]));   // 真实水平暴涨
  const after = G.studentStandingOf(s.id, 'prelim').score;
  check(before === after, `真实 XP 变化不应影响名次估算（${before} → ${after}）`);
}

/* 2. 考试结果的熟练度必须是整数（不能出现 8.0000000001 这种长小数） */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.week = 10; st.money = 999999; st.stamina = 99;
  st.students.forEach(x => { x.prof['力学'] = 61.37; });
  st.stamina = 99;
  G.act('moduleExam', '力学');
  const en = G.getState().lastExam.entries[0];
  check(Number.isInteger(en.profGain), '熟练收益应为整数，实际 ' + en.profGain);
  check(Number.isInteger(en.styleGain), '风格收益应为整数，实际 ' + en.styleGain);
  const txt = String(en.profGain);
  check(txt.length <= 3, '熟练收益显示疑似长小数：' + txt);
}

/* 3. 考试预览给区间而不是精确分数，并注明按观测估计 */
{
  G.reset({ neutral: true });
  click({ act: 'moduleExam' });
  const app = els.get('app').innerHTML;
  check(app.includes('预计得分'), '考试预览缺少预计得分');
  check(/预计得分：[^<]*<b>\d+~\d+<\/b>/.test(app), '预计得分应显示区间');
  check(app.includes('按观测估计'), '预计得分应注明按观测估计');
}


/* 4. 自习/上课收益预估也只用观测档位：真实 XP 变化不影响预估 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  const s = st.students[0];
  const before = G.constants.estimateStudyGain(G.constants.ACTS.class, s, '力学');
  s.xp['力学'] = 3000;   // 真实水平暴涨（观测档位不变）
  const after = G.constants.estimateStudyGain(G.constants.ACTS.class, s, '力学');
  check(before === after, `真实 XP 不应影响上课收益预估（${before} → ${after}）`);
}

/* 5. 学习预览不得显示真实 XP 数值/档位跨越 */
{
  G.reset({ neutral: true });
  click({ act: 'class' });
  const app = els.get('app').innerHTML;
  check(!/\b\d{3,}\s*→/.test(app), '学习预览不应显示真实 XP 的档位跨越');
  check(app.includes('按观测估计'), '学习预览应注明按观测估计');
}


/* 6. 考试预览精度不超过界面展示：同档位（粗估）学生预估区间必须一致 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.week = 5;
  const a = st.students[0], b = st.students[1];
  a.measure['力学'] = { obs: [{ w: st.week, k: 1, daily: false }], est: 0.65, peak: 0.65, bad: 0 };
  b.measure['力学'] = { obs: [{ w: st.week, k: 1, daily: false }], est: 0.72, peak: 0.72, bad: 0 };
  const da = G.measureDisplay(a.id, '力学'), db = G.measureDisplay(b.id, '力学');
  check(da.tier === db.tier && da.state === 'rough' && db.state === 'rough', '前置条件：两人应同为粗估同档');
  click({ act: 'moduleExam' });
  const app = els.get('app').innerHTML;
  const seg = app.slice(app.indexOf('预计得分'), app.indexOf('预计得分') + 400);
  const ranges = [...seg.matchAll(/<b>(\d+)~(\d+)<\/b>/g)].map(m => m[1] + '~' + m[2]);
  check(ranges.length >= 2 && ranges[0] === ranges[1], '同档位学生的预估区间应一致（不泄露内部估计）：' + ranges.join(','));
}

if (fail.length) {
  console.error('FAIL 信息泄露：');
  fail.forEach(f => console.error(' - ' + f));
  process.exit(1);
}
console.log('✓ 75-info-leak.mjs PASS 名次/考试预览基于观测，熟练收益取整');
