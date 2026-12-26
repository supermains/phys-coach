// 10 年模拟：node tools/sim.mjs [--js <目录>] [--seeds 5] [--years 10] [--max-groups 6] [--actions 3] [--bare] [--detail] [--names] [--help]
// 固定策略：按组上课/自习、压力高就体育、按钱升级设施与生源、教室满了扩建或开组。
// 用于比较改数值前后的长期平衡，不参与 run-all。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const argv = process.argv.slice(2);
const USAGE = `用法：node tools/sim.mjs [选项]

  --js <目录>       游戏 js 目录（默认 ../js/）
  --seeds <n>       模拟几个种子（1~100，默认 5）
  --years <n>       每个种子跑几年（1~30，默认 10）
  --max-groups <n>  最多开几个组（1~${6}，默认 6；越界会 clamp 并警告）
  --actions <n>     每组每周最多行动次数（1~10，默认 3；越界会 clamp 并警告）
  --bare            不买设施/教练/生源/分组，只用初始配置
  --elite           激进策略：把分数最高的学生单独放一组特调
  --contractor      签约机构并使用外培（默认开启外培）
  --no-camp         不启用外培
  --camp            强制启用外培
  --detail [2]      打印逐年明细；--detail 2 额外打印每场比赛时间线
  --eval-log        打印每学年教育局评估明细
  --names           只打印每个种子的初始学生名单（用于和浏览器 ?seed=N 对拍）
  --quiet           只打印汇总，不打印每个种子的明细
  --help, -h        显示本帮助并退出

退出码：0 正常；2 参数非法。`;
if (argv.includes('--help') || argv.includes('-h')) { console.log(USAGE); process.exit(0); }

function argError(msg) {
  console.error('参数错误：' + msg);
  console.error('用 node tools/sim.mjs --help 查看用法。');
  process.exit(2);
}
const opt = (name, def) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
function intOpt(name, def, min, max) {
  const raw = opt(name, def);
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) argError(`--${name} 需要整数，收到 "${raw}"`);
  if (n < min) { console.warn(`⚠ --${name} ${n} 越界，按 ${min} 处理`); return min; }
  if (n > max) { console.warn(`⚠ --${name} ${n} 越界，按 ${max} 处理`); return max; }
  return n;
}
const jsDir = path.resolve(opt('js', new URL('../js/', import.meta.url).pathname));
if (!fs.existsSync(path.join(jsDir, 'engine.js'))) argError(`--js 目录里没有 engine.js：${jsDir}`);
const seedCount = intOpt('seeds', 5, 1, 100);
const years = intOpt('years', 10, 1, 30);
const maxGroups = intOpt('max-groups', 6, 1, 6);   // 引擎上限 MAX_GROUPS = 6
const maxActions = intOpt('actions', 3, 1, 10);
const bare = argv.includes('--bare');   // 不买任何设施/教练/生源/分组，只用初始配置
const eliteGroup = argv.includes('--elite');   // 激进策略：把分数最高的学生单独放一组特调
const contractorMode = argv.includes('--contractor');   // 签约机构 + 使用外培
const noCamp = argv.includes('--no-camp');
const campMode = argv.includes('--camp') || (contractorMode && !noCamp);   // 解锁并使用外培
const quiet = argv.includes('--quiet');
const evalLog = argv.includes('--eval-log');
const detailIdx = argv.indexOf('--detail');
const detailRaw = detailIdx >= 0 ? argv[detailIdx + 1] : undefined;
if (detailIdx >= 0 && detailRaw !== undefined && !detailRaw.startsWith('--')) {
  const d = Number(detailRaw);
  if (!Number.isFinite(d) || !Number.isInteger(d) || d < 1 || d > 2) argError(`--detail 只能是 1 或 2，收到 "${detailRaw}"`);
}
const detail = detailIdx >= 0 ? (Number(detailRaw) === 2 ? 2 : 1) : 0;

function boot(seed) {
  const code = ['rng', 'data', 'engine', 'ui', 'main']
    .map(f => fs.readFileSync(path.join(jsDir, f + '.js'), 'utf8')).join('\n');
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
    addEventListener() {},
    querySelector() { return null; }
  };
  const store = new Map();
  const sb = {
    document,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    confirm: () => true, console,
    location: { search: '?seed=' + seed, hash: '' },
    navigator: { userAgent: 'sim' },
    URLSearchParams
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb); vm.runInContext(code, sb);
  const G = sb.window.PhysCoach;
  // main 启动时已按 URL seed 建了第一局；这里重新播种，确保模拟的是种子第一局
  G.reset({ seed });
  if (campMode) G.getState().campUnlocked = true;
  return G;
}

const avg = a => a.reduce((x, y) => x + y, 0) / a.length;

function run(seed) {
  const G = boot(seed);
  const C = G.constants;
  const MODS = C.MODULES;
  const TIER_XP = C.TIER_XP;
  const tierOf = xp => { let i = 0; for (let k = 0; k < TIER_XP.length; k++) if (xp >= TIER_XP[k]) i = k; return i; };
  const st = () => G.getState();
  const countIn = gid => st().students.filter(x => x.groupId === gid).length;

  function pickContractor(s) {
    let avgT = 0, n = 0;
    s.students.forEach(x => MODS.forEach(m => { avgT += tierOf(x.xp[m]); n += 1; }));
    avgT = n ? avgT / n : 0;
    const nominal = C.TIERS[Math.min(4, Math.round(avgT) + 1)];
    const cands = C.CONTRACTORS.filter(c => {
      if (c.fameReq && s.fame < c.fameReq) return false;
      if (s.money < c.annualFee + 5000) return false;
      return (c.campMul[nominal] || 1) > 1;   // 不签会压低当前难度收益的机构
    });
    cands.sort((a, b) => (b.campMul[nominal] - a.campMul[nominal]) || (a.annualFee - b.annualFee));
    return cands[0] ? cands[0].id : null;
  }

  function manage() {
    const s = st();
    if (contractorMode) {
      const cur = s.contract && s.contract.id;
      const target = pickContractor(s);
      const cdOk = !s.contract || (s.week - (s.contract.lastSwitchWeek || 0)) >= 4;
      if (target && target !== cur && cdOk) G.signContractor(target);
    }
    for (const key of ['bank', 'room', 'dorm']) {
      const lv = s.facilities[key] || 0;
      if (lv >= 3) continue;
      const cost = C.FACILITIES[key].levels[lv + 1].cost;
      if (s.money > cost + 2500) G.upgrade(key);
    }
    if ((s.coachList || []).length < s.groups.length && s.money > C.COACH_HIRE_COST + 5000) G.hireCoach();
    // v8 C：改革预告后建/升实验室（实验卷 80 分）
    if (G.reformInfo && G.reformInfo().trainGen >= 2) {
      const lab = G.labLevel ? G.labLevel() : 0;
      const lv = C.LAB_FACILITY.levels[lab + 1];
      if (lv && s.money > lv.cost + 12000 && s.reputation >= lv.rep + 5) {
        const needExp = s.students.some(x => (x.xp[C.EXPERIMENT.module] || 0) < (C.LAB_FACILITY.levels[lab + 1].knowledgeCap - 100));
        if (needExp) G.upgradeLab();
      }
    }
    if (s.money > 20000 && s.scout[1] < 6) G.scout(1);
    else if (s.money > 80000 && s.scout[1] >= 4 && s.scout[2] < 4) G.scout(2);
    const spaces = s.groups.reduce((n, g) => n + (s.capacity - countIn(g.id)), 0);
    if (spaces <= 0) {
      if (s.capacity < C.GROUP_CAP_MAX) {
        const expansions = Math.round((s.capacity - C.GROUP_CAP_BASE) / C.GROUP_CAP_STEP);
        const cost = C.CLASSROOM_COST_PER_HEAD * s.students.length * Math.pow(1.6, expansions);
        if (s.money > cost + 3000 && s.reputation >= 2) G.classroom();
      } else if (s.groups.length < maxGroups || (eliteGroup && s.groups.length < 4)) {
        const cost = C.ASSIST_COSTS[s.groups.length] || 1e9;
        if (s.money > cost + 3000) G.recruit();
      }
    }
  }

  function weakestProfMod(members) {
    let best = MODS[0], bestV = Infinity;
    for (const m of MODS) {
      const v = avg(members.map(x => (x.prof && x.prof[m]) || 0));
      if (v < bestV - 1e-9) { bestV = v; best = m; }
    }
    return { mod: best, val: bestV };
  }
  function staleMod(members) {
    let best = MODS[0], bestV = -1;
    for (const m of MODS) {
      const v = avg(members.map(x => (x.weeksSinceDrill && x.weeksSinceDrill[m]) || 0));
      if (v > bestV + 1e-9) { bestV = v; best = m; }
    }
    return { mod: best, val: bestV };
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

  function weakestMod(members) {
    let best = MODS[0], bestV = Infinity;
    for (const m of MODS) {
      const v = avg(members.map(x => tierOf(x.xp[m])));
      if (v < bestV - 1e-9) { bestV = v; best = m; }
    }
    return best;
  }

  const studentScore = s => MODS.reduce((n, m) => n + tierOf(s.xp[m]), 0);
  function eliteGroupId() {
    const s = st();
    const ranked = s.groups.map(g => ({
      id: g.id,
      sum: s.students.filter(x => x.groupId === g.id).reduce((n, x) => n + studentScore(x), 0)
    })).sort((a, b) => b.sum - a.sum);
    if (ranked.length < 2) return null;
    const g = s.groups.find(x => x.id === ranked[0].id);
    if (!g) return null;
    const space = s.capacity - countIn(g.id);
    return { id: g.id, space };
  }

  /** 把最强的学生集中到最强的那一组（只在安全时执行） */
  function rebalanceElite() {
    if (!eliteGroup) return;
    for (let round = 0; round < 3; round++) {
      const info = eliteGroupId();
      if (!info) return;
      const s = st();
      const pool = s.students.filter(x => x.groupId !== info.id && (x.weekActs || 0) === 0);
      if (!pool.length) return;
      const best = pool.sort((a, b) => studentScore(b) - studentScore(a))[0];
      if (best) G.move(best.id, info.id);
      if (info.space <= 1) break;
    }
  }

  function actGroup(gid) {
    G.switchGroup(gid);
    let guard = 0;
    const cap = C.groupStaminaMax ? C.groupStaminaMax(gid) : 3;
    while (G.getState().stamina > 0 && guard++ < maxActions * (cap / 3)) {
      const s = G.getState();
      const members = s.students.filter(x => x.groupId === gid && !x.sick);
      if (!members.length) break;
      const stressAvg = avg(members.map(x => x.stress));
      const stressed = members.filter(x => x.stress >= 85).length;
      if (stressAvg >= 62 || stressed >= Math.ceil(members.length / 2)) { G.act('sport', '力学'); continue; }
      // v8 C：改革预告后补实验操作（复赛/决赛固定 80 分）
      if (G.reformInfo && G.reformInfo().trainGen >= 2) {
        const labLv = G.labLevel ? G.labLevel() : 0;
        const expCap = labLv > 0 ? C.LAB_FACILITY.levels[labLv].knowledgeCap : 600;
        const avgExp = avg(members.map(x => x.xp[C.EXPERIMENT.module] || 0));
        if (labLv > 0 && avgExp < expCap - 60) { G.act('experiment', '力学', members[0].id); continue; }
        if (labLv === 0 && campMode && G.getState().campUnlocked && G.getState().stamina >= 2 && G.getState().money > 4000 && avgExp < 600) {
          G.act('camp', C.EXPERIMENT.module, members[0].id, { campType: 'exp' });
          continue;
        }
      }
      // v8：知识课为主，熟练低于 50 才练专项；最久没练的科目用复习防遗忘
      const wp = weakestProfMod(members);
      const stale = staleMod(members);
      if (wp.val < 30) {
        G.act('drill', wp.mod, members[0].id, { mode: 'combo', style: bestStyle(wp.mod) });
        continue;
      }
      if (stale.val >= 2) {
        G.act('self', stale.mod);
        continue;
      }
      const mod = weakestMod(members);
      const tAvg = avg(members.map(x => tierOf(x.xp[mod])));
      if (campMode && G.getState().campUnlocked && G.getState().stamina >= 2) {
        const campCost = 220 * members.length;
        if (G.getState().money > campCost + 3000 && tAvg >= 1) {
          const nominal = C.TIERS[Math.min(4, Math.round(tAvg) + 1)];
          G.getState().ui.campDiff = nominal;
          G.act('camp', mod, members[0].id);
          continue;
        }
      }
      if (tAvg >= 3) G.act('self', mod); else G.act('class', mod);
    }
  }

  const acc = {
    省一: 0, 省二: 0, 省队: 0, 金牌: 0, 银牌: 0, 铜牌: 0, 集训队: 0,
    firstTeamWeek: null, firstProvWeek: null, contests: 0
  };
  const timeline = [];
  const perYear = new Map();
  const ensureYear = y => {
    if (!perYear.has(y)) perYear.set(y, { year: y, 省一: 0, 省二: 0, 省队: 0, 金: 0, 银: 0, 铜: 0, 集训队: 0, provRacers: 0, provMax: 0, provSum: 0, provField: 0, natFinalists: 0, natField: 0, students: 0, money: 0, groups: 0 });
    return perYear.get(y);
  };
  const seen = new Set();
  function collect() {
    const lc = st().lastContest;
    if (!lc) return;
    const key = lc.week + ':' + lc.id;
    if (seen.has(key)) return;
    seen.add(key);
    if (lc.empty) return;
    acc.contests++;
    const y = Math.ceil(lc.week / 32);
    const d = ensureYear(y);
    if (detail) timeline.push({ week: lc.week, id: lc.id, n: (lc.results || []).length, q: (lc.qualifiedIds || []).length, t: (lc.teamIds || []).length, aw: Object.fromEntries(Object.entries(lc.awards || {}).map(([k, v]) => [k, (v || []).length])) });
    if (lc.id === 'prov') {
      d.provRacers += (lc.results || []).length;
      d.provField = lc.fieldSize || 0;
      (lc.results || []).forEach(r => { d.provMax = Math.max(d.provMax, r.total); d.provSum += r.total; });
      d.省一 += (lc.awards && lc.awards['一等'] || []).length;
      d.省二 += (lc.awards && lc.awards['二等'] || []).length;
      d.省队 += (lc.qualifiedIds || []).length;
    } else if (lc.id === 'nation') {
      d.natFinalists += (lc.results || []).length;
      d.natField = lc.fieldSize || 0;
      d.金 += (lc.awards && lc.awards['金牌'] || []).length;
      d.银 += (lc.awards && lc.awards['银牌'] || []).length;
      d.铜 += (lc.awards && lc.awards['铜牌'] || []).length;
      d.集训队 += (lc.teamIds || []).length;
    }
    if (lc.id === 'prov') {
      acc.省一 += (lc.awards && lc.awards['一等'] || []).length;
      acc.省二 += (lc.awards && lc.awards['二等'] || []).length;
      if ((lc.awards && lc.awards['一等'] || []).length && acc.firstProvWeek === null) acc.firstProvWeek = lc.week;
      const q = (lc.qualifiedIds || []).length;
      acc.省队 += q;
      if (q && acc.firstTeamWeek === null) acc.firstTeamWeek = lc.week;
    } else if (lc.id === 'nation') {
      acc.金牌 += (lc.awards && lc.awards['金牌'] || []).length;
      acc.银牌 += (lc.awards && lc.awards['银牌'] || []).length;
      acc.铜牌 += (lc.awards && lc.awards['铜牌'] || []).length;
      acc.集训队 += (lc.teamIds || []).length;
    }
  }

  const weeks = years * 32 + years;
  let lastEvalSeen = 0;
  for (let w = 0; w < weeks && st().week <= years * 32; w++) {
    // 决赛冲刺（仅入围者额外2回合）：旧模拟器不安排冲刺，直接标记完成进入11月
    if (st().finalSprint && st().finalSprint.phase === 'active') {
      st().finalSprint.phase = 'done'; st().finalSprint.cardsLeft = 0; st().finalSprint.energy = 0;
      G.advance(); collect(); continue;
    }
    if (!bare) manage();
    rebalanceElite();
    const inv = G.invitationInfo ? G.invitationInfo() : null;
    if (inv && inv.canRun) {
      // 季度邀请赛：能打就打，占掉本周全部体力
      G.runInvitational(inv.inv.id);
    } else {
      for (const g of st().groups.slice()) {
        if (!st().groups.some(x => x.id === g.id)) continue;
        actGroup(g.id);
      }
    }
    if (st().pendingIdea && G.resolveIdea) {
      const idea = st().pendingIdea;
      G.resolveIdea(idea.chance >= 0.5 ? 'accept' : 'decline');
    }
    G.advance();
    if (evalLog) {
      const ev = st().lastEval;
      if (ev && ev.season !== lastEvalSeen) {
        lastEvalSeen = ev.season;
        const c = ev.checks.map(x => `${x.label} ${x.value}/${x.target}${x.ok ? '✓' : '✗'}`).join(' · ');
        console.log(`  [评估] 第${ev.season}学年 ${ev.result} | ${c} | 信任 ${ev.trustBefore}→${ev.trustAfter} ${ev.rating} | raw ${JSON.stringify(ev.raw)}`);
      }
    }
    collect();
    const s2 = st();
    if ((s2.week - 1) % 32 === 0) {
      const y = Math.ceil((s2.week - 1) / 32);
      const d = ensureYear(y);
      d.students = s2.students.length;
      d.money = s2.money;
      d.groups = s2.groups.length;
    }
  }

  const s = st();
  const allS = s.students.filter(x => MODS.every(m => x.xp[m] >= TIER_XP[TIER_XP.length - 1])).length;
  const tierCount = { S: 0, A: 0, B: 0, C: 0, D: 0 };
  s.students.forEach(x => MODS.forEach(m => { tierCount[C.TIERS[tierOf(x.xp[m])]] += 1; }));
  if (detail) {
    const rows = [...perYear.values()].sort((a, b) => a.year - b.year);
    console.log(`\n--- seed ${seed} 逐年明细（正常策略）---`);
    console.log('年 | 学生/组 | 经费 | 省赛: 参赛 最高分 省一 省二 省队 | 全国: 决赛人数 金 银 铜 集训队');
    if (detail > 1) {
      timeline.forEach(e => {
        const name = e.id === 'city' ? '市预赛' : e.id === 'prov' ? '省复赛' : '全国决赛';
        const aw = Object.entries(e.aw).map(([k, v]) => `${k}${v}`).join(' ');
        console.log(`  第${e.week}回合(${Math.floor((e.week - 1) / 32) + 1}年) ${name}：参赛${e.n} 晋级${e.q} ${aw}${e.t ? ` 集训队${e.t}` : ''}`);
      });
    }
    rows.forEach(d => {
      const avgScore = d.provRacers ? (d.provSum / d.provRacers).toFixed(0) : '—';
      console.log(`${String(d.year).padStart(2)} | ${d.students}/${d.groups} | ¥${d.money} | ${d.provRacers}人 最高${d.provMax} 均${avgScore} → ${d.省一}/${d.省二}/${d.省队} | ${d.natFinalists}人 → ${d.金}/${d.银}/${d.铜}/${d.集训队}`);
    });
  }
  const alumni = s.alumni || [];
  const top2 = alumni.filter(a => a.university === 'top2').length;
  const c9 = alumni.filter(a => a.university === 'C9').length;
  const top2List = alumni.filter(a => a.university === 'top2');
  const top2Seasons = top2List.map(a => a.season).filter(x => typeof x === 'number');
  const top2First = top2Seasons.length ? Math.min(...top2Seasons) : null;
  const top2Early = top2List.filter(a => (a.season || 99) <= 5).length;
  const top2Late = top2List.filter(a => (a.season || 0) > 5).length;
  return {
    seed,
    top2, C9: c9, 首次top2: top2First, 前期top2: top2Early, 后期top2: top2Late,
    省一: acc.省一, 省二: acc.省二, 省队: acc.省队,
    首次省一: acc.firstProvWeek ? Math.ceil(acc.firstProvWeek / 32) : null,
    首次省队: acc.firstTeamWeek ? Math.ceil(acc.firstTeamWeek / 32) : null,
    金牌: acc.金牌, 银牌: acc.银牌, 铜牌: acc.铜牌, 集训队: acc.集训队,
    经费: s.money, 学生: s.students.length, 组: s.groups.length, 全S: allS, 名声: s.fame, 退役: s.retired || 0,
    信任: s.eduTrust, 教育评级: G.rating().name, 结局: s.ended ? s.ended.season : null,
    评级: `S${tierCount.S}/A${tierCount.A}/B${tierCount.B}/C${tierCount.C}/D${tierCount.D}`
  };
}

const rows = [];
if (argv.includes('--names')) {
  for (let seed = 1; seed <= seedCount; seed++) {
    const G = boot(seed);
    const names = G.getState().students.map(s => s.name).join(',');
    console.log(`seed ${seed}: ${names}`);
  }
  process.exit(0);
}

for (let seed = 1; seed <= seedCount; seed++) {
  const r = run(seed);
  rows.push(r);
  if (!quiet) {
    console.log(`seed ${seed}: 首省一 ${r.首次省一 ?? '—'} 年 · 省一 ${r.省一} · 省二 ${r.省二} · 省队 ${r.省队}（首年 ${r.首次省队 ?? '—'}） · 金 ${r.金牌} 银 ${r.银牌} 铜 ${r.铜牌} · 集训队 ${r.集训队} · 经费 ¥${r.经费} · ${r.学生} 人/${r.组} 组 · 全S ${r.全S} 人 · 评级 ${r.评级} · 名声 ${r.名声} · 退役 ${r.退役} · top2 ${r.top2}（首次 ${r.首次top2 ?? '—'}，前期 ${r.前期top2}/后期 ${r.后期top2}） · 信任 ${r.信任} ${r.教育评级}${r.结局 ? ` · 第 ${r.结局} 年撤并` : ''}`);
  }
}

const cols = ['省一', '省二', '省队', '金牌', '银牌', '铜牌', '集训队', 'top2', 'C9', '前期top2', '后期top2', '经费', '学生', '组', '全S', '名声', '退役'];
const summary = {};
for (const c of cols) summary[c] = avg(rows.map(r => Number(r[c]) || 0));
const firsts = rows.map(r => r.首次省队).filter(x => x != null);
console.log('\n均值: ' + cols.map(c => `${c} ${c === '经费' ? '¥' + Math.round(summary[c]) : summary[c].toFixed(1)}`).join(' · '));
const firstProvs = rows.map(r => r.首次省一).filter(x => x != null);
console.log(`首次省一: ${firstProvs.length ? (firstProvs.reduce((a, b) => a + b, 0) / firstProvs.length).toFixed(1) : '—'} 年（${firstProvs.length}/${rows.length} 次拿过省一）`);
console.log(`首次省队: ${firsts.length ? (firsts.reduce((a, b) => a + b, 0) / firsts.length).toFixed(1) : '—'} 年（${firsts.length}/${rows.length} 次进过省队）`);
