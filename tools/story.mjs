// 剧本跑团：固定种子 + 固定教练策略 → 可回放的操作计划 + 关键事实
// 用法：node tools/story.mjs --seed 42 [--weeks 72] [--out out.json] [--quiet]
// 产出：plan（浏览器可逐步回放）、contests、events、students、alumni
import fs from 'node:fs';
import vm from 'node:vm';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const seed = Number(opt('seed', 1));
const weeks = Number(opt('weeks', 72));
const outPath = opt('out', '');
const quiet = argv.includes('--quiet');

const files = ['rng', 'data', 'help', 'events', 'art', 'engine', 'ui', 'main'];
const code = files.map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function boot(sd) {
  const els = new Map();
  const document = {
    getElementById(id) {
      if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {}, dataset: {} });
      return els.get(id);
    },
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
  };
  const store = new Map();
  const sb = {
    document,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    confirm: () => true, console,
    location: { search: '?seed=' + sd, hash: '' },
    navigator: { userAgent: 'story' },
    URLSearchParams
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb); vm.runInContext(code, sb);
  const G = sb.window.PhysCoach;
  G.reset({ seed: sd });
  return { G, sb };
}

const { G, sb } = boot(seed);
const EVENT_DEFS = sb.STUDENT_EVENTS || [];
const C = G.constants;
const MODS = C.MODULES;
const TIER_XP = C.TIER_XP;
const tierOf = xp => { let i = 0; for (let k = 0; k < TIER_XP.length; k++) if (xp >= TIER_XP[k]) i = k; return i; };
const st = () => G.getState();
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const countIn = gid => st().students.filter(x => x.groupId === gid).length;

/* ---------------- 操作记录（浏览器按同样的顺序重放） ---------------- */
const plan = [];       // [{w, fn, args}]
const rec = (fn, ...args) => { plan.push({ w: st().week, fn, args }); return G[fn](...args); };

/* ---------------- 教练策略（尽量简单、像真人） ---------------- */
function manage() {
  const s = st();
  for (const key of ['bank', 'room', 'dorm']) {
    const lv = s.facilities[key] || 0;
    if (lv >= 3) continue;
    const cost = C.FACILITIES[key].levels[lv + 1].cost;
    if (s.money > cost + 2500) rec('upgrade', key);
  }
  if ((s.coachList || []).length < s.groups.length && s.money > C.COACH_HIRE_COST + 5000) rec('hireCoach');
}

function bestStyle(mod) {
  const s = st();
  const gen = (s.reform && s.reform.generation) || 1;
  let best = 'est', bestA = 0;
  for (const x of C.STYLE_DEFS) {
    if ((x.gen || 1) > gen) continue;
    const a = (C.STYLE_AFFINITY[x.id] || {})[mod] || 1;
    if (a > bestA) { bestA = a; best = x.id; }
  }
  return best;
}
const weakestMod = members => {
  let best = MODS[0], bestV = Infinity;
  for (const m of MODS) {
    const v = avg(members.map(x => tierOf(x.xp[m])));
    if (v < bestV - 1e-9) { bestV = v; best = m; }
  }
  return { mod: best, val: bestV };
};
const weakestProf = members => {
  let best = MODS[0], bestV = Infinity;
  for (const m of MODS) {
    const v = avg(members.map(x => (x.prof && x.prof[m]) || 0));
    if (v < bestV - 1e-9) { bestV = v; best = m; }
  }
  return { mod: best, val: bestV };
};
const staleMod = members => {
  let best = MODS[0], bestV = -1;
  for (const m of MODS) {
    const v = avg(members.map(x => (x.weeksSinceDrill && x.weeksSinceDrill[m]) || 0));
    if (v > bestV + 1e-9) { bestV = v; best = m; }
  }
  return { mod: best, val: bestV };
};

function actGroup(gid) {
  rec('switchGroup', gid);
  let guard = 0;
  while (st().stamina > 0 && guard++ < 12) {
    const s = st();
    const members = s.students.filter(x => x.groupId === gid && !x.sick);
    if (!members.length) break;
    if (avg(members.map(x => x.stress)) >= 62) { rec('act', 'sport', '力学'); continue; }
    const wp = weakestProf(members);
    if (wp.val < 30) { rec('act', 'drill', wp.mod, members[0].id, { mode: 'combo', style: bestStyle(wp.mod) }); continue; }
    const stale = staleMod(members);
    if (stale.val >= 2) { rec('act', 'self', stale.mod); continue; }
    const wm = weakestMod(members);
    if (wm.val >= 3) rec('act', 'self', wm.mod); else rec('act', 'class', wm.mod);
  }
}

/* ---------------- 事件：能花钱就照顾，缺钱就硬扛 ---------------- */
function handleEvent() {
  const ev = st().events && st().events.pending;
  if (!ev) return null;
  const def = EVENT_DEFS.find(x => x.id === ev.id);
  const choices = (def && def.choices) || [];
  let pick = null;
  for (const c of choices) {
    if (c.require) continue;
    if ((c.cost && c.cost.money || 0) > 0 && st().money < 8000) continue;
    pick = c; break;
  }
  if (!pick) pick = choices.filter(c => !c.require).pop() || choices[0];
  if (!pick) { rec('resolveEvent', 'ignore'); return ev.id; }
  rec('resolveEvent', pick.id);
  return ev.id;
}

/* ---------------- 跑 ---------------- */
const contests = [];
const events = [];
const seen = new Set();
const yearRows = new Map();
const yearOf = w => Math.ceil(w / 32);
const row = y => {
  if (!yearRows.has(y)) yearRows.set(y, { year: y, 省一: 0, 省二: 0, 省队: 0, 金: 0, 银: 0, 铜: 0, 集训队: 0, students: 0, money: 0 });
  return yearRows.get(y);
};

for (let i = 0; i < weeks; i++) {
  // 决赛冲刺：旧故事模拟器不安排冲刺，直接跳过（不阻塞后续周）
  if (st().finalSprint && st().finalSprint.phase === 'active') {
    st().finalSprint.phase = 'done'; st().finalSprint.cardsLeft = 0; st().finalSprint.energy = 0;
    G.advance(); continue;
  }
  manage();
  for (const g of st().groups.slice()) {
    if (!st().groups.some(x => x.id === g.id)) continue;
    actGroup(g.id);
  }
  rec('advance');
  const evId = handleEvent();
  if (evId) {
    const h = st().events.history || [];
    const last = h[h.length - 1];
    if (last) events.push({ ...last });
  }
  const lc = st().lastContest;
  const key = lc && (lc.week + ':' + lc.id);
  if (lc && !seen.has(key)) {
    seen.add(key);
    const y = yearOf(lc.week);
    const d = row(y);
    if (lc.id === 'prov') {
      d.省一 += ((lc.awards || {})['一等'] || []).length;
      d.省二 += ((lc.awards || {})['二等'] || []).length;
      d.省队 += (lc.qualifiedIds || []).length;
    } else if (lc.id === 'nation') {
      d.金 += ((lc.awards || {})['金牌'] || []).length;
      d.银 += ((lc.awards || {})['银牌'] || []).length;
      d.铜 += ((lc.awards || {})['铜牌'] || []).length;
      d.集训队 += (lc.teamIds || []).length;
    }
    contests.push({
      week: lc.week, id: lc.id, field: lc.fieldSize || 0,
      results: (lc.results || []).map(r => ({ sid: r.sid, name: r.name, total: r.total, award: r.award || '', qualified: (lc.qualifiedIds || []).includes(r.sid) }))
        .sort((a, b) => b.total - a.total),
      qualified: (lc.qualifiedIds || []).length,
      awards: Object.fromEntries(Object.entries(lc.awards || {}).map(([k, v]) => [k, (v || []).length]))
    });
  }
  const s2 = st();
  if ((s2.week - 1) % 32 === 0) {
    const d = row(yearOf(s2.week));
    d.students = s2.students.length;
    d.money = s2.money;
  }
}

const s = st();
const summary = {
  seed, weeks,
  rows: [...yearRows.values()].sort((a, b) => a.year - b.year),
  contests,
  events,
  students: s.students.map(x => ({
    id: x.id, name: x.name, grade: x.grade || '', stress: Math.round(x.stress), bond: Math.round(x.bond || 50),
    prof: Object.fromEntries(MODS.map(m => [m, Math.round((x.prof || {})[m] || 0)])),
    tiers: Object.fromEntries(MODS.map(m => [m, C.TIERS[tierOf(x.xp[m])]]))
  })),
  alumni: (s.alumni || []).map(a => ({ name: a.name, university: a.university, award: a.award || '', score: a.converted || 0 })),
  final: { money: Math.round(s.money), fame: s.fame, reputation: s.reputation, trust: s.eduTrust, rating: G.rating ? G.rating().name : '' }
};

if (outPath) fs.writeFileSync(outPath, JSON.stringify({ summary, plan }, null, 1));
const tot = k => summary.rows.reduce((n, r) => n + r[k], 0);
console.log(`seed ${seed} | 省一 ${tot('省一')} 省二 ${tot('省二')} 省队 ${tot('省队')} 集训队 ${tot('集训队')} | 经费 ${summary.final.money} | 毕业 ${summary.alumni.length} | 退役 ${(s.retired || 0)} | Y1省一 ${(summary.rows[0] || {}).省一 || 0}`);
if (!quiet) {
  const prov = contests.filter(c => c.id === 'prov');
  for (const c of prov) {
    const top = c.results.slice(0, 3).map(r => `${r.name} ${r.total}${r.award ? ' ' + r.award : ''}`).join(' / ');
    console.log(`  w${c.week} ${c.id}: 参赛 ${c.results.length} · 省一 ${c.awards['一等'] || 0} · 省队 ${c.qualified} | ${top}`);
  }
  for (const e of events) console.log(`  w${e.week} 事件「${e.title}」→ ${e.choice}（${e.names}）`);
  if (summary.alumni.length) console.log('  毕业：' + summary.alumni.map(a => `${a.name}→${a.university}`).join('，'));
}
