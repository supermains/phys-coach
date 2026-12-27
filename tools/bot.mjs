// 当前版本（v9.41）的模拟机器人：node tools/bot.mjs [选项]
// 默认会经营校本教辅（编研/灵感库/日常配发/突破/竞赛级）；--no-textbook 可关闭对照。
// 与旧 tools/sim.mjs 并存，不改旧脚本；本机器人按当前规则管理升级、分组、教练与考纲训练，
// 用于观察初始/前 5 年升级节奏与长期基准。不参与 tests/run-all。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const USAGE = `用法：node tools/bot.mjs [选项]

  --seeds <n>       模拟几个种子（1~100，默认 10）
  --years <n>       每个种子跑几年（1~30，默认 5）
  --seed-start <n>  起始种子编号（默认 1；传入 --seed 时只跑该种子）
  --seed <n>        只跑一个指定种子（如 20261217）
  --max-groups <n>  最多开几个组（1~6，默认 6；实际按策略/预算决定）
  --detail <0|1|2>  0=每种子一行摘要+总表（默认）；1=加每年状态与升级时间线；2=再输出逐周状态
  --json <path>     把完整结果写到指定 JSON 文件
  --quiet           只打印总表
  --camp           额外尝试解锁外培并签约最合适的竞赛机构（默认关闭，避免前期占关系点）
  --textbook       经营校本教辅（默认开启；v9.41）
  --no-textbook    关闭校本教辅策略（用于对照旧基线）
  --no-sprint      决赛冲刺只自动放弃（用于对照“校历+冲刺”与“仅校历”的差异）
  --help, -h        显示本帮助并退出

输出重点：
  - 每个种子的每学年末状态（经费/关系点/名声/评级/设施/教练/分组/学生/奖项）
  - 关键升级里程碑的首次时间（周与学年）
  - 5 年总表：设施、课程、教练、评级、奖项、资源等均值与中位数

退出码：0 正常；2 参数非法。`;
if (argv.includes('--help') || argv.includes('-h')) { console.log(USAGE); process.exit(0); }

function argError(msg) { console.error('参数错误：' + msg); console.error(USAGE); process.exit(2); }
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };
function intOpt(name, def, min, max) {
  const raw = opt(name, def); const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) argError(`--${name} 需要整数，收到 "${raw}"`);
  if (n < min || n > max) argError(`--${name} 超出范围 ${min}~${max}，收到 ${n}`);
  return n;
}
const optSingle = opt('seed', null);
const seedStart = optSingle != null ? intOpt('seed', 1, 1, 4294967295) : intOpt('seed-start', 1, 1, 4294967295);
const seedCount = optSingle != null ? 1 : intOpt('seeds', 10, 1, 100);
const years = intOpt('years', 5, 1, 30);
const maxGroups = intOpt('max-groups', 6, 1, 6);
const detail = intOpt('detail', 0, 0, 2);
const quiet = argv.includes('--quiet');
const useCamp = argv.includes('--camp');
const useTextbook = !argv.includes('--no-textbook');
const useSprint = !argv.includes('--no-sprint');
const jsonPath = opt('json', null);
const jsDirArg = opt('js', null);
const jsDir = path.resolve(jsDirArg || new URL('../js/', import.meta.url).pathname);
if (!fs.existsSync(path.join(jsDir, 'engine.js'))) argError(`--js 目录里没有 engine.js：${jsDir}`);

const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const sum = a => a.reduce((x, y) => x + y, 0);
const r1 = n => Math.round(n * 10) / 10;

function boot(seed) {
  const files = ['rng', 'data', 'help', 'events', 'art', 'engine', 'ui', 'main'];
  const code = files.map(f => fs.readFileSync(path.join(jsDir, f + '.js'), 'utf8')).join('\n');
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
    addEventListener() {}, querySelector() { return null; }
  };
  const store = new Map();
  const sb = {
    document,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    confirm: () => true, console,
    location: { search: '?seed=' + seed, hash: '' },
    navigator: { userAgent: 'bot' }, URLSearchParams
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb); vm.runInContext(code, sb);
  const G = sb.window.PhysCoach;
  G.reset({ seed });
  sb.window.GameEngine.api.setRenderSilent(true);
  return { G, E: sb.window.GameEngine.api, C: G.constants, win: sb };
}

export function runBot(seed, options = {}) {
  const simYears = options.years || 5;
  const groupCap = Math.min(6, options.maxGroups || 6);
  const campEnabled = !!options.camp;
  const textbookEnabled = options.textbook !== false;
  const sprintEnabled = options.sprint !== false;
  const { G, E, C, win } = boot(seed);
  const s = () => G.getState();
  const snapshots = options.snapshots ? {} : null;
  const snap = (key) => { if (snapshots && !snapshots[key]) snapshots[key] = JSON.parse(JSON.stringify(s())); };
  const MODS = C.MODULES;
  const STYLES = C.STYLE_DEFS;
  const TIER_XP = C.TIER_XP;
  const tierOf = xp => { let i = 0; for (let k = 0; k < TIER_XP.length; k++) if (xp >= TIER_XP[k]) i = k; return i; };
  const avgXp = (members, m) => avg(members.map(x => x.xp[m] || 0));
  const avgProf = (members, m) => avg(members.map(x => (x.prof && x.prof[m]) || 0));
  const avgStyle = (members, id) => avg(members.map(x => (x.styleProf && x.styleProf[id]) || 0));

  const events = [];
  const seasons = [];
  const actionCounts = {};
  const teamLog = [];
  const awardAcc = { 省一: 0, 省二: 0, 省队: 0, 金牌: 0, 银牌: 0, 铜牌: 0, 集训队: 0 };
  const seenContests = new Set();
  let currentAwards = null;

  function record(kind, detailText, extra = {}) {
    events.push({ week: s().week, season: Math.ceil(s().week / 32), kind, detail: detailText, ...extra });
  }
  function act(name, ...args) {
    const ok = G.act(name, ...args);
    if (ok) {
      const opts = args[args.length - 1];
      const key = name === 'drill' && opts && opts.mode ? `drill:${opts.mode}` : name;
      actionCounts[key] = (actionCounts[key] || 0) + 1;
    }
    return ok;
  }
  function snapshotSeason(label, weekEnd) {
    const st = s();
    const a = currentAwards ? { ...currentAwards } : {};
    const coaches = st.coachList || [];
    seasons.push({
      label, weekEnd: weekEnd ?? st.week,
      money: Math.round(st.money), reputation: Math.round(st.reputation), fame: Math.round(st.fame),
      rating: st.schoolRating, ratingName: E.eduRating().name, strength: r1(E.playerStrengthOf()),
      condition: E.schoolCondition().total,
      schoolClass: st.schoolClass, schoolClassName: E.schoolClassDef(st.schoolClass).name,
      facilities: { ...st.facilities }, lab: st.facilities.lab || 0,
      groups: st.groups.length, capacity: st.capacity, students: st.students.length,
      coaches: coaches.length, coachLevels: coaches.map(c => c.level),
      coachSkills: { ...(st.coach.skills || {}) }, coachLevel: st.coach.level,
      scout: [...st.scout],
      awards: a, allS: st.students.filter(x => MODS.every(m => (x.xp[m] || 0) >= TIER_XP[TIER_XP.length - 1])).length,
      avgTier: r1(avg(st.students.map(x => avg(MODS.map(m => tierOf(x.xp[m] || 0)))))),
      avgProf: r1(avg(st.students.map(x => avg(MODS.map(m => (x.prof && x.prof[m]) || 0))))),
      avgStyle: r1(avg(st.students.map(x => avg(E.unlockedStyles().map(stl => (x.styleProf && x.styleProf[stl.id]) || 0))))),
      avgExpProf: r1(avg(st.students.map(x => (x.prof && x.prof[C.EXPERIMENT.module]) || 0))),
      avgStyleNew: r1(avg(st.students.map(x => (x.styleProf && x.styleProf.calc) || 0))),
      actions: { ...actionCounts },
      avgStress: Math.round(avg(st.students.map(x => x.stress || 0))),
      textbooks: (st.textbooks || []).length,
      classicBooks: (st.textbooks || []).filter(b => b.quality >= C.TEXTBOOK.classicQuality).length,
      avgBookQuality: r1(avg((st.textbooks || []).map(b => b.quality || 0))),
      ideaLibrary: (st.ideaLibrary || []).length,
      ideaUses: (st.ideaLibrary || []).reduce((n, e) => n + (e.usedCount || 0), 0),
      sPlus: st.students.filter(x => MODS.some(m => (x.xp[m] || 0) > TIER_XP[TIER_XP.length - 1])).length,
      masteryCount: st.students.reduce((n, x) => n + MODS.filter(m => (x.xp[m] || 0) > TIER_XP[TIER_XP.length - 1]).length, 0),
      textbookLeaps: (st.textbooks || []).reduce((n, b) => n + (b.leaps || 0), 0),
      weekIncome: E.weeklyIncome(st), weekCost: E.weeklyCost(),
      pendingBonus: E.bonusPending ? E.bonusPending() : 0,
      campUnlocked: !!st.campUnlocked, contractor: E.currentContractor ? (E.currentContractor()?.name || null) : null
    });
  }
  function emptyAwards() { return { 省一: 0, 省二: 0, 省队: 0, 金牌: 0, 银牌: 0, 铜牌: 0, 集训队: 0, provRacers: 0, natFinalists: 0, provMax: 0, provAvg: 0, provSum: 0 }; }

  function collectContests() {
    const st = s();
    const lc = st.lastContest;
    if (!lc || lc.empty) return;
    if (seenContests.has(lc.week + ':' + lc.id)) return;
    seenContests.add(lc.week + ':' + lc.id);
    if (!currentAwards) currentAwards = emptyAwards();
    if (lc.id === 'prov') {
      const first = (lc.awards && lc.awards['一等']) || [];
      const second = (lc.awards && lc.awards['二等']) || [];
      const q = lc.qualifiedIds || [];
      currentAwards.省一 += first.length; currentAwards.省二 += second.length; currentAwards.省队 += q.length;
      currentAwards.provRacers += (lc.results || []).length;
      (lc.results || []).forEach(r => { currentAwards.provMax = Math.max(currentAwards.provMax, r.total || 0); currentAwards.provSum += r.total || 0; });
      awardAcc.省一 += first.length; awardAcc.省二 += second.length; awardAcc.省队 += q.length;
    } else if (lc.id === 'nation') {
      const aw = lc.awards || {};
      const g = (aw['金牌'] || []).length, si = (aw['银牌'] || []).length, b = (aw['铜牌'] || []).length, camp = (lc.teamIds || []).length;
      currentAwards.金牌 += g; currentAwards.银牌 += si; currentAwards.铜牌 += b; currentAwards.集训队 += camp;
      currentAwards.natFinalists += (lc.results || []).length;
      awardAcc.金牌 += g; awardAcc.银牌 += si; awardAcc.铜牌 += b; awardAcc.集训队 += camp;
    }
    if (currentAwards.provRacers) currentAwards.provAvg = Math.round(currentAwards.provSum / currentAwards.provRacers);
    const infoOf = ids => ids.map(id => {
      const x = st.students.find(y => y.id === id);
      return x ? { name: x.name, source: x.sourceName || '县', joinWeek: x.joinWeek } : { id };
    });
    if (lc.id === 'prov' && (lc.qualifiedIds || []).length) {
      teamLog.push({ week: lc.week, entries: infoOf(lc.qualifiedIds) });
    }
    if (options.collectTimeline) {
      const teamInfo = infoOf(lc.id === 'prov' ? (lc.qualifiedIds || []) : (lc.teamIds || []));
      options.collectTimeline.push({ week: lc.week, id: lc.id, awards: JSON.parse(JSON.stringify(currentAwards)), teamInfo });
    }
  }

  /* ---------------- 事件 / 灵感 ---------------- */
  function handlePending() {
    const st = s();
    // 学生事件：选择第一个当前可选项（偏好不耗全组体力的选项）
    if (st.events && st.events.pending) {
      const ev = st.events.pending;
      const def = (win.STUDENT_EVENTS || []).find(d => d.id === ev.id);
      if (def) {
        const okChoices = (def.choices || []).filter(c => !E.eventChoiceLock(c));
        const pref = okChoices.slice().sort((a, b) => Number(!!(a.cost && a.cost.stamina)) - Number(!!(b.cost && b.cost.stamina)) || Number((a.cost && a.cost.money) || 0) - Number((b.cost && b.cost.money) || 0))[0];
        if (pref) { G.resolveEvent(pref.id); record('学生事件', `${def.title}→${pref.label}`); return; }
      }
    }
    // 学校事件：选第一个负担得起的非体力选项
    if (st.schoolEvent) {
      const info = E.schoolEventInfo && E.schoolEventInfo();
      if (info) {
        const choices = (info.def.choices || []);
        const pref = choices.slice().sort((a, b) => Number(!!(a.cost && a.cost.stamina)) - Number(!!(b.cost && b.cost.stamina)) || Number((a.cost && a.cost.money) || 0) - Number((b.cost && b.cost.money) || 0))[0];
        if (pref) { const ok = G.resolveSchoolEvent(pref.id); if (ok) record('学校事件', `${info.def.title || info.def.name || ''}→${pref.label || pref.id}`); return; }
      }
    }
    // 灵感：成功率 ≥55% 才接；否则放弃
    if (st.pendingIdea) {
      const idea = st.pendingIdea;
      if (idea.chance >= 0.55) { const ok = G.resolveIdea('accept'); record('灵感', `${idea.name}「${idea.styleName}×${idea.module}」${ok ? '接受' : '未接成'}`); }
      else { G.resolveIdea('decline'); }
    }
  }

  /* ---------------- 校本教辅（v9.39+） ---------------- */
  function textbookAuthorList(st, mod, difficulty) {
    return (st.students || []).filter(x => E.textbookAuthorEligible(x, mod, difficulty));
  }
  function bestBooksByModule(st) {
    const out = {};
    (st.textbooks || []).filter(b => !b.retired).forEach(b => {
      if (!out[b.module] || b.quality > out[b.module].quality) out[b.module] = b;
    });
    return out;
  }
  function textbookPickStyle(st, mod, authors) {
    if (mod === C.EXPERIMENT.module) return null;
    const styles = E.unlockedStyles();
    let best = styles[0] ? styles[0].id : 'est', bestV = -1;
    for (const stl of styles) {
      const v = avg(authors.map(s => (s.styleProf && s.styleProf[stl.id]) || 0));
      if (v > bestV) { bestV = v; best = stl.id; }
    }
    return best;
  }
  function textbookTryFusePending() {
    const st = s(), proj = st.textbookProject, p = st.pendingIdea;
    if (!proj || !p) return false;
    if ((proj.ideas || []).length >= C.TEXTBOOK.maxInspiration) return false;
    if (!(p.module === proj.module || (proj.style && p.style === proj.style))) return false;
    const r = E.useIdeaForTextbook();
    if (r && r.ok) { record('教辅灵感', `${p.name}「${p.styleName}×${p.module}」融入教辅（+${r.bonus}）`); return true; }
    return false;
  }
  function textbookUseLibraryIdeas() {
    const st = s(), proj = st.textbookProject;
    if (!proj) return;
    let guard = 0;
    while (guard++ < 4 && (proj.ideas || []).length < C.TEXTBOOK.maxInspiration) {
      const entries = (st.ideaLibrary || []).filter(e => e && (e.uses || 0) > 0 && !(proj.libraryIds || []).includes(e.id) && E.ideaLibraryMatch(e, proj.module, proj.style));
      if (!entries.length) break;
      entries.sort((a, b) => E.ideaLibraryBonus(b, E.ideaLibraryMatch(b, proj.module, proj.style)) - E.ideaLibraryBonus(a, E.ideaLibraryMatch(a, proj.module, proj.style)));
      const e = entries[0];
      const r = E.useLibraryIdea(e.id);
      if (!r || !r.ok) break;
      record('教辅灵感', `灵感库「${e.style}×${e.module}」用于教辅（+${r.bonus}）`);
    }
  }
  function manageTextbooks() {
    if (!textbookEnabled) return;
    let st = s();
    if (!E.textbookUnlocked()) return;
    if (st.textbookProject) {
      textbookTryFusePending();
      textbookUseLibraryIdeas();
    } else {
      const books = st.textbooks || [];
      const allMods = MODS.concat(E.experimentUnlocked() ? [C.EXPERIMENT.module] : []);
      const diffs = ['advanced', 'second', 'first'];
      const pending = st.pendingIdea;
      let mode = null, modPick = null, stylePick = null, diffPick = null, bookId = null;
      // 待处理灵感优先匹配：找该学科尚未有对应难度教辅且作者够格的难度
      if (pending && allMods.includes(pending.module)) {
        for (const diff of diffs) {
          if (books.some(b => !b.retired && b.module === pending.module && (b.difficulty || 'first') === diff)) continue;
          if (textbookAuthorList(st, pending.module, diff).length) { mode = 'new'; modPick = pending.module; stylePick = pending.style || null; diffPick = diff; break; }
        }
        if (!mode) {
          const ex = books.find(b => !b.retired && b.module === pending.module && b.quality < C.TEXTBOOK.classicQuality && textbookAuthorList(st, pending.module, b.difficulty || 'first').length);
          if (ex) { mode = 'revise'; modPick = pending.module; stylePick = ex.style; diffPick = ex.difficulty || 'first'; bookId = ex.id; }
        }
      }
      // 补齐每个学科/难度：优先高难，再二轮、一轮（由已达标作者决定）
      if (!mode) {
        outer: for (const m of allMods) {
          for (const diff of diffs) {
            if (books.some(b => !b.retired && b.module === m && (b.difficulty || 'first') === diff)) continue;
            if (!textbookAuthorList(st, m, diff).length) continue;
            mode = 'new'; modPick = m; diffPick = diff;
            stylePick = textbookPickStyle(st, m, textbookAuthorList(st, m, diff));
            break outer;
          }
        }
      }
      // 已有书：有可用灵感时修订（不能改难度）
      if (!mode) {
        const lib = st.ideaLibrary || [];
        const candidates = books.filter(b => !b.retired && b.quality < C.TEXTBOOK.classicQuality).sort((a, b) => a.quality - b.quality);
        for (const b of candidates) {
          const diff = b.difficulty || 'first';
          if (!textbookAuthorList(st, b.module, diff).length) continue;
          if (!lib.some(e => e && (e.uses || 0) > 0 && E.ideaLibraryMatch(e, b.module, b.style))) continue;
          mode = 'revise'; modPick = b.module; stylePick = b.style; diffPick = diff; bookId = b.id; break;
        }
      }
      if (mode) {
        const authors = textbookAuthorList(st, modPick, diffPick || 'first').sort((a, b) =>
          (tierOf(b.xp[modPick] || 0) - tierOf(a.xp[modPick] || 0)) ||
          (((b.prof && b.prof[modPick]) || 0) - ((a.prof && a.prof[modPick]) || 0)) ||
          ((b.xp[modPick] || 0) - (a.xp[modPick] || 0)));
        const lead = (E.textbookLeadOptions() || [])[0];
        const cost = mode === 'revise' ? C.TEXTBOOK.reviseCost : C.TEXTBOOK.createCost;
        if (authors.length && lead && st.money >= cost + reserveMoney()) {
          const r = E.startTextbookProject({ mode, bookId, module: modPick, style: stylePick, difficulty: diffPick || 'first', leadId: lead, studentIds: authors.slice(0, 2).map(x => x.id) });
          if (r && r.ok) {
            record('校本教辅', `${mode === 'revise' ? '修订' : '编研'}【${E.textbookDifficultyName(diffPick || 'first')}】${modPick} ¥${cost}`);
            textbookTryFusePending();
            textbookUseLibraryIdeas();
          }
        }
      }
    }
    st = s();
    // 日常教材：每组每科选一本最适配本组学生等级的（同适配人数时取质量高的）
    const books = (st.textbooks || []).filter(b => !b.retired);
    for (const g of st.groups) {
      const members = st.students.filter(x => x.groupId === g.id && !x.sick && !x.leave);
      const mods = [...new Set(books.map(b => b.module))];
      for (const m of mods) {
        const candidates = books.filter(b => b.module === m);
        const scored = candidates.map(b => ({ b, score: members.filter(x => {
          const d = C.TEXTBOOK_DIFF[b.difficulty || 'first']; return d && d.minTiers.includes(C.TIERS[tierOf(x.xp[b.module] || 0)]);
        }).length })).sort((a, b) => b.score - a.score || b.b.quality - a.b.quality);
        if (!scored.length || scored[0].score <= 0) continue;
        const best = scored[0].b, cur = ((st.textbookAssign || {})[g.id] || {})[m] || '';
        if (cur !== best.id) E.assignTextbook(g.id, m, best.id);
      }
    }
    // 每周普通研习：每组本周最多启动一个（1周/1点体力；可以逐周再选）
    st = s();
    for (const g of st.groups) {
      const members = st.students.filter(x => x.groupId === g.id && !x.sick && !x.leave)
        .sort((a, b) => (tierOf(b.xp[MODS[0]] || 0) - tierOf(a.xp[MODS[0]] || 0)) || ((b.xp[MODS[0]] || 0) - (a.xp[MODS[0]] || 0)));
      let chosen = null;
      for (const stu of members) {
        for (const b of books.slice().sort((a, b) => (b.quality || 0) - (a.quality || 0))) {
          const inf = E.textbookStudyInfo(stu.id, b.id);
          if (!inf || !inf.canStudy) continue;
          // 优先选“马上要质变”/难度更高的书
          const score = (inf.threshold - inf.insight) / inf.threshold + (b.difficulty === 'advanced' ? 0.2 : 0.1) + (b.quality || 0) / 1000;
          if (!chosen || score > chosen.score) chosen = { stu, b, score };
        }
      }
      if (chosen) {
        const r = E.textbookWeeklyStudy(chosen.b.id, chosen.stu.id);
        if (r && r.ok) record('教辅研习', `${chosen.stu.name} 普通研习【${E.textbookDifficultyName(chosen.b.difficulty || 'first')}】《${chosen.b.title}》`);
      }
    }
  }

  /* ---------------- 升级决策 ---------------- */
  const reserveMoney = () => Math.max(700, Math.round(E.weeklyCost() * 2));

  function tryCoachSkills() {
    const st = s();
    let guard = 0;
    while (st.coach.points > 0 && guard++ < 20) {
      const order = ['teaching', 'manage', 'psych'];
      const id = order.find(k => E.coachSkill(k) < C.COACH_SKILL_MAX);
      if (!id) break;
      if (!E.allocateCoachSkill(id)) break;
      record('教练技能', `${C.COACH_SKILLS[id].name} → Lv.${E.coachSkill(id)}`);
    }
  }

  function trySchoolClass() {
    const st = s();
    const cur = st.schoolClass || 1;
    const next = C.SCHOOL_CLASSES.find(x => x.level === cur + 1);
    if (!next || !next.cost) return false;
    // 竞赛班优先；拔尖班等三个设施 Lv3 之后再买，避免抢走设施/评级用的关系点。
    // 注意：省示范要求办学条件 15，三设施满级(9)+3 教练+竞赛班(1)=13，必须靠拔尖班(+2)或更多教练才够，
    // 所以不能把“拔尖班”锁在“已经是省示范”之后。
    if (cur >= 2) {
      const f = st.facilities || {};
      if (!((f.bank || 0) >= 3 && (f.room || 0) >= 3 && (f.dorm || 0) >= 3)) return false;
    }
    const c = next.cost;
    if (st.money < c.money || st.reputation < c.reputation || st.fame < c.fame) return false;
    const ok = E.upgradeSchoolClass();
    if (ok) record('学校支持', `${next.name}（¥${c.money}+${c.reputation}关系点）`, { money: c.money, rep: c.reputation });
    return ok;
  }

  function tryOpenGroupsAndClassroom(wantGroupOnly = false) {
    const st = s();
    const quotaIncoming = C.SOURCE_TIERS.reduce((n, t, i) => n + (E.scoutUnlocked(i) ? E.scoutQuota(i) : 0), 0);
    const capTotal = st.groups.length * st.capacity;
    const needCapacity = st.students.length + quotaIncoming > capTotal;
    const reserve = reserveMoney();
    function openGroup() {
      if (st.groups.length >= groupCap || st.groups.length >= 3) return false;
      const cost = C.ASSIST_COSTS[st.groups.length] || 1e9;
      if (st.money < cost + reserve) return false;
      const newName = st.groups.length + 1;
      const r = E.hireAssistantCoach();
      if (r && r.ok) { record('新增分组', `${newName} 组`, { money: cost }); return true; }
      return false;
    }
    if (needCapacity) {
      if (openGroup()) return true;
      if (st.capacity < C.GROUP_CAP_MAX && E.classroomCost) {
        const cost = E.classroomCost();
        if (st.money >= cost + reserve && st.reputation >= C.REP_FACILITY.classroom) {
          const r = E.buyClassroom();
          if (r && r.ok) { record('教室扩建', `每组容量 → ${st.capacity}`, { money: cost, rep: C.REP_FACILITY.classroom }); return true; }
        }
      }
    }
    if (!wantGroupOnly) {
      // 预算宽裕时早开第 2/3 组：人少时可拿尖子组体力，容量也更早到位
      if (st.groups.length < 3 && st.groups.length < groupCap) {
        const cost = C.ASSIST_COSTS[st.groups.length] || 1e9;
        const salary = C.ASSIST_SALARIES[st.groups.length] || 0;
        const afterWeekly = E.weeklyCost() + salary;
        if (st.money >= cost + afterWeekly * 4) {
          const newName = st.groups.length + 1;
          const r = E.hireAssistantCoach();
          if (r && r.ok) { record('新增分组', `${newName} 组`, { money: cost }); return true; }
        }
      }
    }
    return false;
  }

  function coachSlotsFilled() {
    const st = s();
    // 每个组最多一名；有闲置教练就指派，不足且付得起就招聘
    const coaches = st.coachList || [];
    for (const g of st.groups) {
      if (coaches.some(c => c.groupId === g.id)) continue;
      const idle = coaches.find(c => !c.groupId);
      if (idle) { E.assignSchoolCoach(idle.id, g.id); record('指派教练', `${idle.name}→${g.name}`); continue; }
      if (coaches.length < st.groups.length && st.money >= C.COACH_HIRE_COST + reserveMoney()) {
        const nBefore = coaches.length;
        const r = E.hireSchoolCoach();
        if (r && r.ok) record('招聘教练', `第 ${nBefore + 1} 名教练 / ${st.groups.length} 组`, { money: C.COACH_HIRE_COST });
        break;
      }
    }
  }

  function tryTrainCoaches() {
    const st = s();
    let guard = 0;
    while (guard++ < 3) {
      let acted = false;
      const list = st.coachList || [];
      for (const c of list.slice().sort((a, b) => a.level - b.level)) {
        if (c.training || c.level >= 3) continue;
        const to = c.level + 1;
        const info = C.COACH_TRAIN[to];
        if (!info) continue;
        if (to === 3 && st.schoolClass < 2) continue; // 先攒竞赛班
        const cost = Math.round(info.money * (E.contractorCoachCostMul ? E.contractorCoachCostMul() : 1));
        if (st.money >= cost + reserveMoney() && st.reputation >= info.rep) {
          const ok = E.trainSchoolCoach(c.id);
          if (ok) { record('教练培训', `${c.name} Lv.${c.level}→${to}`, { money: cost, rep: info.rep }); acted = true; break; }
        }
      }
      if (!acted) break;
    }
  }

  function tryFacility(id) {
    const st = s();
    const q = E.facilityUpgradeQuote(id);
    if (!q) return false;
    const reserve = reserveMoney();
    if (st.money < q.money + reserve || st.reputation < q.rep) return false;
    const ok = E.upgradeFacilityLevel(id);
    if (ok && ok.ok) { record('设施升级', `${id} Lv.${q.from}→Lv.${q.to}`, { money: q.money, rep: q.rep }); return true; }
    return false;
  }

  // 市级及以上生源才有 S 上限；县中最高 A，不可能靠县中生源进省队。
  // 因此第一次招生（新校历 W33）前尽量把市级名额买到 4 档，招到足够的高潜力新血。
  function tryScoutUpgrade() {
    const st = s();
    const wantCity = 4; // 尽早把市级名额买到 4 档（S 潜力来源）
    if (E.scoutUnlocked(1) && E.scoutStep(1) < wantCity) {
      const t = C.SOURCE_TIERS[1];
      if (st.fame >= (t.fameReq || 0)) {
        const pay = E.calcScoutPayment ? E.calcScoutPayment(t) : null;
        if (pay && pay.ok && st.money - pay.money >= reserveMoney() && st.reputation - pay.rep >= 0) {
          const before = E.scoutStep(1);
          E.upgradeScout(1);
          if (E.scoutStep(1) > before) record('生源额度', `市 → ${before + 1} 档`, { money: pay.money, rep: pay.rep });
          return true;
        }
      }
    }
    return false;
  }

  function manageUpgrades() {
    const st = s();
    tryCoachSkills();
    trySchoolClass();
    // 分组/容量优先：早开组既能容纳招生，也能获得尖子组额外体力
    tryOpenGroupsAndClassroom();
    // 县中最高 A；必须尽早买市级名额，让 S 潜力生源能进队
    if (tryScoutUpgrade()) return;
    coachSlotsFilled();
    tryTrainCoaches();

    const facilityOrder = ['room', 'dorm', 'bank'];
    const classReady = (st.schoolClass || 1) >= 2;
    // 阶段 1：三个基础设施 Lv1（先不烧 100/200 关系点的高等级，给竞赛班让路）
    for (const id of facilityOrder) {
      const lv = st.facilities[id] || 0;
      if (lv === 0) { if (tryFacility(id)) return; }
    }
    // 实验室：第 1 次考纲改革预告（第 5 学年，W97）前建成；只用 Lv1 足够前 5 年实验课
    if (E.reformInfo().trainGen >= 2 && (st.facilities.lab || 0) === 0 && st.week >= 64) {
      const q = E.labUpgradeQuote();
      if (q && st.money >= q.money + reserveMoney() && st.reputation >= q.rep) {
        const r = E.upgradeLab();
        if (r && r.ok) { record('实验室', 'Lv.1（实验操作解锁）', { money: q.money, rep: q.rep }); return; }
      }
    }
    // 阶段 2：设施升 Lv2 再升 Lv3，推进办学条件（不锁在竞赛班之后：新平衡下县中无 S、"
    // 竞赛班可能要更晚才攒够，评级/办学条件必须先能靠设施+教练起来）
    for (const targetLv of [2, 3]) {
      for (const id of facilityOrder) {
        const lv = st.facilities[id] || 0;
        if (lv === targetLv - 1) { if (tryFacility(id)) return; }
      }
    }
    if (classReady) {
      // 有余力时升实验室（实验熟练上限 60→70→80）
      const lq = E.labUpgradeQuote();
      if (lq && st.money >= lq.money + reserveMoney() && st.reputation >= lq.rep + 50) {
        const r = E.upgradeLab();
        if (r && r.ok) { record('实验室', `Lv.${lq.from}→Lv.${lq.to}`, { money: lq.money, rep: lq.rep }); return; }
      }
    }

    // 外培/机构（可选）：解锁后再选最适合当前水平的机构
    if (campEnabled) {
      if (!st.campUnlocked && st.reputation >= C.CAMP_UNLOCK_REP + 25 && st.money >= 3000) {
        if (E.unlockCamp()) record('外培资质', '解锁', { rep: C.CAMP_UNLOCK_REP });
      }
      if (st.campUnlocked && !st.contract) {
        const tiers = C.TIERS || ['D', 'C', 'B', 'A', 'S'];
        const avgT = avg(st.students.flatMap(x => MODS.map(m => tierOf(x.xp[m] || 0))));
        const nominal = tiers[Math.min(4, Math.round(avgT) + 1)];
        const cands = (C.CONTRACTORS || []).filter(c => c.fameReq <= st.fame && st.money >= c.annualFee + 5000 && (c.campMul[nominal] || 1) > 1)
          .sort((a, b) => (b.campMul[nominal] - a.campMul[nominal]) || (a.annualFee - b.annualFee));
        if (cands[0] && E.signContractor(cands[0].id)) record('签约机构', cands[0].name, { money: cands[0].annualFee });
      }
    }

    // 申请评级：条件全部满足才按，避免 12 周冷却
    const req = E.upgradeRequirements();
    if (!req.max && st.week >= (st.upgradeCd || 0) && E.playerStrengthOf() >= req.strengthNeed
      && E.schoolCondition().total >= req.target.condition
      && (st.yearEval?.deficits || 0) === 0 && (st.ratingProvFirst || 0) >= req.target.provFirst) {
      const fromName = E.eduRating().name;
      const ok = E.applyForUpgrade();
      if (ok) record('办学评估', `${fromName}→${req.rating.name}`, { week: st.week });
    }
  }

  function balanceGroups() {
    const st = s();
    if (st.groups.length < 2) return;
    const counts = st.groups.map(g => st.students.filter(x => x.groupId === g.id).length);
    if (Math.max(...counts) - Math.min(...counts) <= 1) return;
    if (st.students.some(x => (x.weekActs || 0) > 0)) return; // 本周已行动，等下周
    const sorted = st.students.slice().sort((a, b) => (a.id < b.id ? -1 : 1));
    for (let i = 0; i < sorted.length; i++) {
      const target = st.groups[i % st.groups.length].id;
      if (sorted[i].groupId !== target) E.moveStudentToGroup(sorted[i].id, target);
    }
  }

  /* ---------------- 训练决策 ---------------- */
  function pickWeakestStyle(members) {
    const styles = E.unlockedStyles();
    let best = styles[0], bestV = Infinity;
    for (const stl of styles) {
      const v = avgStyle(members, stl.id);
      if (v < bestV - 1e-9) { bestV = v; best = stl; }
    }
    return best ? best.id : 'est';
  }

  function trainGroup(gid) {
    G.switchGroup(gid);
    let guard = 0;
    while (s().stamina > 0 && guard++ < 20) {
      const st = s();
      const members = st.students.filter(x => x.groupId === gid && !x.sick && !x.leave);
      if (!members.length) break;
      const pick = members[0];

      const stressAvg = avg(members.map(x => x.stress || 0));
      const maxStress = Math.max(...members.map(x => x.stress || 0));
      // 集体吃饭：1 点体力给全组 -63 压力，3 人以上时比逐个散步省体力得多
      if (stressAvg >= 55 && members.length >= 3 && st.money >= 260 + reserveMoney()) {
        if (act('meal', MODS[0], pick.id)) continue;
      }
      if (maxStress >= 82 || stressAvg >= 62) {
        const target = members.slice().sort((a, b) => (b.stress || 0) - (a.stress || 0))[0];
        if ((target.stress || 0) >= 55) { act('walk', MODS[0], target.id); continue; }
      }

      // 实验操作：考纲 gen2 起复赛/决赛固定 80 分；实验室建成后先练到知识/熟练上限
      const ri = E.reformInfo();
      if (ri.trainGen >= 2 && E.labLevel() >= 1) {
        const def = E.labDef(E.labLevel());
        const expMod = C.EXPERIMENT.module;
        const needExp = members.some(x => (x.xp[expMod] || 0) < def.knowledgeCap - 20 || ((x.prof || {})[expMod] || 0) < def.profCap - 1);
        if (needExp) {
          if (act('experiment', MODS[0], pick.id)) continue;
        }
      }

      // 可训练模块 = 基础五科 + 已解锁的决赛模块（实验单独走上面）
      let mods = E.availableModules().filter(m => m !== C.EXPERIMENT.module);
      if (!mods.length) mods = MODS.slice();
      // 本周还没练习过的模块：weeksSinceDrill 要到周末才刷新，同周内必须自己记住已练模块，
      // 否则会整周反复刷同一个“最久没练”的模块。
      const practicedThisWeek = m => members.some(x => x.weekPractice && x.weekPractice[m]);
      const freshMods = mods.filter(m => !practicedThisWeek(m));
      // 1) 最久没练的模块优先做习题课，防遗忘并补熟练
      let staleMod = mods[0], staleV = -1;
      for (const m of mods) { const v = avg(members.map(x => (x.weeksSinceDrill && x.weeksSinceDrill[m]) || 0)); if (v > staleV + 1e-9) { staleV = v; staleMod = m; } }
      const freshStale = freshMods.length
        ? freshMods.slice().sort((a, b) => avg(members.map(x => (x.weeksSinceDrill && x.weeksSinceDrill[b]) || 0)) - avg(members.map(x => (x.weeksSinceDrill && x.weeksSinceDrill[a]) || 0)))[0]
        : staleMod;
      const styleId = pickWeakestStyle(members);
      // 2) 最弱熟练度模块补习题课
      let weakProfMod = mods[0], weakProfV = Infinity;
      const profPool = freshMods.length ? freshMods : mods;
      for (const m of profPool) { const v = avgProf(members, m); if (v < weakProfV - 1e-9) { weakProfV = v; weakProfMod = m; } }
      // 3) 知识还差上限最远的模块（按 xp/上限比例；县中 A 上限与市/省 S 上限不能直接比 xp）
      const capRatioOf = (x, m) => {
        const cap = (x.ceil && x.ceil[m]) || 'S';
        const idx = C.TIERS.indexOf(cap);
        const capXp = idx >= C.TIERS.length - 1 ? (C.MAX_XP || (C.TIER_XP[C.TIER_XP.length - 1] + 600)) : C.TIER_XP[Math.max(0, idx)];
        return capXp > 0 ? Math.min(1.2, (x.xp[m] || 0) / capXp) : 0;
      };
      let weakXpMod = mods[0], weakCapRatio = Infinity, weakXpV = Infinity;
      for (const m of mods) {
        const r = avg(members.map(x => capRatioOf(x, m)));
        if (r < weakCapRatio - 1e-9) { weakCapRatio = r; weakXpMod = m; weakXpV = avgXp(members, m); }
      }
      const weakTier = tierOf(weakXpV);
      const nearCap = weakCapRatio >= (weakTier >= 4 ? 0.97 : 0.82);
      // 知识是分数主项：B 及以下以知识课为主，只在“最久没练”达到阈值时穿插习题课防遗忘/补熟练。
      // 接近该生源自己的潜力上限后转入熟练/风格，不把体力浪费在 5% 的溢出收益上。
      if (!nearCap && weakTier <= 2) {
        if (staleV >= 5 && freshMods.length) {
          if (act('drill', freshStale, pick.id, { mode: 'combo', style: styleId })) continue;
        }
        if (act('class', weakXpMod, pick.id)) continue;
      } else if (!nearCap && weakTier === 3) {
        if (staleV >= 4 && freshMods.length) {
          if (act('drill', freshStale, pick.id, { mode: 'combo', style: styleId })) continue;
        }
        if (weakProfV < 65 && freshMods.length) {
          if (act('drill', weakProfMod, pick.id, { mode: 'combo', style: styleId })) continue;
        }
        // A 段：知识课 XP 最高，优先推过 A；钱紧时才用复习
        if (st.money >= 260 + reserveMoney()) { if (act('class', weakXpMod, pick.id)) continue; }
        if (act('self', weakXpMod, pick.id)) continue;
      } else if (weakTier >= 4 && weakCapRatio < 0.97) {
        // v9.41：S 档之后 XP 仍可到 2650；先补熟练，再用知识课推 S+（普通训练保留25%成长）
        if (staleV >= 4 && freshMods.length) {
          if (act('drill', freshStale, pick.id, { mode: 'combo', style: styleId })) continue;
        }
        if (weakProfV < 90) {
          if (act('drill', weakProfMod, pick.id, { mode: 'combo', style: styleId })) continue;
        }
        if (st.money >= 260 + reserveMoney()) { if (act('class', weakXpMod, pick.id)) continue; }
        if (act('self', weakXpMod, pick.id)) continue;
      } else {
        // 接近/达到潜力上限之后：补熟练（顺带练最弱风格），再补风格
        if (staleV >= 3 && freshMods.length) {
          if (act('drill', freshStale, pick.id, { mode: 'combo', style: styleId })) continue;
        }
        if (weakProfV < 90) {
          if (act('drill', weakProfMod, pick.id, { mode: 'combo', style: styleId })) continue;
        }
        // 风格/知识都满：用最弱风格做单风格练习，顺带涨全模块熟练
        if (act('drill', weakXpMod, pick.id, { mode: 'style', style: styleId, autoModule: true })) continue;
        if (act('self', weakXpMod, pick.id)) continue;
      }
      // 最后兜底：任何可执行的知识课/复习，避免卡住
      if (!nearCap && weakTier <= 3 && act('class', weakXpMod, pick.id)) continue;
      if (act('self', weakXpMod, pick.id)) continue;
      break;
    }
  }

  function recordCoachProgress() {
    // 主教练升级/外校教练培训完成由引擎自动结算，在每周 advance 后对比一次
    const st = s();
    const key = (st.coachList || []).map(c => c.id + ':' + c.level).join(',');
    if (recordCoachProgress.prev === undefined) recordCoachProgress.prev = key;
    if (key !== recordCoachProgress.prev) {
      const before = new Map((recordCoachProgress.prev || '').split(',').filter(Boolean).map(x => { const [id, lv] = x.split(':'); return [id, +lv]; }));
      (st.coachList || []).forEach(c => { if (before.has(c.id) && before.get(c.id) < c.level) record('教练升级完成', `${c.name}→Lv.${c.level}`); });
      recordCoachProgress.prev = key;
    }
    if (recordCoachProgress.mainLevel === undefined) recordCoachProgress.mainLevel = st.coach.level;
    if (st.coach.level > recordCoachProgress.mainLevel) { record('主教练升级', `Lv.${recordCoachProgress.mainLevel}→Lv.${st.coach.level}`); recordCoachProgress.mainLevel = st.coach.level; }
  }

  // v13 决赛冲刺：只作用于全国决赛入围者；每回合用冲刺体力全科复习（压力过高则体育放松），用完即进入11月
  function handleFinalSprint() {
    if (!sprintEnabled) {
      E.finishFinalSprintAndAdvance(true);
      collectContests();
      return true;
    }
    let guard = 0;
    while (guard++ < 30) {
      const info = E.finalSprintInfo ? E.finalSprintInfo() : null;
      if (!info || info.phase !== 'active') break;
      record('决赛冲刺', `第${info.turn}/2 回合开始 · 入围 ${info.healthy.length} 人 · 共享体力 ${info.maxEnergy}`);
      let actions = 0;
      while (s().finalSprint && s().finalSprint.phase === 'active' && (s().finalSprint.energy || 0) > 0) {
        const healthy = E.finalSprintHealthy();
        if (!healthy.length) break;
        const highStress = healthy.some(x => (x.stress || 0) >= 78);
        const before = s().finalSprint.energy;
        const ok = highStress ? act('sport', '力学', healthy[0].id) : act('self', C.CAMP_ALL_MODULE, healthy[0].id);
        if (!ok || s().finalSprint.energy >= before) break;
        actions++;
      }
      record('决赛冲刺', `第${info.turn}/2 回合结束 · 行动 ${actions} 次 · 剩余体力 ${(s().finalSprint && s().finalSprint.energy) || 0}`);
      if (s().finalSprint.turn < 2) E.finalSprintNextTurn();
      else { E.finishFinalSprintAndAdvance(false); break; }
    }
    collectContests();
    return true;
  }

  const totalWeeks = simYears * 32;
  currentAwards = emptyAwards();
  const weeks = [];
  if (snapshots) snap('start');
  for (let i = 0; i < totalWeeks + simYears * 2 && !s().ended; i++) {
    if (s().week > simYears * 32) break;
    if (E.finalSprintInfo && E.finalSprintInfo() && E.finalSprintInfo().phase === 'active') {
      snap('sprint-' + s().week);
      handleFinalSprint();
      const stS = s();
      if ((stS.week - 1) % 32 === 0) {
        const y = (stS.week - 1) / 32;
        snapshotSeason(`第${y}学年`, stS.week - 1);
        if (y < simYears) currentAwards = emptyAwards();
      }
      continue;
    }
    if (s().recruitPending) snap('recruit-' + s().week);
    manageUpgrades();
    manageTextbooks();
    handlePending();
    balanceGroups();
    // 比赛/开学周的事件保险：调度前若又有待处理，再清一次
    handlePending();
    const weekBefore = s().week;
    for (const g of s().groups.slice()) {
      if (!s().groups.some(x => x.id === g.id)) continue;
      trainGroup(g.id);
    }
    handlePending();
    if (detail >= 2) {
      const st = s();
      weeks.push({ week: weekBefore, money: Math.round(st.money), rep: Math.round(st.reputation), stress: Math.round(avg(st.students.map(x => x.stress || 0))) });
    }
    G.advance();
    recordCoachProgress();
    collectContests();
    // 学年末：state.week 变为 32k+1
    const st = s();
    if (snapshots) [2, 6, 10, 12, 34, 38, 42, 44, 46, 48, 74, 76, 80, 81].forEach(w => { if (st.week === w) snap('w' + w); });
    if ((st.week - 1) % 32 === 0) {
      const y = (st.week - 1) / 32;
      snapshotSeason(`第${y}学年`, st.week - 1);
      if (y < simYears) currentAwards = emptyAwards();
    }
    if (st.ended) break;
  }
  // 最后不足整年的情况（一般不会发生，因为 years 为整年）
  if (!seasons.length || seasons[seasons.length - 1].label !== `第${Math.min(simYears, Math.floor((s().week - 1 + 31) / 32))}学年`) snapshotSeason('期末', s().week - 1);
  const stEnd = s();
  // 汇总指标
  const final = {
    week: stEnd.week, money: Math.round(stEnd.money), reputation: Math.round(stEnd.reputation), fame: Math.round(stEnd.fame),
    rating: stEnd.schoolRating, ratingName: E.eduRating().name, strength: r1(E.playerStrengthOf()),
    schoolClass: stEnd.schoolClass, facilities: { ...stEnd.facilities },
    groups: stEnd.groups.length, capacity: stEnd.capacity, students: stEnd.students.length,
    coaches: (stEnd.coachList || []).length, coachLevels: (stEnd.coachList || []).map(c => c.level),
    awards: { ...awardAcc }, stats: { ...stEnd.stats },
    textbook: {
      books: (stEnd.textbooks || []).length,
      classic: (stEnd.textbooks || []).filter(b => b.quality >= C.TEXTBOOK.classicQuality).length,
      avgQuality: r1(avg((stEnd.textbooks || []).map(b => b.quality || 0))),
      ideaLibrary: (stEnd.ideaLibrary || []).length,
      ideaUses: (stEnd.ideaLibrary || []).reduce((n, e) => n + (e.usedCount || 0), 0),
      sPlusStudents: stEnd.students.filter(x => MODS.some(m => (x.xp[m] || 0) > TIER_XP[TIER_XP.length - 1])).length,
      sPlusModules: stEnd.students.reduce((n, x) => n + MODS.filter(m => (x.xp[m] || 0) > TIER_XP[TIER_XP.length - 1]).length, 0),
      booksDetail: (stEnd.textbooks || []).map(b => ({ module: b.module, style: b.style, difficulty: b.difficulty || 'first', quality: b.quality, edition: b.edition, authors: b.authorNames || [], leaps: b.leaps || 0, feedback: b.feedbackBonus || 0, ideas: b.inspirationBonus || 0, heritage: b.heritage || 0 }))
    },
    ended: stEnd.ended ? true : false, allS: stEnd.students.filter(x => MODS.every(m => (x.xp[m] || 0) >= TIER_XP[TIER_XP.length - 1])).length,
    studentDetail: stEnd.students.map(x => ({
      name: x.name, group: x.groupId, joinWeek: x.joinWeek, stress: Math.round(x.stress || 0),
      xp: Object.fromEntries(MODS.map(m => [m, Math.round(x.xp[m] || 0)])),
      prof: Object.fromEntries(MODS.map(m => [m, r1((x.prof && x.prof[m]) || 0)])),
      style: Object.fromEntries(STYLES.filter(stl => stl.gen <= 2).map(stl => [stl.id, Math.round((x.styleProf && x.styleProf[stl.id]) || 0)]))
    }))
  };
  if (snapshots) snap('end');
  return { seed, years: simYears, events, seasons, final, weeks, teamLog, snapshots };
}

/* ============================ CLI ============================ */
function fmtMoney(n) { return '¥' + Math.round(n).toLocaleString('en-US'); }
function med(nums) { const a = nums.slice().sort((x, y) => x - y); if (!a.length) return NaN; const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
function firstWeek(events, kind, match) {
  const e = events.find(x => x.kind === kind && (!match || match(x)));
  return e ? e.week : null;
}
function eventSummaryLine(e) { return `第${String(e.week).padStart(3)}周(Y${e.season}) ${e.kind}：${e.detail}`; }

function printSeedResult(r, det) {
  console.log(`\n================ seed ${r.seed} / ${r.years} 年 ================`);
  if (det >= 1) {
    console.log('学末 | 周 | 经费 | 关系点 | 名声 | 评级/实力/条件 | 设施(bank,room,dorm,lab) | 建制 | 组/容量/生 | 教练等级 | 招生档位 | 均档/均熟/均风格/实验熟');
    for (const y of r.seasons) {
      const f = y.facilities;
      const aw = y.awards || {};
      console.log(`Y${y.label.replace(/[^0-9]/g, '')} | ${String(y.weekEnd).padStart(3)} | ${fmtMoney(y.money)} | ${y.reputation} | ${y.fame} | ${y.ratingName}/${y.strength}/${y.condition} | ${f.bank},${f.room},${f.dorm},${f.lab} | ${y.schoolClassName} | ${y.groups}/${y.capacity}/${y.students} | [${y.coachLevels.join(',')}] | [${y.scout.join(',')}] | ${y.avgTier}/${y.avgProf}/${y.avgStyle}/${y.avgExpProf} | 省一${aw.省一 || 0} 省二${aw.省二 || 0} 省队${aw.省队 || 0} 金${aw.金牌 || 0} 银${aw.银牌 || 0} 铜${aw.铜牌 || 0} 集${aw.集训队 || 0} 均压${y.avgStress}`);
    }
    console.log('升级/采购时间线：');
    r.events.filter(e => !['学生事件', '学校事件', '灵感'].includes(e.kind)).forEach(e => console.log('  ' + eventSummaryLine(e)));
    console.log('动作统计：' + JSON.stringify(r.seasons[r.seasons.length - 1].actions || {}));
    console.log('关键首次：' + [
      ['首次升级设施', firstWeek(r.events, '设施升级')],
      ['首次招教练', firstWeek(r.events, '招聘教练')],
      ['首次开新组', firstWeek(r.events, '新增分组')],
      ['竞赛班', firstWeek(r.events, '学校支持', e => /竞赛班/.test(e.detail))],
      ['拔尖班', firstWeek(r.events, '学校支持', e => /拔尖班/.test(e.detail))],
      ['实验室', firstWeek(r.events, '实验室')],
      ['首次评级升级', firstWeek(r.events, '办学评估')],
      ['市重点', firstWeek(r.events, '办学评估', e => /市重点/.test(e.detail))],
      ['省示范', firstWeek(r.events, '办学评估', e => /省示范/.test(e.detail))],
      ['首次教练培训', firstWeek(r.events, '教练培训')],
      ['首次教室扩建', firstWeek(r.events, '教室扩建')],
      ['首次校本教辅', firstWeek(r.events, '校本教辅')],
      ['首次教辅研习', firstWeek(r.events, '教辅研习')],
      ['首次教辅灵感', firstWeek(r.events, '教辅灵感')],
      ['首次竞赛级研习', firstWeek(r.events, '教辅研习', e => /mastery/.test(e.detail))]
    ].map(([k, w]) => `${k}=${w == null ? '未发生' : 'W' + w + ' (Y' + Math.ceil(w / 32) + ')'}`).join(' · '));
    if (r.weeks && det >= 2) {
      console.log('逐周状态（周:经费/关系/均压）：');
      for (const w of r.weeks) console.log(`  W${w.week} ${fmtMoney(w.money)} / ${w.rep} / ${w.stress}`);
    }
  }
  const f = r.final;
  console.log(`FINAL seed=${r.seed}: 评级 ${f.ratingName} · 实力 ${f.strength} · 建制 ${f.schoolClass} · 设施 ${JSON.stringify(f.facilities)} · ${f.groups}组×${f.capacity} · 学生${f.students} · 教练[${f.coachLevels.join(',')}] · 经费 ${fmtMoney(f.money)} · 关系${f.reputation} · 名声${f.fame} · 省一${f.awards.省一} 省二${f.awards.省二} 省队${f.awards.省队} 金${f.awards.金牌} 银${f.awards.银牌} 铜${f.awards.铜牌} 集${f.awards.集训队}`);
  if (f.textbook) console.log(`  教辅：${f.textbook.books}本/经典${f.textbook.classic} · 均质${f.textbook.avgQuality} · 灵感库${f.textbook.ideaLibrary}（用${f.textbook.ideaUses}次） · S+学生${f.textbook.sPlusStudents} · S+模块${f.textbook.sPlusModules}`);
}

function aggregate(rows) {
  const keyVals = (fn) => rows.map(fn);
  const stat = (fn) => {
    const vals = keyVals(fn).filter(v => typeof v === 'number' && Number.isFinite(v));
    return vals.length ? { mean: r1(avg(vals)), median: r1(med(vals)), min: Math.min(...vals), max: Math.max(...vals), n: vals.length } : null;
  };
  const firsts = {};
  for (const [name, predKind, match] of [
    ['首次设施升级', '设施升级'], ['首次招教练', '招聘教练'], ['首次开新组', '新增分组'], ['首次教室扩建', '教室扩建'],
    ['竞赛班', '学校支持', e => /竞赛班/.test(e.detail)], ['拔尖班', '学校支持', e => /拔尖班/.test(e.detail)],
    ['实验室', '实验室'], ['首次评级升级', '办学评估'], ['市重点', '办学评估', e => /市重点/.test(e.detail)],
    ['省示范', '办学评估', e => /省示范/.test(e.detail)], ['首次教练培训', '教练培训'],
    ['首次实验室升级', '实验室', e => /Lv\.1→/.test(e.detail)],
    ['首次校本教辅', '校本教辅'], ['首次教辅研习', '教辅研习'],
    ['首次教辅灵感', '教辅灵感'], ['首次竞赛级研习', '教辅研习', e => /mastery/.test(e.detail)]
  ]) {
    const ws = rows.map(r => firstWeek(r.events, predKind, match)).filter(x => x != null);
    firsts[name] = { n: ws.length, medianWeek: ws.length ? med(ws) : null, minWeek: ws.length ? Math.min(...ws) : null, maxWeek: ws.length ? Math.max(...ws) : null };
  }
  // 三个基础设施工厂 Lv1 全齐：每项首次升级周的最大值
  const lv1Weeks = rows.map(r => {
    const ws = ['bank', 'room', 'dorm'].map(id => {
      const e = r.events.find(x => x.kind === '设施升级' && x.detail.startsWith(id + ' Lv.0→Lv.1'));
      return e ? e.week : null;
    });
    return ws.every(w => w != null) ? Math.max(...ws) : null;
  }).filter(w => w != null);
  firsts['设施Lv1全齐'] = { n: lv1Weeks.length, medianWeek: lv1Weeks.length ? med(lv1Weeks) : null, minWeek: lv1Weeks.length ? Math.min(...lv1Weeks) : null, maxWeek: lv1Weeks.length ? Math.max(...lv1Weeks) : null };
  // 每学年均值（用于看曲线）
  const byYear = [];
  for (let y = 1; y <= rows[0].years; y++) {
    const snaps = rows.map(r => r.seasons.find(s => s.label === `第${y}学年`)).filter(Boolean);
    if (!snaps.length) continue;
    byYear.push({
      year: y,
      moneyAvg: Math.round(avg(snaps.map(x => x.money))), moneyMed: Math.round(med(snaps.map(x => x.money))),
      repAvg: Math.round(avg(snaps.map(x => x.reputation))), fameAvg: Math.round(avg(snaps.map(x => x.fame))),
      ratingCounts: snaps.reduce((o, x) => { o[x.ratingName] = (o[x.ratingName] || 0) + 1; return o; }, {}),
      classCounts: snaps.reduce((o, x) => { o[x.schoolClassName] = (o[x.schoolClassName] || 0) + 1; return o; }, {}),
      facilitiesAvg: { bank: r1(avg(snaps.map(x => x.facilities.bank))), room: r1(avg(snaps.map(x => x.facilities.room))), dorm: r1(avg(snaps.map(x => x.facilities.dorm))), lab: r1(avg(snaps.map(x => x.facilities.lab))) },
      groupsAvg: r1(avg(snaps.map(x => x.groups))), studentsAvg: r1(avg(snaps.map(x => x.students))), coachesAvg: r1(avg(snaps.map(x => x.coaches))),
      coachLevelsAvg: r1(avg(snaps.flatMap(x => x.coachLevels).concat([0]))), allSAvg: r1(avg(snaps.map(x => x.allS))),
      awardsAvg: { 省一: r1(avg(snaps.map(x => (x.awards || {}).省一 || 0))), 省二: r1(avg(snaps.map(x => (x.awards || {}).省二 || 0))), 省队: r1(avg(snaps.map(x => (x.awards || {}).省队 || 0))), 金牌: r1(avg(snaps.map(x => (x.awards || {}).金牌 || 0))), 银牌: r1(avg(snaps.map(x => (x.awards || {}).银牌 || 0))), 铜牌: r1(avg(snaps.map(x => (x.awards || {}).铜牌 || 0))), 集训队: r1(avg(snaps.map(x => (x.awards || {}).集训队 || 0))) }
    });
  }
  return {
    seeds: rows.length, years: rows[0].years,
    final: {
      money: stat(r => r.final.money), reputation: stat(r => r.final.reputation), fame: stat(r => r.final.fame),
      students: stat(r => r.final.students), groups: stat(r => r.final.groups),
      awards: Object.fromEntries(['省一', '省二', '省队', '金牌', '银牌', '铜牌', '集训队'].map(k => [k, stat(r => r.final.awards[k])])),
      facilityLevels: Object.fromEntries(['bank', 'room', 'dorm', 'lab'].map(k => [k, stat(r => r.final.facilities[k])])),
      ratingCounts: rows.reduce((o, r) => { o[r.final.ratingName] = (o[r.final.ratingName] || 0) + 1; return o; }, {}),
      classCounts: rows.reduce((o, r) => { o[r.final.schoolClass] = (o[r.final.schoolClass] || 0) + 1; return o; }, {}),
      ended: rows.filter(r => r.final.ended).length,
      textbook: {
        books: stat(r => r.final.textbook.books), classic: stat(r => r.final.textbook.classic),
        avgQuality: stat(r => r.final.textbook.avgQuality), ideaLibrary: stat(r => r.final.textbook.ideaLibrary),
        ideaUses: stat(r => r.final.textbook.ideaUses), sPlusStudents: stat(r => r.final.textbook.sPlusStudents),
        sPlusModules: stat(r => r.final.textbook.sPlusModules)
      },
      actions: Object.fromEntries(['class', 'walk', 'meal', 'drill:combo', 'drill:style', 'self', 'experiment', 'sport', 'camp'].map(k => [k, stat(r => ((r.seasons[r.seasons.length - 1].actions || {})[k] || 0))]))
    },
    firsts, byYear
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const rows = [];
  for (let i = 0; i < seedCount; i++) {
    const seed = (seedStart + i) >>> 0;
    const r = runBot(seed, { years, maxGroups, camp: useCamp, textbook: useTextbook, sprint: useSprint });
    rows.push(r);
    if (!quiet && detail >= 1) printSeedResult(r, detail);
    else if (!quiet) console.log(`seed ${seed}: ${r.final.ratingName} · 经费${fmtMoney(r.final.money)} · 省一${r.final.awards.省一} 省队${r.final.awards.省队} 金${r.final.awards.金牌} 集${r.final.awards.集训队}`);
  }
  const agg = aggregate(rows);
  {
    console.log('\n================ 前 ' + years + ' 年总表（' + rows.length + ' 个种子）================');
    console.log('学年 | 种子数 | 经费均值(中位) | 关系点均值 | 名声均值 | 评级分布 | 建制分布 | 设施均值(bank,room,dorm,lab) | 组均 | 生均 | 教练均 | 全S均 | 省一均 省二均 省队均 金银铜 集训队均');
    for (const y of agg.byYear) {
      console.log(`Y${y.year} | ${rows.length} | ${fmtMoney(y.moneyAvg)}（${fmtMoney(y.moneyMed)}） | ${y.repAvg} | ${y.fameAvg} | ${JSON.stringify(y.ratingCounts)} | ${JSON.stringify(y.classCounts)} | ${y.facilitiesAvg.bank},${y.facilitiesAvg.room},${y.facilitiesAvg.dorm},${y.facilitiesAvg.lab} | ${y.groupsAvg} | ${y.studentsAvg} | ${y.coachesAvg} | ${y.allSAvg} | ${y.awardsAvg.省一} ${y.awardsAvg.省二} ${y.awardsAvg.省队} ${y.awardsAvg.金牌}/${y.awardsAvg.银牌}/${y.awardsAvg.铜牌} ${y.awardsAvg.集训队}`);
    }
    console.log('\n关键升级里程碑（首次；周 / 学年）：');
    for (const [k, v] of Object.entries(agg.firsts)) {
      console.log(`  ${k.padEnd(8)} ${v.n}/${rows.length} 次 · 中位 ${v.medianWeek == null ? '未发生' : 'W' + v.medianWeek + ' (Y' + Math.ceil(v.medianWeek / 32) + ')'} · 范围 ${v.minWeek == null ? '—' : 'W' + v.minWeek + '~W' + v.maxWeek}`);
    }
    console.log('\n期末汇总（均值 / 中位）：');
    console.log('  经费', fmtMoney(agg.final.money.mean), '/', fmtMoney(agg.final.money.median), '· 关系点', agg.final.reputation.mean, '/', agg.final.reputation.median, '· 名声', agg.final.fame.mean, '· 学生', agg.final.students.mean, '· 组', agg.final.groups.mean);
    console.log('  奖项均值：', Object.entries(agg.final.awards).map(([k, v]) => `${k} ${v.mean}（中位 ${v.median}）`).join(' · '));
    console.log('  设施等级均值：', Object.entries(agg.final.facilityLevels).map(([k, v]) => `${k} ${v.mean}`).join(' · '), '· 评级分布', JSON.stringify(agg.final.ratingCounts), '· 建制分布', JSON.stringify(agg.final.classCounts));
    console.log('  教辅均值：', Object.entries(agg.final.textbook).map(([k, v]) => `${k} ${v.mean}`).join(' · '));
    console.log('  动作均值（全期累计）：', Object.entries(agg.final.actions).map(([k, v]) => `${k} ${v.mean}`).join(' · '));
  }
  if (jsonPath) {
    fs.writeFileSync(path.resolve(jsonPath), JSON.stringify({ options: { years, maxGroups, camp: useCamp, textbook: useTextbook, seedStart, seedCount }, aggregate: agg, rows }, null, 2));
    console.log('\nJSON 已写入 ' + path.resolve(jsonPath));
  }
}
