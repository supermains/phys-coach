
  /* ============================== 常量表（见 js/data.js） ============================== */

  // UI 回调由 main.js 注入（默认空实现），engine 不直接依赖 ui.js 的 render
  let uiRender = () => {};
  let uiState = null;
  let uiRenderSaved = null;
  function initEngine(ui) {
    if (ui && typeof ui.render === 'function') uiRender = ui.render;
  }
  /** 自动推进时暂停中间渲染，只在一周结束/暂停时渲染一次（4x 提速关键） */
  function setRenderSilent(silent) {
    if (silent) {
      if (uiRenderSaved === null) { uiRenderSaved = uiRender; uiRender = () => {}; }
    } else if (uiRenderSaved !== null) {
      uiRender = uiRenderSaved;
      uiRenderSaved = null;
    }
  }


  function seasonOf(week) { return calSeasonOf(state, week); }
  function seasonStartWeekOf(season) { return calSeasonStartWeek(state, season); }
  function seasonEndWeekOf(season) { return calSeasonEndWeek(state, season); }
  function contestWeekInSeason(season, id) {
    const c = CONTESTS.find(x => x.id === id);
    if (!c) return calSeasonStartWeek(state, season);
    return calAnchorWeek(state, season, c.month, c.turn);
  }
  function contestWeek(c) { return contestWeekInSeason(seasonOf(state.week), c.id); }
  function contestKey(c) { return seasonOf(state.week) + ':' + c.id; }
  function nextSeasonStartWeek(week) { return calSeasonStartWeek(state, calSeasonOf(state, week || state.week) + 1); }
  function nextMonthlyReviewWeek(week) {
    const w = typeof week === 'number' ? week : state.week;
    const mi = calMonthInfo(state, w);
    if (mi.isLastTurn) return w;
    return mi.monthStartWeek + mi.turnsInMonth - 1;
  }
  function calendarTurnsForSeason(season) { return calMonthTurnsFor(state, season).slice(); }
  function high3Locked(stu, week) {
    const w = typeof week === 'number' ? week : state.week;
    return gradeLabel(stu, w) === '高三' && w > contestWeekInSeason(seasonOf(w), 'nation');
  }

  function facLevel(id) {
    return (state.facilities && state.facilities[id]) || 0;
  }
  function facValues(f, lv, degraded) {
    const cur = f.levels[lv] || f.levels[0];
    if (!degraded || lv < 2) return cur;
    const prev = f.levels[lv - 1] || f.levels[0];
    const out = Object.assign({}, cur);
    ['bonus', 'soft', 'recover'].forEach(k => {
      if (typeof cur[k] === 'number') out[k] = (cur[k] + (prev[k] || 0)) / 2;
    });
    return out;
  }

  function facLevelOf(key) {
    if (key.indexOf('coach:') === 0) return ((state.facilities && state.facilities.coach) || {})[Number(key.split(':')[1])] || 0;
    return state.facilities[key] || 0;
  }

  function facValue(id) {
    const f = FACILITIES[id];
    if (!f) return { cost: 0, bonus: 0 };
    return facValues(f, facLevelOf(id), state.degraded && state.degraded[id]);
  }
  function cohortOf(stu) {
    return Math.max(1, Math.min(3, seasonOf((stu && stu.joinWeek) || 1)));
  }
  function coachGradeOf(stu) { return cohortOf(stu); }
  function coachOfGroup(gid) {
    return (state.coachList || []).find(c => c.groupId === gid) || null;
  }

  function contractorById(id) {
    return CONTRACTORS.find(c => c.id === id) || null;
  }
  function currentContractor() {
    return state.contract ? contractorById(state.contract.id) : null;
  }
  function contractorCampMul(diffId) {
    const c = currentContractor();
    return c ? (c.campMul[diffId] || 1) : 1;
  }
  function contractorCoachGrowth() {
    const c = currentContractor();
    return c ? c.coachGrowth : 1;
  }
  function contractorCoachCostMul() {
    const c = currentContractor();
    return c ? c.coachCostMul : 1;
  }
  function contractorCampCostMul() {
    const c = currentContractor();
    return c ? (c.campCostMul || 1) : 1;
  }
  function contractorDailyMul(tier) {
    const c = currentContractor();
    return c && c.dailyMul ? (c.dailyMul[tier] || 1) : 1;
  }
  function giftCoachOf() {
    return (state.coachList || []).find(c => c.gifted) || null;
  }
  function makeGiftCoach(ct) {
    const free = state.groups.find(g => !(state.coachList || []).some(c => c.groupId === g.id));
    const gc = {
      id: 'gift-' + ct.id, name: ct.giftCoach.name, level: ct.giftCoach.level,
      groupId: free ? free.id : null, training: null, degraded: false,
      gifted: true, contractorId: ct.id
    };
    ensureSelfCoachSetting(gc);
    return gc;
  }
  /** 让赠教练与当前机构一致：换机构换人，解约离队 */
  function syncGiftCoach() {
    const ct = currentContractor();
    const def = ct && ct.giftCoach;
    const gifts = (state.coachList || []).filter(c => c.gifted);
    if (!def) {
      state.coachList = (state.coachList || []).filter(c => !c.gifted);
      return;
    }
    let keep = gifts.find(c => c.contractorId === ct.id) || null;
    state.coachList = (state.coachList || []).filter(c => !c.gifted);
    if (!keep) keep = makeGiftCoach(ct);
    state.coachList.push(keep);
  }

  function unlockCamp() {
    if (state.campUnlocked) { setMsg('外培资质已经解锁。', 'ok'); uiRender(); return false; }
    if (state.reputation < CAMP_UNLOCK_REP) {
      setMsg(`关系点不足：解锁外培需要 ${CAMP_UNLOCK_REP} 点（当前 ${state.reputation}）。`, 'bad');
      uiRender();
      return false;
    }
    state.reputation -= CAMP_UNLOCK_REP;
    state.campUnlocked = true;
    pushLog(`[[b:行政楼]]：用 ${CAMP_UNLOCK_REP} 点关系点解锁了外培资质。`);
    setMsg('外培资质已解锁。', 'ok');
    save();
    uiRender();
    return true;
  }

  function terminateContract(reason) {
    const ct = currentContractor();
    if (!ct) return;
    state.contract = null;
    syncGiftCoach();
    pushLog(`[[b:竞赛机构]]：${ct.name} 合同结束（${reason}）。`);
    save();
    uiRender();
  }

  function signContractor(id) {
    const ct = contractorById(id);
    if (!ct) return false;
    const cur = state.contract;
    if (cur && cur.id === id) { setMsg(`已经签约 ${ct.name}。`, 'ok'); uiRender(); return false; }
    if (cur && state.week - (cur.lastSwitchWeek || 0) < CONTRACT_SWITCH_CD) {
      setMsg(`换约冷却中：还需 ${CONTRACT_SWITCH_CD - (state.week - (cur.lastSwitchWeek || 0))} 回合。`, 'bad');
      uiRender();
      return false;
    }
    if (ct.fameReq && state.fame < ct.fameReq) {
      setMsg(`名声不足：${ct.name} 需要 ${ct.fameReq} 点名声（当前 ${state.fame}）。`, 'bad');
      uiRender();
      return false;
    }
    if (state.money < ct.annualFee) {
      setMsg(`经费不足：${ct.name} 年费 ¥${ct.annualFee}（当前 ¥${state.money}）。`, 'bad');
      uiRender();
      return false;
    }
    state.money -= ct.annualFee;
    state.contract = { id, dueWeek: nextSeasonStartWeek(state.week), lastSwitchWeek: state.week, graceLeft: 0 };
    syncGiftCoach();
    pushLog(`[[b:竞赛机构]]：签约 [[b:${ct.name}]]，年费 ¥${ct.annualFee}，下次续费第 ${state.contract.dueWeek} 回合。`);
    setMsg(`已签约 ${ct.name}。`, 'ok');
    save();
    uiRender();
    return true;
  }

  /** 每年续费；经费不够进入 6 回合宽限，宽限结束仍未缴费则解约 */
  function processContract() {
    const c = state.contract;
    if (!c) return;
    const ct = contractorById(c.id);
    if (!ct) { terminateContract('机构不存在'); return; }
    const fee = ct.annualFee;
    if (c.graceLeft > 0) {
      if (state.money >= fee) {
        state.money -= fee;
        c.graceLeft = 0;
        c.dueWeek = nextSeasonStartWeek(state.week);
        pushLog(`[[b:竞赛机构]]：补缴 ${ct.name} 年费 ¥${fee}，恢复正常。`);
      } else {
        c.graceLeft -= 1;
        if (c.graceLeft <= 0) terminateContract('宽限期结束仍未缴费');
        else pushLog(`[[b:竞赛机构]]：${ct.name} 年费还差 ¥${fee - state.money}，宽限期剩 ${c.graceLeft} 回合。`);
      }
      return;
    }
    if (state.week >= c.dueWeek) {
      if (state.money >= fee) {
        state.money -= fee;
        c.dueWeek = nextSeasonStartWeek(state.week);
        pushLog(`[[b:竞赛机构]]：续费 ${ct.name} ¥${fee}，下次第 ${c.dueWeek} 回合。`);
      } else {
        c.graceLeft = CONTRACT_GRACE_WEEKS;
        pushLog(`[[b:竞赛机构]]：${ct.name} 年费 ¥${fee} 不足，进入 ${CONTRACT_GRACE_WEEKS} 回合宽限期。`);
      }
    }
  }

  function coachLevelFor(stu) {
    const c = coachOfGroup(stu && stu.groupId);
    return c ? c.level : 0;
  }
  function coachValueFor(stu) {
    const c = coachOfGroup(stu && stu.groupId);
    return facValues(FACILITIES.coach, c ? c.level : 0, c && c.degraded);
  }
  function coachBonus(stu) { return coachValueFor(stu).bonus || 0; }
  function coachSoftBonus(stu) { return coachValueFor(stu).soft || 0; }
  function bankBonus() { return facValue('bank').bonus || 0; }
  function roomCut() { return facValue('room').bonus || 0; }
  function dormCut() { return facValue('dorm').recover || 0; }



  // 全省/全国的其他选手（虚拟），你的学生要和这些人一起排名

  function virtualScores(n, mean, sd, maxScore) {
    const cap = maxScore || EXAM_MAX;
    const arr = [];
    for (let i = 0; i < n; i++) {
      const bell = (Math.random() + Math.random() + Math.random() + Math.random()) / 4 - 0.5;
      arr.push(Math.max(0, Math.min(cap, Math.round(mean + bell * sd * FIELD_BELL_SCALE))));
    }
    return arr;
  }

  // ---- 试卷满分/结构 helper（v9.37：理论 320；实验解锁后综合卷 +80 = 400） ----
  function paperMax(paper) {
    if (!Array.isArray(paper)) return EXAM_MAX;
    const sum = paper.reduce((n, q) => n + (q && q.points ? q.points : 0), 0);
    return sum > 0 ? sum : EXAM_MAX;
  }
  function paperTheoryMax(paper) {
    if (!Array.isArray(paper)) return 0;
    return paper.filter(q => q.section !== 'experiment').reduce((n, q) => n + (q.points || 0), 0);
  }
  function paperExperimentMax(paper) {
    if (!Array.isArray(paper)) return 0;
    return paper.filter(q => q.section === 'experiment').reduce((n, q) => n + (q.points || 0), 0);
  }
  function paperHasExperiment(paper) {
    return Array.isArray(paper) && paper.some(q => q.section === 'experiment');
  }
  /** 取当前卷种/代际对应的考场分布；理论-only 用公开校准的 .theory，实验解锁后用顶层。 */
  function contestFieldFor(id, withExperiment) {
    const f = CONTEST_FIELDS[id];
    if (!f) return f;
    if (withExperiment || !f.theory) return f;
    return Object.assign({}, f, f.theory);
  }
  function examScale(paper) { return paperMax(paper || []); }

  function naturalRoute(stu) {
    return Math.max(0, Math.min(1, (1.4 - (stu.disposition || 1)) / 1.2));
  }

  function routeById(id) {
    return ROUTES.find(r => r.id === id) || null;
  }

  function assignedRouteValue(stu) {
    const r = routeById(stu && stu.route);
    return r ? r.value : naturalRoute(stu);
  }

  /** 玩家指定路线后，学生会按自己的性子打折扣：始终向均衡靠拢 */
  function effectiveRoute(stu) {
    const a = assignedRouteValue(stu);
    const n = naturalRoute(stu);
    const conflict = Math.min(0.6, Math.abs(a - n) * 0.8);
    return Math.max(0, Math.min(1, a + (0.5 - a) * conflict));
  }

  function competitionRoute(stu) {
    return effectiveRoute(stu);
  }

  function routeConflict(stu) {
    return Math.abs(assignedRouteValue(stu) - naturalRoute(stu));
  }

  function routeOf(stu) {
    if (stu && routeById(stu.route)) return stu.route;
    const n = naturalRoute(stu);
    return n >= 0.7 ? 'comp' : n <= 0.3 ? 'gao' : 'bal';
  }

  function routeContestMul(stu) {
    if (!stu || !stu.route) return 1;   // 未指定路线的旧学生不吃比赛修正
    return 1 + (effectiveRoute(stu) - 0.5) * 0.06;
  }

  function routeWindowOpen() {
    if (state.ended) return false;
    const m = monthNumber(state.week);
    return m === 7 || m === 1;
  }

  function routeLocked(stu) {
    return high3Locked(stu);
  }

  function flavorRandom(n) {
    const x = Math.sin(n * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  function maybeFlavorEvent() {
    if (!state || state.ended) return;
    if (state.week - (state.lastFlavorWeek || -99) < 3) return;
    if (flavorRandom(state.week + (state.flavorSeed || 0) * 7) > 0.16) return;
    const pool = FLAVOR_EVENTS.filter(ev => !ev.cond || ev.cond(state));
    if (!pool.length) return;
    const pick = pool[Math.floor(flavorRandom(state.week * 3 + 1) * pool.length) % pool.length];
    pushLog(typeof pick.text === 'function' ? pick.text() : pick.text);
    state.lastFlavorWeek = state.week;
    state.flavorSeed = (state.flavorSeed || 0) + 1;
  }

  function routeNudgeText() {
    if (routeWindowOpen()) return '教务处提醒：现在可以调整学生路线。';
    return '教务处提醒：学生的路线可在 7 月 / 1 月调整，下次窗口是 1 月。';
  }

  function setStudentRoute(sid, routeId) {
    const stu = state.students.find(s => s.id === sid);
    const r = routeById(routeId);
    if (!stu || !r) return { ok: false, msg: '路线设置无效。' };
    if (state.ended) return { ok: false, msg: '已经结束了。' };
    if (!routeWindowOpen()) return { ok: false, msg: '只能在 7 月招生季或 1 月调整路线。' };
    if (routeLocked(stu)) return { ok: false, msg: `${stu.name} 的路线已经锁定。` };
    stu.route = routeId;
    stu.routeWeek = state.week;
    coachAddStress(stu, 8);
    stu.bond = Math.max(0, (stu.bond || 50) - 3);
    pushLog(`[[b:路线]]：${stu.name} → ${r.name}。`);
    save();
    return { ok: true };
  }

  function setGroupRoute(gid, routeId) {
    const r = routeById(routeId);
    if (!r) return { ok: false, msg: '路线设置无效。' };
    if (!routeWindowOpen()) return { ok: false, msg: '只能在 7 月招生季或 1 月调整路线。' };
    const list = state.students.filter(s => s.groupId === gid && !routeLocked(s));
    if (!list.length) return { ok: false, msg: '没有可调整的学生。' };
    list.forEach(s => {
      s.route = routeId;
      s.routeWeek = state.week;
      coachAddStress(s, 8);
      s.bond = Math.max(0, (s.bond || 50) - 3);
    });
    pushLog(`[[b:路线]]：${list.length} 名学生调整到「${r.name}」。`);
    save();
    return { ok: true, count: list.length };
  }

  function routeHint(stu) {
    const a = assignedRouteValue(stu);
    const n = naturalRoute(stu);
    if (a > n + 0.3) return `[[b:${stu.name}]] 最近有点走神，训练时总往课内书上瞟。`;
    if (a < n - 0.3) return `[[b:${stu.name}]] 嘴上答应主攻高考，晚上却在偷偷刷竞赛题。`;
    return `[[b:${stu.name}]] 对现在的路线似乎不太上心。`;
  }
  function academicSensitivity(stu) {
    return 1.4 - 0.8 * competitionRoute(stu);
  }
  function academicReadyOf(stu) { return typeof stu.academicReady === 'number' ? stu.academicReady : 50; }
  function studentBestAward(stu) {
    const rank = { '省二': 1, '省一': 2, '省队': 3, '铜牌': 4, '银牌': 5, '金牌': 6, '集训队': 7 };
    let best = null;
    (stu.contestLog || []).forEach(l => {
      const nation = l.id === 'nation';
      // 省赛：qualified = 进省队；决赛：team = 进集训队（两套字段名不要混用）
      if (nation && l.team && (!best || rank['集训队'] > rank[best])) best = '集训队';
      if (!nation && l.qualified && (!best || rank['省队'] > rank[best])) best = '省队';
      if (!nation && l.award === '一等' && (!best || rank['省一'] > rank[best])) best = '省一';
      if (!nation && l.award === '二等' && (!best || rank['省二'] > rank[best])) best = '省二';
      if (nation && ['金牌','银牌','铜牌'].includes(l.award) && (!best || rank[l.award] > rank[best])) best = l.award;
    });
    return best;
  }
  function high3AcademicAvg(stu) {
    const scores = (stu.academicLog || []).slice(-4).map(l => l.score);
    if (!scores.length) return 650;
    return Math.round(scores.reduce((n, v) => n + v, 0) / scores.length);
  }
  function contractorHandover() {
    if (!state.contract) return 0;
    const ct = currentContractor();
    if (!ct || !ct.handover) return 0;
    const active = state.week - (state.contract.lastSwitchWeek || 0);
    return active >= 8 ? ct.handover : 0;
  }
  function recordHigh3Outcome(stu) {
    if (!stu || gradeLabel(stu) !== '高三' || stu.alumniRecorded) return null;
    stu.alumniRecorded = true;
    const avgTier = Math.round(MODULES.reduce((n, m) => n + tierIndex(stu.xp[m]), 0) / MODULES.length);
    const compBonus = SPRINT_COMP[Math.max(0, Math.min(4, avgTier))] || 0;
    const ready = academicReadyOf(stu);
    const classBonus = [0, 0, 6, 10][state.schoolClass || 1] || 0;
    const sprint = SPRINT_BASE + compBonus + Math.min(5, ready * 0.05) + classBonus;
    const academicAvg = high3AcademicAvg(stu);
    const finalAcademic = Math.round(academicAvg + sprint);
    const award = studentBestAward(stu);
    const awardBonus = award ? (AWARD_BONUS[award] || 0) : 0;
    const handover = contractorHandover();
    let selfAdmit = false;
    if (award === '金牌' || award === '银牌') {
      const base = award === '金牌' ? 0.45 : 0.25;
      const orgBonus = handover * 0.012;
      const acadBonus = Math.min(0.10, Math.max(0, finalAcademic - 650) * 0.0035);
      const cap = award === '金牌' ? 0.90 : 0.75;
      const p = Math.min(cap, base + orgBonus + acadBonus);
      selfAdmit = Math.random() < p;
    }
    let university;
    if (award === '集训队' || selfAdmit) university = 'top2';
    else {
      const score = Math.round((finalAcademic + awardBonus + handover) * UNIVERSITY_SCORE_SCALE);
      university = (UNIVERSITY_LINES.find(x => score >= x.min) || UNIVERSITY_LINES[UNIVERSITY_LINES.length - 1]).name;
    }
    const rec = {
      season: seasonOf(state.week), week: state.week, name: stu.name, award: award || '无',
      academicAvg, sprint, finalAcademic, awardBonus, handover,
      selfAdmit, university, bond: stu.bond || 50
    };
    state.alumni = state.alumni || [];
    state.alumni.push(rec);
    const donation = (rec.bond >= 80) ? 12000 : (rec.bond >= 60) ? 5000 : (rec.bond >= 30) ? 1000 : 0;
    if (donation > 0) {
      state.money += donation;
      if (rec.bond >= 80) state.reputation += 2;
      pushLog(`[[b:校友回馈]]：${stu.name} 毕业捐赠 ¥${donation.toLocaleString('zh-CN')}${rec.bond >= 80 ? '、关系点 +2' : ''}。`);
    }
    if (university === 'top2') {
      state.money += TOP2_REWARD.money;
      state.reputation += TOP2_REWARD.reputation;
      state.fame += TOP2_REWARD.fame;
      gainCoachXp(TOP2_REWARD.coachXp, '带出 top2');
      pushLog(`[[b:杰出校友]]：${stu.name} 升入 top2，学校奖励 ¥${TOP2_REWARD.money.toLocaleString('zh-CN')}、关系点 +${TOP2_REWARD.reputation}、名声 +${TOP2_REWARD.fame}。`);
    }
    pushLog(`[[b:毕业去向]]：${stu.name} · 高三均分 ${academicAvg} · 冲刺 +${Math.round(sprint)} → ${finalAcademic} · ${award ? award + ' +' + awardBonus : '无奖'} · 机构 +${handover} → ${university}${selfAdmit ? '（自招）' : ''}。`);
    return rec;
  }
  function retireStudent(id, reason) {
    const stu = state.students.find(s => s.id === id);
    if (!stu) return;
    recordHigh3Outcome(stu);
    state.students = state.students.filter(s => s.id !== id);
    state.retired = (state.retired || 0) + 1;
    pushLog(`[[b:${stu.name}]] ${reason}，退队。`);
  }

  /** 周数 → 年/月/本月第几周 */
  function awardKey(a) {
    return a === '一等' ? '省一' : a === '二等' ? '省二' : a;
  }

  function repMult(stu) {
    return REP_GRADE_MULT[gradeLabel(stu)] || 1;
  }

  function addRep(n, reason) {
    if (!n || n <= 0) return 0;
    state.reputation += n;
    pushLog(`[[b:关系点]] [[good:+${n}]]（${reason}）`);
    return n;
  }

  function fameTitle(n) {
    for (const t of FAME_TITLES) if (n >= t.min) return t;
    return FAME_TITLES[FAME_TITLES.length - 1];
  }

  function addFame(n, reason) {
    if (!n || n <= 0) return 0;
    // 边际递减：名声越高，单次加分越少（200/(200+当前名声)）
    const scaled = Math.max(1, Math.round(n * FAME_DIMINISH / (FAME_DIMINISH + state.fame)));
    state.fame += scaled;
    state.fameLog.push({ w: state.week, text: reason, pts: scaled });
    if (state.fameLog.length > 80) state.fameLog = state.fameLog.slice(-80);
    pushLog(`[[b:名声]] [[good:+${scaled}]]（${reason}）`);
    return scaled;
  }

  function repCostOf(id, nextLv) {
    const key = id.indexOf('coach:') === 0 ? 'coach' : id;
    const arr = REP_FACILITY[key];
    return Array.isArray(arr) ? (arr[nextLv] || 0) : 0;
  }

  function lv3Count() {
    let n = 0;
    (state.coachList || []).forEach(c => { if (c.level === 3 && !c.gifted) n += 1; });
    ['bank', 'room', 'dorm'].forEach(k => { if ((state.facilities[k] || 0) === 3) n += 1; });
    return n;
  }

  function weekInfo(w) {
    return calWeekInfo(state, w);
  }

  // 三档试卷：题目难度、基础收益、基础压力

  // 题目难度带来的得分折损（按等级差）

  // 考试收益的适配曲线：得分率 55% 附近收益最高，太低太高都亏

  function fitCurve(ratio) {
    const d = (ratio - FIT_PEAK) / FIT_WIDTH;
    return Math.max(FIT_FLOOR, Math.min(1, 1 - d * d));
  }

  /** XP → 单题得分比例：按等级锚点线性插值，考试看进度而不是只看等级 */
  function xpMean(xp) {
    const v = clampXP(xp);
    const i = tierIndex(v);
    const last = TIERS.length - 1;
    if (i >= last) {
      const cap = TIER_XP[last], maxV = MAX_XP;
      const t = Math.max(0, Math.min(1, (v - cap) / (maxV - cap || 1)));
      return TIER_MEAN[TIERS[last]] + (0.96 - TIER_MEAN[TIERS[last]]) * t;
    }
    const t = (v - TIER_XP[i]) / (TIER_XP[i + 1] - TIER_XP[i]);
    return TIER_MEAN[TIERS[i]] + (TIER_MEAN[TIERS[i + 1]] - TIER_MEAN[TIERS[i]]) * t;
  }

  /* ===== v8：知识/熟练/风格 helpers ===== */
  function tierInfo(xp) {
    const v = clampXP(xp);
    const i = tierIndex(v);
    if (i >= TIERS.length - 1) {
      const lo = TIER_XP[TIERS.length - 1];
      return { tier: i, prog: Math.max(0, Math.min(1, (v - lo) / (MAX_XP - lo || 1))) };
    }
    const lo = TIER_XP[i], hi = TIER_XP[i + 1];
    return { tier: i, prog: Math.max(0, Math.min(1, (v - lo) / (hi - lo || 1))) };
  }
  /** 知识得分率：沿用 XP→等级锚点插值（玩家界面只显示等级+进度） */
  function knowledgeRate(stu, mod) {
    // v9.41：竞赛级已并入 XP，2050→2650 的 S 后成长由 xpMean 连续计算
    return xpMean((stu.xp || {})[mod] || 0);
  }
  function profOf(stu, mod) {
    if (stu.prof && typeof stu.prof[mod] === 'number') return stu.prof[mod];
    return 50;
  }
  function styleProfOf(stu, styleId) {
    if (stu.styleProf && typeof stu.styleProf[styleId] === 'number') return stu.styleProf[styleId];
    return STYLE_INIT;
  }
  /* ===== v8 切片 C/D：考纲改革 / 内容代际 / 训练门槛 ===== */
  function reformInfo() {
    const sn = seasonOf(state.week || 1);
    let gen = 1, announced = 1;
    for (let g = 2; g <= 4; g++) {
      const effSeason = REFORM.firstEffectiveSeason + (g - 2) * REFORM.cycleSeasons;
      const annSeason = effSeason - REFORM.announceLeadSeasons;
      if (sn >= annSeason) announced = g;
      if (sn >= effSeason) gen = g;
    }
    return { gen, announced, trainGen: Math.max(gen, announced) };
  }
  function effectiveSeasonOfGen(gen) { return gen <= 1 ? 1 : REFORM.firstEffectiveSeason + (gen - 2) * REFORM.cycleSeasons; }
  function effectiveWeekOfGen(gen) { return seasonStartWeekOf(effectiveSeasonOfGen(gen)); }
  function announceWeekOfGen(gen) {
    const es = effectiveSeasonOfGen(gen);
    return seasonStartWeekOf(Math.max(1, es - REFORM.announceLeadSeasons));
  }
  function contentAgeMul(gen, week) {
    if (!gen || gen <= 1) return 1;
    const w = typeof week === 'number' ? week : state.week;
    const since = (w || 1) - effectiveWeekOfGen(gen);
    return since >= 0 && since < REFORM.contentAgeWindow ? REFORM.contentExamMul : 1;
  }
  function contentGainMul(gen) { return REFORM.gainMul[gen] || 1; }
  function styleGen(id) { const d = STYLE_DEFS.find(x => x.id === id); return d ? (d.gen || 1) : 1; }
  function moduleGen(id) {
    const e = EXTRA_MODULES.find(x => x.id === id);
    if (e) return e.gen;
    if (id === EXPERIMENT.module) return EXPERIMENT.gen;
    return 1;
  }
  /** v11：决赛难度卷中 gen3 新模块只出 B/A、gen4 新模块只出 B；gen1/gen2 维持 B/A/S */
  function paperTierPoolForModule(module, diffId) {
    const diff = DIFFS[diffId] || DIFFS.prelim;
    let pool = diff.tiers.slice();
    if (diffId === 'final') {
      const g = moduleGen(module);
      if (g >= 4) pool = pool.filter(t => t === 'B');
      else if (g === 3) pool = pool.filter(t => t === 'A' || t === 'B');
    }
    return pool.length ? pool : diff.tiers.slice();
  }
  function coachCount() { return (state.coachList || []).length; }
  function maxCoachLevel() { return (state.coachList || []).reduce((n, c) => Math.max(n, c.level || 1), 0); }
  function contentGateOk(gen) {
    const need = REFORM.coachGate[gen] || 0;
    if (!need) return true;
    if (need === 1) return coachCount() > 0;
    return maxCoachLevel() >= 2;
  }
  function moduleTrainable(id) {
    const gen = moduleGen(id);
    if (gen > reformInfo().trainGen) return false;
    return contentGateOk(gen);
  }
  function styleTrainable(id) {
    const gen = styleGen(id);
    if (gen > reformInfo().trainGen) return false;
    return contentGateOk(gen);
  }
  function styleGainMul(id) { return contentGainMul(styleGen(id)); }
  /** 组合练习「自动选风格」：在当前已解锁风格里选与模块亲和最高的一个 */
  function affinityKey(styleId, mod) { return styleId + '|' + mod; }
  function affinityPracticeOf(styleId, mod) {
    return (state.affinityPractice && state.affinityPractice[affinityKey(styleId, mod)]) || 0;
  }
  function affinityKnown(styleId, mod) { return affinityPracticeOf(styleId, mod) >= AFFINITY_DISCOVER_COUNT; }

  /** 该组合的考试加成：顿悟 +5%，普通确认 +1.5%，未确认 0 */
  function affinityBonusOf(styleId, mod) {
    const key = affinityKey(styleId, mod);
    if (state.epiphany && state.epiphany[key]) return EPIPHANY_BONUS;
    if (affinityKnown(styleId, mod)) return AFFINITY_EXAM_BONUS;
    return 0;
  }
  function recordAffinityPractice(styleId, mod) {
    if (!styleId || !mod) return;
    state.affinityPractice = state.affinityPractice || {};
    const k = affinityKey(styleId, mod);
    state.affinityPractice[k] = (state.affinityPractice[k] || 0) + 1;
  }
  /** 只按已知亲和挑最优；没有已知时按练习次数最少轮换，便于自然发现 */
  function bestDrillStyle(mod) {
    const list = unlockedStyles();
    if (!list.length) return 'est';
    const known = list.filter(st => affinityKnown(st.id, mod));
    if (known.length) {
      return known.slice().sort((a, b) => affinityOf(b.id, mod) - affinityOf(a.id, mod))[0].id;
    }
    return list.slice().sort((a, b) => affinityPracticeOf(a.id, mod) - affinityPracticeOf(b.id, mod))[0].id;
  }
  /** 单科自动遍历：固定模块，轮换练习次数最少的风格 */
  function rotatingStyleFor(mod) {
    const list = unlockedStyles();
    if (!list.length) return 'est';
    return list.slice().sort((a, b) => affinityPracticeOf(a.id, mod) - affinityPracticeOf(b.id, mod) || (a.order || 0) - (b.order || 0))[0].id;
  }
  /** 单风格自动遍历：固定风格，轮换练习次数最少的模块 */
  function rotatingModuleFor(styleId) {
    return MODULES.slice().sort((a, b) => affinityPracticeOf(styleId, a) - affinityPracticeOf(styleId, b))[0];
  }
  function moduleGainMul(id) { return contentGainMul(moduleGen(id)); }
  function unlockedStyles() { return STYLE_DEFS.filter(x => styleTrainable(x.id)); }
  function examStyles() { const gen = reformInfo().gen; return STYLE_DEFS.filter(x => (x.gen || 1) <= gen); }
  function availableModules() { return MODULES.concat(EXTRA_MODULES.filter(x => moduleTrainable(x.id)).map(x => x.id)); }
  function labLevel() { return (state.facilities && state.facilities.lab) || 0; }
  function labDef(level) { return LAB_FACILITY.levels[level || 0] || LAB_FACILITY.levels[0]; }
  function experimentUnlocked() { return reformInfo().trainGen >= EXPERIMENT.gen; }
  function experimentAvailable() { return reformInfo().gen >= EXPERIMENT.minExamGen; }
  function affinityOf(styleId, mod) {
    return (STYLE_AFFINITY[styleId] && STYLE_AFFINITY[styleId][mod]) || 1;
  }
  function styleMulFor(stu, styleId) {
    const sv = styleProfOf(stu, styleId) / 100;
    return 1 + STYLE_SWING * (sv - 0.5);
  }
  /**
   * 单题得分率（withNoise=true 用于实际考试）
   * 知识为主（沿用 XP 插值）；熟练度是乘区 ×(0.85 + 0.30×P)（P=50 时与旧公式等价）；
   * 风格再乘 ±10%（STYLE_SWING）；熟练度越高波动越小。
   */
  function questionRate(stu, q, withNoise) {
    const k = knowledgeRate(stu, q.module);
    const p = Math.max(0, Math.min(1, profOf(stu, q.module) / 100));
    const profMul = 0.85 + 0.30 * p;
    let rate = k * profMul - DIFF_PENALTY[q.tier] - (typeof EXAM_DIFFICULTY_ADD === 'number' ? EXAM_DIFFICULTY_ADD : 0);
    if (withNoise) rate += rnd(-1, 1) * EXAM_NOISE * (1 - EXAM_NOISE_PROF * p);
    rate = Math.max(0, Math.min(1, rate));
    if (q.style) rate = Math.max(0, Math.min(1, rate * styleMulFor(stu, q.style)));
    // 已确认/顿悟的「风格×模块」组合出现在卷面时的加成（顿悟更强）
    if (q.style) {
      const ab = affinityBonusOf(q.style, q.module);
      if (ab > 0) rate = Math.max(0, Math.min(1, rate * (1 + ab)));
    }
    if (stu.stress >= STRESS_HIGH) rate = Math.max(0, Math.min(1, rate * 0.92));
    return rate;
  }
  function memLevelOf(count) {
    if (count >= MEMORY_LEVEL_AT[2]) return 3;
    if (count >= MEMORY_LEVEL_AT[1]) return 2;
    if (count >= MEMORY_LEVEL_AT[0]) return 1;
    return 0;
  }
  function normalizeStudentV8(stu) {
    stu.prof = stu.prof || {};
    stu.mastery = stu.mastery || {};
    stu.textbookInsight = stu.textbookInsight || {};
    stu.textbookLeapt = stu.textbookLeapt || {};
    stu.textbookInsightWeeks = stu.textbookInsightWeeks || {};
    stu.textbookStudyWeek = stu.textbookStudyWeek || {};
    stu.drillCount = stu.drillCount || {};
    stu.peakXP = stu.peakXP || {};
    stu.lowProfWeeks = stu.lowProfWeeks || {};
    stu.weeksSinceDrill = stu.weeksSinceDrill || {};
    stu.styleProf = stu.styleProf || {};
    stu.weekPractice = stu.weekPractice || {};
    stu.weekStylePractice = stu.weekStylePractice || {};
    MODULES.forEach(m => {
      if (typeof stu.prof[m] !== 'number') {
        stu.prof[m] = Math.max(0, Math.min(100, PROF_INIT_BASE + tierIndex((stu.xp && stu.xp[m]) || 0) * PROF_INIT_PER_TIER));
      }
      if (typeof stu.drillCount[m] !== 'number') stu.drillCount[m] = 0;
      if (typeof stu.peakXP[m] !== 'number') stu.peakXP[m] = (stu.xp && stu.xp[m]) || 0;
      if (typeof stu.lowProfWeeks[m] !== 'number') stu.lowProfWeeks[m] = 0;
      if (typeof stu.weeksSinceDrill[m] !== 'number') stu.weeksSinceDrill[m] = 0;
    });
    STYLE_DEFS.forEach(st => { if (typeof stu.styleProf[st.id] !== 'number') stu.styleProf[st.id] = STYLE_INIT; });
    EXTRA_MODULES.forEach(e => {
      if (typeof stu.xp[e.id] !== 'number') stu.xp[e.id] = 0;
      if (typeof stu.prof[e.id] !== 'number') stu.prof[e.id] = 0;
      if (typeof stu.peakXP[e.id] !== 'number') stu.peakXP[e.id] = 0;
      if (typeof stu.drillCount[e.id] !== 'number') stu.drillCount[e.id] = 0;
      if (typeof stu.lowProfWeeks[e.id] !== 'number') stu.lowProfWeeks[e.id] = 0;
      if (typeof stu.weeksSinceDrill[e.id] !== 'number') stu.weeksSinceDrill[e.id] = 0;
    });
    if (typeof stu.xp[EXPERIMENT.module] !== 'number') stu.xp[EXPERIMENT.module] = 0;
    if (typeof stu.prof[EXPERIMENT.module] !== 'number') stu.prof[EXPERIMENT.module] = 0;
    if (typeof stu.peakXP[EXPERIMENT.module] !== 'number') stu.peakXP[EXPERIMENT.module] = 0;
    return stu;
  }

  /** 每周结算：练习计数 / 熟练遗忘 / 记忆回退 / 知识地板 */
  function applyTrainingDecay() {
    state.students.forEach(s => {
      normalizeStudentV8(s);
      const forgotten = [];
      MODULES.forEach(m => {
        const practiced = !!s.weekPractice[m];
        if (practiced) {
          s.drillCount[m] = (s.drillCount[m] || 0) + 1;
          s.weeksSinceDrill[m] = 0;
          s.lowProfWeeks[m] = 0;
        } else {
          s.weeksSinceDrill[m] = (s.weeksSinceDrill[m] || 0) + 1;
          const lv = memLevelOf(s.drillCount[m] || 0);
          s.prof[m] = Math.max(0, (s.prof[m] || 0) * (1 - MEMORY_DECAY[lv]));
          if ((s.weeksSinceDrill[m] % MEMORY_DROP_EVERY) === 0) s.drillCount[m] = Math.max(0, (s.drillCount[m] || 0) - 3);
          if (s.prof[m] < KNOWLEDGE_DECAY.profThreshold) s.lowProfWeeks[m] = (s.lowProfWeeks[m] || 0) + 1;
          else s.lowProfWeeks[m] = 0;
          const peak = s.peakXP[m] || s.xp[m] || 0;
          if (s.lowProfWeeks[m] >= KNOWLEDGE_DECAY.weeksBefore) {
            const floor = peak * KNOWLEDGE_DECAY.floorRatio;
            const before = s.xp[m] || 0;
            s.xp[m] = Math.min(before, Math.max(floor, before * (1 - KNOWLEDGE_DECAY.rate)));
            if (s.xp[m] < before) forgotten.push(m);
          }
        }
        s.peakXP[m] = Math.max(s.peakXP[m] || 0, s.xp[m] || 0);
      });
      s.weekPractice = {};
      s.weekStylePractice = {};
      if (forgotten.length) pushLog(`[[warn:记忆]] ${s.name} 的 ${forgotten.join('、')} 因长期生疏开始遗忘。`);
    });
  }


  // 得分越低压力涨得越多，高分可以减压

  // 考试价格冷却：同一档同一模块连续买卷会涨价，每周回落
  // 价格冷却：三档卷子三种曲线
  // 预赛：涨幅会饱和（越买越趋于稳定）；复赛：近似线性；决赛：越涨越快

  function heatRule(diffId) {
    return HEAT_RULES[diffId] || HEAT_RULES.prelim;
  }

  // 外培难度：标称 ±1 浮动，实际难度与学生水平的差距决定效果

  function campMoney(allModule, campType) {
    const type = CAMP_TYPES[campType] ? campType : (allModule ? 'mixed' : 'module');
    const def = CAMP_TYPES[type] || CAMP_TYPES.module;
    return Math.round((def.moneyPerHead || CAMP_PER_STUDENT) * Math.max(1, groupMembers().length) * contractorCampCostMul());
  }


  // 各等级的单题得分期望（占该题分值的比例），以及每题的波动幅度

  // 各等级的大致期望分，用于预览预估



  /* ============================== 状态 ============================== */

  let state = null;
  let uiMsg = { text: '', tone: '' };

  function rndApt() {
    return Math.round((APT_MIN + Math.random() * (APT_MAX - APT_MIN)) * 10) / 10;
  }


  /** 生成一批互不重名的学生姓名 */
  function makeNamePool() {
    const used = new Set();
    return function nextName() {
      for (let i = 0; i < 300; i++) {
        const n = SURNAMES[Math.floor(Math.random() * SURNAMES.length)] +
                  GIVEN[Math.floor(Math.random() * GIVEN.length)];
        if (!used.has(n)) { used.add(n); return n; }
      }
      const fallback = '学生' + (used.size + 1);
      used.add(fallback);
      return fallback;
    };
  }

  /** 成长曲线：早熟 / 标准 / 晚成 */
  function academicMul(s) {
    return (s && s.academicMul && s.academicWeeks > 0) ? s.academicMul : 1;
  }

  function learnMul() {
    const pts = (state && state.method && state.method.learn) || 0;
    return GLOBAL_LEARN_MUL * (1 + Math.min(METHOD.learn.cap, pts * METHOD.learn.perPoint)) * coachTeachingMul() * classLearnMul();
  }

  function selectionQuantile() {
    const pts = (state && state.method && state.method.select) || 0;
    return Math.min(METHOD.select.cap, pts * METHOD.select.perPoint);
  }

  function selectionFloorCeil(tier, q) {
    if (!q) return null;
    let acc = 0;
    for (const [name, w] of tier.ceil) {
      acc += w * 100;
      if (acc >= q) return name;
    }
    return tier.ceil[tier.ceil.length - 1][0];
  }

  function applySelectionFloor(stu, tier) {
    const q = selectionQuantile();
    if (!q) return;
    const floorTier = selectionFloorCeil(tier, q);
    const rank = { B: 1, A: 2, S: 3 };
    if (floorTier) {
      MODULES.forEach(m => {
        if ((rank[stu.ceil[m]] || 0) < (rank[floorTier] || 0)) stu.ceil[m] = floorTier;
      });
    }
    const xpFloor = Math.round(tier.xp[0] + (tier.xp[1] - tier.xp[0]) * q / 100);
    MODULES.forEach(m => { stu.xp[m] = Math.max(stu.xp[m], xpFloor); });
  }

  function sourceTier() { return SOURCE_TIERS[(state && state.source) || 0] || SOURCE_TIERS[0]; }

  function schoolTier() {
    if (!state || !state.scout) return 0;
    for (let i = SOURCE_TIERS.length - 1; i >= 0; i--) {
      if ((state.scout[i] || 0) > 0) return i;
    }
    return 0;
  }

  function scoutStep(i) { return Math.max(0, Math.floor((state.scout && state.scout[i]) || 0)); }

  function scoutUnlocked(i) {
    if (i === 0) return true;
    if (eduRating().id < (EDU.sourceRating[i] || 0)) return false;
    return scoutStep(i - 1) >= 4;
  }

  function scoutLockReason(i) {
    if (i <= 0) return '';
    const need = EDU.sourceRating[i] || 0;
    if (eduRating().id < need) return `需达到${EDU.ratings[need].name}才能招${SOURCE_TIERS[i].name}级`;
    if (scoutStep(i - 1) < 4) return `需先把${SOURCE_TIERS[i - 1].name}级升到 4 档`;
    return '';
  }

  function eduRating() {
    const id = Math.max(0, Math.min(EDU.ratings.length - 1, typeof state.schoolRating === 'number' ? state.schoolRating : 2));
    return EDU.ratings[id];
  }


  /* ====================== 学校事件（友好 / 对手） ====================== */

  function schoolEventById(id) { return (SCHOOL_EVENTS || []).find(e => e.id === id) || null; }

  function maybeTriggerSchoolEvent() {
    if (!state || state.ended) return null;
    if (state.schoolEvent) return null;
    if (state.recruitPending || (state.events && state.events.pending)) return null;
    if (state.week < 8) return null;
    if (state.week - (state.lastSchoolEventWeek || -99) < SCHOOL_EVENT_MIN_GAP) return null;
    if (Math.random() >= SCHOOL_EVENT_CHANCE) return null;
    const sw = ensureSchools();
    if (!sw || !sw.list.length) return null;
    const pool = SCHOOL_EVENTS.slice();
    if (!pool.length) return null;
    const totalW = pool.reduce((n, e) => n + (e.weight || 1), 0);
    let roll = Math.random() * totalW, def = pool[0];
    for (const e of pool) { roll -= (e.weight || 1); if (roll <= 0) { def = e; break; } }
    const candidates = sw.list.filter(x => !x.hidden || x.id === sw.rivalId);
    const school = candidates[Math.floor(Math.random() * candidates.length)] || sw.list[0];
    state.schoolEvent = { id: def.id, schoolId: school.id, schoolName: school.name, week: state.week };
    return state.schoolEvent;
  }

  function schoolEventInfo() {
    const ev = state.schoolEvent;
    if (!ev) return null;
    const def = schoolEventById(ev.id);
    if (!def) return null;
    return { def, ev, text: String(def.text || '').replace('{school}', ev.schoolName) };
  }

  function resolveSchoolEvent(choiceId) {
    const info = schoolEventInfo();
    if (!info) return false;
    const { def, ev } = info;
    const choice = (def.choices || []).find(c => c.id === choiceId);
    if (!choice) return false;
    const cost = choice.cost || {};
    const moneyCost = eventMoneyCost(cost.money || 0);
    if (moneyCost && state.money < moneyCost) { setMsg('经费不足。', 'bad'); uiRender(); return false; }
    if (moneyCost) state.money -= moneyCost;
    if (cost.stamina) {
      state.groups.forEach(g => { if (g.stamina > 0) g.stamina = Math.max(0, g.stamina - cost.stamina); });
    }
    const sw = state.schools;
    const school = sw && sw.list.find(x => x.id === ev.schoolId);
    const friendNow = school ? (school.friend || 0) : 30;
    const relMul = 0.6 + Math.min(100, friendNow) / 125;   // 关系越好，收益越高（0.6~1.4）
    const applyFx = (fx) => {
      if (!fx) return;
      if (fx.money) state.money += fx.money;
      if (fx.reputation) state.reputation = Math.max(0, (state.reputation || 0) + Math.round(fx.reputation * relMul));
      if (fx.fame) state.fame = Math.max(0, (state.fame || 0) + Math.round(fx.fame * relMul));
      if (fx.stressTeam) state.students.forEach(st => { st.stress = Math.max(0, Math.min(STRESS_CAP, (st.stress || 0) + fx.stressTeam)); });
      if (fx.strength) state.playerStrength = Math.max(1, Math.min(100, playerStrengthOf() + Math.round(fx.strength * relMul * 10) / 10));
      if (fx.coachXp) gainCoachXp(fx.coachXp, '学校事件');
      if (school) {
        // 关系增益递减：越亲近越难再拉近
        const fg = (fx.friend || 0) > 0 ? Math.max(1, Math.round(fx.friend * (1 - friendNow / 130) * 10) / 10) : (fx.friend || 0);
        school.friend = Math.max(0, Math.min(100, Math.round((school.friend + fg) * 10) / 10));
        if (fx.otherStrength) school.strength = Math.min(100, Math.round((school.strength + fx.otherStrength) * 10) / 10);
      }
    };
    let outcome = '';
    if (choice.duel) {
      const win = playerStrengthOf() >= (school ? school.strength : 0);
      applyFx(win ? choice.duel.win : choice.duel.lose);
      outcome = win ? '赢了' : '输了';
    } else if (choice.chance) {
      const ok = Math.random() < choice.chance.p;
      applyFx(ok ? choice.chance.ok : choice.chance.fail);
      outcome = ok ? '成功' : '失败';
    } else if (choice.effects && choice.effects.match) {
      const win = playerStrengthOf() >= (school ? school.strength : 0);
      if (win) { state.reputation += 8; state.fame = (state.fame || 0) + 4; }
      else { state.students.forEach(st => { st.stress = Math.max(0, (st.stress || 0) - 2); }); }
      applyFx({ friend: choice.effects.friend });
      outcome = win ? '赢了' : '输了';
    } else {
      applyFx(choice.effects);
    }
    const extra = outcome ? `（${outcome}）` : '';
    const bad = outcome === '输了' || outcome === '失败';
    setMsg(`${def.title}：${choice.label}${extra}`, bad ? 'bad' : '');
    pushLog(`[[b:学校事件]]：${def.title}（${ev.schoolName}）→ ${choice.label}${extra}。`);
    state.schoolEvent = null;
    state.lastSchoolEventWeek = state.week;
    state.schoolEventCount = (state.schoolEventCount || 0) + 1;
    save();
    uiRender();
    return true;
  }

  /* ====================== 学校生态（A + A2 + B） ====================== */

  function playerStrengthOf() {
    return typeof state.playerStrength === 'number' ? state.playerStrength : 48;
  }

  function schoolLevelOf() {
    if (!state) return 'county';
    const r = eduRating();
    return r.id >= 4 ? 'province' : r.id >= 3 ? 'city' : 'county';
  }

  let aceNamePool = null;
  function makeAce(power) {
    aceNamePool = aceNamePool || makeNamePool();
    const grades = ['初三', '高一', '高二'];
    return {
      name: aceNamePool(),
      power: Math.max(45, Math.min(99, Math.round(power))),
      grade: grades[Math.floor(Math.random() * grades.length)]
    };
  }

  /** 确定性哈希随机（0..1）：对手成长不依赖玩家操作/读档顺序，也不重掷。 */
  function stableRoll(seed, season, id, tag) {
    let h = 2166136261 ^ ((Number(seed) || 1) >>> 0);
    const str = `${season}|${id}|${tag}`;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return (h >>> 0) / 4294967295;
  }
  function round1(v) { return Math.round(v * 10) / 10; }
  /** 公开对手成长规则文本（UI/帮助共用） */
  function rivalRuleText() {
    return `每年实力增长 = 校风基础（冲刺0.65 / 天才0.45 / 均衡0.40 / 稳健0.30）+ 王牌加成 clamp((王牌实力−60)×0.015, −0.30, +0.60) + 环境 +0.20 + 稳定波动 −0.35~+0.35；不读取玩家实力。`;
  }
  /** 只有同辖区且实力接近（差 ≤ RIVAL_PUBLIC_BAND）的学校才进入公开实力榜/具名对手。 */
  function publicPeers() {
    ensureSchools();
    const me = playerStrengthOf();
    return state.schools.list.filter(x => Math.abs(x.strength - me) <= RIVAL_PUBLIC_BAND)
      .slice().sort((a, b) => b.strength - a.strength || a.id.localeCompare(b.id));
  }

  function pickRivalFor(sw, me) {
    if (!sw || !sw.list) return null;
    let best = null, bestD = 999;
    sw.list.forEach(x => {
      const d = Math.abs(x.strength - me);
      if (d < bestD) { bestD = d; best = x; }
    });
    return best && bestD <= 6 ? best.id : null;
  }
  function pickRival(sw) { return pickRivalFor(sw, playerStrengthOf()); }

  function buildSchools(level, me) {
    const names = SCHOOL_NAMES[level] || SCHOOL_NAMES.county;
    const base = level === 'province' ? 62 : level === 'city' ? 44 : 30;
    const spread = level === 'province' ? 20 : 16;
    const list = names.map((n, i) => {
      const strength = Math.round(base + rnd(0, spread));
      return {
        id: 'sc' + i, name: n.name, motto: n.motto,
        color: SCHOOL_COLORS[i % SCHOOL_COLORS.length],
        style: SCHOOL_STYLES[i % SCHOOL_STYLES.length],
        strength,
        friend: 25 + Math.floor(rnd(0, 20)),
        ace: makeAce(strength * 0.8 + rnd(0, 16)),
        hidden: i >= 4
      };
    });
    const sw = { level, list, rivalId: null, history: [] };
    sw.rivalId = pickRivalFor(sw, typeof me === 'number' ? me : playerStrengthOf());
    return sw;
  }

  function ensureSchools() {
    if (!state) return null;
    const level = schoolLevelOf();
    if (!state.schools || state.schools.level !== level) {
      state.schools = buildSchools(level);
    }
    return state.schools;
  }

  /** 过去一学年的成绩 → 实力 */
  function computePlayerStrength() {
    const sn = Math.max(1, seasonOf(state.week) - 1);
    const keys = Object.keys(state.contests || {}).filter(k => k.startsWith(sn + ':'));
    let provFirst = 0, medals = 0;
    keys.forEach(k => {
      const r = state.contests[k];
      if (!r || !r.awards) return;
      provFirst += (r.awards['一等'] || []).length;
      ['金牌', '银牌', '铜牌'].forEach(a => { medals += (r.awards[a] || []).length; });
    });
    const rank = (state.standing && state.standing.rank) || 3000;
    const avg = (state.standing && state.standing.score) || 0;
    return Math.max(1, Math.min(100, provFirst * 8 + medals * 3 + (3000 - rank) / 30 + avg / 4));
  }

  /** 每年结算：玩家实力、其他学校实力、ace 升级/毕业、公开成长记录（v9.37.3） */
  function updateSchoolsYearly() {
    ensureSchools();
    const sw = state.schools;
    const endedSeason = seasonOf(state.week - 1);
    // 幂等：同一学年只成长一次（读档/重复调用不重算）
    if (sw.lastGrowthSeason === endedSeason) return;
    sw.growthVersion = 1;
    const prev = playerStrengthOf();
    const fresh = computePlayerStrength();
    state.playerStrength = Math.round((prev * 0.6 + fresh * 0.4) * 10) / 10;
    sw.list.forEach(x => {
      let oldStrength = x.strength;
      const base = RIVAL_STYLE_BASE[x.style] ?? 0.40;
      const aceBonus = Math.max(-0.30, Math.min(0.60, (x.ace.power - 60) * 0.015));
      const env = RIVAL_ENV_BASE;
      const noise = Math.round((stableRoll(state.seed, endedSeason, x.id, 'strength') * 2 - 1) * 0.35 * 10) / 10;
      let rawDelta = round1(base + aceBonus + env + noise);
      rawDelta = Math.max(-0.20, Math.min(2.50, rawDelta));
      x.strength = Math.max(5, Math.min(100, round1(oldStrength + rawDelta)));
      const delta = round1(x.strength - oldStrength);
      const oldAce = { name: x.ace.name, power: x.ace.power };
      const order = ['初三', '高一', '高二', '高三'];
      let gi = order.indexOf(x.ace.grade) + 1;
      let aceDelta = 0, aceChanged = null;
      if (gi >= order.length) {
        // 高三毕业：新王牌实力由公开范围 + 稳定随机决定
        const newPower = Math.max(45, Math.min(99, Math.round(x.strength * 0.8 + stableRoll(state.seed, endedSeason, x.id, 'newace') * 10)));
        const oldName = x.ace.name;
        const built = makeAce(newPower);
        built.power = newPower;
        x.ace = built;
        aceDelta = newPower - oldAce.power;
        aceChanged = { from: oldAce, to: { name: x.ace.name, power: newPower } };
        pushLog(`[[b:${x.name}]] ${oldName} 毕业了，${x.ace.name} 接班。`);
      } else {
        x.ace.grade = order[gi];
        const roll = stableRoll(state.seed, endedSeason, x.id, 'ace');
        const aceGain = Math.max(0, Math.min(4, Math.round(1 + 0.03 * (x.strength - 60) + (-1 + roll * 3))));
        x.ace.power = Math.min(99, oldAce.power + aceGain);
        aceDelta = x.ace.power - oldAce.power;
      }
      const growth = {
        season: endedSeason, week: state.week,
        base: round1(base), aceBonus: round1(aceBonus), env: round1(env), noise: round1(noise),
        delta, aceDelta, aceChanged, acePower: x.ace.power,
        note: '公开公式（无隐藏追赶）'
      };
      x.lastGrowth = growth;
      x.growthLog = Array.isArray(x.growthLog) ? x.growthLog : [];
      x.growthLog.push(growth);
      if (x.growthLog.length > 12) x.growthLog.shift();
    });
    sw.lastGrowthSeason = endedSeason;
    sw.rivalId = pickRival(sw);
    sw.history = sw.history || [];
    sw.history.push({ week: state.week, player: state.playerStrength, list: sw.list.map(x => ({ id: x.id, name: x.name, strength: x.strength, delta: x.lastGrowth ? x.lastGrowth.delta : null, acePower: x.ace.power })) });
    if (sw.history.length > 12) sw.history.shift();
    const rival = sw.list.find(x => x.id === sw.rivalId);
    pushLog(`[[b:省内形势]]：你的实力 [[b:${Math.round(state.playerStrength)}]]${rival ? `，今年最接近的是 [[b:${rival.name}]]（${rival.strength}）。` : '，今年没有实力接近的对手。'}`);
    const shown = sw.list.filter(x => Math.abs(x.strength - state.playerStrength) <= RIVAL_PUBLIC_BAND);
    if (shown.length) pushLog(`[[b:省内实力榜]]：${shown.map(x => `${x.name} ${round1(x.strength - x.lastGrowth.delta)}→${x.strength}（${x.lastGrowth.delta >= 0 ? '+' : ''}${x.lastGrowth.delta}）`).join(' · ')}`);
    save();
  }

  /** 王牌当年分数：公开公式；用于省赛/决赛具名或匿名虚拟对手 */
  function aceScore(power, maxScore) {
    const cap = maxScore || EXAM_MAX;
    const k = cap / EXAM_MAX;
    return Math.max(0, Math.min(cap, Math.round((205 + (power - 60) * 1.52 + rnd(-8, 8)) * k)));
  }

  /** 所有对手王牌（按实力降序）；是否具名由 publicPeers + 是否进省队决定，不在这里偷偷过滤。 */
  function contestAces(maxScore) {
    ensureSchools();
    return state.schools.list.slice()
      .sort((a, b) => b.ace.power - a.ace.power || a.id.localeCompare(b.id))
      .map(x => ({ schoolId: x.id, name: x.ace.name, school: x.name, power: x.ace.power, score: aceScore(x.ace.power, maxScore) }));
  }

  /** 本月拨款报价（纯预测：只读当前状态，不发钱、不记日志、不改 lastFundingMonth） */
  function monthlyFundingQuote() {
    ensureSchools();
    const ratingId = eduRating().id;
    const pools = [{ name: '县局', pool: FUNDING.pools.county }];
    if (ratingId >= 3) pools.push({ name: '市局', pool: FUNDING.pools.city });
    if (ratingId >= 4) pools.push({ name: '省厅', pool: FUNDING.pools.province });
    const me = playerStrengthOf();
    const list = state.schools.list;
    const sumAll = list.reduce((n, x) => n + Math.pow(x.strength, FUNDING.exp), Math.pow(me, FUNDING.exp));
    let total = 0;
    const parts = pools.map(p => {
      const share = FUNDING.basic / (list.length + 1) + (1 - FUNDING.basic) * Math.pow(me, FUNDING.exp) / Math.max(0.01, sumAll);
      const grant = Math.round(p.pool / 12 * share);
      total += grant;
      return { name: p.name, grant, share: Math.round(share * 1000) / 10 };
    });
    const last = (state.funding && state.funding.last) || 0;
    if (last > 0) {
      total = Math.max(Math.round(last * FUNDING.floor), total);
      total = Math.min(Math.round(last * FUNDING.cap), total);
    }
    return { total, parts };
  }

  /** 每月拨款：多级池叠加，按实力份额分配（只在 advanceWeek 里调用一次） */
  function payMonthlyFunding() {
    const q = monthlyFundingQuote();
    state.money += q.total;
    state.funding = { last: q.total, parts: q.parts };
    pushLog(`[[b:教育局拨款]]：本月到账 [[b:¥${q.total}]]（${q.parts.map(p => `${p.name} ¥${p.grant}`).join(' + ')}）。`);
    return q.total;
  }

  /* ====================== 奖金发放：40% 即发 + 60% 按月分期 ====================== */
  function bonusPending() {
    return (state.bonusQueue || []).reduce((n, it) => n + Math.max(0, it.remaining || 0), 0);
  }
  /** 下个月预计到账的分期金额（约数；末期含尾差；已提前兑现的部分不计） */
  function bonusMonthly() {
    return (state.bonusQueue || []).reduce((n, it) => {
      if (it.left <= 0) return n;
      const due = (it.per || 0) + (it.left === 1 ? (it.remainder || 0) : 0);
      return n + Math.min(Math.max(0, it.remaining || 0), due);
    }, 0);
  }
  /** 本回合（每月第1回合）应发的奖金分期合计（纯预测；用于经费暂停/预检，不发放） */
  function bonusDueThisWeek() {
    if (!calFirstTurnOfMonth(state, state.week)) return 0;
    let n = 0;
    (state.bonusQueue || []).forEach(it => {
      if (it.left <= 0 || state.week < (it.startWeek || 0) || it.lastPaidWeek === state.week) return;
      const due = (it.per || 0) + (it.left === 1 ? (it.remainder || 0) : 0);
      n += Math.min(Math.max(0, it.remaining || 0), due);
    });
    return n;
  }
  /**
   * 出现赤字时，按到期先后从待发奖金里提前兑现补齐（只减 remaining；未来月份仍按 per 发，发完为止）。
   * 返回 { taken, detail }；taken 为实际取出的金额。
   */
  function coverShortfallWithBonus(need) {
    let left = Math.max(0, Math.ceil((need || 0) - 1e-9));
    const taken = [];
    const queue = (state.bonusQueue || []).slice().sort((a, b) => (a.startWeek || 0) - (b.startWeek || 0));
    for (const it of queue) {
      if (left <= 0) break;
      const rem = Math.max(0, it.remaining || 0);
      if (rem <= 0) continue;
      const take = Math.min(rem, left);
      it.remaining = rem - take;
      left -= take;
      taken.push(`${it.label} ¥${take.toLocaleString('zh-CN')}`);
    }
    state.bonusQueue = (state.bonusQueue || []).filter(it => it.left > 0 && it.remaining > 0);
    return { taken: Math.max(0, Math.ceil((need || 0) - 1e-9) - left), detail: taken.join(' + ') };
  }
  function bonusPlan(total) {
    const t = Math.max(0, Math.round(total || 0));
    const immediate = Math.min(t, Math.round(t * BONUS_PAYOUT.immediateRatio));
    const pool = t - immediate;
    const months = Math.max(1, BONUS_PAYOUT.months | 0);
    const per = Math.floor(pool / months);
    const remainder = pool - per * months;
    return { total: t, immediate, pool, months, per, remainder };
  }
  /**
   * 发放一笔成绩奖金：40% 立即到账，60% 进入 bonusQueue，从下个月初起每月 1 期，共 12 期。
   * meta 可带 source/contest/student 等，仅作记录。
   */
  function payBonus(total, label, meta) {
    const plan = bonusPlan(total);
    if (plan.total <= 0) return plan;
    state.money += plan.immediate;
    if (plan.pool > 0) {
      state.bonusQueue = state.bonusQueue || [];
      const startWeek = calNextMonthFirstTurn(state, state.week);   // 下个月第1回合（月初）
      state.bonusQueue.push(Object.assign({
        id: 'bonus-' + state.week + '-' + (state.bonusQueue.length + 1),
        label: label || '奖金',
        total: plan.total, immediate: plan.immediate,
        pool: plan.pool, per: plan.per, remainder: plan.remainder,
        left: plan.months, remaining: plan.pool, startWeek
      }, meta || {}));
    }
    return plan;
  }
  /** 月初（每月第1回合）结算分期：每笔奖金每月发 1 期，末期补尾差 */
  function payBonusInstallments() {
    if (!state.bonusQueue || !state.bonusQueue.length) return 0;
    if (!calFirstTurnOfMonth(state, state.week)) return 0;   // 只在每月第1回合发放
    let total = 0; const paid = [];
    state.bonusQueue.forEach(it => {
      if (it.left <= 0 || state.week < (it.startWeek || 0)) return;
      if (it.lastPaidWeek === state.week) return;   // 同一月（同一第1回合）只发一次，防重复调用
      it.lastPaidWeek = state.week;
      const last = it.left === 1;
      const due = (it.per || 0) + (last ? (it.remainder || 0) : 0);
      const amt = Math.min(Math.max(0, it.remaining || 0), due);
      it.left -= 1;
      if (amt > 0) { it.remaining -= amt; total += amt; paid.push(`${it.label} ¥${amt.toLocaleString('zh-CN')}`); }
    });
    state.bonusQueue = state.bonusQueue.filter(it => it.left > 0 && it.remaining > 0);
    if (total > 0) {
      state.money += total;
      pushLog(`[[b:奖金分期]]：本月到账 [[good:+¥${total.toLocaleString('zh-CN')}]]（${paid.join(' + ')}）；待发奖金剩余 ¥${bonusPending().toLocaleString('zh-CN')}。`);
    }
    return total;
  }

  function schoolCondition() {
    const facilities = facLevel('bank') + facLevel('room') + facLevel('dorm');
    const coaches = (state.coachList || []).length;
    const schoolClass = Math.max(0, (state.schoolClass || 1) - 1);
    return { facilities, coaches, schoolClass, total: facilities + coaches + schoolClass };
  }

  /** 当前“下一级”的办学条件目标（按目标评级固定；已最高评级返回 0） */
  function conditionTarget() {
    const req = upgradeRequirements();
    if (req.max) return 0;
    return (req.target && req.target.condition) || 0;
  }

  /**
   * 升级申请条件（评级 +1 所需实力 / 检查项）——全部按【目标评级】取，和当前学年无关。
   * target.provFirst = 当前评级期间累计省一（state.ratingProvFirst，跨学年累计，升级成功后清零）；
   * target.condition = 办学条件（设施 + 外校教练 + 竞赛班建制），当前快照；
   * 财务检查固定为“本学年 0 周赤字”（年制红线，不随级别累计）。
   */
  function upgradeRequirements() {
    const cur = typeof state.schoolRating === 'number' ? state.schoolRating : 2;
    const next = Math.min(EDU.ratings.length - 1, cur + 1);
    const progress = Math.max(0, state.ratingProvFirst || 0);
    if (next === cur) return { max: true, next, rating: eduRating(), strengthNeed: 0, target: null, cur: EDU.ratings[cur], progress };
    const strengthNeed = EDU.upgradeStrength[next] || 0;
    const t = EDU.upgradeTargets[next] || { provFirst: 0, condition: 0 };
    return { max: false, next, rating: EDU.ratings[next], strengthNeed, target: t, cur: EDU.ratings[cur], progress };
  }

  /** 主动申请办学评估：通过则评级 +1，失败进入冷却；检查项与进度按评级，不按学年 */
  function applyForUpgrade() {
    const req = upgradeRequirements();
    if (req.max) { setMsg('已经是最高评级了。', 'bad'); uiRender(); return false; }
    if (state.week < (state.upgradeCd || 0)) { setMsg(`评估冷却中，还需 ${state.upgradeCd - state.week} 周。`, 'bad'); uiRender(); return false; }
    if (playerStrengthOf() < req.strengthNeed) { setMsg(`实力不足：需要 ${req.strengthNeed}，当前 ${Math.round(playerStrengthOf())}。`, 'bad'); uiRender(); return false; }
    const sn = seasonOf(state.week);
    const t = req.target;
    const ye = state.yearEval || { provFirst: 0, deficits: 0 };
    const cond = schoolCondition();
    const progress = Math.max(0, state.ratingProvFirst || 0);
    const contestExempt = t.provFirst <= 0;
    const checks = [
      { id: 'contest', label: '竞赛（省一）', value: progress, target: t.provFirst, ok: progress >= t.provFirst, exempt: contestExempt, detail: contestExempt ? '本目标不要求省一' : '当前评级期间累计（升级后重新累计）' },
      { id: 'condition', label: '办学条件', value: cond.total, target: t.condition, ok: cond.total >= t.condition, detail: `设施 ${cond.facilities} · 教练 ${cond.coaches} · 建制 ${cond.schoolClass}` },
      { id: 'finance', label: '财务', value: ye.deficits || 0, target: 0, ok: (ye.deficits || 0) === 0, detail: '本学年赤字周数须为 0' }
    ];
    const passed = checks.every(c => c.ok);
    const curName = req.cur ? req.cur.name : eduRating().name;
    const ev = {
      season: sn, mode: 'upgrade', checks,
      result: passed ? 'excellent' : 'fail',
      rating: passed ? req.rating.name : curName,
      fromName: curName,
      nextName: req.rating.name,
      strength: Math.round(playerStrengthOf()), strengthNeed: req.strengthNeed,
      reward: 0, grant: 0, condition: cond
    };
    if (passed) {
      state.schoolRating = req.next;
      state.upgradeCd = 0;
      state.ratingProvFirst = 0;   // 省一进度只属于当前评级；升上去后从 0 重新累计下一级
      state.reputation += 5;
      state.lastEval = ev;
      state.evalPopup = ev;
      pushLog(`[[b:办学评估]]：通过！学校评级升为 [[b:${req.rating.name}]]（${curName} → ${req.rating.name}）。省一进度已清零，下一级重新累计。`);
      buildSchoolsAfterUpgrade();
    } else {
      state.upgradeCd = state.week + 12;
      state.lastEval = ev;
      state.evalPopup = ev;
      pushLog(`[[b:办学评估]]：未通过（省一 ${progress}/${t.provFirst}（当前评级期间累计），办学条件 ${cond.total}/${t.condition}${(ye.deficits || 0) ? `，本学年赤字 ${ye.deficits} 周` : ''}）。半年后可再申请；省一进度保留。`);
    }
    save();
    uiRender();
    return passed;
  }

  /** 升格后重建同区间学校 */
  function buildSchoolsAfterUpgrade() {
    state.schools = buildSchools(schoolLevelOf(), playerStrengthOf());
    save();
  }

  function scoutQuota(i) {
    return scoutStep(i);   // 每年可招人数 = 档位；档位没有上限
  }

  function calcScoutPayment(t) {
    const moneyCost = t.stepCost;
    const repCost = t.stepRep;
    let payMoney = moneyCost;
    let payRep = repCost;
    let repOffset = 0;
    let moneyOffset = 0;
    const repCap = Math.floor(moneyCost * OFFSET_MAX_RATIO / REP_TO_MONEY);
    const moneyCap = Math.floor(repCost * OFFSET_MAX_RATIO);

    // 钱不够：用关系点抵
    if (payMoney > state.money) {
      const short = payMoney - state.money;
      const byRep = Math.min(Math.ceil(short / REP_TO_MONEY), repCap, state.reputation);
      if (byRep > 0) {
        repOffset = byRep;
        payMoney -= byRep * REP_TO_MONEY;
        payRep += byRep;
      }
    }
    // 关系点不够：用钱抵
    if (payRep > state.reputation) {
      const short = payRep - state.reputation;
      const byMoney = Math.min(short, moneyCap);
      if (byMoney > 0) {
        moneyOffset = byMoney;
        payRep -= byMoney;
        payMoney += byMoney * MONEY_TO_REP;
      }
    }
    return {
      money: Math.max(0, payMoney),
      rep: Math.max(0, payRep),
      repOffset,
      moneyOffset,
      ok: state.money >= Math.max(0, payMoney) && state.reputation >= Math.max(0, payRep)
    };
  }

  function upgradeScout(i) {
    if (!scoutUnlocked(i)) {
      setMsg(`无法提高${SOURCE_TIERS[i].name}级额度：${scoutLockReason(i)}。`, 'bad');
      uiRender();
      return;
    }
    const t = SOURCE_TIERS[i];
    if (t.fameReq && state.fame < t.fameReq) {
      setMsg(`名声不足：${t.name}级需要 ${t.fameReq} 点名声（当前 ${state.fame}）。`, 'bad');
      uiRender();
      return;
    }
    const pay = calcScoutPayment(t);
    if (!pay.ok) {
      setMsg(`资源不足：需要 ¥${pay.money}${pay.rep ? ` + ${pay.rep} 关系点` : ''}（当前 ¥${state.money}、关系点 ${state.reputation}）。`, 'bad');
      uiRender();
      return;
    }
    state.money -= pay.money;
    state.reputation -= pay.rep;
    state.scout[i] = scoutStep(i) + 1;
    const offsetText = [
      pay.repOffset ? `${pay.repOffset} 点关系点抵 ¥${pay.repOffset * REP_TO_MONEY}` : '',
      pay.moneyOffset ? `¥${pay.moneyOffset * MONEY_TO_REP} 抵 ${pay.moneyOffset} 点关系点` : ''
    ].filter(Boolean).join('，');
    pushLog(`[[b:行政楼]]：${t.name}级招生额度提升到 [[b:${state.scout[i]} 档]]（花费 ¥${pay.money}${pay.rep ? `、关系点 ${pay.rep}` : ''}${offsetText ? `；${offsetText}` : ''}）。`);
    setMsg('', '');
    save();
    uiRender();
  }

  function rndAptIn(range) {
    return Math.round((range[0] + Math.random() * (range[1] - range[0])) * 100) / 100;
  }

  function startXPForTier(t) {
    const xp = {};
    MODULES.forEach(m => { xp[m] = t.xp[0] + Math.floor(Math.random() * (t.xp[1] - t.xp[0] + 1)); });
    return xp;
  }

  function makeCurve(weights) {
    const w = weights || CURVES;
    let r = Math.random();
    for (const [k, v] of Object.entries(w)) {
      if (r < v) return k;
      r -= v;
    }
    return 'normal';
  }

  /** 当前周数的曲线倍率（按学生个人入学周算，不是全局周） */
  function curveFactor(stu, week) {
    const joinW = (stu && stu.joinWeek) || 1;
    const monthsSince = calMonthOrdinal(state, week) - calMonthOrdinal(state, joinW);
    const early = monthsSince < CURVE_SPLIT_MONTHS;
    if (stu.curve === 'early') return early ? 1.25 : 0.9;
    if (stu.curve === 'late') return early ? 0.85 : 1.25;
    return 1;
  }

  /** 潜力上限：每个模块能练到的最高等级；保证至少有一个模块到 A 以上 */
  /** 进阶模块的潜力/学习能力继承自最相关的基础科目（不额外消耗随机数） */
  const EXTRA_POTENTIAL_SOURCE = { '理论力学': '力学', '统计力学': '热学', '电动力学': '电磁学', '量子力学': '近代物理' };

  function pickCeilTier(list) {
    let r = Math.random(), pick = 'B';
    for (const [tier, w] of (list || CEIL_WEIGHTS)) {
      if (r < w) { pick = tier; break; }
      r -= w;
    }
    return pick;
  }

  function makeCeil(weights) {
    const list = weights || CEIL_WEIGHTS;
    const ceil = {};
    MODULES.forEach(m => {
      ceil[m] = pickCeilTier(list);
    });
    if (!MODULES.some(m => ceil[m] === 'A' || ceil[m] === 'S')) {
      ceil[MODULES[Math.floor(Math.random() * MODULES.length)]] = 'A';
    }
    return ceil;
  }

  /**
   * 潜力上限的平滑收益系数：
   * - 距离上限越近，学习收益按六次方平滑递减（后半段放缓，不是到点突然打折）；
   * - 到达/超过上限后仍有 1% 的象征性慢速增长，不能靠溢出硬刷；
   * - 重点培养期间该科临时解除上限（昂贵的破格路线）。
   */
  function ceilFactor(stu, mod) {
    if (stu.train && stu.train.left > 0 && stu.train.mod === mod) return 1;   // 重点培养：该科上限临时视为 S
    const cap = stu.ceil && stu.ceil[mod];
    if (!cap) return 1;
    const idx = TIERS.indexOf(cap);
    if (idx < 0) return 1;
    const capXp = TIER_XP[idx];
    const soft = CEIL_SOFT + coachSoftBonus(stu);
    if (capXp <= 0) return soft;
    const xp = Math.max(0, Math.min(MAX_XP, stu.xp && stu.xp[mod] || 0));
    if (xp >= capXp) return idx === TIERS.length - 1 ? POST_S_CEIL_FACTOR : soft;
    // 到上限前就平滑减速：r=0 时 1.0，r=1 时 soft（与触顶后的系数连续衔接）
    const r = Math.max(0, Math.min(1, xp / capXp));
    return 1 - (1 - soft) * r * r * r * r * r * r;
  }

  function newStudent(id, name, xp, stress, neutral, tier) {
    const t = tier || sourceTier();
    const apt = {};
    MODULES.forEach(m => { apt[m] = neutral ? 1 : rndAptIn(t.apt); });
    const ceil = {};
    MODULES.forEach(m => { ceil[m] = neutral ? 'S' : null; });
    if (!neutral) Object.assign(ceil, makeCeil(t.ceil));
    let curve = neutral ? 'normal' : makeCurve(t.curves);
    const disposition = neutral ? 1 : Math.round((0.2 + Math.random() * 1.8) * 100) / 100;

    if (!neutral && SOURCE_TIERS.indexOf(t) >= 1) {
      // 市及以上：晚成型必须至少一个 S；每人至少一项突出，避免废牌
      if (curve === 'late' && !MODULES.some(m => ceil[m] === 'S')) {
        ceil[MODULES[Math.floor(Math.random() * MODULES.length)]] = 'S';
      }
      const hasStrength = MODULES.some(m => ceil[m] === 'S') || MODULES.some(m => apt[m] >= 1.25);
      if (!hasStrength) {
        const best = MODULES.slice().sort((x, y) => apt[y] - apt[x])[0];
        ceil[best] = 'S';
      }
    }

    if (!neutral) {
      const tmp = { ceil, xp };
      applySelectionFloor(tmp, t);
      Object.assign(ceil, tmp.ceil);
      Object.assign(xp, tmp.xp);
    }

    const talents = [];
    if (!neutral) {
      const pos = TALENT_IDS.filter(id => TALENTS[id].good);
      const neg = TALENT_IDS.filter(id => !TALENTS[id].good);
      const take = arr => arr.splice(Math.floor(Math.random() * arr.length), 1)[0];
      talents.push(take(pos), take(neg));           // 至少一正一负
      if (Math.random() < 0.5) {                    // 一半概率再来一条
        const rest = TALENT_IDS.filter(id => !talents.includes(id));
        talents.push(take(rest));
      }
    }
    // v8：熟练 / 记忆 / 风格
    const prof = {}, drillCount = {}, peakXP = {}, lowProfWeeks = {}, weeksSinceDrill = {}, styleProf = {};
    MODULES.forEach(m => {
      const lv = tierIndex(xp[m] || 0);
      prof[m] = neutral ? 50 : Math.max(0, Math.min(100, PROF_INIT_BASE + lv * PROF_INIT_PER_TIER + Math.round(Math.random() * 10 - 5)));
      drillCount[m] = neutral ? 0 : Math.floor(Math.random() * 3);
      peakXP[m] = xp[m] || 0;
      lowProfWeeks[m] = 0;
      weeksSinceDrill[m] = 0;
    });
    STYLE_DEFS.forEach(st => {
      styleProf[st.id] = neutral ? STYLE_INIT : Math.max(0, Math.min(100, STYLE_INIT + Math.round(Math.random() * 10 - 5)));
    });
    EXTRA_MODULES.forEach(e => {
      if (typeof xp[e.id] !== 'number') xp[e.id] = 0;
      prof[e.id] = 0; drillCount[e.id] = 0; peakXP[e.id] = 0; lowProfWeeks[e.id] = 0; weeksSinceDrill[e.id] = 0;
      // v11.9：进阶模块也有自己的潜力上限/学习能力（继承相关基础科目；此前缺失导致 UI 误显示 S / 标准）
      const src = EXTRA_POTENTIAL_SOURCE[e.id] || MODULES[0];
      if (typeof apt[e.id] !== 'number') apt[e.id] = typeof apt[src] === 'number' ? apt[src] : (neutral ? 1 : 1);
      if (!ceil[e.id]) ceil[e.id] = ceil[src] || (neutral ? 'S' : 'A');
    });
    if (typeof xp[EXPERIMENT.module] !== 'number') xp[EXPERIMENT.module] = 0;
    prof[EXPERIMENT.module] = 0; drillCount[EXPERIMENT.module] = 0; peakXP[EXPERIMENT.module] = 0;
    lowProfWeeks[EXPERIMENT.module] = 0; weeksSinceDrill[EXPERIMENT.module] = 0;

    const stu = {
      id, name, xp,
      apt,
      ceil,
      curve,
      disposition,
      prof,
      drillCount,
      peakXP,
      lowProfWeeks,
      weeksSinceDrill,
      styleProf,
      weekPractice: {},
      weekStylePractice: {},
      academicLog: [],
      train: null,
      trainCount: {},
      scout: 0,
      measure: {},
      timeObs: 0,
      assessWeek: -999,
      academicMul: 1,
      academicWeeks: 0,
      talents,
      dil: neutral ? 1 : rndAptIn(t.apt),
      stress: stress,
      leave: 0,
      bond: 50,
      academicReady: 50,
      sick: false,
      weekActs: 0,
      joinSeason: 1,
      joinWeek: 1,
      contestLog: [],
      mockCount: 0,
      sickCount: 0,
      groupId: 'g1'
    };
    seedMeasure(stu);
    return stu;
  }

  /** 招生/入学时视为「考过一次」：每个模块都有一条初始观测 */
  function seedMeasure(stu) {
    stu.measure = stu.measure || {};
    // 入学/招生的那周就是这条观测的日期（开局时 state 还没建好，退回第 1 周）
    const wk = (state && typeof state.week === 'number') ? state.week : 1;
    MODULES.forEach(m => {
      const tier = TIERS[tierIndex(stu.xp[m] || 0)];
      const rate = TIER_MEAN[tier] || 0.5;
      stu.measure[m] = { obs: [{ w: wk, k: MEASURE.examGain, daily: false }], est: rate, peak: rate, bad: 0 };
    });
  }


  function seasonRange(season) {
    return { from: calSeasonStartWeek(state, season), to: calSeasonEndWeek(state, season) };
  }
  /**
   * 统一的比赛奖项计数（唯一口径）：
   * 省赛一等 = 省一、二等 = 省二，省队名单 = qualifiedIds；决赛金牌/银牌/铜牌 = awards，集训队 = teamIds。
   * 之前各处直接读 awards['省队']/['集训队'] 取不到，导致统计恒为 0。
   */
  function contestAwardCounts(rec) {
    const a = (rec && rec.awards) || {};
    const n = k => (Array.isArray(a[k]) ? a[k].length : 0);
    return {
      省一: n('一等'), 省二: n('二等'),
      省队: rec && Array.isArray(rec.qualifiedIds) ? rec.qualifiedIds.length : 0,
      金牌: n('金牌'), 银牌: n('银牌'), 铜牌: n('铜牌'),
      集训队: rec && Array.isArray(rec.teamIds) ? rec.teamIds.length : 0
    };
  }
  function recordYearReport(season) {
    const sn = Number(season) || seasonOf(state.week);
    state.yearly = state.yearly || [];
    if (state.yearly.some(r => r.season === sn)) return false;
    const range = seasonRange(sn);
    const hist = (state.contestHistory || []).filter(h => seasonOf(h.week) === sn);
    const awards = { 省一: 0, 省二: 0, 省队: 0, 金牌: 0, 银牌: 0, 铜牌: 0, 集训队: 0 };
    hist.forEach(h => {
      const c = contestAwardCounts(h);
      Object.keys(awards).forEach(k => { awards[k] += c[k] || 0; });
    });
    const students = state.students || [];
    const allS = students.filter(s => MODULES.every(m => tierIndex(s.xp[m]) >= 4)).length;
    const newRecruits = students.filter(s => (s.joinWeek || 0) >= range.from && (s.joinWeek || 0) <= range.to).length;
    const avgPoints = students.length ? Math.round(students.reduce((n, s) => n + studentPoints(s), 0) / students.length) : 0;
    const avgStress = students.length ? Math.round(students.reduce((n, s) => n + (s.stress || 0), 0) / students.length) : 0;
    const academic = [];
    students.forEach(s => (s.academicLog || []).forEach(l => { if (l.week >= range.from && l.week <= range.to) academic.push(l.score); }));
    const academicAvg = academic.length ? Math.round(academic.reduce((n, v) => n + v, 0) / academic.length) : null;
    const start = state.yearStart || { money: 5000, reputation: 0, fame: 0, retired: 0 };
    const best = students.slice().sort((a, b) => studentPoints(b) - studentPoints(a))[0] || null;
    const report = {
      season: sn,
      awards: {
        省一: awards['省一'] || 0, 省二: awards['省二'] || 0, 省队: awards['省队'] || 0,
        金牌: awards['金牌'] || 0, 银牌: awards['银牌'] || 0, 铜牌: awards['铜牌'] || 0,
        集训队: awards['集训队'] || 0
      },
      students: students.length,
      newRecruits,
      retired: Math.max(0, (state.retired || 0) - (start.retired || 0)),
      allS,
      avgPoints,
      avgStress,
      moneyStart: start.money || 0,
      moneyEnd: state.money || 0,
      reputationEnd: state.reputation || 0,
      fameEnd: state.fame || 0,
      academicAvg,
      contractor: currentContractor() ? currentContractor().name : '无',
      bestStudent: best ? { name: best.name, grade: gradeLabel(best), points: studentPoints(best) } : null,
      edu: state.lastEval ? { result: state.lastEval.result, trust: state.lastEval.trustAfter, rating: state.lastEval.rating } : null
    };
    const a = report.awards;
    report.summary = `省一 ${a.省一} · 省队 ${a.省队} · 集训队 ${a.集训队} · 全 S ${allS} 人 · 期末经费 ¥${Math.round(report.moneyEnd / 1000)}k`;
    state.yearly.push(report);
    if (state.yearly.length > 20) state.yearly = state.yearly.slice(-20);
    state.yearStart = { money: state.money || 0, reputation: state.reputation || 0, fame: state.fame || 0, retired: state.retired || 0 };
    uiState.lastReportSeason = sn;
    pushLog(`[[b:第 ${sn} 学年小结]]：${report.summary}。校史馆已记录。`);
    return true;
  }
  function artById(id) { return (window.STUDENT_ART || {})[id] || null; }
  function queueArtOnce(id) {
    const art = artById(id);
    if (!art) return false;
    state.artSeen = state.artSeen || {};
    if (state.artSeen[id]) return false;
    state.artSeen[id] = true;
    state.artQueue = state.artQueue || [];
    state.artQueue.push(id);
    state.artQueue.sort((a, b) => (artById(b).priority || 0) - (artById(a).priority || 0));
    return true;
  }
  function closeArt() {
    if (!state.artQueue || !state.artQueue.length) return false;
    state.artQueue.shift();
    save();
    uiRender();
    return true;
  }
  function eventById(id) {
    return (window.STUDENT_EVENTS || []).find(e => e.id === id) || null;
  }
  function eventTargets(pending) {
    if (!pending) return [];
    if (pending.sid2) return [pending.sid, pending.sid2].map(id => state.students.find(s => s.id === id)).filter(Boolean);
    if (pending.targetType === 'team') return state.students.slice();
    const s = state.students.find(x => x.id === pending.sid);
    return s ? [s] : [];
  }
  function eventStaminaGroups(targets) {
    const ids = [...new Set((targets || []).map(s => s.groupId).filter(Boolean))];
    const groups = state.groups.filter(g => ids.includes(g.id));
    return groups.length ? groups : [currentGroup()];
  }
  function eventSkillLevel(skill) { return coachSkill(skill); }
  /** 事件里的经费花销：管理技能每级 -5%（最多 -25%）；供结算、锁定检查与 UI 展示共用 */
  function eventMoneyCost(base) {
    if (!base) return 0;
    const mul = Math.max(0.5, 1 - 0.05 * coachSkill('manage'));
    return Math.round(base * mul);
  }
  function eventChoiceLock(choice) {
    if (choice.require) {
      const sk = choice.require.skill;
      if (eventSkillLevel(sk) < (choice.require.level || 0)) return `需要${COACH_SKILLS[sk].name} ${choice.require.level}`;
    }
    const cost = choice.cost || {};
    const em = eventMoneyCost(cost.money || 0);
    if (em && state.money < em) return `还差 ¥${(em - state.money).toLocaleString('zh-CN')}`;
    if (cost.reputation && state.reputation < cost.reputation) return `关系点还差 ${cost.reputation - state.reputation}`;
    return '';
  }
  function eventApplyEffects(targets, effects) {
    if (!effects) return;
    targets.forEach(s => {
      if (!s) return;
      if (effects.stress) coachAddStress(s, effects.stress);
      if (effects.disposition) coachAddDisposition(s, effects.disposition);
      if (effects.xpRandom) {
        const m = MODULES[Math.floor(Math.random() * MODULES.length)];
        s.xp[m] = clampXP(s.xp[m] + Math.round(effects.xpRandom * ceilFactor(s, m)));
      }
      if (effects.xpWeak) {
        const m = MODULES.slice().sort((a, b) => s.xp[a] - s.xp[b])[0];
        s.xp[m] = clampXP(s.xp[m] + Math.round(effects.xpWeak * ceilFactor(s, m)));
      }
      if (effects.leave) s.leave = Math.max(s.leave || 0, effects.leave);
      if (effects.bond) s.bond = Math.max(0, Math.min(100, (s.bond || 50) + effects.bond));
    });
    if (effects.teamStress) state.students.forEach(s => coachAddStress(s, effects.teamStress));
    if (effects.reputation) state.reputation = Math.max(0, state.reputation + effects.reputation);
    if (effects.money) state.money = Math.max(0, state.money + effects.money);
    if (effects.coachXp) gainCoachXp(effects.coachXp, '学生事件');
  }
  function resolveEvent(choiceId) {
    const ev = state.events && state.events.pending;
    if (!ev) return false;
    const def = eventById(ev.id);
    if (!def) return false;
    const choice = (def.choices || []).find(c => c.id === choiceId);
    if (!choice) return false;
    const lock = eventChoiceLock(choice);
    if (lock) { setMsg(`无法选择：${lock}。`, 'bad'); uiRender(); return false; }
    const targets = eventTargets(ev);
    if (!targets.length) { state.events.pending = null; save(); uiRender(); return false; }
    const cost = choice.cost || {};
    const moneyCost = eventMoneyCost(cost.money || 0);
    if (moneyCost) state.money -= moneyCost;
    if (cost.reputation) state.reputation -= cost.reputation;
    if (cost.stamina) eventStaminaGroups(targets).forEach(g => { if (g.stamina > 0) g.stamina = Math.max(1, g.stamina - cost.stamina); });
    let resultText = choice.desc || '';
    if (choice.chance) {
      const ok = Math.random() < choice.chance.p;
      eventApplyEffects(targets, ok ? choice.chance.ok : choice.chance.fail);
      resultText += ok ? '（成功）' : '（失败）';
    } else {
      eventApplyEffects(targets, choice.effects);
    }
    gainCoachXp(5, '学生事件');
    const names = targets.map(s => s.name).join('、');
    state.events.history = state.events.history || [];
    state.events.history.push({ week: state.week, id: ev.id, title: def.title, choice: choice.label, names });
    if (state.events.history.length > 60) state.events.history = state.events.history.slice(-60);
    state.events.lastEventWeek = state.week;
    state.events.lastByStudent = state.events.lastByStudent || {};
    targets.forEach(s => { state.events.lastByStudent[s.id] = state.week; });
    // 每个事件单独冷却（events.js 的 cooldown：家里出事 10、生日 24、其余 8）
    state.events.lastByStudentEvent = state.events.lastByStudentEvent || {};
    targets.forEach(s => {
      state.events.lastByStudentEvent[s.id] = state.events.lastByStudentEvent[s.id] || {};
      state.events.lastByStudentEvent[s.id][ev.id] = state.week;
    });
    state.events.lastById = state.events.lastById || {};
    state.events.lastById[ev.id] = state.week;
    state.events.pending = null;
    pushLog(`[[b:学生事件]]：${def.title}（${names}）→ ${choice.label}。${resultText}`);
    save();
    uiRender();
    return true;
  }
  function maybeTriggerEvent() {
    if (!state.eventsEnabled || state.ended) return;
    if (state.events && state.events.pending) return;
    if (state.recruitPending) return;
    if (state.week <= 4) return;
    if (state.events && state.week - (state.events.lastEventWeek || -99) < EVENT_MIN_GAP) return;
    if (Math.random() >= EVENT_CHANCE) return;
    const events = window.STUDENT_EVENTS || [];
    const candidates = [];
    events.forEach(def => {
      if (def.onceSeason) {
        if (state.events.lastBirthdaySeason === seasonOf(state.week)) return;
      }
      state.students.forEach(s => {
        if (s.sick) return;
        if (state.events.lastByStudent && state.week - (state.events.lastByStudent[s.id] || -99) < EVENT_STUDENT_CD) return;
        const perCd = def.cooldown || EVENT_STUDENT_CD;
        const evCd = (state.events.lastByStudentEvent && state.events.lastByStudentEvent[s.id]) || {};
        if (state.week - (evCd[def.id] || -99) < perCd) return;
        if (def.when && !def.when(s, state)) return;
        let sid2 = null;
        if (def.target === 'pair') {
          const other = state.students
            .filter(x => x.id !== s.id && !x.sick && (x.stress || 0) > 50)
            .sort((a, b) => (b.stress || 0) - (a.stress || 0))[0];
          if (!other) return;
          sid2 = other.id;
          if (state.events.lastByStudent && state.week - (state.events.lastByStudent[sid2] || -99) < EVENT_STUDENT_CD) return;
          const evCd2 = (state.events.lastByStudentEvent && state.events.lastByStudentEvent[sid2]) || {};
          if (state.week - (evCd2[def.id] || -99) < perCd) return;
        }
        candidates.push({ def, sid: s.id, sid2, weight: (def.weight || 1) });
      });
    });
    if (!candidates.length) return;
    // 8A：同类事件在衰减窗口内出现越多，权重越低（保留个人冷却与总触发率）
    candidates.forEach(c => {
      const last = (state.events.lastById && state.events.lastById[c.def.id]) || -999;
      const recent = state.week - last < EVENT_DECAY_WINDOW;
      if (recent) c.weight = (c.def.weight || 1) * EVENT_TYPE_DECAY;
    });
    const total = candidates.reduce((n, c) => n + (c.weight || 1), 0);
    let r = Math.random() * total;
    let pick = candidates[0];
    for (const c of candidates) { r -= (c.weight || 1); if (r <= 0) { pick = c; break; } }
    const def = pick.def;
    state.events.pending = { id: def.id, sid: pick.sid, sid2: pick.sid2, targetType: def.target, week: state.week };
    if (def.onceSeason) state.events.lastBirthdaySeason = seasonOf(state.week);
    pushLog(`[[b:学生事件]]：${def.title}，等待处理。`);
    save();
  }
  function eventText(pending) {
    const def = eventById(pending.id);
    if (!def) return '';
    const targets = eventTargets(pending);
    return String(def.text || '')
      .replace('{name}', targets[0] ? targets[0].name : '学生')
      .replace('{name2}', targets[1] ? targets[1].name : '队友');
  }

  function hasTalent(stu, id) {
    return Array.isArray(stu.talents) && stu.talents.includes(id);
  }

  function talentById(id) {
    return TALENTS[id] || null;
  }

  function addTalent(stu, id, log) {
    if (!TALENTS[id] || hasTalent(stu, id)) return false;
    if ((stu.talents || []).length >= TALENT_CAP) return false;
    stu.talents = stu.talents || [];
    stu.talents.push(id);
    if (log) pushLog(`[[b:${stu.name}]] 获得了天赋「${TALENTS[id].name}」。`);
    return true;
  }

  function removeTalent(stu, id, log) {
    if (!hasTalent(stu, id)) return false;
    stu.talents = stu.talents.filter(t => t !== id);
    if (log) pushLog(`[[b:${stu.name}]] 摆脱了「${TALENTS[id].name}」。`);
    return true;
  }

  /** 学习 XP 的天赋倍率 */
  function talentStudyMul(stu) {
    let m = 1;
    if (hasTalent(stu, 'genius')) m *= 1.15;
    if (hasTalent(stu, 'night_owl')) m *= 1.05;
    if (hasTalent(stu, 'depression') && stu.stress >= 60) m *= rnd(0.85, 0.95);
    if (hasTalent(stu, 'optimist') && stu.stress <= 60) m *= rnd(1.05, 1.15);
    return m;
  }

  /** 学习压力增幅的天赋倍率 */
  function talentStressMul(stu) {
    let m = 1;
    if (hasTalent(stu, 'night_owl')) m *= 1.25;
    if (hasTalent(stu, 'daiyu')) m *= 1.10;
    if (hasTalent(stu, 'tough') && stu.stress >= 60) m *= rnd(0.85, 0.95);
    return m;
  }

  /** 考试得分倍率（怯场 / 模拟考周的肾上腺素） */
  function talentScoreMul(stu, isMock) {
    let m = 1;
    if (hasTalent(stu, 'stage_fright')) m *= rnd(0.9, 0.95);
    if (isMock && hasTalent(stu, 'adrenaline')) m *= rnd(1.05, 1.15);
    return m;
  }

  function negativeTalents(stu, cats) {
    return (stu.talents || []).filter(id => {
      const t = TALENTS[id];
      return t && !t.good && (!cats || cats.includes(t.cat));
    });
  }

  function positiveTalents() {
    return TALENT_IDS.filter(id => TALENTS[id].good);
  }

  /** 考试收益倍率：sqrt(勤奋 × 学习能力)；综合卷用五科平均 */
  function examMul(stu, mod) {
    const apt = stu.apt || {};
    const ref = mod
      ? (apt[mod] || 1)
      : MODULES.reduce((n, m) => n + (apt[m] || 1), 0) / MODULES.length;
    return Math.sqrt((stu.dil || 1) * ref);
  }

  /** 预览用：天赋倍率取区间中值 */
  function talentStudyMulAvg(stu) {
    let m = 1;
    if (hasTalent(stu, 'genius')) m *= 1.15;
    if (hasTalent(stu, 'night_owl')) m *= 1.05;
    if (hasTalent(stu, 'depression') && stu.stress >= 60) m *= 0.9;
    if (hasTalent(stu, 'optimist') && stu.stress <= 60) m *= 1.1;
    return m;
  }

  /** 学习收益倍率：该模块天赋 × 勤奋 */
  function studentMul(stu, mod) {
    const apt = (stu.apt && stu.apt[mod]) || 1;
    const dil = stu.dil || 1;
    return apt * dil;
  }

  /** 竞赛班建制带来的额外体力：兴趣小组 0 / 竞赛班 +1 / 拔尖班 +2（每组每周） */
  function classStaminaBonus() {
    const c = schoolClassDef(state.schoolClass || 1);
    return Math.max(0, Math.min(2, c.stamina || 0));
  }

  /** 每组的周体力上限：基础 3 + 班制奖励（0/1/2）+ 尖子组（少于 ELITE_GROUP_CAP 时每少 1 人 +1） */
  function groupStaminaMax(g) {
    const grp = g || currentGroup();
    const n = state.students.filter(s => s.groupId === grp.id).length;
    const cls = classStaminaBonus();
    if (n === 0) return MAX_STAMINA + cls;   // 空组不享受尖子组加成，但享受班制奖励
    return MAX_STAMINA + cls + Math.max(0, ELITE_GROUP_CAP - n);
  }

  /** 让 state.stamina 始终指向“当前分组”的体力，历史代码与测试可继续使用 */
  function defaultUIState() {
    return {
      tab: 'coach', adminTab: 'source', helpOpen: false, helpSection: 'quickstart', tutorialStep: 0,
      historyOpen: false, historyYear: null, alumniOpen: false, alumniFilter: 'all', achOpen: false,
      archiveOpen: false, archiveSid: null, contestOpen: false, contestView: null,
      act: 'self', mod: '力学', sid: 's1', groupId: 'g1', diff: 'prelim', campDiff: 'C',
      drillMode: 'combo', drillStyle: 'auto', drillSingleAuto: false, drillStyleAutoModule: false, campType: 'module', campStyle: 'est',
      scheduleOpen: false, scheduleDraft: null, autoSummaryOpen: false, clockSettingsOpen: false, seedModalOpen: false,
      recruitSel: {}, recruitPicks: {}, resultDismissed: null, helpSearch: '', lastReportSeason: null, profileSid: null, trainPick: null, startScreen: false, reformOpen: false, paletteOpen: false,
      selfPaperId: null, selfAuthorId: null, selfScope: 'full', selfModule: '力学', selfStyleFocus: 'balanced', selfDifficulty: 'prelim',
      loadFailed: false
    };
  }

  function normalizeUI(src) {
    const u = Object.assign(defaultUIState(), src && typeof src === 'object' ? src : {});
    if (!['coach', 'academic', 'admin'].includes(u.tab)) u.tab = 'coach';
    if (!['source', 'staff', 'facility', 'partner', 'textbook', 'exam'].includes(u.adminTab)) u.adminTab = 'source';
    if (u.textbookDraft === undefined) u.textbookDraft = null;
    if (typeof u.textbookCreateOpen !== 'boolean') u.textbookCreateOpen = false;
    if (typeof u.textbookStudyOpen !== 'boolean') u.textbookStudyOpen = false;
    if (u.textbookStudyBook === undefined) u.textbookStudyBook = null;
    if (!ACTS[u.act]) u.act = 'self';
    if (!MODULES.includes(u.mod) && !(u.act === 'self' && u.mod === CAMP_ALL_MODULE)) u.mod = '力学';
    if (!DIFFS[u.diff]) u.diff = 'prelim';
    if (!TIERS.includes(u.campDiff)) u.campDiff = 'C';
    if (!DRILL_MODES[u.drillMode]) u.drillMode = 'combo';
    if (u.drillStyle !== 'auto' && !STYLE_DEFS.some(x => x.id === u.drillStyle)) u.drillStyle = 'auto';
    if (typeof u.drillSingleAuto !== 'boolean') u.drillSingleAuto = false;
    if (typeof u.drillStyleAutoModule !== 'boolean') u.drillStyleAutoModule = false;
    if (!CAMP_TYPES[u.campType]) u.campType = 'module';
    if (!STYLE_DEFS.some(x => x.id === u.campStyle)) u.campStyle = 'est';
    if (typeof u.scheduleOpen !== 'boolean') u.scheduleOpen = false;
    if (!Array.isArray(u.scheduleDraft)) u.scheduleDraft = null;
    if (typeof u.autoSummaryOpen !== 'boolean') u.autoSummaryOpen = false;
    if (typeof u.clockSettingsOpen !== 'boolean') u.clockSettingsOpen = false;
    if (typeof u.seedModalOpen !== 'boolean') u.seedModalOpen = false;
    if (typeof u.startScreen !== 'boolean') u.startScreen = false;
    if (typeof u.reformOpen !== 'boolean') u.reformOpen = false;
    if (typeof u.paletteOpen !== 'boolean') u.paletteOpen = false;
    if (typeof u.selfPaperId !== 'string' && u.selfPaperId !== null) u.selfPaperId = null;
    if (typeof u.selfAuthorId !== 'string' && u.selfAuthorId !== null) u.selfAuthorId = null;
    if (!['full', 'module'].includes(u.selfScope)) u.selfScope = 'full';
    if (!MODULES.includes(u.selfModule)) u.selfModule = '力学';
    if (u.selfStyleFocus !== 'balanced' && !STYLE_DEFS.some(x => x.id === u.selfStyleFocus)) u.selfStyleFocus = 'balanced';
    if (!DIFFS[u.selfDifficulty]) u.selfDifficulty = 'prelim';
    if (!u.recruitSel || typeof u.recruitSel !== 'object') u.recruitSel = {};
    return u;
  }

  function attachUI(obj) {
    Object.defineProperty(obj, 'ui', {
      configurable: true,
      enumerable: false,
      get() { return uiState; }
    });
    return obj;
  }

  function withStaminaAlias(obj) {
    Object.defineProperty(obj, 'stamina', {
      configurable: true,
      enumerable: false,
      get() {
        const gs = obj.groups || [];
        const g = gs.find(x => x.id === (obj.ui && obj.ui.groupId)) || gs[0];
        return g ? g.stamina : 0;
      },
      set(v) {
        const gs = obj.groups || [];
        const g = gs.find(x => x.id === (obj.ui && obj.ui.groupId)) || gs[0];
        if (g) g.stamina = v;
      }
    });
    return obj;
  }

  /** 开局知识点：每科 30~200 随机 */
  function randomStartXP() {
    const xp = {};
    MODULES.forEach(m => { xp[m] = 30 + Math.floor(Math.random() * 171); });
    return xp;
  }

  function newState(neutral) {
    const nextName = makeNamePool();
    const startXP = () => neutral
      ? Object.fromEntries(MODULES.map(m => [m, 0]))
      : randomStartXP();
    const startCount = 4;   // 开局 4 人（生源削弱）
    const startStudents = [];
    for (let i = 0; i < startCount; i++) {
      startStudents.push(newStudent('s' + (i + 1), nextName(), neutral ? startXP() : startXPForTier(SOURCE_TIERS[0]), 10 + Math.floor(Math.random() * 20), neutral, SOURCE_TIERS[0]));
    }
    // 开局保底：随机一名学生获得 A 上限 + 较好学习能力，避免“全 B 天崩开局”（不再保底 S）
    if (!neutral && startStudents.length) {
      const star = startStudents[Math.floor(Math.random() * startStudents.length)];
      const mod = MODULES[Math.floor(Math.random() * MODULES.length)];
      star.ceil[mod] = 'A';
      star.apt[mod] = Math.max(star.apt[mod], 1.22);
    }

    const gameRng = (typeof window !== 'undefined' && window.GameRng) || null;
    const st = {
      v: SAVE_VERSION,
      seed: gameRng ? gameRng.seed : 0,
      rngState: gameRng ? gameRng.getState() : 0,
      seedLegacy: false,
      week: 1,
      money: 5000,
      campUnlocked: !!neutral,
      reform: { generation: 1, announced: 1 },
      clock: {
        auto: true, suspended: true, speed: CLOCK.defaultSpeed,
        pauseSettings: { ...CLOCK.pauseDefaults },
        lastPause: { key: 'ready', text: '自动推进已就绪：点击开始' },
        lastSummaryWeek: 0
      },
      tutorialDone: false,
      schoolClass: 1,
      runLength: RUN_LENGTH_DEFAULT,
      assistant: false,
      careerSummary: null,
      yearly: [],
      alumni: [],
      yearStart: { money: 5000, reputation: 0, fame: 0, retired: 0 },
      coach: { xp: 0, level: 1, points: 0, earned: 0, skills: { teaching: 0, psych: 0, manage: 0 }, milestones: {}, freeRespec: true, lastRespecWeek: -999 },
      eventsEnabled: typeof navigator !== 'undefined' && typeof window !== 'undefined' && !!window.document,
      events: { pending: null, history: [], lastEventWeek: -99, lastByStudent: {}, lastByStudentEvent: {}, lastById: {}, lastBirthdaySeason: 0 },
      artQueue: [],
      artSeen: {},
      contract: null,
      groups: [{ id: 'g1', name: '1 组', stamina: MAX_STAMINA, schedule: SCHEDULE_DEFAULT.map(x => ({ ...x })), scheduleSig: '' }],
      attention: ATTENTION.start,
      attentionCap: ATTENTION.cap,
      affinityPractice: {},
      coaches: 0,
      source: 0,
      scout: SOURCE_TIERS.map(t => t.startStep || 0),
      recruitPending: false,
      coachList: [],
      method: { learn: 0, select: 0 },
      students: startStudents,
      log: [
        { w: 1, text: '新学期开始（第 1 年 7 月），本周有 [[b:3 点体力]]可用。' },
        { w: 1, text: `入学 ${MOCK_GRACE} 回合（2 个月）后开始模拟考（前 4 次为预赛难度）；达标线随生源提高（当前 ${MOCK_LINES[0]}）。` },
        { w: 1, text: '教育局生均补贴：前 72 回合每周 ¥40/人（封顶 ¥300），到期自动结束。' }
      ],
      lastExam: null,
      weekExams: [],
      nextExamId: 1,
      contests: {},
      facilities: { bank: 0, room: 0, dorm: 0, lab: 0 },
      tempDown: {},   // 临时降级记录：{ bank:[2], room:[], lab:[2] } → 恢复这些等级按 50% 恢复价
      bonusQueue: [], // 待发奖金：成绩奖金 40% 即发，60% 分 12 个月发放（每月 1 期）
      bonusAutoCover: true,   // 出现赤字时自动提前兑现待发奖金补齐（可在 ⚙ 设置关闭）
      retire: null,
      retired: 0,
      nextSid: 6,
      capacity: GROUP_CAP_BASE,
      reputation: 0,
      fame: 0,
      fameLog: [],
      lastContest: null,
      lastAcademic: null,
      contestHistory: [],
      weekPlan: [],
      presets: [{ name: 'A', actions: [] }, { name: 'B', actions: [] }, { name: 'C', actions: [] }],
      degraded: {},
      ended: null,
      schoolRating: 2,
      upgradeCd: 0,
      ratingLow: false,
      wasBroke: false,
      yearEval: { provFirst: 0, deficits: 0 },
      ratingProvFirst: 0,   // 当前评级期间累计省一（申报升级用；学年切换不清零，升级成功后清零）
      deficitWarn: null,   // 黄牌整改：上一学年赤字达 8 周后记录；下一学年再达 8 周才撤并
      stats: { provFirst: 0, team: 0, natGold: 0, camp: 0 },
      ratingLow: false,
      wasBroke: false,
      routeNudgeWeek: 4,
      flavorSeed: 0,
      lastFlavorWeek: -99,
      lastEval: null,
      evalPopup: null,
      mock: { taken: 0, passed: 0, excellent: 0 },
      mockRank: {},
      standing: null,
      standingHistory: [],
      inviteDone: 0,
      recruitPool: {},
      schools: null,
      schoolEvent: null,
      lastSchoolEventWeek: -99,
      schoolEventCount: 0,
      playerStrength: 48,
      funding: { last: 0, parts: [] },
      lastFundingMonth: 0,
      milestones: {},
      milestoneQueue: [],
      lastInvite: null,
      tierHistory: {},
      trainedThisWeek: {},
      pendingIdea: null,
      ideaCount: {},
      epiphany: {},
      ideaLibrary: [],
      nextIdeaId: 1,
      lastIdea: null,
      // 校本教辅 v9.39
      textbooks: [],
      textbookProject: null,
      textbookAssign: {},
      textbookStudies: [],
      nextTextbookId: 1,
      lastTextbookResult: null,
      // 自命题 v12
      authoredPapers: [],
      examPaperProject: null,
      nextSelfPaperId: 1,
      lastSelfPaperResult: null,
      // 校历 v13 + 决赛冲刺
      calendar: { version: 2, legacyThroughWeek: 0 },
      finalSprint: null,
      heat: {}
    };
    uiState = normalizeUI(null);
    return attachUI(withStaminaAlias(st));
  }

  function clampXP(xp) {
    return Math.max(0, Math.min(MAX_XP, Math.round(xp || 0)));
  }

  function clampStress(v) {
    return Math.max(0, Math.min(STRESS_CAP, Math.round(v)));
  }

  function tierIndex(xp) {
    const v = clampXP(xp);
    let i = 0;
    for (let k = 0; k < TIER_XP.length; k++) if (v >= TIER_XP[k]) i = k;
    return i;
  }

  function tierLabel(xp) {
    return TIERS[tierIndex(xp)];
  }

  function tierProgress(xp) {
    const v = clampXP(xp);
    const i = tierIndex(v);
    if (i >= TIER_XP.length - 1) return Math.max(0, Math.min(1, (v - TIER_XP[i]) / (MAX_XP - TIER_XP[i] || 1)));
    return (v - TIER_XP[i]) / (TIER_XP[i + 1] - TIER_XP[i]);
  }

  function studentPoints(s) {
    return MODULES.reduce((sum, m) => sum + tierIndex(s.xp[m]) + 1, 0);
  }

  function totalPoints(st) {
    return st.students.reduce((sum, s) => sum + studentPoints(s), 0);
  }

  /** 财政补贴：前 SUBSIDY.early.weeks 周按 early 档，之后按 late 档（取代学费） */
  function newbieSubsidy(st) {
    const s = st || state;
    const early = state && state.week <= SUBSIDY.early.weeks;
    const cfg = early ? SUBSIDY.early : SUBSIDY.late;
    const strength = playerStrengthOf();
    const per = cfg.base + strength * cfg.perStrength;
    return Math.min(cfg.cap, Math.round(per * (s.students || []).length));
  }

  function weeklyIncome(st) {
    const base = newbieSubsidy(st);
    const cut = (state.incomeCut && state.incomeCut.pct) || 0;
    return Math.max(0, Math.round(base * (1 - cut)));
  }

  function currentGroup() {
    return state.groups.find(g => g.id === uiState.groupId) || state.groups[0];
  }

  function groupMembers(g) {
    // 决赛冲刺阶段：不传组的“当前行动对象”= 所有决赛入围者（保留各自原组 groupId 以吃原组教练/教材加成）
    if (!g && finalSprintActive()) return finalSprintFinalists();
    const grp = g || currentGroup();
    return state.students.filter(s => s.groupId === grp.id);
  }

  function healthyStudents() {
    return groupMembers().filter(s => !s.sick && !s.leave);
  }

  function findStudent(id) {
    const members = groupMembers();
    return members.find(s => s.id === id) || members[0] || null;
  }

  /** 单项设施在指定等级的周维护费（宿舍无维护；教室设施按人数） */
  function facilityMaintAt(id, lv) {
    if (id === 'bank') return MAINTENANCE.bank[lv || 0] || 0;
    if (id === 'room') return (MAINTENANCE.room[lv || 0] || 0) * state.students.length;
    return 0;
  }
  function labMaintAt(lv) { return LAB_FACILITY.maintenance[lv || 0] || 0; }

  /** 临时降级后恢复某级的价格（原价 50%；关系点向上取整） */
  function restoreQuote(baseMoney, baseRep) {
    return { money: Math.round((baseMoney || 0) * TEMP_RESTORE_RATIO), rep: baseRep ? Math.ceil(baseRep * TEMP_RESTORE_RATIO) : 0 };
  }
  function isTempDown(key, level) {
    return !!(state.tempDown && Array.isArray(state.tempDown[key]) && state.tempDown[key].includes(level));
  }
  function markTempDown(key, level) {
    state.tempDown = state.tempDown || {};
    const arr = Array.isArray(state.tempDown[key]) ? state.tempDown[key] : [];
    if (!arr.includes(level)) arr.push(level);
    state.tempDown[key] = arr.sort((a, b) => a - b);
  }
  function clearTempDown(key, level) {
    if (!state.tempDown || !Array.isArray(state.tempDown[key])) return;
    state.tempDown[key] = state.tempDown[key].filter(x => x !== level);
    if (!state.tempDown[key].length) delete state.tempDown[key];
  }
  /** 设施下一级报价：{ from,to,restore,money,rep,baseMoney,baseRep } */
  function facilityUpgradeQuote(id) {
    const f = FACILITIES[id]; if (!f) return null;
    const lv = state.facilities[id] || 0;
    const next = f.levels[lv + 1]; if (!next) return null;
    const baseRep = repCostOf(id, lv + 1);
    const restore = isTempDown(id, lv + 1);
    const q = restore ? restoreQuote(next.cost, baseRep) : { money: next.cost, rep: baseRep };
    return { id, from: lv, to: lv + 1, restore, money: q.money, rep: q.rep, baseMoney: next.cost, baseRep };
  }
  function facilityRestoreQuote(id, level) {
    const f = FACILITIES[id];
    if (!f || !f.levels[level] || level < 1) return null;
    const baseRep = repCostOf(id, level);
    return Object.assign({ baseMoney: f.levels[level].cost, baseRep }, restoreQuote(f.levels[level].cost, baseRep));
  }
  function labRestoreQuote(level) {
    const d = LAB_FACILITY.levels[level];
    if (!d || level < 1) return null;
    return Object.assign({ baseMoney: d.cost, baseRep: d.rep }, restoreQuote(d.cost, d.rep));
  }
  function labUpgradeQuote() {
    const lv = labLevel();
    const next = LAB_FACILITY.levels[lv + 1]; if (!next) return null;
    const restore = isTempDown('lab', lv + 1);
    const q = restore ? restoreQuote(next.cost, next.rep) : { money: next.cost, rep: next.rep };
    return { from: lv, to: lv + 1, restore, money: q.money, rep: q.rep, baseMoney: next.cost, baseRep: next.rep };
  }

  /** 每周固定支出（含助理教练薪资） */
  function facilityMaintenance() {
    const f = state.facilities;
    return facilityMaintAt('bank', f.bank || 0) + facilityMaintAt('room', f.room || 0) + labMaintAt(labLevel());
  }

  function coachSalary() {
    return (state.coachList || []).filter(c => !c.gifted).reduce((n, c) => n + (COACH_SALARY[c.level] || 0), 0);
  }

  function coachSkill(id) {
    return (state.coach && state.coach.skills && state.coach.skills[id]) || 0;
  }
  function schoolClassDef(level) {
    return SCHOOL_CLASSES.find(x => x.level === level) || SCHOOL_CLASSES[0];
  }
  function classLearnMul() { return schoolClassDef(state.schoolClass || 1).learnMul; }
  function classPressureMul() { return schoolClassDef(state.schoolClass || 1).pressureMul; }
  function classRetireMul() { return schoolClassDef(state.schoolClass || 1).retireMul; }
  function academicAddStress(s, delta) {
    const d = delta > 0 ? delta * coachStressMul() * classPressureMul() * academicSensitivity(s) : delta;
    s.stress = clampStress(s.stress + d);
  }
  function academicAddDisposition(s, delta) {
    if (delta > 0) delta *= coachDispositionMul() * classPressureMul() * academicSensitivity(s);
    s.disposition = Math.max(0.2, Math.min(2, (s.disposition || 1) + delta));
  }
  function upgradeSchoolClass() {
    const cur = state.schoolClass || 1;
    const next = SCHOOL_CLASSES.find(x => x.level === cur + 1);
    if (!next || !next.cost) return false;
    const c = next.cost;
    if (state.money < c.money || state.reputation < c.reputation || state.fame < (c.fame || 0)) return false;
    state.money -= c.money;
    state.reputation -= c.reputation;
    state.schoolClass = next.level;
    pushLog(`[[b:学校支持升级]]：${next.name}成立（一次性投入 ¥${c.money.toLocaleString('zh-CN')} + ${c.reputation} 关系点）。`);
    save();
    uiRender();
    return true;
  }
  function coachLevelForXp(xp) {
    let lv = 1;
    for (let i = 1; i < COACH_LEVEL_XP.length; i++) if (xp >= COACH_LEVEL_XP[i]) lv = i + 1;
    return lv;
  }
  function gainCoachXp(n, reason) {
    if (!state.coach || !n || n <= 0) return;
    const old = state.coach.level || 1;
    state.coach.xp = (state.coach.xp || 0) + n;
    const now = coachLevelForXp(state.coach.xp);
    if (now > old) {
      state.coach.level = now;
      const add = now - old;
      state.coach.earned = (state.coach.earned || 0) + add;
      state.coach.points = (state.coach.points || 0) + add;
      pushLog(`[[b:教练升级]]：Lv.${now}${state.coach.earned ? `，获得 ${add} 点技能点` : ''}${reason ? `（${reason}）` : ''}。`);
    }
  }
  function coachMilestone(key, reason) {
    if (!state.coach) return;
    state.coach.milestones = state.coach.milestones || {};
    if (state.coach.milestones[key]) return;
    state.coach.milestones[key] = true;
    state.coach.earned = (state.coach.earned || 0) + 1;
    state.coach.points = (state.coach.points || 0) + 1;
    pushLog(`[[b:教练里程碑]]：${reason}，获得 1 点技能点。`);
  }
  function coachTeachingMul() {
    const p = coachSkill('teaching');
    return 1 + 0.03 * p + (p >= COACH_SKILL_MAX ? 0.05 : 0);
  }
  function coachStressMul() { return Math.max(0, 1 - 0.05 * coachSkill('psych')); }
  function coachDispositionMul() { return Math.max(0, 1 - 0.05 * coachSkill('psych')); }
  function coachManageCostMul() { return Math.max(0, 1 - 0.02 * coachSkill('manage')); }
  function coachManageMaintMul() { return Math.max(0, 1 - 0.04 * coachSkill('manage')); }
  function coachAddStress(s, delta) {
    const d = delta > 0 ? delta * coachStressMul() : delta;
    s.stress = clampStress(s.stress + d);
  }
  function coachAddDisposition(s, delta) {
    if (delta > 0) delta *= coachDispositionMul();
    s.disposition = Math.max(0.2, Math.min(2, (s.disposition || 1) + delta));
  }
  function allocateCoachSkill(id) {
    if (!COACH_SKILLS[id]) return false;
    if (!state.coach || state.coach.points <= 0) return false;
    if (coachSkill(id) >= COACH_SKILL_MAX) return false;
    state.coach.points -= 1;
    state.coach.skills[id] = coachSkill(id) + 1;
    pushLog(`[[b:教练技能]]：${COACH_SKILLS[id].name} 提升到 ${state.coach.skills[id]} 级。`);
    save();
    uiRender();
    return true;
  }
  function respecCoach() {
    if (!state.coach || state.coach.level < 2) return false;
    const c = state.coach;
    const free = !!c.freeRespec;
    const cd = COACH_RESPEC.cd - (state.week - (c.lastRespecWeek || -999));
    if (!free && cd > 0) return false;
    if (!free) {
      if (state.money < COACH_RESPEC.money || state.reputation < COACH_RESPEC.rep) return false;
      state.money -= COACH_RESPEC.money;
      state.reputation -= COACH_RESPEC.rep;
    }
    c.skills = { teaching: 0, psych: 0, manage: 0 };
    c.points = c.earned || 0;
    c.freeRespec = false;
    c.lastRespecWeek = state.week;
    pushLog(`[[b:教练重新规划]]：返还全部技能点${free ? '（首次免费）' : `（¥${COACH_RESPEC.money} + ${COACH_RESPEC.rep} 关系点）`}。`);
    save();
    uiRender();
    return true;
  }

  function weeklyCost() {
    return WEEKLY_COST_PER_STUDENT * state.students.length * coachManageCostMul()
      + (ASSIST_SALARIES[state.groups.length - 1] || 0)
      + coachSalary()
      + facilityMaintenance() * coachManageMaintMul();
  }

  /* ============================== 随机 ============================== */

  function rnd(min, max) {
    return min + Math.random() * (max - min);
  }

  /** 以 base 为中心浮动 ±spread 后取整 */
  function rollAround(base, spread) {
    return Math.round(base * (1 + rnd(-spread, spread)));
  }

  function rollStress(base, spread) {
    const delta = Math.round(base + rnd(-spread, spread));
    if (delta === 0) return base > 0 ? 1 : -1;
    return delta;
  }

  /* ============================== 外培难度 ============================== */

  /** 实际难度在标称难度上下浮动一档（六成按标称） */
  function rollCampActual(nominal) {
    const idx = Math.max(0, TIERS.indexOf(nominal));
    const r = Math.random();
    const delta = r < 0.15 ? -1 : (r > 0.85 ? 1 : 0);
    return TIERS[Math.max(0, Math.min(TIERS.length - 1, idx + delta))];
  }

  /** 预览用：按当前选择估算某个学生一次学习的总 XP（不含暴击） */
  function estimateStudyGain(a, stu, mod) {
    const allMod = mod === CAMP_ALL_MODULE;
    const mods = allMod ? MODULES : [mod];
    const talentMulCache = talentStudyMulAvg(stu);
    const nominal = a.campDiff ? TIERS.indexOf(uiState.campDiff) : 0;
    // 预览只能用「教练观测到的档位」，不能读真实 XP 档位
    const dispTier = (m) => {
      const t = measureDisplay(stu, m).tier;
      return t === '?' ? 'D' : t;
    };
    const dispXp = (m) => TIER_XP[Math.max(0, TIERS.indexOf(dispTier(m)))];
    // 用「估计档位对应的 XP」做替代，避免 curve/上限等其它因子读真实 XP 泄露
    const surrogate = Object.assign({}, stu, { xp: Object.assign({}, stu.xp) });
    MODULES.forEach(m => { surrogate.xp[m] = dispXp(m); });
    let total = 0;
    mods.forEach(m => {
      const tl = dispTier(m);
      let base = studyBase(a, stu, m, tl);
      if (a.campDiff) {
        const gap = nominal - TIERS.indexOf(tl);
        base *= (CAMP_GAP_MULT[String(gap)] || 0.15);
        base *= contractorCampMul(uiState.campDiff);
        if (allMod) base *= CAMP_ALL_SHARE;
      } else if (allMod) {
        base *= SELF_ALL_SHARE;
      }
      total += Math.round(base * studentMul(stu, m) * talentMulCache * ceilFactor(surrogate, m) * curveFactor(surrogate, state.week) * (1 + coachBonus(stu)) * (a.campDiff ? 1 : contractorDailyMul(tl)) * learnMul() * academicMul(stu));
    });
    if (stu.stress >= STRESS_HIGH) total = Math.round(total * 0.8);
    return total;
  }

  /* ============================== 考试引擎 ============================== */

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /**
   * 生成一份理论综合卷：5~8 道大题，每题总分是 5 的倍数，合计严格 320；
   * 每道大题 2~4 个小问，小问分步给分（小问分值也是 5 的倍数）。
   * 综合卷在实验解锁后另加 2 道实验大题 ×40=80（同样 5 的倍数），总分 400；
   * 模块考/市预赛通过 {noExperiment:true} 保持纯理论 320。
   */
  function makePaper(modulePool, diffId, opts) {
    const diff = DIFFS[diffId] || DIFFS.prelim;
    const stage = diff.id;
    const o = opts || {};
    const rg0 = reformInfo();
    const gen = rg0.gen;
    const useGen = o.preview ? rg0.trainGen : gen;   // 模拟/综合考预告期代入下一代内容
    const expOn = !o.noExperiment && (o.preview ? experimentUnlocked() : experimentAvailable());
    const pool = (modulePool && modulePool.length ? modulePool : MODULES);
    const weightStage = stage === 'final' ? 'nation' : stage;
    const stageWeights = MODULE_WEIGHTS[weightStage] || MODULE_WEIGHTS.prelim;
    const styleWeights = STYLE_WEIGHTS[weightStage] || STYLE_WEIGHTS.prelim;
    const styles = (o.preview ? STYLE_DEFS.filter(st => (st.gen || 1) <= rg0.trainGen) : examStyles()).filter(st => styleWeights[st.id]);
    const pickModule = () => {
      const list = pool.filter(m => {
        const extra = EXTRA_MODULES.find(e => e.id === m);
        if (extra) return (stage === 'final' || o.preview) && extra.gen <= useGen;
        if (m === EXPERIMENT.module) return false;
        return true;
      });
      const use = list.length ? list : MODULES;
      let total = 0;
      const ws = use.map(m => { const w = (stageWeights[m] || 0.05) * contentAgeMul(moduleGen(m)); total += w; return w; });
      let r = Math.random() * total;
      for (let i = 0; i < use.length; i++) { r -= ws[i]; if (r <= 0) return use[i]; }
      return use[use.length - 1];
    };
    const pickStyle = (module) => {
      // v12 自命题：指定风格重点时，理论题集中练这个风格（只在该风格已解锁/可用时生效）
      const focusStyle = (o.styleFocus && o.styleFocus !== 'balanced') ? styles.find(st => st.id === o.styleFocus) : null;
      if (focusStyle) return focusStyle.id;
      const pool = styles.filter(st => stage === 'prelim' || affinityOf(st.id, module) >= AFFINITY_EXAM_MIN);
      const use = pool.length ? pool : styles;
      let total = 0;
      const ws = use.map(st => { const w = (styleWeights[st.id] || 0.01) * contentAgeMul(st.gen || 1); total += w; return w; });
      let r = Math.random() * total;
      for (let i = 0; i < use.length; i++) { r -= ws[i]; if (r <= 0) return use[i].id; }
      return use[use.length - 1].id;
    };
    // 把 totalUnits 个 5 分单位分给 count 个小问/题目：正整数、随机、合计严格守恒
    const splitUnits = (totalUnits, count) => {
      const arr = new Array(count).fill(Math.floor(totalUnits / count));
      let rem = totalUnits - arr[0] * count;
      for (let i = 0; rem > 0; i = (i + 1) % count, rem--) arr[i]++;
      return arr;
    };

    const theoryCount = 5 + Math.floor(Math.random() * 4);       // 5~8 道大题
    const problemUnits = splitUnits(THEORY_MAX / 5, theoryCount); // 共 64 个 5 分单位
    const qs = [];
    let theorySubNo = 0;
    problemUnits.forEach((units, pi) => {
      const totalPoints = units * 5;
      const partCount = 2 + Math.floor(Math.random() * 3);       // 2~4 小问
      const partUnits = splitUnits(units, partCount).sort((a, b) => a - b);
      const mainModule = pickModule();
      partUnits.forEach((pu, si) => {
        const module = (si > 0 && pool.length > 1 && Math.random() < 0.38) ? pickModule() : mainModule;
        qs.push({
          no: `${pi + 1}(${si + 1})`, parentNo: pi + 1, subNo: si + 1,
          section: 'theory', module, style: pickStyle(module),
          points: pu * 5, problemPoints: totalPoints, tier: null
        });
        theorySubNo++;
      });
    });
    // v11：正式比赛按模块代际分组均衡（gen4只B、gen3只B/A、gen1/gen2 B/A/S）；非正式卷继承同一难度上限
    if (o.contest) {
      const groups = new Map();
      qs.forEach((q, idx) => {
        if (q.section !== 'theory') return;
        const pool = paperTierPoolForModule(q.module, diffId);
        const key = pool.join(',');
        if (!groups.has(key)) groups.set(key, { pool, idxs: [] });
        groups.get(key).idxs.push(idx);
      });
      groups.forEach(({ pool, idxs }) => {
        const tierPool = [];
        for (let i = 0; i < idxs.length; i++) tierPool.push(pool[i % pool.length]);
        shuffle(tierPool);
        idxs.forEach((qi, k) => { qs[qi].tier = tierPool[k]; });
      });
    } else {
      qs.forEach(q => {
        if (q.section === 'experiment') { q.tier = diff.tiers[Math.floor(Math.random() * diff.tiers.length)]; return; }
        const pool = paperTierPoolForModule(q.module, diffId);
        q.tier = pool[Math.floor(Math.random() * pool.length)];
      });
    }
    if (expOn) {
      // 实验考试：2 道大题 ×40 分（2 小问；小问分值 5 的倍数），合计 80；无风格
      for (let ei = 0; ei < 2; ei++) {
        const parentNo = theoryCount + ei + 1;
        const partUnits = splitUnits(EXPERIMENT.points / 5 / 2, 2).sort((a, b) => a - b);
        partUnits.forEach((pu, si) => {
          qs.push({
            no: `${parentNo}(${si + 1})`, parentNo, subNo: si + 1,
            section: 'experiment', module: EXPERIMENT.module, style: null,
            points: pu * 5, problemPoints: EXPERIMENT.points / 2,
            tier: diff.tiers[Math.floor(Math.random() * diff.tiers.length)], special: 'experiment'
          });
        });
      }
    }
    return qs;
  }
  function scoreQuestion(stu, q, marks) {
    if (hasTalent(stu, 'mental_math') && Math.random() < BLANK_CHANCE) {
      if (marks && Array.isArray(marks.blanks)) marks.blanks.push(q.no);
      return 0;
    }
    const rate = questionRate(stu, q, true);
    return Math.min(q.points, Math.max(0, Math.round(q.points * rate)));
  }

  /** 用同一张卷子给一个学生打分（marks 只记录真实触发，不改变计分与随机数顺序） */
  function scorePaper(stu, paper, isMock) {
    const marks = { blanks: [], stageFright: 1, adrenaline: 1 };
    const maxScore = paperMax(paper);
    const questions = paper.map(q => ({
      ...q,
      score: scoreQuestion(stu, q, marks)
    }));
    let total = questions.reduce((n, q) => n + q.score, 0);
    // 与 talentScoreMul 相同的随机数顺序：先怯场，再（模拟考）肾上腺素
    let mul = 1;
    if (hasTalent(stu, 'stage_fright')) { marks.stageFright = rnd(0.9, 0.95); mul *= marks.stageFright; }
    if (isMock && hasTalent(stu, 'adrenaline')) { marks.adrenaline = rnd(1.05, 1.15); mul *= marks.adrenaline; }
    total = Math.max(0, Math.min(maxScore, Math.round(total * mul)));
    const partMods = [...new Set(questions.map(q => q.module))];
    const parts = partMods.map(m => {
      const qs = questions.filter(q => q.module === m);
      return {
        module: m,
        points: qs.reduce((n, q) => n + q.points, 0),
        score: qs.reduce((n, q) => n + q.score, 0)
      };
    }).filter(p => p.points > 0);
    const theoryScore = Math.max(0, Math.min(THEORY_MAX, Math.round(questions.filter(q => q.section !== 'experiment').reduce((n, q) => n + q.score, 0) * mul)));
    const experimentScore = paperHasExperiment(paper)
      ? Math.max(0, Math.min(EXPERIMENT_MAX, Math.round(questions.filter(q => q.section === 'experiment').reduce((n, q) => n + q.score, 0) * mul)))
      : 0;

    return { total, max: maxScore, theoryScore, experimentScore, questions, parts, marks };
  }

  function withTags(stu, questions) {
    return questions.map(q => {
      const rate = questionRate(stu, q, false);
      const exp = Math.round(q.points * rate);
      const swing = Math.max(2, Math.round(q.points * 0.08));
      const tag = q.score >= exp + swing ? 'up' : (q.score <= exp - swing ? 'down' : '');
      return { ...q, exp, tag };
    });
  }

  function expectedScoreFor(stu, modulePool, diffId, maxScore) {
    const diff = DIFFS[diffId] || DIFFS.prelim;
    const max = maxScore || EXAM_MAX;
    const penalty = diff.tiers.reduce((n, t) => n + DIFF_PENALTY[t], 0) / diff.tiers.length;
    const styles = unlockedStyles();
    const styleMul = styles.reduce((n, st) => n + styleMulFor(stu, st.id), 0) / (styles.length || 1);
    const km = modulePool.reduce((n, m) => n + knowledgeRate(stu, m), 0) / (modulePool.length || 1);
    const pm = modulePool.reduce((n, m) => n + profOf(stu, m) / 100, 0) / (modulePool.length || 1);
    const rate = km * (0.85 + 0.30 * pm) - penalty - (typeof EXAM_DIFFICULTY_ADD === 'number' ? EXAM_DIFFICULTY_ADD : 0);
    return Math.max(0, Math.min(max, Math.round(rate * styleMul * max)));
  }

  /** 学生五科的平均等级，用于综合考试预览 */
  function avgTierLabel(stu) {
    const idx = MODULES.reduce((n, m) => n + tierIndex(stu.xp[m]), 0) / MODULES.length;
    return TIERS[Math.max(0, Math.min(TIERS.length - 1, Math.round(idx)))];
  }

  /* ============================== v12 自命题系统 ============================== */

  function selfSettingLevel(xp) {
    const xs = SELF_EXAM.thresholds;
    let lv = 1;
    for (let i = 0; i < xs.length; i++) if ((Number(xp) || 0) >= xs[i]) lv = i + 1;
    return lv;
  }
  function ensureSelfCoachSetting(c) {
    if (!c) return null;
    if (!c.setting || typeof c.setting !== 'object') c.setting = {};
    c.setting.xp = Math.max(0, Number(c.setting.xp) || 0);
    c.setting.level = selfSettingLevel(c.setting.xp);
    c.setting.papers = Math.max(0, Math.round(Number(c.setting.papers) || 0));
    c.setting.uses = Math.max(0, Math.round(Number(c.setting.uses) || 0));
    return c.setting;
  }
  function externalCoaches() {
    return (state.coachList || []).filter(Boolean);
  }
  function selfExamUnlocked() {
    return !!(currentContractor() && externalCoaches().length > 0);
  }
  function selfSettingTitle(level) {
    const l = Math.max(1, Math.min(SELF_EXAM.lvTitles.length, Number(level) || 1));
    return SELF_EXAM.lvTitles[l - 1];
  }
  function selfSettingNextXp(level) {
    const n = SELF_EXAM.thresholds[level];
    return typeof n === 'number' ? n : null;
  }
  function selfHeadCoachMul() {
    const lv = state.coach ? (state.coach.level || 1) : 1;
    return 1 + coachSkill('teaching') * SELF_EXAM.headTeachMul + Math.max(0, lv - 1) * SELF_EXAM.headLevelMul;
  }
  function selfSchoolMul() {
    const ct = currentContractor();
    const rating = eduRating() ? eduRating().id : 2;
    const cLv = ct ? ct.level : 2;
    return 1 + Math.max(0, rating - 2) * SELF_EXAM.schoolRatingMul + Math.max(0, cLv - 2) * SELF_EXAM.contractorMul;
  }
  function selfSupportMul() { return selfHeadCoachMul() * selfSchoolMul(); }
  function selfCoachGrowthMul(coach) {
    const i = Math.max(0, Math.min(SELF_EXAM.coachGrowthMul.length - 1, ((coach && coach.level) || 1) - 1));
    return SELF_EXAM.coachGrowthMul[i];
  }
  function selfPromoMul(coach) {
    const i = Math.max(0, Math.min(SELF_EXAM.promoMul.length - 1, ((coach && coach.level) || 1) - 1));
    return SELF_EXAM.promoMul[i];
  }
  function selfQualityMul(q) {
    const qq = Number.isFinite(Number(q)) ? Number(q) : SELF_EXAM.externalQuality;
    return Math.max(SELF_EXAM.qualityMulMin, Math.min(SELF_EXAM.qualityMulMax, 1 + (qq - SELF_EXAM.externalQuality) / SELF_EXAM.qualityDivisor));
  }
  function selfUseFactor(uses) {
    const i = Math.max(0, Math.min(SELF_EXAM.useFactor.length - 1, Math.floor(Number(uses) || 0)));
    return SELF_EXAM.useFactor[i];
  }
  function selfXpProgress(xp) {
    const level = selfSettingLevel(xp);
    if (level >= SELF_EXAM.thresholds.length) return 0;
    const lo = SELF_EXAM.thresholds[level - 1];
    const hi = SELF_EXAM.thresholds[level];
    return Math.max(0, Math.min(1, ((Number(xp) || 0) - lo) / (hi - lo)));
  }
  /** 按当前状态计算某位外校教练在指定难度下的自命题质量（rndOffset = -4..4） */
  function selfQualityForRaw(coach, difficulty, rndOffset) {
    const c = ensureSelfCoachSetting(coach);
    if (!c) return 0;
    const diffId = DIFFS[difficulty] ? difficulty : 'prelim';
    const st = c.level;
    const raw = SELF_EXAM.rawBase
      + (st - 1) * SELF_EXAM.rawLevelMul
      + selfXpProgress(c.xp) * SELF_EXAM.rawProgressMul
      + Math.max(0, ((coach.level || 1) - 1)) * SELF_EXAM.rawCoachLevelMul
      + (SELF_EXAM.difficultyBonus[diffId] || 0)
      + (Number(rndOffset) || 0);
    const base = Math.max(20, Math.min(SELF_EXAM.rawCaps[st - 1], Math.round(raw)));
    let q = Math.round(base * selfPromoMul(coach) * selfHeadCoachMul() * selfSchoolMul());
    q = Math.max(20, Math.min(SELF_EXAM.maxQuality, q));
    if (c.xp < SELF_EXAM.noviceXp) q = Math.min(q, SELF_EXAM.noviceCap);
    return q;
  }
  function selfCoachQualityRange(coach, difficulty) {
    ensureSelfCoachSetting(coach);
    return {
      lo: selfQualityForRaw(coach, difficulty, -SELF_EXAM.rawRandom),
      hi: selfQualityForRaw(coach, difficulty, SELF_EXAM.rawRandom)
    };
  }
  /** 自命题可用教练：做题当前设置并返回列表 */
  function selfCoaches() {
    return externalCoaches().map(c => { ensureSelfCoachSetting(c); return c; });
  }
  function selfPaperPool(scope, module) {
    if (scope === 'module') return MODULES.includes(module) ? [module] : [MODULES[0]];
    const rg = reformInfo();
    return MODULES.concat(EXTRA_MODULES.filter(e => e.gen <= rg.trainGen).map(e => e.id));
  }
  function selfPaperScopeText(scope, module) {
    return scope === 'module' ? `${module}单科` : '综合（五科）';
  }
  function selfPaperTitle(coach, scope, module, difficulty, edition) {
    const dn = (DIFFS[difficulty] || DIFFS.prelim).name;
    const scopeTxt = scope === 'module' ? module : '综合';
    const no = edition ? ` · 第${edition}套` : '';
    return `${coach ? coach.name : '外校教练'}·${scopeTxt}自命题（${dn}）${no}`;
  }
  function selectedSelfPaper() {
    const list = state.authoredPapers || [];
    if (uiState.selfPaperId) {
      const found = list.find(p => p && p.id === uiState.selfPaperId);
      if (found) return found;
    }
    return list.length ? list[list.length - 1] : null;
  }
  function selfPaperProjectInfo(p) {
    if (!p) return null;
    const coach = externalCoaches().find(c => c.id === p.authorCoachId) || null;
    const st = coach ? ensureSelfCoachSetting(coach) : null;
    const range = coach ? selfCoachQualityRange(coach, p.difficulty) : null;
    return { ...p, coach, setting: st, range, paused: !!p.paused, pauseReason: p.pauseReason || '' };
  }
  function selfPaperProjectActive() {
    return !!state.examPaperProject;
  }
  function startSelfPaperProject(opts) {
    if (!selfExamUnlocked()) {
      const msg = '命题室尚未解锁：需要签约机构和至少1名外校教练。';
      setMsg(msg, 'bad');
      return { ok: false, msg };
    }
    if (state.examPaperProject) {
      const msg = '已有一个自命题项目在进行中，先等它完成。';
      setMsg(msg, 'bad');
      return { ok: false, msg };
    }
    const o = opts || {};
    const coach = externalCoaches().find(c => c.id === o.authorCoachId);
    if (!coach) {
      const msg = '请选择一名在岗外校教练作为作者。';
      setMsg(msg, 'bad');
      return { ok: false, msg };
    }
    ensureSelfCoachSetting(coach);
    const scope = o.scope === 'module' ? 'module' : 'full';
    const module = scope === 'module' ? (MODULES.includes(o.module) ? o.module : null) : null;
    if (scope === 'module' && !module) {
      const msg = '请选择单科卷的学科。';
      setMsg(msg, 'bad');
      return { ok: false, msg };
    }
    const difficulty = DIFFS[o.difficulty] ? o.difficulty : 'prelim';
    const needLevel = SELF_EXAM.diffLevel[difficulty] || 1;
    if (coach.setting.level < needLevel) {
      const msg = `${coach.name} 的命题等级不足：${DIFFS[difficulty].name}卷需要命题 Lv.${needLevel}（当前 Lv.${coach.setting.level} ${selfSettingTitle(coach.setting.level)}）。`;
      setMsg(msg, 'bad');
      return { ok: false, msg };
    }
    let styleFocus = o.styleFocus && o.styleFocus !== 'balanced' ? o.styleFocus : 'balanced';
    if (styleFocus !== 'balanced' && !unlockedStyles().some(x => x.id === styleFocus)) styleFocus = 'balanced';
    const proj = {
      id: 'spp' + (state.nextSelfPaperId || 1),
      authorCoachId: coach.id,
      authorName: coach.name,
      scope, module, styleFocus, difficulty,
      startedWeek: state.week,
      leftWeeks: SELF_EXAM.weeks,
      paused: false, pauseReason: ''
    };
    state.examPaperProject = proj;
    pushLog(`[[b:命题室]]：${coach.name} 开始编写「${selfPaperScopeText(scope, module)} · ${DIFFS[difficulty].name}」自命题卷（3回合，免费）。`);
    setMsg(`已开始命题：${coach.name} · ${selfPaperScopeText(scope, module)} · ${DIFFS[difficulty].name}卷（3回合）。`, 'ok');
    save();
    uiRender();
    return { ok: true, project: proj };
  }
  function finishSelfPaperProject(proj, coach) {
    ensureSelfCoachSetting(coach);
    const edition = (coach.setting.papers || 0) + 1;
    const rndOffset = rnd(-SELF_EXAM.rawRandom, SELF_EXAM.rawRandom);
    const quality = selfQualityForRaw(coach, proj.difficulty, rndOffset);
    const paper = makePaper(selfPaperPool(proj.scope, proj.module), proj.difficulty, {
      noExperiment: true, preview: true, styleFocus: proj.styleFocus
    });
    const item = {
      id: 'sp' + (state.nextSelfPaperId || 1),
      title: selfPaperTitle(coach, proj.scope, proj.module, proj.difficulty, edition),
      authorCoachId: coach.id,
      authorName: coach.name,
      scope: proj.scope,
      module: proj.scope === 'module' ? proj.module : null,
      styleFocus: proj.styleFocus,
      difficulty: proj.difficulty,
      paper,
      quality,
      uses: 0,
      levelAtCreate: coach.setting.level,
      coachLevelAtCreate: coach.level || 1,
      createdWeek: state.week,
      createdWeekLabel: weekInfo(state.week).label
    };
    state.nextSelfPaperId = (state.nextSelfPaperId || 1) + 1;
    state.authoredPapers = state.authoredPapers || [];
    state.authoredPapers.push(item);
    coach.setting.papers = (coach.setting.papers || 0) + 1;
    state.examPaperProject = null;
    state.lastSelfPaperResult = { id: item.id, title: item.title, quality: item.quality, authorName: item.authorName, week: state.week };
    if (!uiState.selfPaperId) uiState.selfPaperId = item.id;
    pushLog(`[[b:命题室]]：${coach.name} 的自命题卷《${item.title}》完成，命题质量 [[b:${quality}]]／100${quality < SELF_EXAM.externalQuality ? '（仍低于外购卷基准60）' : ''}。`);
    setMsg(`自命题卷完成：《${item.title}》质量 ${quality}／100，可在行动面板「自命题考试」使用。`, 'ok');
    return item;
  }
  function tickSelfPaperProject() {
    const proj = state.examPaperProject;
    if (!proj) return;
    const coach = externalCoaches().find(c => c.id === proj.authorCoachId);
    if (!coach) {
      // 作者已离队：项目无法继续，直接取消，避免永久卡住唯一项目槽
      const name = proj.authorName || '作者教练';
      state.examPaperProject = null;
      pushLog(`[[b:命题室]]：${name} 已离队，未完成的命题项目取消。`);
      setMsg(`${name} 已离队，未完成的命题项目取消。`, 'bad');
      return;
    }
    if (!selfExamUnlocked()) {
      proj.paused = true;
      proj.pauseReason = '机构/外校教练条件不满足，项目暂停';
      return;
    }
    proj.paused = false;
    proj.pauseReason = '';
    proj.leftWeeks = Math.max(0, (Number(proj.leftWeeks) || SELF_EXAM.weeks) - 1);
    if (proj.leftWeeks > 0) return;
    ensureSelfCoachSetting(coach);
    finishSelfPaperProject(proj, coach);
  }

  /* ============================== v13 决赛冲刺回合 ============================== */
  const FINAL_SPRINT_ACTS = ['self', 'class', 'drill', 'camp', 'experiment', 'moduleExam', 'fullExam', 'selfExam', 'walk', 'sport', 'meal'];

  function finalSprintActive() {
    return !!(state.finalSprint && state.finalSprint.phase === 'active');
  }
  function finalSprintFinalists() {
    const fs = state.finalSprint;
    if (!fs || !Array.isArray(fs.qualified)) return [];
    const set = new Set(fs.qualified);
    return state.students.filter(s => set.has(s.id));
  }
  function finalSprintHealthy() {
    return finalSprintFinalists().filter(s => !s.sick && !s.leave);
  }
  function finalSprintMaxEnergy() {
    let mx = MAX_STAMINA;
    finalSprintFinalists().forEach(s => {
      const g = state.groups.find(x => x.id === s.groupId);
      if (g) mx = Math.max(mx, groupStaminaMax(g));
    });
    return Math.max(MAX_STAMINA, Math.min(MAX_STAMINA_TOTAL, mx));
  }
  function isLastOctoberTurn(week) {
    const mi = calMonthInfo(state, typeof week === 'number' ? week : state.week);
    return mi.month === 10 && mi.isLastTurn;
  }
  /** 省复赛后按 qualifiedIds 建立/刷新本学年冲刺状态；无入围者则清空 */
  function ensureFinalSprintForSeason(season) {
    const sn = Number(season) || seasonOf(state.week);
    const prov = state.contests[sn + ':prov'];
    const ids = ((prov && prov.qualifiedIds) || []).filter(id => state.students.some(s => s.id === id));
    if (!ids.length) {
      if (state.finalSprint && state.finalSprint.season === sn) state.finalSprint = null;
      return null;
    }
    if (state.finalSprint && state.finalSprint.season === sn) {
      state.finalSprint.qualified = ids;
      return state.finalSprint;
    }
    state.finalSprint = { season: sn, qualified: ids, cardsLeft: 2, phase: 'pending', turn: 1, maxEnergy: MAX_STAMINA, energy: 0, history: [] };
    return state.finalSprint;
  }
  /** 10 月最后一个正常回合结束后开启 2 个冲刺回合（若未开启） */
  function maybeActivateFinalSprint() {
    if (!state.finalSprint && monthNumber(state.week) === 10) ensureFinalSprintForSeason(seasonOf(state.week));
    const fs = state.finalSprint;
    if (!fs || fs.phase !== 'pending' || (fs.cardsLeft || 0) <= 0) return false;
    if (!isLastOctoberTurn(state.week)) return false;
    const healthy = finalSprintHealthy();
    if (!healthy.length) return false;
    fs.phase = 'active';
    fs.turn = 1;
    fs.maxEnergy = finalSprintMaxEnergy();
    fs.energy = fs.maxEnergy;
    pushLog(`[[b:决赛冲刺]]：${healthy.map(s => s.name).join('、')} 进入 10 月额外冲刺回合（每回合冲刺体力 ${fs.maxEnergy}，仅作用于决赛入围者，不消耗原组体力）。`);
    setMsg(`决赛冲刺开始：每回合 ${fs.maxEnergy} 点冲刺体力，共 2 回合；只作用于入围者。`, 'ok');
    return true;
  }
  /** 结束当前冲刺回合：第1回合→第2回合（重置体力）；第2回合→标记完成（由 UI 再进入11月） */
  function finalSprintNextTurn() {
    const fs = state.finalSprint;
    if (!fs || fs.phase !== 'active') return false;
    if (fs.turn < 2) {
      fs.turn += 1;
      fs.cardsLeft = Math.max(0, (fs.cardsLeft || 2) - 1);
      fs.energy = fs.maxEnergy;
      pushLog(`[[b:决赛冲刺]]：进入第 ${fs.turn}/2 回合（剩余 ${fs.cardsLeft} 回合），冲刺体力重置为 ${fs.maxEnergy}。`);
      save(); uiRender();
      return true;
    }
    fs.phase = 'done'; fs.cardsLeft = 0; fs.energy = 0;
    pushLog('[[b:决赛冲刺]]：2 个冲刺回合结束。');
    save(); uiRender();
    return true;
  }
  /** 结束/放弃冲刺并进入 11 月：清空状态后推进到 11 月第1回合（全国决赛） */
  function finishFinalSprintAndAdvance(skip) {
    const fs = state.finalSprint;
    if (fs) {
      const had = fs.energy > 0 && fs.phase === 'active';
      fs.phase = 'done'; fs.cardsLeft = 0; fs.energy = 0;
      pushLog(skip ? `[[b:决赛冲刺]]：放弃剩余冲刺${had ? '体力' : '机会'}，进入 11 月。` : `[[b:决赛冲刺]]：冲刺结束${had ? '（剩余体力作废）' : ''}，进入 11 月。`);
    }
    // 不清空对象：保留 phase='done' 让 advanceWeek 跳过10月再次开启冲刺；推进到11月后由 advanceWeek 清理
    advanceWeek();
    save();
    return true;
  }
  function finalSprintInfo() {
    const fs = state.finalSprint; if (!fs) return null;
    return { ...fs, finalists: finalSprintFinalists(), healthy: finalSprintHealthy(), active: fs.phase === 'active' };
  }

  /** 考试类行动：全队同考一张卷；收益取决于“难度与水平的匹配度” */
  function doExam(a, mod) {
    const isSelf = a.exam === 'self';
    const selfPaper = isSelf ? selectedSelfPaper() : null;
    if (isSelf && !selfPaper) {
      setMsg('没有可用的自命题卷：请先到行政楼「命题室」出卷。', 'bad');
      return;
    }
    const isModule = isSelf ? selfPaper.scope === 'module' : a.exam === 'module';
    const diffId = isSelf ? selfPaper.difficulty : uiState.diff;
    const diff = DIFFS[diffId] || DIFFS.prelim;
    let paper, maxScore, gainMul = 1;
    const scopeMod = isSelf ? (isModule ? selfPaper.module : null) : (isModule ? mod : null);
    if (isSelf) {
      paper = selfPaper.paper;
      maxScore = paperMax(paper);
      gainMul = selfQualityMul(selfPaper.quality) * selfUseFactor(selfPaper.uses);
    } else {
      const examRg = reformInfo();
      const examMods = MODULES.concat(EXTRA_MODULES.filter(e => e.gen <= examRg.trainGen).map(e => e.id));
      const pool = isModule ? [mod] : shuffle(examMods);
      paper = makePaper(pool, diffId, { noExperiment: isModule, preview: true });
      maxScore = paperMax(paper);
    }
    const takers = healthyStudents();

    const entries = takers.map(stu => {
      const res = scorePaper(stu, paper, false);
      const total = res.total;
      const parts = res.parts;

      // 得分率越靠近 55%，学到的越多；考得太顺或崩了都不长进
      const fit = fitCurve(total / maxScore);
      const xpTotal = Math.round(diff.base * fit * examMul(stu, scopeMod) * gainMul);
      const sumScore = parts.reduce((n, p) => n + p.score, 0) || 1;
      const gains = parts.map(p => {
        const share = Math.round(xpTotal * (p.score / sumScore) * ceilFactor(stu, p.module));
        const before = clampXP(stu.xp[p.module]);
        stu.xp[p.module] = clampXP(before + share);
        return { module: p.module, gain: stu.xp[p.module] - before };
      });

      observeExam(stu, res.questions, MEASURE.examGain);
      // 考试也是「做题」：按每道题的模块/风格给熟练度（得分率越高，练得越扎实）
      let profGainTotal = 0, styleGainTotal = 0;
      const profByMod = {}, styleById = {};
      (res.questions || []).forEach(q => {
        const rate = q.points ? Math.max(0, Math.min(1, q.score / q.points)) : 0;
        const w = Math.max(0.5, q.points / 40);   // 分值越大的题，练习权重越高
        const t = tierIndex(stu.xp[q.module] || 0);
        const pg = Math.round(EXAM_PROF_PER_Q[t] * (0.4 + 0.6 * rate) * w * gainMul);
        if (pg > 0) {
          const before = stu.prof[q.module] || 0;
          stu.prof[q.module] = Math.max(0, Math.min(100, before + pg));
          profGainTotal += stu.prof[q.module] - before;
          profByMod[q.module] = (profByMod[q.module] || 0) + (stu.prof[q.module] - before);
        }
        if (q.style) {
          const sg = Math.round(EXAM_STYLE_PER_Q[t] * (0.4 + 0.6 * rate) * w * gainMul);
          if (sg > 0) {
            const before = stu.styleProf[q.style] || 0;
            stu.styleProf[q.style] = Math.max(0, Math.min(100, before + sg));
            styleGainTotal += stu.styleProf[q.style] - before;
            styleById[q.style] = (styleById[q.style] || 0) + (stu.styleProf[q.style] - before);
          }
        }
      });

      // 考得差压力大，考得好可以减压；考崩了额外加一层
      let stressDelta = Math.round(diff.stress - EXAM_STRESS_PER_SCORE * total);
      if (total / maxScore < EXAM_LOW_RATIO) stressDelta += EXAM_LOW_EXTRA_STRESS;
      coachAddStress(stu, stressDelta);
      stu.weekActs = (stu.weekActs || 0) + 1;

      return {
        sid: stu.id,
        name: stu.name,
        total,
        parts,
        qs: withTags(stu, res.questions),
        gain: gains.reduce((n, g) => n + g.gain, 0),
        marks: res.marks || null,
        talents: (stu.talents || []).slice(),
        stressNow: Math.round(stu.stress || 0),
        profGain: Math.round(profGainTotal),
        styleGain: Math.round(styleGainTotal),
        profByMod: Object.fromEntries(Object.entries(profByMod).map(([k, v]) => [k, Math.round(v)])),
        styleById: Object.fromEntries(Object.entries(styleById).map(([k, v]) => [k, Math.round(v)])),
        stress: stressDelta
      };
    });

    // 自命题不参与外购卷热度；热度只在购买现成卷时累积
    if (!isSelf) {
      const heatKey = examHeatKey(a);
      state.heat[heatKey] = (state.heat[heatKey] || 0) + 1;
    }

    let selfMeta = null;
    if (isSelf && selfPaper) {
      const useNo = (selfPaper.uses || 0) + 1;
      const coach = externalCoaches().find(c => c.id === selfPaper.authorCoachId) || null;
      let gainXp = 0, beforeXp = 0, afterXp = 0, beforeLevel = 0, afterLevel = 0;
      if (coach) {
        const setting = ensureSelfCoachSetting(coach);
        beforeXp = setting.xp;
        beforeLevel = setting.level;
        // 新教练期只看被学生考的次数：本场按参加人数结算给作者
        gainXp = Math.round((SELF_EXAM.xpBase + (selfPaper.quality || 0) * SELF_EXAM.xpQualityMul) * entries.length * selfCoachGrowthMul(coach) * selfUseFactor(selfPaper.uses));
        setting.xp = Math.max(0, beforeXp + gainXp);
        setting.uses = (setting.uses || 0) + entries.length;
        setting.level = selfSettingLevel(setting.xp);
        afterXp = setting.xp;
        afterLevel = setting.level;
        if (gainXp > 0) {
          pushLog(`[[b:命题室]]：${coach.name} 命题经验 [[good:+${gainXp}]]（${beforeXp}→${afterXp}）${afterLevel > beforeLevel ? `，命题等级提升至 Lv.${afterLevel}「${selfSettingTitle(afterLevel)}」` : ''}。`);
        }
      }
      selfPaper.uses = useNo;
      selfMeta = {
        paperId: selfPaper.id,
        quality: selfPaper.quality,
        authorCoachId: selfPaper.authorCoachId,
        authorName: (coach && coach.name) || selfPaper.authorName || '外校教练',
        useNo,
        useFactor: selfUseFactor(selfPaper.uses - 1),
        qualityMul: selfQualityMul(selfPaper.quality),
        gainXp, beforeXp, afterXp, beforeLevel, afterLevel,
        levelUp: afterLevel > beforeLevel
      };
    }

    const title = isSelf
      ? `自命题考试《${selfPaper.title}》`
      : isModule ? `模块考试「${mod}」· ${diff.name}` : `综合考试 · ${diff.name}`;
    const avg = Math.round(entries.reduce((n, e) => n + e.total, 0) / (entries.length || 1));
    const cg = currentGroup();
    const isSprintExam = finalSprintActive();
    const examRec = {
      examId: 'ex' + (state.nextExamId || 1),
      kind: isSelf ? 'self' : a.exam, week: state.week, title, paper, diff: diffId, entries, max: maxScore,
      groupId: isSprintExam ? 'finalSprint' : (cg ? cg.id : ''), groupName: isSprintExam ? '决赛冲刺' : (cg ? cg.name : ''), selfMeta,
      sprint: isSprintExam
    };
    state.nextExamId = (state.nextExamId || 1) + 1;
    state.lastExam = examRec;
    state.weekExams = state.weekExams || [];
    state.weekExams.push(examRec);
    // v11.15：只保留当周/上一周考试记录（最多12场），避免长局存档被历史试卷撑爆
    state.weekExams = state.weekExams.filter(e => e && typeof e.week === 'number' && e.week >= state.week - 1).slice(-12);

    pushLog(`${title} ${entries.map(e => `${e.name} [[b:${e.total}]]（知识 +${e.gain} · 熟练 +${e.profGain} · 风格 +${e.styleGain}）`).join(' · ')}，全队平均 ${avg}/${maxScore}`);
    const selfNote = selfMeta && selfMeta.gainXp > 0 ? `；${selfMeta.authorName} 命题经验 +${selfMeta.gainXp}${selfMeta.levelUp ? `，命题等级升至 Lv.${selfMeta.afterLevel}` : ''}` : '';
    setMsg(`${title}结束：全队平均 ${avg} / ${maxScore}，合计提升 ${entries.reduce((n, e) => n + e.gain, 0)} 知识 XP / ${entries.reduce((n, e) => n + e.profGain, 0)} 熟练 / ${entries.reduce((n, e) => n + e.styleGain, 0)} 风格${selfNote}。`, 'ok');
  }

  /** 模拟考难度：4 次预赛 → 8 次复赛 → 之后决赛 */
  function mockDiffByCount(n) {
    if (n < 4) return 'prelim';     // 第 1~4 次
    if (n < 12) return 'semi';      // 第 5~12 次
    return 'final';                 // 第 13 次起
  }

  /**
   * 全省个体名次：把一个人的分数放进全省 MOCK_RANK.students 名选手的正态分布，
   * 返回名次（1 最好）。用 Abramowitz-Stegun 近似正态尾概率，避免查表。
   */
  function mockRankOf(avg, diff, maxScore) {
    const R = MOCK_RANK;
    const k = (maxScore || EXAM_MAX) / EXAM_MAX;
    const mu = ((R.mu && R.mu[diff]) || R.mu.prelim) * k;
    const z = (avg - mu) / (R.sigma * k);
    const az = Math.abs(z);
    const t = 1 / (1 + 0.2316419 * az);
    const poly = t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    const tail = 0.3989423 * Math.exp(-az * az / 2) * poly;   // Q(az)
    const q = z >= 0 ? tail : 1 - tail;                        // P(别人比你高)
    const rank = Math.max(1, Math.min(R.students, 1 + Math.round(q * R.students)));
    return { rank, total: R.students };
  }

  /** 单个学生按预赛卷面的期望得分 → 全省个体名次 */
  function studentStandingOf(stu, diff) {
    const d = diff || 'prelim';
    // 用「观测到的估计」算实力分，而不是真值——教练只能按自己的判断预测名次
    const rate = MODULES.reduce((n, m) => {
      const v = measureDisplay(stu, m).shown;
      return n + (v == null ? 0.5 : v);
    }, 0) / MODULES.length;
    const mx = experimentAvailable() ? FULL_MAX : EXAM_MAX;
    const score = Math.round(rate * mx);
    const rk = mockRankOf(score, d, mx);
    return { sid: stu.id, name: stu.name, grade: gradeLabel(stu), score, rank: rk.rank, total: rk.total };
  }

  /** 正态上尾 Q(z) */
  function qNorm(z) {
    const az = Math.abs(z);
    const t = 1 / (1 + 0.2316419 * az);
    const poly = t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    const tail = 0.3989423 * Math.exp(-az * az / 2) * poly;
    return z >= 0 ? tail : 1 - tail;
  }

  /** 按「该赛场」的规模/分布 + 教练的观测估计，给出分数区间与预计名次区间 */
  function contestEstimate(stu, id) {
    const rate = MODULES.reduce((n, m) => {
      const v = measureDisplay(stu, m).shown;
      return n + (v == null ? 0.5 : v);
    }, 0) / MODULES.length;
    const withExp = id !== 'city' && experimentAvailable();
    const scale = id === 'city' ? EXAM_MAX : (withExp ? FULL_MAX : THEORY_MAX);
    const score = Math.round(rate * scale);
    let worst = 0;   // 0 精确 / 1 大概 / 2 粗估 / 3 印象
    MODULES.forEach(m => {
      const st = measureDisplay(stu, m).state;
      const rank = st === 'none' ? 3 : st === 'rough' ? 2 : st === 'approx' ? 1 : 0;
      if (rank > worst) worst = rank;
    });
    const band = [0.03, 0.08, 0.15, 0.22][worst];
    const conf = ['精确', '大概', '粗估', '印象'][worst];
    const lo = Math.max(0, Math.round(score * (1 - band)));
    const hi = Math.min(scale, Math.round(score * (1 + band)));
    if (id === 'city') {
      const line = (CONTESTS.find(c => c.id === 'city') || {}).line || 96;
      const sd = Math.max(8, score * band);
      const pass = Math.max(0, Math.min(1, qNorm((line - score) / sd)));
      return { id, kind: 'city', score, lo, hi, band, conf, line, pass };
    }
    const f = contestFieldFor(id, withExp) || CONTEST_FIELDS.prov;
    const rankOf = (sc) => {
      let above = (f.n || 0) * qNorm((sc - f.mean) / f.sd);
      if (f.elite) above += f.elite.n * qNorm((sc - f.elite.mean) / f.elite.sd);
      return Math.max(1, Math.round(1 + above));
    };
    return { id, kind: 'rank', score, lo, hi, band, conf, rankLo: rankOf(hi), rankHi: rankOf(lo), total: (f.n || 0) + (f.elite ? f.elite.n : 0) };
  }

  /** 全队当前实力分（内部分析用，不是对外指标） */
  function teamScoreNow() {
    const list = state.students.filter(s => !s.leave);
    if (!list.length) return 0;
    return Math.round(list.reduce((n, s) => n + expectedScoreFor(s, MODULES, 'prelim'), 0) / list.length);
  }

  /**
   * 每周刷新“全省名次”。口径是**最强的那个学生**（个体名次），
   * 而不是队伍平均分：省一/省队本来就是按个人排的。
   * 高三毕业后最强的人离开，名次会明显回撤——这是有意的节奏。
   */
  function updateStanding() {
    const list = state.students.filter(s => !s.leave);
    const ranked = list.map(s => studentStandingOf(s, 'prelim'))
      .sort((a, b) => a.rank - b.rank);
    const best = ranked[0] || null;
    state.standing = best
      ? { week: state.week, rank: best.rank, total: best.total, score: best.score, sid: best.sid, name: best.name, grade: best.grade, top: ranked.slice(0, 3) }
      : { week: state.week, rank: null, total: 0, score: 0, top: [] };

    state.standingHistory = state.standingHistory || [];
    const hist = state.standingHistory;
    if (!best) return state.standing;
    const last = hist[hist.length - 1];
    if (!last || last.w !== state.week) {
      hist.push({ w: state.week, rank: best.rank, score: best.score, name: best.name });
      if (hist.length > 60) hist.splice(0, hist.length - 60);
    } else {
      hist[hist.length - 1] = { w: state.week, rank: best.rank, score: best.score, name: best.name };
    }
    return state.standing;
  }

  function bondRetireMul(stu) {
    const b = typeof stu.bond === 'number' ? stu.bond : 50;
    if (b >= 80) return 0.85;
    if (b >= 60) return 0.92;
    if (b >= 30) return 1.0;
    return 1.15;
  }
  function bondAcademicMul(stu) {
    const b = typeof stu.bond === 'number' ? stu.bond : 50;
    return b >= 80 ? 1.10 : b >= 60 ? 1.05 : b >= 30 ? 1.0 : 0.90;
  }
  function bondLabel(b) {
    return b >= 80 ? '亦师亦友' : b >= 60 ? '信任' : b >= 30 ? '普通' : '疏远';
  }
  /** 每 4 周一次的模拟考：全队综合卷，按平均分发奖励 */
  function retireChance(stu, kind) {
    let p = RETIRE_BASE[kind] || 0.3;
    if (hasTalent(stu, 'depression')) p += 0.06;
    if (hasTalent(stu, 'optimist')) p -= 0.06;
    p = Math.max(0.03, p) * (stu.disposition || 1);
    p = Math.max(0.02, Math.min(0.98, p * classRetireMul() * bondRetireMul(stu)));
    if (p < AUTO_STAY) return 0;      // 太低：直接留队
    if (p > AUTO_RETIRE) return 1;    // 太高：直接退役
    return p;
  }

  /** 坚决程度 0~0.85：倾向越高越难劝 */
  function resolveOf(stu) {
    return Math.max(0, Math.min(0.85, ((stu.disposition || 1) - 0.3) / 1.5));
  }

  function persuade(item, strength) {
    const stu = state.students.find(x => x.id === item.sid);
    const resolve = stu ? resolveOf(stu) : 0;
    let p = item.chance * (1 - strength * (1 - resolve));
    if (p < AUTO_STAY) p = 0;
    else if (p > AUTO_RETIRE) p = 1;
    item.chance = Math.max(0, Math.min(1, p));   // 允许真正降到 0（<10% 直接留队）
  }

  function canRetire(stu) {
    const g = gradeLabel(stu);
    return g === '高二' || g === '高三';
  }

  function scheduleRetire(items) {
    if (!items.length) return;
    // 概率过低（< AUTO_STAY）直接认定留队：给玩家一条明确记录，避免“莫名其妙就留下了”
    const stay = items.filter(i => !(i.chance > 0));
    if (stay.length) {
      const names = stay.map(i => {
        const st = state.students.find(x => x.id === i.sid);
        return st ? st.name : '已离队学生';
      });
      pushLog(`[[b:退役评估]]：${names.join('、')} 确定留队（退役倾向过低）。`);
    }
    const list = items.filter(i => i.chance > 0).map(i => ({ ...i, due: state.week + 3 }));
    if (!list.length) return;
    if (!state.retire) state.retire = { list: [] };
    state.retire.list.push(...list);
    pushLog(`两周后将有一批学生考虑是否退役，这两周可以找他们谈话。`);
  }

  /** 把本场成绩写进每名参赛学生的 contestLog（必须在退役判定之前调用，否则高三当场的奖牌会丢失） */
  function recordStudentContestLog(rec, results, id, def) {
    (results || []).forEach(r => {
      const stu = state.students.find(x => x.id === r.sid);
      if (!stu) return;
      stu.contestLog = stu.contestLog || [];
      stu.contestLog.push({
        week: state.week, id, name: def.name, total: r.total,
        rank: r.rank || null, totalN: r.totalN || 0,
        award: r.award || null,
        passed: (rec.passedIds || []).includes(r.sid),
        qualified: (rec.qualifiedIds || []).includes(r.sid),
        team: (rec.teamIds || []).includes(r.sid)
      });
      if (stu.contestLog.length > 12) stu.contestLog = stu.contestLog.slice(-12);
      if (id === 'prov' || id === 'nation') {
        scoutAdd(stu, 1);
        if (Array.isArray(r.qs) && r.qs.length) observeExam(stu, r.qs, MEASURE.contestGain);
      }
    });
  }

  function runContest(id) {
    const def = CONTESTS.find(c => c.id === id);
    if (!def) return;
    const key = contestKey(def);
    const season = seasonOf(state.week);
    if (state.contests[key] && state.contests[key].done) return;
    const prev = state.contests;
    const prevOf = (cid) => prev[season + ':' + cid] || {};

    let pool;
    if (id === 'city') pool = state.students.filter(s => !s.sick && !s.leave && ['高一', '高二', '高三'].includes(gradeLabel(s)));
    else if (id === 'prov') pool = state.students.filter(s => !s.sick && !s.leave && (prevOf('city').passedIds || []).includes(s.id));
    else pool = state.students.filter(s => !s.sick && !s.leave && (prevOf('prov').qualifiedIds || []).includes(s.id));

    if (pool.length === 0) {
      state.contests[key] = { done: true, empty: true, results: [] };
      state.lastContest = { id, name: def.name, week: state.week, results: [], awards: {}, qualifiedIds: [], teamIds: [], passedIds: [], fieldSize: 0, reward: 0, bonus: null, empty: true };
      state.contestHistory = state.contestHistory || [];
      state.contestHistory.push(state.lastContest);
      if (state.contestHistory.length > 12) state.contestHistory = state.contestHistory.slice(-12);
      pushLog(`${def.name}：没有学生晋级，弃赛。`);
      return;
    }

    let contestPool = MODULES.slice();
    if (id === 'nation') {
      const gen = reformInfo().gen;
      EXTRA_MODULES.forEach(e => { if (e.gen <= gen) contestPool.push(e.id); });
    }
    const paper = makePaper(shuffle(contestPool), def.diff, { contest: true, noExperiment: id === 'city' });
    const maxScore = paperMax(paper);
    const results = pool.map(stu => {
      const base = scorePaper(stu, paper, false);
      // 正式比赛放大考试类正面天赋（肾上腺素）
      const amp = hasTalent(stu, 'adrenaline') ? 1 + rnd(0.05, 0.12) : 1;
      const scaled = base.questions.map(q => ({ ...q, score: Math.min(q.points, Math.round(q.score * amp)) }));
      const qs = withTags(stu, scaled);
      const route = routeContestMul(stu);
      let total = Math.min(maxScore, Math.round(qs.reduce((n, q) => n + q.score, 0) * route));
      if (id === 'nation') total = Math.max(0, Math.round(total * (typeof NATION_FINAL_SCALE === 'number' ? NATION_FINAL_SCALE : 1)));
      return {
        sid: stu.id, name: stu.name, total, qs,
        // 直播回放用：只记录真实发生的触发，不参与计分
        marks: { blanks: (base.marks && base.marks.blanks) || [], adrenaline: amp, stageFright: 1, route, highStress: stu.stress >= STRESS_HIGH },
        talents: (stu.talents || []).slice(),
        stressNow: Math.round(stu.stress || 0)
      };
    }).sort((a, b) => b.total - a.total);

    let reward = 0;
    const rec = { done: true, results, week: state.week, max: maxScore };

    if (id === 'city') {
      rec.passedIds = results.filter(r => r.total >= def.line).map(r => r.sid);
      const cityPass = new Set(rec.passedIds);
      const cityLosers = results.filter(r => !cityPass.has(r.sid));
      recordStudentContestLog(rec, results, id, def);
      // 高三：被淘汰即强制退役（回去高考）
      cityLosers.filter(r => {
        const stu = state.students.find(x => x.id === r.sid);
        return stu && gradeLabel(stu) === '高三';
      }).forEach(r => retireStudent(r.sid, '高三市预赛被淘汰，回去准备高考'));
      const cityRetirable = cityLosers.filter(r => {
        const stu = state.students.find(x => x.id === r.sid);
        return stu && canRetire(stu) && gradeLabel(stu) !== '高三';
      });
      if (seasonOf(state.week) >= 2 && cityRetirable.length) {
        scheduleRetire(cityRetirable.map(r => ({ sid: r.sid, chance: retireChance(state.students.find(x => x.id === r.sid), 'cityFail') })));
      }
      pushLog(`[[b:市预赛]]（达标 ${def.line}）：${results.map(r => `${r.name} ${r.total}`).join('、')}。晋级 ${rec.passedIds.length} 人。`);
    } else {
      const field = contestFieldFor(id, paperHasExperiment(paper));
      const fieldMean = field ? field.mean + 0 : 0;
      const baseScores = field ? virtualScores(field.n, fieldMean, field.sd, maxScore) : [];
      let eliteScores = field && field.elite ? virtualScores(field.elite.n, field.elite.mean, field.elite.sd, maxScore) : [];
      const topAces = eliteScores.length ? contestAces(maxScore).slice(0, 5) : [];
      const peerIds = new Set(publicPeers().map(x => x.id));
      let aceEntries = [];
      if (id === 'prov' && eliteScores.length && topAces.length) {
        // 省赛：保持原标定——王牌最高的 5 所进入替换前5个精英分；只有公开榜单内学校且真正进入省队者才具名
        eliteScores = eliteScores.slice().sort((a, b) => b - a);
        topAces.forEach((a, i) => { if (i < eliteScores.length) eliteScores[i] = a.score; });
        aceEntries = topAces.map(a => ({ ...a, peer: peerIds.has(a.schoolId) }));
      }
      let fieldScores = baseScores.concat(eliteScores);
      if (id === 'nation') {
        // 全国决赛：只带入上一场省赛中已经进入省队的“公开榜单对手”王牌；没有则完全匿名
        const prevProv = prevOf('prov') || {};
        const prevPeers = Array.isArray(prevProv.peerAces) ? prevProv.peerAces : [];
        aceEntries = prevPeers.map(a => ({ ...a, peer: true, score: aceScore(a.power, maxScore) }));
        const keepN = fieldScores.length;
        if (aceEntries.length) fieldScores = fieldScores.concat(aceEntries.map(a => a.score)).sort((a, b) => b - a).slice(0, keepN);
      }
      const all = field ? fieldScores.concat(results.map(r => r.total)) : [];
      all.sort((a, b) => b - a);
      const total = all.length;
      const aceRank = sc => 1 + all.filter(v => v > sc).length;
      if (id === 'prov' && aceEntries.length) {
        const advPct0 = field ? field.advance : 0;
        const cutNow = Math.max(1, Math.round(total * advPct0));
        const named = aceEntries.map(a => ({ ...a, rank: aceRank(a.score), totalN: total }))
          .filter(a => a.peer && a.rank <= cutNow);
        rec.aces = named;
        rec.peerAces = named.map(a => ({ schoolId: a.schoolId, name: a.name, school: a.school, power: a.power }));
      } else if (id === 'nation' && aceEntries.length) {
        rec.aces = aceEntries.map(a => ({ ...a, rank: aceRank(a.score), totalN: total }));
      }

      const pick = rank => {
        const pct = rank / total;
        for (const [name, cut] of (field ? (field.cuts || []) : [])) if (pct <= cut) return name;
        return null;
      };
      const buckets = {};
      const awardByCuts = (pct, cuts) => {
        for (const [name, cut] of cuts) if (pct <= cut) return name;
        return null;
      };
      results.forEach((r) => {
        const rank = all.indexOf(r.total) + 1;
        r.rank = rank;
        r.totalN = total;
        r.award = field && field.medal ? awardByCuts(rank / total, field.medal) : (field ? pick(rank) : null);
        if (r.award) {
          buckets[r.award] = buckets[r.award] || [];
          // 只留摘要（sid/姓名/总分/名次/奖项）；逐题 qs 在 results 里已有一份，避免 awards 再重复一份
          buckets[r.award].push({ sid: r.sid, name: r.name, total: r.total, rank: r.rank, totalN: r.totalN, award: r.award });
          reward += CONTEST_REWARD[r.award];
        }
      });
      rec.awards = buckets;
      rec.fieldSize = total;
      // 放榜分数线：由同一份虚拟考场分布取分位分（只读，不影响名次/奖项）
      if (field) {
        rec.lines = [];
        const cutOf = (pct) => {
          const rk = Math.max(1, Math.min(total, Math.round(total * pct)));
          return { rank: rk, score: all[rk - 1] || 0, total };
        };
        if (id === 'nation') {
          (field.medal || []).forEach(([name, pct]) => { if (pct < 1) rec.lines.push(Object.assign({ name, pct }, cutOf(pct))); });
          if (field.advance) rec.lines.push(Object.assign({ name: '集训队', pct: field.advance }, cutOf(field.advance)));
        } else {
          (field.cuts || []).forEach(([name, pct]) => rec.lines.push(Object.assign({ name: name === '一等' ? '省一' : '省二', pct }, cutOf(pct))));
          if (field.advance) rec.lines.push(Object.assign({ name: '省队', pct: field.advance }, cutOf(field.advance)));
        }
      }
      const desc = (field && field.medal ? field.medal.map(([n]) => `${n} ${(buckets[n] || []).length} 人`).join('，') : (field && field.cuts ? field.cuts.map(([n]) => `${n} ${(buckets[n] || []).length} 人`).join('，') : ''));

      const advPct = field ? field.advance : 0;   // 晋级名额按总人数固定比例，不再随机浮动
      const cutRank = Math.max(1, Math.round(total * advPct));
      const rankedQualified = results.filter(r => r.rank <= cutRank);
      // 通用能力资格（不按生源来源）：省队须至少一科知识达到 S 档；县中生源最高 A，因此自然被挡在省队之外。
      const hasSKnowledge = r => {
        const stu = state.students.find(x => x.id === r.sid);
        return !!(stu && MODULES.some(m => tierIndex(stu.xp[m] || 0) >= 4));
      };
      // v9.38：按用户决定取消“至少一科 S”的硬性省队资格；只看总分排名与名额（A 档偶尔可擦线）
      const advanced = rankedQualified;

      if (id === 'prov') {
        rec.qualifiedIds = advanced.map(r => r.sid);
        results.forEach(r => {
          const stu = state.students.find(x => x.id === r.sid);
          const base = REP_AWARD[awardKey(r.award)];
          if (stu && base) addRep(Math.round(base * repMult(stu)), `${stu.name} 省${r.award === '一等' ? '一' : '二'}（${gradeLabel(stu)}）`);
          const fb = FAME_AWARD[awardKey(r.award)];
          if (stu && fb) addFame(Math.round(fb * repMult(stu)), `${stu.name} 省${r.award === '一等' ? '一' : '二'} · ${gradeLabel(stu)}`);
        });
        advanced.forEach(r => {
          const stu = state.students.find(x => x.id === r.sid);
          if (stu) {
            addRep(Math.round(REP_AWARD['省队'] * repMult(stu)), `${stu.name} 进省队（${gradeLabel(stu)}）`);
            addFame(Math.round(FAME_AWARD['省队'] * repMult(stu)), `${stu.name} 进省队 · ${gradeLabel(stu)}`);
          }
        });
        pushLog(`[[b:省复赛]]（全省 ${total} 人）：${desc}。全省前 ${cutRank} 名进入全国决赛，晋级 ${advanced.length} 人。`);
      } else {
        rec.teamIds = advanced.map(r => r.sid);
        const campSet = new Set(rec.teamIds);
        results.forEach(r => {
          const stu = state.students.find(x => x.id === r.sid);
          const isCamp = campSet.has(r.sid);
          const base = isCamp ? REP_AWARD['集训队'] : (REP_AWARD[awardKey(r.award)] || 0);
          if (stu && base) addRep(Math.round(base * repMult(stu)), `${stu.name} ${isCamp ? '进集训队' : r.award}（${gradeLabel(stu)}）`);
          const fb = isCamp ? FAME_AWARD['集训队'] : (FAME_AWARD[awardKey(r.award)] || 0);
          if (stu && fb) addFame(Math.round(fb * repMult(stu)), `${stu.name} ${isCamp ? '进集训队' : r.award} · ${gradeLabel(stu)}`);
        });
        reward += rec.teamIds.length * CONTEST_REWARD['集训队'];
        pushLog(`[[b:全国决赛]]（全国 ${total} 人）：${desc}。金牌为前 30%；集训队为全国前 10%（前 ${cutRank} 名），入选 ${advanced.length} 人。`);
      }

      recordStudentContestLog(rec, results, id, def);
      const advSet = new Set(advanced.map(r => r.sid));
      const losers = results.filter(r => !advSet.has(r.sid));
      losers.filter(r => {
        const stu = state.students.find(x => x.id === r.sid);
        return stu && gradeLabel(stu) === '高三';
      }).forEach(r => retireStudent(r.sid, id === 'prov' ? '高三省赛被淘汰，回去准备高考' : '高三决赛未进集训队，回去准备高考'));
      const retirable = losers.filter(r => {
        const stu = state.students.find(x => x.id === r.sid);
        return stu && canRetire(stu) && gradeLabel(stu) !== '高三';
      });
      if (seasonOf(state.week) >= 2 && retirable.length) {
        scheduleRetire(retirable.map(r => ({
          sid: r.sid,
          chance: retireChance(state.students.find(x => x.id === r.sid), (id === 'prov' && r.award === '一等') ? 'provFirst' : (id === 'prov' && r.award ? 'provSecond' : (id === 'prov' ? 'provNoAward' : 'nation')))
        })));
      }
    }

    if (id === 'city') rec.lines = [{ name: '达标线', score: def.line, rank: null, total: rec.results.length }];
    reward = Math.round(reward * 1.25);
    rec.reward = reward;
    const bonus = reward > 0 ? payBonus(reward, `${def.name}奖金`, { source: 'contest', contest: id, week: state.week }) : null;
    rec.bonus = bonus ? { immediate: bonus.immediate, pool: bonus.pool, months: bonus.months, per: bonus.per, remainder: bonus.remainder } : null;
    if (reward > 0) {
      pushLog(`[[b:奖金发放]]：${def.name}奖金合计 [[good:+¥${reward.toLocaleString('zh-CN')}]]（含 ×1.25）；即发 40% ¥${bonus.immediate.toLocaleString('zh-CN')}，其余 ¥${bonus.pool.toLocaleString('zh-CN')} 分 ${bonus.months} 个月发放（每月约 ¥${bonus.per.toLocaleString('zh-CN')}${bonus.remainder ? `，末期含尾差 ¥${bonus.remainder}` : ''}）。`);
    }
    state.contests[key] = rec;
    state.lastContest = {
      id, name: def.name, week: state.week, results: rec.results || [],
      passedIds: rec.passedIds || [], qualifiedIds: rec.qualifiedIds || [],
      teamIds: rec.teamIds || [], awards: rec.awards || {},
      fieldSize: rec.fieldSize || 0, reward, bonus: rec.bonus || null, empty: false,
      aces: rec.aces || [],
      peerAces: rec.peerAces || [],
      lines: rec.lines || [],
      max: maxScore,
      paper: paper || null
    };
    state.contestHistory = state.contestHistory || [];
    state.contestHistory.push(state.lastContest);
    const counts = contestAwardCounts(rec);
    if (id === 'prov') {
      state.stats.provFirst += counts.省一;
      state.stats.team += counts.省队;
    } else if (id === 'nation') {
      state.stats.natGold += counts.金牌;
      state.stats.camp += counts.集训队;
    }
    state.yearEval.provFirst = (state.yearEval.provFirst || 0) + counts.省一;
    state.ratingProvFirst = (state.ratingProvFirst || 0) + counts.省一;   // 当前评级期间累计省一（升级用；学年不清零）
    gainCoachXp(counts.省一 * 15 + counts.省队 * 30 + counts.集训队 * 60);
    if (counts.省一 > 0) { coachMilestone('firstProvFirst', '首次省一'); queueArtOnce('first_prov_first'); }
    if (counts.省队 > 0) { coachMilestone('firstTeam', '首次省队'); queueArtOnce('first_team'); }
    if (counts.金牌 > 0) queueArtOnce('first_gold');
    if (counts.集训队 > 0) { coachMilestone('firstCamp', '首次集训队'); queueArtOnce('first_camp'); }
    if (state.contestHistory.length > 12) state.contestHistory = state.contestHistory.slice(-12);
    // 只保留最近 3 个学年的比赛记录，避免存档无限膨胀
    const keepFrom = Math.max(1, seasonOf(state.week) - 2);
    Object.keys(state.contests).forEach(k => {
      const sn = Number(k.split(':')[0]);
      if (sn < keepFrom) delete state.contests[k];
    });
    if (id === 'prov') ensureFinalSprintForSeason(season);
  }






  /** 本回合是否有季度邀请赛（每月的最后1回合） */
  function invitationAt(week) {
    if (!calLastTurnOfMonth(state, week)) return null;
    const m = monthNumber(week);
    return INVITATIONS.find(x => x.month === m) || null;
  }

  /** 按当前省赛池估算全省个人名次（用于金牌联盟“全省前25”资格；不用3000人模拟考池）。 */
  function provinceRankEstimate(stu) {
    const withExp = experimentAvailable();
    const mx = withExp ? FULL_MAX : EXAM_MAX;
    const score = expectedScoreFor(stu, MODULES, 'final', mx);
    const f = contestFieldFor('prov', withExp) || {};
    let above = (f.n || 0) * qNorm((score - f.mean) / (f.sd || 1));
    if (f.elite) above += f.elite.n * qNorm((score - f.elite.mean) / (f.elite.sd || 1));
    return Math.max(1, Math.round(1 + above));
  }

  /** 参赛资格：金牌联盟=全省考试池前25；其他邀请赛=全校健康在校学生。 */
  function invitationStudents(inv) {
    const healthy = state.students.filter(s => !s.sick && !s.leave);
    if (!inv || inv.gate !== 'shot') return healthy;
    return healthy
      .map(s => ({ s, rank: provinceRankEstimate(s) }))
      .filter(x => x.rank <= INVITE_GOLD_TOP)
      .sort((a, b) => a.rank - b.rank)
      .map(x => x.s);
  }

  function invitationInfo() {
    const inv = invitationAt(state.week);
    if (!inv) return null;
    const list = invitationStudents(inv);
    const groupIds = [...new Set(list.map(s => s.groupId).filter(Boolean))];
    const groups = state.groups.filter(g => groupIds.includes(g.id));
    const groupCaps = groups.map(g => ({ id: g.id, name: g.name, cap: groupStaminaMax(g), stamina: g.stamina }));
    const cap = groupCaps.reduce((n, g) => n + g.cap, 0);
    const done = state.inviteDone === state.week;
    const staminaOk = groups.length > 0 && groupCaps.every(g => g.stamina >= g.cap);
    const shortGroups = groupCaps.filter(g => g.stamina < g.cap);
    return { inv, list, cap, groups, groupCaps, shortGroups, done, staminaOk, canRun: !done && staminaOk && list.length > 0 };
  }

  /**
   * 参加季度邀请赛：消耗本周全部体力，按“最好成绩”的全省名次分三档给钱/名声/关系点，
   * 随机抬一个本卷模块的熟练度，并小幅影响高二/高三的退役倾向。
   */
  function runInvitational(id) {
    const info = invitationInfo();
    if (!info || info.inv.id !== id) { setMsg('本周没有这场邀请赛。', 'bad'); uiRender(); return false; }
    if (info.done) { setMsg('本周已经参赛过了。', 'bad'); uiRender(); return false; }
    if (!info.staminaOk) { setMsg(info.shortGroups && info.shortGroups.length ? `以下参赛组未保留整周体力：${info.shortGroups.map(g => g.name).join('、')}` : '没有符合资格的学生。', 'bad'); uiRender(); return false; }
    if (!info.list.length) { setMsg('没有符合资格的学生。', 'bad'); uiRender(); return false; }

    const inv = info.inv;
    // B 方案：所有参赛学生所在组各自消耗本周全部体力；未参与组不动
    info.groups.forEach(g => { g.stamina = 0; });
    state.inviteDone = state.week;

    const paper = makePaper(shuffle(MODULES), inv.diff, {});
    const entries = info.list.map(stu => {
      const res = scorePaper(stu, paper, true);
      observeExam(stu, res.questions, MEASURE.contestGain);
      return { sid: stu.id, name: stu.name, total: res.total, qs: withTags(stu, res.questions), max: paperMax(paper) };
    });
    const best = entries.slice().sort((a, b) => b.total - a.total)[0];
    const rank = mockRankOf(best.total, inv.diff, paperMax(paper)).rank;
    const tier = rank <= 300 ? 0 : rank <= 750 ? 1 : 2;
    const money = inv.money[tier], rep = inv.rep[tier], fame = inv.fame[tier];

    const bonus = payBonus(money, `${inv.name}奖金`, { source: 'invite', invite: inv.id, week: state.week });
    const bonusInfo = bonus ? { immediate: bonus.immediate, pool: bonus.pool, months: bonus.months, per: bonus.per, remainder: bonus.remainder } : null;
    addRep(rep, `${inv.name}·${['前列', '中段', '参与'][tier]}`);
    addFame(fame);

    // 以赛代练：卷面命中的每个模块都算一次训练（XP + 熟练），抵消“停练一周”的损失
    const mods = Array.from(new Set(paper.map(q => q.module)));
    const mod = mods[Math.floor(Math.random() * mods.length)] || MODULES[0];
    const xpGain = inv.diff === 'final' ? 55 : 45;
    info.list.forEach(s => {
      mods.forEach(m => {
        s.xp[m] = clampXP((s.xp[m] || 0) + xpGain);
        s.prof[m] = Math.min(100, (s.prof[m] || 0) + (inv.diff === 'final' ? 4 : 3));
      });
    });

    const good = tier === 0;
    info.list.forEach(s => {
      if (!['高二', '高三'].includes(gradeLabel(s))) return;
      const d = good ? -inv.retireDown : inv.retireUp;
      s.disposition = Math.max(0.2, Math.min(2, (s.disposition || 1) + d));
    });

    // B 附带：被扣体力的组里未入选者获得小幅顺带自习（只给知识 XP，不给熟练/风格）
    const paidIds = new Set(info.groups.map(g => g.id));
    const listIds = new Set(info.list.map(s => s.id));
    const passive = [];
    state.students.forEach(s => {
      if (s.sick || s.leave || !paidIds.has(s.groupId) || listIds.has(s.id)) return;
      const pm = MODULES[Math.floor(Math.random() * MODULES.length)];
      const gain = Math.max(1, Math.round(PASSIVE_GAIN * INVITE_PASSIVE_RATIO * studentMul(s, pm) * ceilFactor(s, pm) * curveFactor(s, state.week) * learnMul() * academicMul(s)));
      const before = clampXP(s.xp[pm] || 0);
      s.xp[pm] = clampXP(before + gain);
      passive.push(`${s.name} ${pm} +${s.xp[pm] - before}`);
    });

    state.lastInvite = {
      id: inv.id, name: inv.name, week: state.week, diff: inv.diff, tier, rank, total: MOCK_RANK.students,
      money, rep, fame, bonus: bonusInfo, module: mod, best: best.name, bestScore: best.total, entries,
      paidGroups: info.groupCaps.map(g => ({ id: g.id, name: g.name, cap: g.cap })), participants: info.list.length,
      passive: passive.length
    };
    pushLog(`[[b:${inv.name}]]：最好 ${best.name} ${best.total} 分，全省第 ${rank}/3000（${['前列', '中段', '参与'][tier]}），` +
      `奖金 [[good:+¥${money}]]（即发 40% ¥${bonus.immediate}，其余 ¥${bonus.pool} 分 ${bonus.months} 个月发放）· 关系点 +${rep} · 名声 +${fame}；以赛代练：卷面各科 XP +${xpGain}、熟练 +${inv.diff === 'final' ? 4 : 3}。` +
      (good ? ' 学生士气回升。' : '') + (passive.length ? ` 同组未入选成员顺带自习：${passive.join('、')}。` : ''));
    save(); uiRender();
    return true;
  }


  /* ====================== 创意讨论 ====================== */

  /** 提出者的成功率：个人该风格熟练 + 全队等级 − 压力 */
  function ideaChanceFor(stu, styleId, members) {
    const sp = Math.max(0, Math.min(100, (stu.styleProf && stu.styleProf[styleId]) || 0)) / 100;
    const tiers = members.map(s => MODULES.reduce((n, m) => n + tierIndex(s.xp[m]), 0) / MODULES.length);
    const avgTier = tiers.length ? tiers.reduce((a, b) => a + b, 0) / tiers.length : 0;
    const avgStress = members.length ? members.reduce((n, s) => n + (s.stress || 0), 0) / members.length : 0;
    const p = IDEA.base + IDEA.styleWeight * sp + IDEA.tierWeight * (avgTier / 4) - IDEA.stressWeight * (avgStress / 100);
    return Math.max(IDEA.minChance, Math.min(IDEA.maxChance, Math.round(p * 100) / 100));
  }

  function styleNameOf(id) { const d = STYLE_DEFS.find(x => x.id === id); return d ? d.name : id; }

  /**
   * 周结算末尾：本周有知识课/外培的组，按概率冒出一个待处理创意。
   * 冷却、学年上限、邀请赛/比赛周互斥都在这里。
   */
  function maybeTriggerIdea() {
    const trained = state.trainedThisWeek || {};
    state.trainedThisWeek = {};
    if (state.pendingIdea) return null;
    if (invitationAt(state.week)) return null;
    const season = seasonOf(state.week);
    state.ideaCount = state.ideaCount || {};
    if ((state.ideaCount[season] || 0) >= IDEA.perYear) return null;
    for (const g of state.groups) {
      if (!trained[g.id]) continue;
      if (state.week - (g.ideaCooldown || -999) < IDEA.cooldownWeeks) continue;
      if (Math.random() >= IDEA.chance) continue;
      const members = state.students.filter(s => s.groupId === g.id && !s.sick && !s.leave);
      if (!members.length) continue;
      // 提出者：风格熟练最高者 40%，其余随机
      const byStyle = members.slice().sort((a, b) => {
        const sa = Math.max(...unlockedStyles().map(t => (a.styleProf && a.styleProf[t.id]) || 0));
        const sb = Math.max(...unlockedStyles().map(t => (b.styleProf && b.styleProf[t.id]) || 0));
        return sb - sa;
      });
      const stu = (Math.random() < 0.4 && byStyle[0]) ? byStyle[0] : members[Math.floor(Math.random() * members.length)];
      const styles = unlockedStyles();
      // 他在这块最没底的风格，最容易冒出“新想法”
      const style = styles.slice().sort((a, b) => ((stu.styleProf && stu.styleProf[a.id]) || 0) - ((stu.styleProf && stu.styleProf[b.id]) || 0))[0];
      const mods = availableModules();
      const mod = mods[Math.floor(Math.random() * mods.length)] || MODULES[0];
      const chance = ideaChanceFor(stu, style.id, members);
      state.pendingIdea = {
        group: g.id, sid: stu.id, name: stu.name, style: style.id, styleName: style.name,
        module: mod, chance, week: state.week, expire: state.week + IDEA.ttlWeeks
      };
      g.ideaCooldown = state.week;
      state.ideaCount[season] = (state.ideaCount[season] || 0) + 1;
      pushLog(`[[b:灵感]]：${stu.name} 在训练里冒出一个想法——「${style.name} × ${mod}」，下周可以组织讨论（成功率 ${Math.round(chance * 100)}%）。`);
      return state.pendingIdea;
    }
    return null;
  }

  /** 处理待处理创意：accept 讨论（消耗全组体力）/ decline 放弃 */
  function resolveIdea(action) {
    const p = state.pendingIdea;
    if (!p) return false;
    if (action === 'decline') {
      state.pendingIdea = null;
      pushLog('讨论没有开成，那个想法先搁下了。');
      save(); uiRender();
      return true;
    }
    const g = state.groups.find(x => x.id === p.group);
    if (!g) { state.pendingIdea = null; save(); uiRender(); return false; }
    const cost = IDEA.cost || 2;
    if (state.stamina < cost) { setMsg(`讨论需要 ${cost} 点当前组体力。`, 'bad'); uiRender(); return false; }
    state.stamina -= cost;

    const members = state.students.filter(s => s.groupId === g.id && !s.sick && !s.leave);
    const key = affinityKey(p.style, p.module);
    const already = !!(state.epiphany && state.epiphany[key]);
    const proposer = members.find(s => s.id === p.sid) || members[0];
    const ok = Math.random() < p.chance;

    if (ok) {
      state.epiphany = state.epiphany || {};
      state.epiphany[key] = true;
      state.affinityPractice = state.affinityPractice || {};
      state.affinityPractice[key] = Math.max(state.affinityPractice[key] || 0, AFFINITY_DISCOVER_COUNT);
      addIdeaLibraryEntry(p.style, p.module, true);
      members.forEach(s => { s.prof[p.module] = Math.min(100, (s.prof[p.module] || 0) + (already ? IDEA.dupProf : IDEA.winProf)); });
      if (proposer) proposer.styleProf[p.style] = Math.min(100, (proposer.styleProf[p.style] || 0) + (already ? IDEA.dupStyle : IDEA.winStyle));
      addRep(IDEA.winRep, `讨论成功：${p.styleName} × ${p.module}`);
      pushLog(`[[good:讨论成功]]：${p.name} 的想法站住了——「${p.styleName} × ${p.module}」${already ? '又被磨深了一层' : '被全队吃透（顿悟：该组合考试 +5%）'}。`);
      state.lastIdea = { ok: true, name: p.name, style: p.styleName, module: p.module, week: state.week, already };
    } else {
      members.forEach(s => {
        s.prof[p.module] = Math.max(0, (s.prof[p.module] || 0) - IDEA.loseProf);
        s.xp[p.module] = Math.max(0, Math.round((s.xp[p.module] || 0) * (1 - IDEA.loseKnowledgePct)));
        coachAddStress(s, IDEA.loseStress);
      });
      if (proposer) coachAddStress(proposer, IDEA.loseStressProposer);
      pushLog(`[[bad:讨论失败]]：越想越乱，${p.module} 熟练下滑、知识回退，压力上来了。`);
      state.lastIdea = { ok: false, name: p.name, style: p.styleName, module: p.module, week: state.week };
    }
    state.pendingIdea = null;
    save(); uiRender();
    return true;
  }




  /* ====================== 校本教辅（v9.39） ====================== */
  function textbookLeadOptions() {
    const out = [];
    if ((state.coach && state.coach.level >= 4) && coachSkill('teaching') >= 3) out.push('main');
    (state.coachList || []).forEach(c => { if (c.level === 3 && !c.training) out.push(c.id); });
    return out;
  }
  function textbookLeadName(id) {
    if (id === 'main') return '主教练';
    const c = (state.coachList || []).find(x => x.id === id);
    return c ? c.name : '主编';
  }
  function textbookUnlocked() {
    if (state.schoolRating < 4 || (state.fame || 0) < TEXTBOOK.unlockFame) return false;
    return (state.coachList || []).filter(c => !c.training && c.level >= 3).length >= 2;
  }
  function textbookDifficultyDef(id) { return TEXTBOOK_DIFF[id] || TEXTBOOK_DIFF.first; }
  function textbookDifficultyName(id) { return textbookDifficultyDef(id).name; }
  function textbookAuthorEligible(s, module, difficulty) {
    if (!s || s.sick || s.leave || s.alumniRecorded) return false;
    const def = textbookDifficultyDef(difficulty);
    const minProf = def.authors.prof;
    if (module === EXPERIMENT.module) {
      if (!experimentUnlocked()) return false;
      const lv = labLevel();
      const cap = lv >= 1 ? labDef(lv).knowledgeCap : 600;
      if ((s.prof[EXPERIMENT.module] || 0) < minProf) return false;
      return (s.xp[EXPERIMENT.module] || 0) >= Math.round(cap * def.experimentProgress / 100);
    }
    if (tierIndex((s.xp || {})[module] || 0) < 3) return false;
    const minXp = Math.round(TIER_XP[3] + (TIER_XP[4] - TIER_XP[3]) * def.authors.progress);
    return (s.xp[module] || 0) >= minXp && (s.prof[module] || 0) >= minProf;
  }
  function textbookStyleEligible(mod, style) {
    if (mod === EXPERIMENT.module) return style === null || style === '';
    return STYLE_DEFS.some(x => x.id === style) && unlockedStyles().some(x => x.id === style);
  }
  function textbookNormalEligible(s, book) {
    if (!s || !book || s.sick || s.leave) return false;
    const mod = book.module, lv = labLevel();
    if (mod === EXPERIMENT.module) {
      const cap = lv >= 1 ? labDef(lv).knowledgeCap : 600;
      return experimentUnlocked() && (s.xp[mod] || 0) >= Math.round(cap * 0.6) && (s.prof[mod] || 0) >= TEXTBOOK.ordinaryMinProf;
    }
    return tierIndex((s.xp || {})[mod] || 0) >= TIERS.indexOf(TEXTBOOK.ordinaryMinTier) && (s.prof[mod] || 0) >= TEXTBOOK.ordinaryMinProf;
  }
  function textbookCeilingConfirmedS(s, mod) {
    const set = ceilingSetOf(s, mod);
    return set.length === 1 && set[0] === 'S';
  }
  function textbookBreakthroughEligible(s, book) {
    if (!s || !book || !book.breakthroughCapable || book.quality < TEXTBOOK.lowQuality) return false;
    const mod = book.module;
    if (mod === EXPERIMENT.module) {
      return experimentUnlocked() && (s.xp[mod] || 0) >= TIER_XP[3] && (s.prof[mod] || 0) >= 70;
    }
    const xp = s.xp[mod] || 0;
    return textbookCeilingConfirmedS(s, mod) && xp >= TIER_XP[3] && xp < TIER_XP[4] &&
      xp >= TIER_XP[3] + (TIER_XP[4] - TIER_XP[3]) * TEXTBOOK.breakthroughMinProgress &&
      (s.prof[mod] || 0) >= TEXTBOOK.breakthroughMinProf;
  }
  function textbookMasterySlots(quality) {
    return quality >= 95 ? 2 : quality >= TEXTBOOK.classicQuality ? 1 : 0;
  }
  function textbookMasteryEligible(s, book) {
    if (!s || !book || s.sick || s.leave) return false;
    if (book.quality < TEXTBOOK.classicQuality) return false;
    const mod = book.module;
    if ((s.xp[mod] || 0) < TIER_XP[4]) return false;
    if ((s.xp[mod] || 0) >= MAX_XP) return false;
    if ((s.prof[mod] || 0) < TEXTBOOK.classicMasteryMinProf) return false;
    if (!s.textbookReads || !s.textbookReads[book.id]) return false;
    return true;
  }
  function textbookSlotCap(quality) {
    return quality >= 95 ? 3 : quality >= 80 ? 2 : quality >= TEXTBOOK.lowQuality ? 1 : 0;
  }
  function textbookLeadScore(leadId) {
    if (leadId === 'main') {
      const lv = (state.coach && state.coach.level) || 1;
      return Math.max(0, Math.min(1, (lv - 1) / 4 * 0.6 + coachSkill('teaching') / 5 * 0.4));
    }
    const c = (state.coachList || []).find(x => x.id === leadId);
    return c ? Math.max(0, Math.min(1, c.level / 3)) : 0;
  }
  function textbookQualityBase(module, style, leadId, sids) {
    const auths = (sids || []).map(findStudent).filter(Boolean);
    if (!auths.length) return 20;
    let ss = 0;
    auths.forEach(s => {
      const t = module === EXPERIMENT.module ? Math.min(1, (s.xp[module] || 0) / MAX_XP) : tierIndex(s.xp[module] || 0) / 4;
      const p = Math.max(0, Math.min(1, (s.prof[module] || 0) / 100));
      const st = style ? Math.max(0, Math.min(1, (s.styleProf[style] || STYLE_INIT) / 100))
        : (module === EXPERIMENT.module ? 0.5 : 0.5);
      ss += t * 0.5 + p * 0.35 + st * 0.15;
    });
    ss /= auths.length;
    const ls = textbookLeadScore(leadId);
    let q;
    if (module === EXPERIMENT.module) {
      q = 30 + 30 * ls + 35 * ss + 5 * labLevel();
    } else {
      q = 25 + 30 * ls + 25 * ss + 10 * (style ? (auths.reduce((n, s) => n + (s.styleProf[style] || STYLE_INIT), 0) / auths.length / 100) : 0.5);
    }
    q += rnd(-3, 3);
    return Math.max(20, Math.min(TEXTBOOK.noInspirationCap, Math.round(q)));
  }
  function textbookBreakthroughCapable(module, sids, quality) {
    // v9.42：不再要求 S 档助编；质量达到60（且实验已解锁）即可拥有突破资格
    if (module === EXPERIMENT.module) return experimentUnlocked();
    return (quality || 0) >= TEXTBOOK.lowQuality;
  }
  function startTextbookProject(opts) {
    opts = opts || {};
    if (!textbookUnlocked()) return { ok: false, msg: '尚未达到校本教辅编研条件：需要省示范、名声 600 和至少 2 名 Lv3 外校教练。' };
    if (state.textbookProject) return { ok: false, msg: '已有一个教辅项目在编研中，先等它完成。' };
    const mode = opts.mode === 'revise' ? 'revise' : 'new';
    let book = null, module, style, cost, weeks, difficulty;
    if (mode === 'revise') {
      book = (state.textbooks || []).find(b => b.id === opts.bookId && !b.retired);
      if (!book) return { ok: false, msg: '找不到要修订的教辅。' };
      module = book.module; style = book.style || null; difficulty = book.difficulty || 'first';
      cost = TEXTBOOK.reviseCost; weeks = TEXTBOOK.reviseWeeks;
    } else {
      module = opts.module;
      if (!MODULES.includes(module) && module !== EXPERIMENT.module) return { ok: false, msg: '学科无效。' };
      style = module === EXPERIMENT.module ? null : (opts.style || 'est');
      difficulty = TEXTBOOK_DIFF[opts.difficulty] ? opts.difficulty : null;
      if (!difficulty) return { ok: false, msg: '请选择教辅难度：一轮 / 二轮 / 高难。' };
      if (!textbookStyleEligible(module, style)) return { ok: false, msg: '风格尚未解锁或无效。' };
      if (module === EXPERIMENT.module && !experimentUnlocked()) return { ok: false, msg: '实验尚未解锁，不能编实验教辅。' };
      cost = TEXTBOOK.createCost; weeks = TEXTBOOK.createWeeks;
    }
    if (state.money < cost) return { ok: false, msg: `经费不足：需要 ¥${cost}。` };
    const leadId = opts.leadId;
    if (!textbookLeadOptions().includes(leadId)) return { ok: false, msg: '主编未满足资格：主教练 Lv4+教学3，或 Lv3 空闲外校教练。' };
    const sids = [...new Set(opts.studentIds || [])].slice(0, 2);
    if (!sids.length) return { ok: false, msg: '至少需要 1 名学生助编。' };
    for (const id of sids) {
      const s = findStudent(id);
      if (!textbookAuthorEligible(s, module, difficulty)) return { ok: false, msg: `学生助编不满足【${textbookDifficultyName(difficulty)}】资格（需该科 A 档进度与熟练达标）。` };
    }
    state.money -= cost;
    state.textbookProject = {
      mode, bookId: book ? book.id : null, module, style: style || null, difficulty,
      leadId, studentIds: sids, weeksLeft: weeks, totalWeeks: weeks,
      ideas: [], inspirationBonus: 0, priorInspiration: book ? (book.inspirationBonus || 0) : 0,
      startWeek: state.week, startedSeason: seasonOf(state.week)
    };
    pushLog(`[[b:校本教辅]]：${mode === 'revise' ? '开始修订' : '开始编研'}《${textbookTitle(module, style, mode === 'revise' ? book.edition + 1 : 1, difficulty)}》，主编 ${textbookLeadName(leadId)}。`);
    save();
    return { ok: true, project: state.textbookProject };
  }
  function textbookTitle(module, style, edition, difficulty) {
    const sn = style ? (STYLE_DEFS.find(x => x.id === style) || {}).name : '';
    const ed = edition >= 3 ? '经典版' : edition === 2 ? '修订版' : '初版';
    const dn = difficulty ? textbookDifficultyName(difficulty) + '·' : '';
    return `${dn}${module}${sn ? '·' + sn : ''}校本教辅（${ed}）`;
  }
  function ideaLibraryMatch(entry, mod, style) {
    if (!entry) return null;
    const exact = entry.module === mod && (!style || entry.style === style);
    const partial = entry.module === mod || (!!style && entry.style === style);
    return exact ? 'exact' : partial ? 'partial' : null;
  }
  function ideaLibraryBonus(entry, match) {
    const pot = Math.max(1, Math.min(3, entry.potency || 1));
    return match === 'exact' ? 20 + 4 * (pot - 1) : 10 + 2 * (pot - 1);
  }
  function addIdeaLibraryEntry(style, module, gainUse) {
    if (!style || !module) return null;
    state.ideaLibrary = state.ideaLibrary || [];
    let e = state.ideaLibrary.find(x => x && x.style === style && x.module === module);
    if (!e) {
      e = { id: 'il' + (state.nextIdeaId || 1), style, module, potency: 1, uses: 0, usedCount: 0, createdWeek: state.week, createdSeason: seasonOf(state.week) };
      state.nextIdeaId = (state.nextIdeaId || 1) + 1;
      state.ideaLibrary.push(e);
    } else if (gainUse) {
      e.potency = Math.min(3, (e.potency || 1) + 1);
    }
    if (gainUse) e.uses = (e.uses || 0) + 1;
    e.lastWeek = state.week;
    return e;
  }
  function useLibraryIdea(entryId) {
    const proj = state.textbookProject;
    if (!proj) return { ok: false, msg: '当前没有进行中的教辅项目。' };
    if ((proj.ideas || []).length >= TEXTBOOK.maxInspiration) return { ok: false, msg: `每个教辅项目最多融合 ${TEXTBOOK.maxInspiration} 个灵感。` };
    const entries = state.ideaLibrary || [];
    const entry = entries.find(x => x.id === entryId);
    if (!entry) return { ok: false, msg: '找不到该灵感库条目。' };
    if ((entry.uses || 0) <= 0) return { ok: false, msg: '该灵感当前没有可用次数，先去成功讨论一次同组合灵感。' };
    if ((proj.libraryIds || []).includes(entryId)) return { ok: false, msg: '该灵感已经用于本项目。' };
    const match = ideaLibraryMatch(entry, proj.module, proj.style);
    if (!match) return { ok: false, msg: '该灵感与当前教辅的学科或风格不匹配。' };
    const bonus = ideaLibraryBonus(entry, match);
    proj.ideas = proj.ideas || [];
    proj.ideas.push({ id: entryId + ':lib:' + state.week, style: entry.style, module: entry.module, match: match === 'exact', source: 'library', entryId, bonus });
    proj.libraryIds = proj.libraryIds || [];
    proj.libraryIds.push(entryId);
    proj.inspirationBonus = (proj.inspirationBonus || 0) + bonus;
    entry.uses = Math.max(0, (entry.uses || 0) - 1);
    entry.usedCount = (entry.usedCount || 0) + 1;
    entry.lastUsedSeason = seasonOf(state.week);
    pushLog(`[[b:灵感库]]：把成熟灵感「${styleNameOf(entry.style)} × ${entry.module}」用于教辅，质量 +${bonus}（${match === 'exact' ? '完美契合' : '部分契合'}）。`);
    save();
    return { ok: true, bonus, match };
  }
  function useIdeaForTextbook() {
    const p = state.pendingIdea, proj = state.textbookProject;
    if (!p || !proj) return { ok: false, msg: '当前没有可投入的灵感或进行中的教辅项目。' };
    if ((proj.ideas || []).length >= TEXTBOOK.maxInspiration) return { ok: false, msg: `每个教辅项目最多融合 ${TEXTBOOK.maxInspiration} 个灵感。` };
    const stu = findStudent(p.sid);
    const match = p.module === proj.module || (!!proj.style && p.style === proj.style);
    const sp = stu ? Math.max(0, Math.min(100, (stu.styleProf && stu.styleProf[p.style]) || 0)) : 0;
    const bonus = match ? 20 + Math.round(10 * sp / 100) : 8 + Math.round(4 * (p.chance || 0));
    proj.ideas = proj.ideas || [];
    proj.ideas.push({ id: p.sid + ':' + p.style + ':' + p.module + ':' + state.week, style: p.style, module: p.module, match, bonus });
    proj.inspirationBonus = (proj.inspirationBonus || 0) + bonus;
    // 提案者获得顿悟与部分风格熟练；其余学生不再拿本次讨论收益
    state.epiphany = state.epiphany || {};
    state.affinityPractice = state.affinityPractice || {};
    const key = affinityKey(p.style, p.module);
    state.epiphany[key] = true;
    state.affinityPractice[key] = Math.max(state.affinityPractice[key] || 0, AFFINITY_DISCOVER_COUNT);
    addIdeaLibraryEntry(p.style, p.module, false);
    if (stu && stu.styleProf) stu.styleProf[p.style] = Math.min(100, (stu.styleProf[p.style] || 0) + Math.round(IDEA.winStyle * 0.7));
    state.lastIdea = { ok: true, name: p.name, style: p.styleName, module: p.module, week: state.week, usedForTextbook: true };
    state.pendingIdea = null;
    pushLog(`[[b:校本教辅]]：把 ${p.name} 的灵感「${p.styleName} × ${p.module}」融入教辅，质量 +${bonus}（${match ? '高度契合' : '一般素材'}）。`);
    save();
    return { ok: true, bonus, match };
  }
  function grantTextbookAuthorBenefits(p) {
    const auths = (p.studentIds || []).map(findStudent).filter(Boolean);
    const weeks = p.totalWeeks || 4;
    auths.forEach(s => {
      const mod = p.module;
      let xpGain;
      if (mod === EXPERIMENT.module) {
        xpGain = Math.round(60 * weeks);
        s.xp[mod] = Math.max(s.xp[mod] || 0, Math.min(MAX_XP, (s.xp[mod] || 0) + xpGain));
        s.prof[mod] = Math.min(100, (s.prof[mod] || 0) + TEXTBOOK.authorWeeklyProf * weeks);
      } else {
        const base = studyBase(ACTS.class, s, mod);
        xpGain = Math.max(1, Math.round(base * weeks));
        const before = clampXP(s.xp[mod] || 0);
        s.xp[mod] = clampXP(before + xpGain);
        xpGain = s.xp[mod] - before;
        s.prof[mod] = Math.min(100, (s.prof[mod] || 0) + TEXTBOOK.authorWeeklyProf * weeks);
        if (p.style) s.styleProf[p.style] = Math.min(100, (s.styleProf[p.style] || 0) + TEXTBOOK.authorWeeklyStyle * weeks);
      }
      s.textbookAuthorCount = (s.textbookAuthorCount || 0) + 1;
      observeDaily(s, mod);
    });
  }
  function textbookDifficultyMatches(s, book) {
    if (!s || !book) return false;
    const def = textbookDifficultyDef(book.difficulty || 'first');
    const t = TIERS[tierIndex((s.xp || {})[book.module] || 0)];
    return def.minTiers.includes(t);
  }
  function textbookTargetXpFor(s, book) {
    if (!s || !book) return 0;
    const def = textbookDifficultyDef(book.difficulty || 'first');
    const t = tierIndex((s.xp || {})[book.module] || 0);
    const cur = (s.xp || {})[book.module] || 0;
    if (def.id === 'first') return t <= 1 ? TIER_XP[2] : 0;
    if (def.id === 'second') return t === 2 ? TIER_XP[3] : 0;
    if (def.id === 'advanced') {
      if (t === 3) return TIER_XP[4];
      if (t === 4 && cur < MAX_XP && (book.quality || 0) >= TEXTBOOK.classicQuality) return MAX_XP;
    }
    return 0;
  }
  function textbookCanGainInsight(s, book) {
    if (!s || !book || book.retired || s.sick || s.leave) return false;
    if ((book.quality || 0) < textbookDifficultyDef(book.difficulty || 'first').minQuality) return false;
    if (!textbookDifficultyMatches(s, book)) return false;
    if (s.textbookLeapt && s.textbookLeapt[book.id]) return false;
    return textbookTargetXpFor(s, book) > ((s.xp || {})[book.module] || 0);
  }
  function textbookInsightThreshold(book) {
    return textbookDifficultyDef(book && book.difficulty || 'first').threshold;
  }
  function textbookInsightGain(s, book, viaStudy) {
    const def = textbookDifficultyDef(book.difficulty || 'first');
    const q = Math.max(0, Math.min(1, (book.quality || 0) / 100));
    const prof = Math.max(0, Math.min(100, (s.prof && s.prof[book.module]) || 0));
    const base = viaStudy ? TEXTBOOK.studyInsightBase : TEXTBOOK.passiveInsightBase;
    return q * q * base * (0.8 + 0.4 * prof / 100) * def.insightMul * rnd(1 - TEXTBOOK.insightRandom, 1 + TEXTBOOK.insightRandom);
  }
  function textbookTriggerLeap(s, book) {
    const target = textbookTargetXpFor(s, book);
    if (target <= 0) return false;
    const mod = book.module;
    const cur = (s.xp || {})[mod] || 0;
    let capXp;
    if (mod === EXPERIMENT.module) capXp = MAX_XP;
    else {
      const capIdx = TIERS.indexOf(((s.ceil || {})[mod]) || 'S');
      capXp = capIdx >= TIERS.length - 1 ? MAX_XP : TIER_XP[Math.max(0, capIdx)];
    }
    const next = Math.min(capXp, target);
    if (next <= cur) return false;
    s.xp[mod] = clampXP(next);
    s.textbookLeapt = s.textbookLeapt || {};
    s.textbookLeapt[book.id] = true;
    s.textbookInsight = s.textbookInsight || {};
    s.textbookInsight[book.id] = 0;
    book.leaps = (book.leaps || 0) + 1;
    book.leapByStudents = book.leapByStudents || [];
    book.leapByStudents.push({ sid: s.id, week: state.week, xp: s.xp[mod], title: book.title });
    observeDaily(s, mod);
    pushLog(`[[b:校本教辅]]：${s.name} 在《${book.title}》的学习中突然悟通——${mod}知识跃升至 ${TIER_XP[tierIndex(s.xp[mod])]}（${tierIndex(s.xp[mod]) >= 4 ? 'S/S+' : TIERS[tierIndex(s.xp[mod])]}，实际 XP ${s.xp[mod]}）。之后回到正常学习节奏。`);
    return true;
  }
  function applyTextbookInsight(s, book, viaStudy) {
    if (!textbookCanGainInsight(s, book)) return 0;
    const threshold = textbookInsightThreshold(book);
    const value = textbookInsightGain(s, book, viaStudy);
    s.textbookInsight = s.textbookInsight || {};
    s.textbookInsightWeeks = s.textbookInsightWeeks || {};
    const rec = s.textbookInsightWeeks[book.id];
    let add = value;
    if (rec && rec.week === state.week) {
      if (!viaStudy || rec.mode === 'study') return 0;
      add = Math.max(0, value - rec.amount);
      if (add <= 0) return 0;
      rec.amount += add; rec.mode = 'study';
    } else {
      s.textbookInsightWeeks[book.id] = { week: state.week, amount: value, mode: viaStudy ? 'study' : 'daily' };
    }
    s.textbookInsight[book.id] = (s.textbookInsight[book.id] || 0) + add;
    if (s.textbookInsight[book.id] >= threshold) textbookTriggerLeap(s, book);
    return add;
  }
  function applyTextbookAuthorBoost(s, book) {
    if (!s || !book) return false;
    const mod = book.module;
    const cur = (s.xp || {})[mod] || 0;
    const def = textbookDifficultyDef(book.difficulty || 'first');
    let target = TIER_XP[TIERS.indexOf(def.targetTier)];
    if (def.id === 'advanced' && cur >= TIER_XP[4] && (book.quality || 0) >= TEXTBOOK.classicQuality) target = MAX_XP;
    const capIdx = TIERS.indexOf(((s.ceil || {})[mod]) || 'S');
    const capXp = mod === EXPERIMENT.module ? MAX_XP : (capIdx >= TIERS.length - 1 ? MAX_XP : TIER_XP[Math.max(0, capIdx)]);
    let nextXp;
    if (cur < target) nextXp = Math.min(capXp, target);
    else nextXp = Math.min(capXp, cur + (TEXTBOOK.authorBoost[def.id] || 0));
    if (nextXp > cur) s.xp[mod] = clampXP(nextXp);
    s.prof[mod] = Math.min(100, (s.prof[mod] || 0) + (def.id === 'first' ? 5 : def.id === 'second' ? 8 : 12));
    if (book.style) { s.styleProf = s.styleProf || {}; s.styleProf[book.style] = Math.min(100, (s.styleProf[book.style] || 0) + (def.id === 'first' ? 3 : def.id === 'second' ? 5 : 8)); }
    s.textbookAuthorBoostCount = (s.textbookAuthorBoostCount || 0) + 1;
    observeDaily(s, mod);
    pushLog(`[[b:校本教辅]]：作者 ${s.name} 成书即得【${def.name}】作者成果提升，${mod}知识 ${cur} → ${s.xp[mod]}（实得 ${s.xp[mod] - cur} XP），熟练与风格同步提升。`);
    return true;
  }
  function textbookStageName(s, book) {
    if (s.textbookLeapt && s.textbookLeapt[book.id]) return '已质变';
    if (!textbookDifficultyMatches(s, book)) return '难度不匹配';
    const target = textbookTargetXpFor(s, book);
    if (target <= 0) return '已越过跃升目标';
    const cur = (s.textbookInsight && s.textbookInsight[book.id]) || 0;
    const th = textbookInsightThreshold(book);
    const r = th > 0 ? cur / th : 0;
    if (r < 0.2) return '初识';
    if (r < 0.45) return '有体会';
    if (r < 0.7) return '渐入佳境';
    if (r < 0.9) return '若有所悟';
    return '水到渠成';
  }
  function tickTextbookProject() {
    const p = state.textbookProject;
    if (!p) return;
    // v10：作者若病假/请假，项目当周暂停（编写不能当逃课）
    const authorsNow = (p.studentIds || []).map(findStudent);
    if (authorsNow.some(s => !s || s.sick || s.leave)) { p.pausedWeeks = (p.pausedWeeks || 0) + 1; return; }
    p.weeksLeft = (p.weeksLeft || 1) - 1;
    if (p.weeksLeft > 0) return;
    grantTextbookAuthorBenefits(p);
    let base = textbookQualityBase(p.module, p.style, p.leadId, p.studentIds);
    const old = p.bookId ? (state.textbooks || []).find(b => b.id === p.bookId) : null;
    if (old) base = Math.min(TEXTBOOK.noInspirationCap, Math.max(old.baseQuality || 0, base) + 6);
    const insp = Math.min(50, (p.priorInspiration || 0) + (p.inspirationBonus || 0));
    const fbPrior = old ? (old.feedbackBonus || 0) : 0;
    const quality = Math.max(0, Math.min(100, Math.round(base + insp + fbPrior)));
    const difficulty = p.difficulty || (old && old.difficulty) || 'first';
    let book;
    if (old) {
      old.authorNames = p.studentIds.map(id => { const ss = findStudent(id); return ss ? ss.name : '往届学生'; });
      old.baseQuality = base; old.inspirationBonus = insp; old.quality = quality;
      old.edition = (old.edition || 1) + 1; old.leadId = p.leadId; old.authors = p.studentIds.slice();
      old.style = p.style; old.difficulty = difficulty;
      old.title = textbookTitle(p.module, p.style, old.edition, difficulty); old.leadName = textbookLeadName(p.leadId);
      old.revisedSeason = seasonOf(state.week); old.revisedWeek = state.week;
      old.reviseCount = (old.reviseCount || 0) + 1;
      old.lastIdeas = (p.ideas || []).map(x => ({ ...x }));
      book = old;
    } else {
      book = {
        id: 'tb' + (state.nextTextbookId || 1), title: textbookTitle(p.module, p.style, 1, difficulty),
        module: p.module, style: p.style, difficulty, edition: 1, baseQuality: base, inspirationBonus: insp, quality,
        leadId: p.leadId, authors: p.studentIds.slice(), authorNames: p.studentIds.map(id => { const ss = findStudent(id); return ss ? ss.name : '学生'; }), leadName: textbookLeadName(p.leadId), createdSeason: seasonOf(state.week), createdWeek: state.week,
        usageTotal: 0, ordinaryUses: 0, leaps: 0, leapByStudents: [],
        feedbackBonus: 0, feedbackByStudents: [], feedbackTotal: 0,
        usageBySeason: {}, ideas: (p.ideas || []).map(x => ({ ...x })), retired: false
      };
      state.nextTextbookId = (state.nextTextbookId || 1) + 1;
      state.textbooks.push(book);
    }
    state.textbookProject = null;
    state.lastTextbookResult = { id: book.id, quality: book.quality, edition: book.edition, title: book.title, difficulty };
    if (p.leadId === 'main') gainCoachXp(30, '校本教辅编研');
    else { const lc = (state.coachList || []).find(x => x.id === p.leadId); if (lc) lc.textbookCount = (lc.textbookCount || 0) + 1; }
    addFame(book.quality >= TEXTBOOK.classicQuality ? 6 : 2);
    // 作者处理完正事后直接获得作者成果提升（不占任何名额）
    (p.studentIds || []).forEach(id => { const s = findStudent(id); if (s) applyTextbookAuthorBoost(s, book); });
    pushLog(`[[b:校本教辅]]：《${book.title}》完成，质量 ${book.quality}／100${insp ? `（灵感 +${insp}）` : ''}；难度 ${textbookDifficultyName(difficulty)}，作者已获得成书成果提升。`);
  }
  function isAdvancedTextbookUser(s, book) {
    if (!s || !book) return false;
    const mod = book.module;
    if (mod === EXPERIMENT.module) return (s.xp[mod] || 0) >= TIER_XP[3];
    return tierIndex((s.xp[mod] || 0)) >= 3;   // A / S / S+
  }
  function applyTextbookFeedback(s, book) {
    if (!s || !book || book.retired) return false;
    if (!isAdvancedTextbookUser(s, book)) return false;
    book.feedbackByStudents = book.feedbackByStudents || [];
    if (book.feedbackByStudents.includes(s.id)) return false;
    if ((book.feedbackTotal || 0) >= TEXTBOOK.feedbackMax) return false;
    if ((book.quality || 0) >= 100) return false;
    book.feedbackByStudents.push(s.id);
    book.feedbackTotal = (book.feedbackTotal || 0) + 1;
    book.feedbackBonus = (book.feedbackBonus || 0) + 1;
    book.quality = Math.min(100, (book.quality || 0) + 1);
    // 质量越过门槛时，立即刷新资格（当年名额若尚未发放则给到当前档位；已用名额不额外补充）
    if (!book.breakthroughCapable && book.quality >= TEXTBOOK.lowQuality) {
      book.breakthroughCapable = true;
      book.breakthroughsLeft = Math.max(book.breakthroughsLeft || 0, textbookSlotCap(book.quality));
    }
    if (!book.masteryCapable && book.quality >= TEXTBOOK.classicQuality) {
      book.masteryCapable = true;
      book.masteriesLeft = Math.max(book.masteriesLeft || 0, textbookMasterySlots(book.quality));
    }
    pushLog(`[[b:校本教辅]]：${s.name} 使用《${book.title}》后给出了反馈，教辅质量 +1 → ${book.quality}。`);
    return true;
  }
  function textbookDailyBonus(stu, module, kind) {
    if (!stu || !module) return 0;
    if (kind === 'experiment' && module !== EXPERIMENT.module) return 0;
    const map = state.textbookAssign && state.textbookAssign[stu.groupId];
    const id = map && map[module];
    if (!id) return 0;
    const b = (state.textbooks || []).find(x => x.id === id && !x.retired);
    if (!b) return 0;
    if (!textbookDifficultyMatches(stu, b)) return 0;   // v10：低/高难度越级使用不生效
    return Math.max(0, Math.min(TEXTBOOK.dailyMaxBonus, Math.max(0, (b.quality - 40) / 60) * TEXTBOOK.dailyMaxBonus));
  }
  function noteTextbookDailyUse(stu, module) {
    if (!stu) return;
    const map = state.textbookAssign && state.textbookAssign[stu.groupId];
    const id = map && map[module];
    if (!id) return;
    const b = (state.textbooks || []).find(x => x.id === id && !x.retired);
    if (!b) return;
    b.dailyUses = (b.dailyUses || 0) + 1;
    b.heritage = (b.heritage || 0) + 1;
    const sn = seasonOf(state.week);
    b.usageBySeason = b.usageBySeason || {};
    b.usageBySeason[sn] = (b.usageBySeason[sn] || 0) + 1;
    applyTextbookFeedback(stu, b);
    if (textbookCanGainInsight(stu, b)) applyTextbookInsight(stu, b, false);
  }
  function textbookWeeklyStudy(bookId, sid) {
    const b = (state.textbooks || []).find(x => x.id === bookId && !x.retired);
    const s = findStudent(sid);
    if (!b) return { ok: false, msg: '找不到这本教辅。' };
    if (!s) return { ok: false, msg: '找不到该学生。' };
    if (s.sick || s.leave) return { ok: false, msg: '该学生不在校，不能安排普通研习。' };
    const def = textbookDifficultyDef(b.difficulty || 'first');
    if (!textbookDifficultyMatches(s, b)) return { ok: false, msg: `难度不匹配：这本【${def.name}】教辅不适合该生当前等级。` };
    if ((b.quality || 0) < def.minQuality) return { ok: false, msg: `教辅质量低于${def.minQuality}，不能安排普通研习。` };
    s.textbookStudyWeek = s.textbookStudyWeek || {};
    if (s.textbookStudyWeek[b.id] === state.week) return { ok: false, msg: '该学生本周已经普通研习过这本书。' };
    const g = state.groups.find(x => x.id === s.groupId);
    if (!g) return { ok: false, msg: '该学生不在分组中。' };
    if (g.stamina < 1) return { ok: false, msg: '组体力不足：本周普通研习需要 1 点组体力。' };
    g.stamina -= 1;
    const mod = b.module;
    const authorMul = (b.authors || []).includes(sid) ? TEXTBOOK.authorSpeedMul : 1;
    const q = Math.max(0.4, b.quality / 100);
    const before = clampXP(s.xp[mod] || 0);
    const gain = Math.max(1, Math.round(40 * q * authorMul));
    s.xp[mod] = clampXP(before + gain);
    s.prof[mod] = Math.min(100, (s.prof[mod] || 0) + Math.max(1, Math.round((1 + q) * authorMul)));
    if (b.style) { s.styleProf = s.styleProf || {}; s.styleProf[b.style] = Math.min(100, (s.styleProf[b.style] || 0) + 1); }
    s.textbookStudyWeek[b.id] = state.week;
    s.textbookReads = s.textbookReads || {}; s.textbookReads[b.id] = true;
    b.usageTotal = (b.usageTotal || 0) + 1; b.ordinaryUses = (b.ordinaryUses || 0) + 1; b.heritage = (b.heritage || 0) + 1;
    const sn = seasonOf(state.week); b.usageBySeason = b.usageBySeason || {}; b.usageBySeason[sn] = (b.usageBySeason[sn] || 0) + 1;
    applyTextbookFeedback(s, b);
    const ins = applyTextbookInsight(s, b, true);
    observeDaily(s, mod);
    pushLog(`[[b:校本教辅]]：${s.name} 本周普通研习《${b.title}》，${mod} 知识 +${Math.max(0, s.xp[mod] - before)}${ins > 0 ? `，感悟 +${ins.toFixed(1)}` : ''}。`);
    save();
    return { ok: true, xp: Math.max(0, s.xp[mod] - before), insight: ins };
  }
  function assignTextbook(gid, module, bookId) {
    const g = state.groups.find(x => x.id === gid);
    if (!g) return { ok: false, msg: '分组不存在。' };
    if (module === EXPERIMENT.module && !experimentUnlocked()) return { ok: false, msg: '实验尚未解锁。' };
    state.textbookAssign = state.textbookAssign || {};
    state.textbookAssign[gid] = state.textbookAssign[gid] || {};
    if (!bookId) { delete state.textbookAssign[gid][module]; save(); return { ok: true }; }
    const b = (state.textbooks || []).find(x => x.id === bookId && !x.retired && x.module === module);
    if (!b) return { ok: false, msg: '找不到匹配科目的成书教材。' };
    state.textbookAssign[gid][module] = bookId;
    save();
    return { ok: true };
  }
  function textbookStudyWeeks(mode) {
    if (mode === 'mastery') return TEXTBOOK.masteryStudyWeeks;
    return mode === 'breakthrough' ? TEXTBOOK.breakthroughStudyWeeks : TEXTBOOK.ordinaryStudyWeeks;
  }
  function startTextbookStudy(bookId, sid, mode) {
    const b = (state.textbooks || []).find(x => x.id === bookId && !x.retired);
    const s = findStudent(sid);
    if (!b) return { ok: false, msg: '找不到这本教辅。' };
    if (!s) return { ok: false, msg: '找不到该学生。' };
    if ((state.textbookStudies || []).some(x => x.sid === sid)) return { ok: false, msg: '该学生已在上一个教辅研习中。' };
    if (!['normal', 'breakthrough', 'mastery'].includes(mode)) mode = 'normal';
    if (mode === 'normal' && !textbookNormalEligible(s, b)) return { ok: false, msg: '普通研习门槛未达到：该科知识 B 档、熟练 40（实验按已达途径 60%/熟练40）。' };
    if (mode === 'mastery') {
      if (!textbookMasteryEligible(s, b)) return { ok: false, msg: '竞赛级研习门槛未达到：需经典版教辅（质量≥85）、该科已 S 档且尚未满 S+（XP<2650）、熟练≥85，并完成本书普通研习。' };
      if ((b.masteriesLeft || 0) <= 0) return { ok: false, msg: '本版本本学年的竞赛级名额已用完。' };
    }
    if (mode === 'breakthrough') {
      if (!s.textbookReads || !s.textbookReads[b.id]) return { ok: false, msg: '突破研习前必须先完成本书的普通研习。' };
      if (!textbookBreakthroughEligible(s, b)) return { ok: false, msg: '突破门槛未达到：已确认 S 上限、当前 A 档前50%、熟练65（实验按达到上限/熟练70）。' };
      const author = (b.authors || []).includes(sid) && !(b.authorQuotaUsed || []).includes(sid);
      if (!author && (b.breakthroughsLeft || 0) <= 0) return { ok: false, msg: '本版本本学年的突破名额已用完。' };
    }
    const g = state.groups.find(x => x.id === s.groupId);
    if (!g) return { ok: false, msg: '该学生不在分组中。' };
    const weeks = textbookStudyWeeks(mode);
    if (g.stamina < weeks) return { ok: false, msg: `当前组体力不足：本次研习需要 ${weeks} 点（${mode === 'breakthrough' ? '突破' : '普通'}，${weeks} 周）。` };
    g.stamina -= weeks;
    const author = (b.authors || []).includes(sid);
    const st = { id: 'ts' + Date.now() + '_' + Math.floor(Math.random() * 1000), bookId, sid, mode, weeksLeft: weeks, totalWeeks: weeks, author, startedWeek: state.week };
    state.textbookStudies.push(st);
    pushLog(`[[b:校本教辅]]：${s.name} 开始${mode === 'mastery' ? '竞赛级' : mode === 'breakthrough' ? '突破' : '普通'}研习《${b.title}》（${weeks} 周）。`);
    save();
    return { ok: true, study: st };
  }
  function finishTextbookStudy(st) {
    const b = (state.textbooks || []).find(x => x.id === st.bookId && !x.retired);
    const s = findStudent(st.sid);
    if (!b || !s) return;
    const q = Math.max(0.4, b.quality / 100);
    const authorMul = st.author ? TEXTBOOK.authorSpeedMul : 1;
    if (st.mode === 'mastery') {
      if (!textbookMasteryEligible(s, b) || (b.masteriesLeft || 0) <= 0) {
        pushLog(`[[warn:校本教辅]]：${s.name} 完成竞赛级研习时已不满足条件或名额已用完，本次未生效。`);
        return;
      }
      b.masteriesLeft = Math.max(0, (b.masteriesLeft || 0) - 1);
      const before = clampXP(s.xp[b.module] || 0);
      s.xp[b.module] = clampXP(Math.min(MAX_XP, Math.max(before, TIER_XP[4]) + 300));
      s.prof[b.module] = Math.min(100, (s.prof[b.module] || 0) + 3);
      b.masteriesUsed = b.masteriesUsed || [];
      b.masteriesUsed.push({ sid: s.id, week: state.week, season: seasonOf(state.week), xp: s.xp[b.module] });
      b.usageTotal = (b.usageTotal || 0) + 1; b.heritage = (b.heritage || 0) + 1;
      const sn0 = seasonOf(state.week); b.usageBySeason = b.usageBySeason || {}; b.usageBySeason[sn0] = (b.usageBySeason[sn0] || 0) + 1;
      observeDaily(s, b.module);
      applyTextbookFeedback(s, b);
      pushLog(`[[b:校本教辅]]：${s.name} 完成《${b.title}》竞赛级研习，${b.module} 知识 XP ${before} → ${s.xp[b.module]}（S 段之后继续成长，知识得分率 ${(knowledgeRate(s, b.module) * 100).toFixed(1)}%）。`);
      return;
    }
    if (st.mode === 'normal') {
      const before = clampXP(s.xp[b.module] || 0);
      let gain = Math.round(TEXTBOOK.studyXpBase * q * authorMul);
      if (b.module === EXPERIMENT.module) s.xp[b.module] = Math.max(before, Math.min(MAX_XP, before + gain));
      else s.xp[b.module] = clampXP(before + gain);
      s.prof[b.module] = Math.min(100, (s.prof[b.module] || 0) + Math.round(TEXTBOOK.studyProf * q * authorMul));
      if (b.style && s.styleProf) s.styleProf[b.style] = Math.min(100, (s.styleProf[b.style] || 0) + Math.round(TEXTBOOK.studyStyle * q * authorMul));
      s.textbookReads = s.textbookReads || {}; s.textbookReads[b.id] = true;
      b.ordinaryUses = (b.ordinaryUses || 0) + 1; b.achievements = b.achievements || {};
      applyTextbookFeedback(s, b);
    } else {
      const author = (b.authors || []).includes(st.sid);
      const authorQuota = author && !(b.authorQuotaUsed || []).includes(st.sid);
      if (!authorQuota && (b.breakthroughsLeft || 0) <= 0) {
        pushLog(`[[warn:校本教辅]]：${s.name} 完成研习时《${b.title}》本年突破名额已用完，本次未触发突破。`);
        return;
      }
      if (authorQuota) { b.authorQuotaUsed = b.authorQuotaUsed || []; b.authorQuotaUsed.push(st.sid); }
      else b.breakthroughsLeft = Math.max(0, (b.breakthroughsLeft || 0) - 1);
      if (b.module === EXPERIMENT.module) {
        s.xp[b.module] = Math.max(s.xp[b.module] || 0, Math.min(MAX_XP, (s.xp[b.module] || 0) + Math.round(200 * q * authorMul)));
        s.prof[b.module] = Math.min(100, (s.prof[b.module] || 0) + Math.round(8 * q));
      } else {
        const before = clampXP(s.xp[b.module] || 0);
        s.xp[b.module] = clampXP(TIER_XP[4]);
        s.prof[b.module] = Math.min(100, (s.prof[b.module] || 0) + Math.round(8 * q));
        if (b.style && s.styleProf) s.styleProf[b.style] = Math.min(100, (s.styleProf[b.style] || 0) + Math.round(5 * q));
        pushLog(`[[b:校本教辅]]：${s.name} 完成《${b.title}》突破，${b.module} 知识 ${before} → ${s.xp[b.module]}。`);
      }
      b.breakthroughsUsed = b.breakthroughsUsed || [];
      b.breakthroughsUsed.push({ sid: s.id, week: state.week, season: seasonOf(state.week), author: !!authorQuota });
      applyTextbookFeedback(s, b);
    }
    b.usageTotal = (b.usageTotal || 0) + 1;
    b.heritage = (b.heritage || 0) + 1;
    const sn = seasonOf(state.week);
    b.usageBySeason = b.usageBySeason || {};
    b.usageBySeason[sn] = (b.usageBySeason[sn] || 0) + 1;
    observeDaily(s, b.module);
  }
  function tickTextbookStudies() {
    if (!state.textbookStudies || !state.textbookStudies.length) return;
    const active = [];
    state.textbookStudies.forEach(st => {
      st.weeksLeft = (st.weeksLeft || 1) - 1;
      if (st.weeksLeft > 0) { active.push(st); return; }
      finishTextbookStudy(st);
    });
    state.textbookStudies = active;
  }
  function resetTextbookYearSlots() {
    (state.textbooks || []).forEach(b => {
      b.breakthroughsLeft = b.breakthroughCapable && b.quality >= TEXTBOOK.lowQuality ? textbookSlotCap(b.quality) : 0;
      b.masteriesLeft = b.masteryCapable ? textbookMasterySlots(b.quality) : 0;
    });
  }
  function textbookStudyInfo(sid, bookId) {
    const s = findStudent(sid), b = (state.textbooks || []).find(x => x.id === bookId);
    if (!s || !b) return null;
    const def = textbookDifficultyDef(b.difficulty || 'first');
    const insight = (s.textbookInsight && s.textbookInsight[b.id]) || 0;
    return {
      difficulty: def.id, difficultyName: def.name, threshold: def.threshold,
      insight, stage: textbookStageName(s, b), targetXP: textbookTargetXpFor(s, b),
      matches: textbookDifficultyMatches(s, b),
      leapt: !!(s.textbookLeapt && s.textbookLeapt[b.id]),
      canGainInsight: textbookCanGainInsight(s, b),
      canStudy: !s.sick && !s.leave && textbookDifficultyMatches(s, b) && (b.quality || 0) >= def.minQuality && !(s.textbookStudyWeek && s.textbookStudyWeek[b.id] === state.week),
      author: (b.authors || []).includes(sid)
    };
  }

  /* ====================== 里程碑 ====================== */
  const MS_QUOTE = {
    A: '「他好像突然开窍了。」',
    S: '「这个孩子，可能真的能走很远。」',
    prof: '「这道题他闭着眼都能做。」',
    省一: '「省一，咱们学校多少年没有过了。」',
    省队: '「省队名单上有他的名字。」',
    金牌: '「金牌。拍照的时候手都在抖。」'
  };

  function pushMilestone(key, title, quote) {
    state.milestones = state.milestones || {};
    if (state.milestones[key]) return false;
    state.milestones[key] = 1;
    state.milestoneQueue = state.milestoneQueue || [];
    state.milestoneQueue.push({ key, title, quote });
    pushLog(`[[b:里程碑]] ${title}`);
    return true;
  }

  /** 每周检查一次：模块首次到 A/S、熟练满 100、学生首次省一/省队/金牌 */
  function checkMilestones() {
    state.students.forEach(stu => {
      MODULES.forEach(m => {
        // 里程碑只反映「教练能看到/推断出的档位」，不能泄露真实 XP 等级
        const tier = measureDisplay(stu, m).tier;
        if (tier !== '?' && TIERS.indexOf(tier) >= TIERS.indexOf('A')) {
          pushMilestone(`A:${stu.id}:${m}`, `${stu.name} · ${m} 首次到 A`, MS_QUOTE.A);
        }
        if (tier === 'S') {
          pushMilestone(`S:${stu.id}:${m}`, `${stu.name} · ${m} 封顶 S`, MS_QUOTE.S);
        }
        if ((stu.prof[m] || 0) >= 100) {
          pushMilestone(`P:${stu.id}:${m}`, `${stu.name} · ${m} 熟练满 100`, MS_QUOTE.prof);
        }
      });
      (stu.contestLog || []).forEach(c => {
        if (c.award === '省一') pushMilestone(`C1:${stu.id}`, `${stu.name} · 首次省一`, MS_QUOTE['省一']);
        if (c.qualified) pushMilestone(`C2:${stu.id}`, `${stu.name} · 首次进省队`, MS_QUOTE['省队']);
        if (c.award === '金牌') pushMilestone(`C3:${stu.id}`, `${stu.name} · 首枚金牌`, MS_QUOTE['金牌']);
      });
    });
  }

  function takeMilestoneToasts() {
    const list = (state.milestoneQueue || []).slice();
    state.milestoneQueue = [];
    return list;
  }

  /* ====================== 知识观测（测量层） ====================== */

  const MEASURE_TIER_RATE = { D: 0.32, C: 0.49, B: 0.64, A: 0.76, S: 0.90 };
  function measureRecency(age) {
    for (const [w, k] of MEASURE.decay) if (age <= w) return k;
    return 0;
  }
  function measureInit(stu) { if (!stu.measure || typeof stu.measure !== 'object') stu.measure = {}; }

  function measureEvidence(stu, mod) {
    measureInit(stu);
    const rec = stu.measure[mod];
    if (!rec || !rec.obs || !rec.obs.length) return { evidence: 0, examE: 0, dailyE: 0, rec: null };
    let examE = 0, dailyE = 0;
    rec.obs.forEach(o => {
      const k = (o.k || 0) * measureRecency(Math.max(0, state.week - o.w));
      if (o.daily) dailyE += k; else examE += k;
    });
    dailyE = Math.min(MEASURE.capDaily, dailyE);
    return { evidence: examE + dailyE, examE, dailyE, rec };
  }

  function measureStateOf(evidence, examE) {
    const T = MEASURE.tiers;
    // 「精确」只由考试/竞赛证据决定：日常上限 1.9 + 入学记录 1.0 只能到「大概」
    const serious = (examE === undefined) ? evidence : examE;
    if (serious >= (MEASURE.exactSerious || T.exact)) return 'exact';
    // 「大概」必须还有 8 周内的考试/竞赛证据（衰减到 0.6 以下即回落到粗估），
    // 否则日常封顶 1.9 + 十几周前的旧考试 0.3 会一直把状态卡在“大概”。
    if (evidence >= T.approx && serious >= 0.6) return 'approx';
    if (evidence >= T.rough) return 'rough';
    return 'none';
  }

  function rateToTier(rate) {
    const order = TIERS;
    let idx = 0;
    for (let i = 0; i < order.length; i++) if (rate >= MEASURE_TIER_RATE[order[i]] - 0.001) idx = i;
    const lo = MEASURE_TIER_RATE[order[idx]];
    const hi = idx + 1 < order.length ? MEASURE_TIER_RATE[order[idx + 1]] : 1;
    const p = Math.max(0, Math.min(1, (rate - lo) / Math.max(0.01, hi - lo)));
    return { tier: order[idx], progress: Math.round(p * 100) / 100 };
  }

  /** 界面用的估计：包含光环（峰值锚定）与勤奋调制 */
  function measureDisplay(stu, mod) {
    const { evidence, examE, rec } = measureEvidence(stu, mod);
    const stateOf = measureStateOf(evidence, examE);
    if (!rec || rec.est == null || !(rec.obs || []).length) {
      return { state: 'none', tier: '?', progress: 0, evidence, shown: null, serious: 0, lastWeek: null, lastSeriousWeek: null, ageWeeks: null, range: [] };
    }
    const dil = stu.dil || 1;
    const floor = (rec.peak || 0) - (MEASURE.peakBand - 0.10 * (dil - 0.75));
    const shown = Math.max(rec.est, floor, 0);
    const seriousObs = (rec.obs || []).filter(o => !o.daily);
    const lastWeek = (rec.obs || []).reduce((mx, o) => Math.max(mx, o.w), 0);
    const lastSeriousWeek = seriousObs.length ? seriousObs.reduce((mx, o) => Math.max(mx, o.w), 0) : null;
    // 档位始终显示「最近一次观测」的结果；过期与否由 state 表达（tooltip 会写上次评测时间）
    const tp = rateToTier(shown);
    // 基础印象：证据过期/不足时也给出「±1 档」的粗略范围，永远不显示空白
    const idx = TIERS.indexOf(tp.tier);
    const range = stateOf === 'none'
      ? TIERS.slice(Math.max(0, idx - 1), Math.min(TIERS.length, idx + 2))
      : [tp.tier];
    return {
      state: stateOf, tier: tp.tier, progress: tp.progress, evidence, shown, range,
      serious: seriousObs.length, lastWeek, lastSeriousWeek,
      ageWeeks: Math.max(0, state.week - lastWeek)
    };
  }

  /** 记一次观测：serious=true 是考试/竞赛，false 是日常 */
  function observeMeasure(stu, mod, rate, weight, serious) {
    measureInit(stu);
    const rec = stu.measure[mod] || (stu.measure[mod] = { obs: [], est: null, peak: 0, bad: 0 });
    rate = Math.max(0, Math.min(1, rate));
    const dil = stu.dil || 1;
    if (rec.est == null) rec.est = rate;
    else {
      const good = rate >= rec.est;
      const goodW = 0.45 + 0.10 * Math.max(0, Math.min(1, (dil - 0.75) / 0.75));
      const w = (good ? goodW : MEASURE.badNews / Math.max(0.5, dil)) * Math.min(1, weight);
      rec.est += (rate - rec.est) * w;
    }
    rec.peak = Math.max(rec.peak || 0, rate);
    if (serious) {
      if (rate < (rec.peak || 0) - MEASURE.breakGap) rec.bad = (rec.bad || 0) + 1;
      else rec.bad = 0;
      const need = dil >= 1.2 ? MEASURE.breakStreakHardWorker : MEASURE.breakStreak;
      if (rec.bad >= need) { rec.peak = rate; rec.est = rate; rec.bad = 0; }
    }
    rec.obs.push({ w: state.week, k: weight, daily: !serious });
    if (rec.obs.length > 24) rec.obs.splice(0, rec.obs.length - 24);
  }

  /** 日常观察：练过这科就记一次，噪声大、权重低 */
  function observeDaily(stu, mod) {
    if (!MODULES.concat(EXTRA_MODULES.map(e => e.id)).includes(mod)) return;
    const base = knowledgeRate(stu, mod);
    observeMeasure(stu, mod, base + rnd(-1, 1) * 0.10, MEASURE.dailyGain, false);
  }

  /** 考试观察：按卷面各模块的得分率记 strong 观测 */
  function observeExam(stu, questions, weight) {
    const byMod = {};
    (questions || []).forEach(q => {
      if (!q || !q.module) return;
      const b = byMod[q.module] || (byMod[q.module] = { score: 0, points: 0 });
      b.score += q.score || 0; b.points += q.points || 0;
    });
    Object.keys(byMod).forEach(m => {
      const b = byMod[m];
      const rate = b.points ? b.score / b.points : 0;
      observeMeasure(stu, m, rate, weight, true);
    });
  }

  /* ====================== 隐藏属性侦察 ====================== */

  const APT_WORDS = [
    { max: 0.85, word: '弱' },
    { max: 1.0, word: '中下' },
    { max: 1.15, word: '中上' },
    { max: 1.3, word: '强' },
    { max: 99, word: '极强' }
  ];
  function aptWordIndex(v) {
    for (let i = 0; i < APT_WORDS.length; i++) if (v < APT_WORDS[i].max) return i;
    return APT_WORDS.length - 1;
  }
  function stableBit(str) {
    let h = 0;
    for (let i = 0; i < String(str).length; i++) h = (h * 31 + String(str).charCodeAt(i)) % 997;
    return h % 2;
  }

  /** 上限的可能集合：确认后 1 档，初步 2 档，未知最多 3 档 */
  function ceilingSetOf(stu, mod) {
    const trueTier = (stu.ceil && stu.ceil[mod]) || 'S';
    const idx = TIERS.indexOf(trueTier);
    const scout = stu.scout || 0;
    if (scout >= SCOUT.obsConfirm) return [trueTier];
    if (scout >= 1) {
      const dir = stableBit(stu.id + mod) ? -1 : 1;
      const j = Math.max(0, Math.min(TIERS.length - 1, idx + dir));
      return Array.from(new Set([TIERS[idx], TIERS[j]])).sort((a, b) => TIERS.indexOf(a) - TIERS.indexOf(b));
    }
    const lo = Math.max(0, idx - 1), hi = Math.min(TIERS.length - 1, idx + 1);
    return TIERS.slice(lo, hi + 1);
  }

  /** 学习能力的五档词：确认后 1 个词，初步 2 个，未知最多 3 个 */
  function aptWordOf(stu, mod) {
    const idx = aptWordIndex((stu.apt && stu.apt[mod]) || 1);
    const scout = stu.scout || 0;
    if (scout >= SCOUT.obsConfirm) return [APT_WORDS[idx].word];
    if (scout >= 1) {
      const dir = stableBit(stu.id + mod + 'apt') ? -1 : 1;
      const j = Math.max(0, Math.min(APT_WORDS.length - 1, idx + dir));
      return Array.from(new Set([idx, j])).sort((a, b) => a - b).map(i => APT_WORDS[i].word);
    }
    const lo = Math.max(0, idx - 1), hi = Math.min(APT_WORDS.length - 1, idx + 1);
    return APT_WORDS.slice(lo, hi + 1).map(w => w.word);
  }

  function scoutAdd(stu, n) {
    const before = stu.scout || 0;
    stu.scout = Math.min(SCOUT.obsConfirm, before + (n || 1));
    return stu.scout > before;
  }

  /** 花注意力与钱评估一个学生：只买信息，不涨任何数值 */
  function assessStudent(sid) {
    if (state.ended) return false;
    const stu = state.students.find(s => s.id === sid);
    if (!stu) return false;
    if ((stu.scout || 0) >= SCOUT.obsConfirm) { setMsg(`${stu.name} 的上限已经确认过了。`, 'bad'); uiRender(); return false; }
    if (state.week - (typeof stu.assessWeek === 'number' ? stu.assessWeek : -999) < SCOUT.assessCooldown) {
      setMsg(`刚评估过 ${stu.name}，${SCOUT.assessCooldown} 回合后再来。`, 'bad'); uiRender(); return false;
    }
    if (state.attention < SCOUT.assessAttention) {
      setMsg(`评估需要 ${SCOUT.assessAttention} 点注意力（当前 ${state.attention}）。`, 'bad'); uiRender(); return false;
    }
    if (state.money < SCOUT.assessMoney) {
      setMsg(`评估需要 ¥${SCOUT.assessMoney}。`, 'bad'); uiRender(); return false;
    }
    state.attention -= SCOUT.assessAttention;
    state.money -= SCOUT.assessMoney;
    stu.assessWeek = state.week;
    scoutAdd(stu, 1);
    setMsg(`评估完成：${stu.name} 的潜力更清楚了（${stu.scout}/${SCOUT.obsConfirm}）。`, 'ok');
    pushLog(`[[b:评估]] ${stu.name}：观测 ${stu.scout}/${SCOUT.obsConfirm}，−${SCOUT.assessAttention} 注意力 · −¥${SCOUT.assessMoney}。`);
    save(); uiRender();
    return true;
  }

  /** 每周的被动观测：时间 + 外校教练 */
  function weeklyScout() {
    if (state.week % SCOUT.timeObsEvery === 0) {
      state.students.forEach(s => {
        if ((s.timeObs || 0) >= SCOUT.timeObsCap) return;
        s.timeObs = (s.timeObs || 0) + 1;
        scoutAdd(s, 1);
      });
    }
    if (state.week % SCOUT.coachObsEvery === 0) {
      state.students.forEach(s => {
        const g = state.groups.find(x => x.id === s.groupId);
        if (g && coachOfGroup(g.id)) scoutAdd(s, 1);
      });
    }
  }

  /** 月度成长评审：按本月全队等级提升总数发关系点（替代原模拟考的关系点产出） */
  function runMonthlyReview() {
    const hist = state.tierHistory || {};
    let gain = 0;
    state.students.forEach(s => {
      MODULES.forEach(m => {
        const key = s.id + ':' + m;
        const now = tierIndex(s.xp[m]);
        const before = typeof hist[key] === 'number' ? hist[key] : now;
        if (now > before) gain += now - before;
        hist[key] = now;
      });
    });
    state.tierHistory = hist;
    const rep = Math.min(REP_GROWTH.cap, Math.floor(gain / REP_GROWTH.perLevel));
    if (rep > 0) addRep(rep, `月度成长评审：本月全队提升 ${gain} 级`);
    pushLog(`月度评审：本月全队等级提升 ${gain} 级${rep > 0 ? `，关系点 [[good:+${rep}]]` : '（不足 1 点）'}。`);
  }

  function runMockExam() {
    const eligible = state.students.filter(s => !s.sick && !s.leave && (state.week - (s.joinWeek || 1)) >= MOCK_GRACE && ['高一', '高二', '高三'].includes(gradeLabel(s)));
    if (!eligible.length) {
      pushLog('模拟考：没有可参加的学生，本次取消。');
      return;
    }

    // 每个年级一张卷：难度取该年级学生考试次数的中位数；每届只算一次平均、只发一次奖励
    const byGrade = new Map();
    eligible.forEach(stu => {
      const g = gradeLabel(stu);
      if (!byGrade.has(g)) byGrade.set(g, []);
      byGrade.get(g).push(stu);
    });

    // v11.7：模拟考在考纲预告年（正式生效前1学年）即引入下一代实验/新模块/新风格
    const mockExpOn = experimentUnlocked();
    const mockScale = mockExpOn ? FULL_MAX / EXAM_MAX : 1;
    const line = Math.round((MOCK_LINES[schoolTier()] || MOCK_LINES[0]) * mockScale);
    const excellentLine = line + Math.round(60 * mockScale);
    const mockRg = reformInfo();
    const mockPool = MODULES.concat(EXTRA_MODULES.filter(e => e.gen <= mockRg.trainGen).map(e => e.id));
    const groups = [];
    byGrade.forEach((list, grade) => {
      const counts = list.map(stu => stu.mockCount || 0).sort((a, b) => a - b);
      const diff = mockDiffByCount(counts[Math.floor(counts.length / 2)] || 0);
      const paper = makePaper(shuffle(mockPool), diff, { preview: true });
      const paperMaxNow = paperMax(paper);
      const entries = list.map(stu => {
        stu.mockCount = (stu.mockCount || 0) + 1;
        const res = scorePaper(stu, paper, true);
        const ind = mockRankOf(res.total, diff, paperMaxNow);
        return {
          sid: stu.id,
          name: stu.name,
          total: res.total,
          rank: ind.rank,
          rankTotal: ind.total,
          parts: res.parts,
          qs: withTags(stu, res.questions),
          expected: expectedScoreFor(stu, mockPool, diff, paperMaxNow)
        };
      });

      entries.forEach(en => {
        const stu = state.students.find(x => x.id === en.sid);
        if (!stu) return;
        const swing = Math.max(MOCK_SWING_MIN, Math.round(en.expected * 0.1));
        if (en.total > en.expected + swing) {
          if (Math.random() < 0.5) {
            const neg = negativeTalents(stu, ['B', 'C']);
            if (neg.length) removeTalent(stu, neg[Math.floor(Math.random() * neg.length)], true);
          }
        } else if (en.total < en.expected - swing) {
          if (Math.random() < 0.3) addTalent(stu, 'depression', true);
        }
      });

      const avg = Math.round(entries.reduce((n, e) => n + e.total, 0) / entries.length);
      const best = entries.slice().sort((a, b) => a.rank - b.rank)[0];
      const prev = (state.mockRank || {})[grade] || null;
      const rankDelta = prev ? prev.rank - best.rank : null;
      state.mockRank = state.mockRank || {};
      state.mockRank[grade] = { week: state.week, avg, rank: best.rank, total: best.rankTotal, name: best.name };
      let rep = 0;
      if (avg > line) {
        rep = 1 + Math.floor((avg - line) / REP_MOCK_STEP);
        addRep(rep, `${grade}模拟考 ${avg} 分`);
      }
      const pass = avg >= line;
      const excellent = avg >= excellentLine;
      const delta = excellent ? MOCK_BONUS_EXCELLENT : (pass ? MOCK_BONUS : 0);
      state.money = Math.max(0, state.money + delta);
      state.mock.taken += 1;
      if (pass) state.mock.passed += 1;
      if (excellent) state.mock.excellent = (state.mock.excellent || 0) + 1;

      groups.push({ grade, diff, paper, entries, avg, pass, excellent, delta, rep, rank: best.rank, rankTotal: best.rankTotal, rankName: best.name, rankDelta, line, excellentLine });
    });

    state.lastExam = {
      kind: 'mock',
      week: state.week,
      title: '模拟考 · ' + groups.map(g => `${g.grade}${DIFFS[g.diff].name}`).join(' / '),
      groups
    };

    groups.forEach(g => {
      const rd = g.rankDelta === null ? '' : (g.rankDelta > 0 ? ` [[good:↑${g.rankDelta}]]` : g.rankDelta < 0 ? ` [[bad:↓${-g.rankDelta}]]` : ' [[calm:—]]');
      pushLog(`模拟考（${g.grade} · ${DIFFS[g.diff].name}）：平均 [[b:${g.avg}]]/${paperMax(g.paper)}，最好 ${g.rankName} 全省第 [[b:${g.rank}]]/${g.rankTotal}${rd}，` +
        (g.excellent
          ? `优秀（线 ${excellentLine}）[[good:+¥${MOCK_BONUS_EXCELLENT}]]`
          : g.pass
            ? `达标（线 ${line}）[[good:+¥${MOCK_BONUS}]]`
            : `未达标（线 ${line}），没有奖励`));
      pushLog(`${g.grade}明细：${g.entries.map(e => `${e.name} ${e.total}（第${e.rank}）`).join(' · ')}`);
    });
  }

  /* ============================== 动作与渲染（恢复） ============================== */

  function pushLog(text, tone) {
    state.log.push({ w: state.week, text: String(text), tone: tone || '' });
    if (state.log.length > 200) state.log = state.log.slice(-200);
  }

  function setMsg(text, tone) {
    uiMsg = { text, tone: tone || '' };
  }

  /** 考试的热度键：同档 + 同模块共享一份“买卷热度” */

  function examHeatKey(a) {
    const mod = a.exam === 'module' ? uiState.mod : 'all';
    return `${a.id}|${uiState.diff}|${mod}`;
  }

  function examPrice(a) {
    const base = a.moneyByDiff ? (a.moneyByDiff[uiState.diff] || 0) : (a.money || 0);
    const heat = state.heat[examHeatKey(a)] || 0;
    return Math.round(base * heatRule(uiState.diff).curve(heat));
  }

  function actionMoney(a) {
    if (a.kind === 'exam') return examPrice(a);
    if (a.id === 'camp') return campMoney(uiState.mod === CAMP_ALL_MODULE);
    return a.money || 0;
  }

  function studyBase(a, stu, mod, tierOverride) {
    const tl = tierOverride || tierLabel(stu.xp[mod]);
    if (a.levelGain) return a.levelGain[tl];
    if (a.levelFactor) return Math.round(a.gain * a.levelFactor[tl]);
    return a.gain;
  }

  function costText(a) {
    const parts = [`体力 ${a.stamina}`];
    const money = actionMoney(a);
    if (money > 0) parts.push(`¥${money}`);
    if (a.kind === 'relax') parts.push(`压力 ${a.stress}`);
    else if (a.kind === 'exam') parts.push('压力随得分浮动（每人）');
    else if (a.kind === 'persuade') parts.push('降低退役概率');
    else if (a.kind === 'expel') parts.push('全队压力 +10');
    else parts.push(`压力 +${a.stress}`);
    return parts.join(' · ');
  }

  /** 重点培养计划：花钱让一名学生指定科目的潜力上限在 4 回合内视为 S */
  function startTraining(sid, mod) {
    const stu = state.students.find(s => s.id === sid);
    if (!stu) { setMsg('找不到这名学生。', 'bad'); uiRender(); return false; }
    if (!MODULES.includes(mod)) { setMsg('请选择要培养的科目。', 'bad'); uiRender(); return false; }
    if (stu.train && stu.train.left > 0) {
      setMsg(`${stu.name} 正在重点培养中（剩 ${stu.train.left} 回合）。`, 'bad'); uiRender(); return false;
    }
    if ((stu.trainCount[mod] || 0) > 0) {
      setMsg(`${stu.name} 的「${mod}」已经重点培养过一次。`, 'bad'); uiRender(); return false;
    }
    const busy = state.students.filter(s => s.train && s.train.left > 0).length;
    if (busy >= TRAIN_PROGRAM.maxPerTurn * 2) {
      setMsg(`同时只能有 ${TRAIN_PROGRAM.maxPerTurn * 2} 人接受重点培养。`, 'bad'); uiRender(); return false;
    }
    if (state.money < TRAIN_PROGRAM.cost) {
      setMsg(`经费不足：重点培养需要 ¥${TRAIN_PROGRAM.cost}。`, 'bad'); uiRender(); return false;
    }
    state.money -= TRAIN_PROGRAM.cost;
    stu.train = { mod, left: TRAIN_PROGRAM.turns };
    stu.trainCount[mod] = (stu.trainCount[mod] || 0) + 1;
    pushLog(`[[b:重点培养]]：${stu.name} 的「${mod}」开始特训（${TRAIN_PROGRAM.turns} 回合，¥${TRAIN_PROGRAM.cost}）。`);
    setMsg(`已安排 ${stu.name} 的重点培养，${TRAIN_PROGRAM.turns} 回合内该科不受上限限制。`, 'ok');
    save();
    uiRender();
    return true;
  }

  /** 执行一次安排；返回是否成功 */

  function applyAction(actId, mod, sid, opts) {
    if (state.ended) return false;
    const a = ACTS[actId];
    if (!a) return false;
    const sprint = finalSprintActive();
    if (sprint && !FINAL_SPRINT_ACTS.includes(a.id)) {
      setMsg('决赛冲刺只能安排学习、考试或放松行动（学生管理/招生不进入冲刺回合）。', 'bad');
      uiRender();
      return false;
    }
    const isSelfExam = a.id === 'selfExam';
    if (isSelfExam && !selectedSelfPaper()) {
      // 旧卷可继续使用；只有“出卷”需要当前机构+外校教练
      setMsg('还没有自命题卷：请先到行政楼「命题室」出卷。', 'bad');
      uiRender();
      return false;
    }
    if (a.id === 'camp' && !state.campUnlocked) {
      setMsg(`外培需要先在行政楼解锁外培资质（${CAMP_UNLOCK_REP} 关系点）。`, 'bad');
      uiRender();
      return false;
    }
    const allModule = (a.id === 'camp' || a.id === 'self') && mod === CAMP_ALL_MODULE;
    const campType = (a.id === 'camp' && opts && CAMP_TYPES[opts.campType]) ? opts.campType : (allModule ? 'mixed' : 'module');
    const expCamp = a.id === 'camp' && campType === 'exp';
    if (mod === CAMP_ALL_MODULE && !allModule) mod = MODULES[0];
    if (expCamp) mod = EXPERIMENT.module;
    if (!isSelfExam && !allModule && !moduleTrainable(mod)) {
      setMsg(`「${mod}」还没有解锁训练：需要考纲改革预告后，并满足对应外校教练条件。`, 'bad');
      uiRender();
      return false;
    }
    if (!isSelfExam && mod === EXPERIMENT.module && !expCamp) {
      setMsg('实验操作只能通过外培或实验室训练。', 'bad');
      uiRender();
      return false;
    }
    if (!allModule && !MODULES.includes(mod) && mod !== EXPERIMENT.module && !EXTRA_MODULES.some(e => e.id === mod)) mod = MODULES[0];

    const targets = a.target === 'all' ? healthyStudents() : [findStudent(sid)];

    if (a.target === 'one' && !targets[0]) {
      setMsg('这一组还没有学生，先把学生分配过来。', 'bad');
      uiRender();
      return false;
    }
    if (a.target === 'one' && targets[0].sick) {
      setMsg(`${targets[0].name} 正在病假，本周不参加安排。`, 'bad');
      uiRender();
      return false;
    }
    if (a.target === 'one' && targets[0].leave) {
      setMsg(`${targets[0].name} 正在请假，本周不参加安排。`, 'bad');
      uiRender();
      return false;
    }
    if (targets.length === 0) {
      setMsg(groupMembers().length === 0 ? '这一组还没有学生。' : '这一组的学生都在病假中，这周只能休息了。', 'bad');
      uiRender();
      return false;
    }
    const staminaAvail = sprint ? (state.finalSprint.energy || 0) : state.stamina;
    if (staminaAvail < a.stamina) {
      setMsg(sprint
        ? `冲刺体力不足：需要 ${a.stamina} 点，本回合只剩 ${staminaAvail} 点。`
        : `体力不足：需要 ${a.stamina} 点，「${currentGroup().name}」本周只剩 ${state.stamina} 点。`, 'bad');
      uiRender();
      return false;
    }
    const cost = a.kind === 'exam' ? examPrice(a) : (a.id === 'camp' ? campMoney(allModule, campType) : (a.money || 0));
    if (state.money < cost) {
      setMsg(`经费不足：需要 ¥${cost}，当前 ¥${state.money}。`, 'bad');
      uiRender();
      return false;
    }

    if (a.kind === 'expel') {
      if (state.students.length <= 1) {
        setMsg('至少要留一名学生，不能把队伍清空。', 'bad');
        uiRender();
        return false;
      }
      const okToExpel = typeof confirm === 'function'
        ? confirm(`确定要劝退 ${targets[0].name} 吗？这会全队压力 +10、学费 −20% 两周。`)
        : true;
      if (!okToExpel) { setMsg('已取消劝退。', 'bad'); uiRender(); return false; }
    }
    if (a.kind === 'persuade') {
      const it = state.retire && state.retire.list.find(x => x.sid === sid);
      if (!it) { setMsg('现在没有需要考虑退役的学生。', 'bad'); uiRender(); return false; }
      if (it.visited) { setMsg('这名学生已经谈过了。', 'bad'); uiRender(); return false; }
    }
    if (a.kind === 'heart') {
      const t = targets[0];
      if (!t) { setMsg('先选择一名学生。', 'bad'); uiRender(); return false; }
      if (state.week - (t.lastTalkWeek || -99) < 4) {
        setMsg(`${t.name} 最近刚谈过，4 回合后再谈。`, 'bad'); uiRender(); return false;
      }
    }
    if (sprint) {
      state.finalSprint.energy = Math.max(0, (state.finalSprint.energy || 0) - a.stamina);
      state.finalSprint.history = state.finalSprint.history || [];
      state.finalSprint.history.push({ turn: state.finalSprint.turn, act: a.id, kind: a.kind, week: state.week, module: mod });
    } else state.stamina -= a.stamina;
    state.money -= cost;
    if (['self', 'class', 'drill', 'camp', 'experiment'].includes(a.id)) {
      const m0 = MODULES.concat(EXTRA_MODULES.map(e => e.id)).includes(mod) ? mod : uiState.mod;
      const mem0 = sprint ? finalSprintHealthy() : state.students.filter(x => x.groupId === currentGroup().id && !x.sick && !x.leave);
      mem0.forEach(x => observeDaily(x, m0));
    }
    if (!sprint && (a.id === 'class' || a.id === 'camp')) {
      const cg = currentGroup();
      state.trainedThisWeek = state.trainedThisWeek || {};
      state.trainedThisWeek[cg.id] = true;
    }
    state.weekPlan = state.weekPlan || [];
    if (a.kind === 'drill') {
      const modeId = (opts && opts.mode) || 'combo';
      const actualMode = DRILL_MODES[modeId] || DRILL_MODES.combo;
      const styles = unlockedStyles();
      const wantStyle = opts && opts.style;
      // 单科自动遍历 / 单风格自动遍历：固定一维，轮换另一维，按组合方式双修
      const autoSingle = modeId === 'single' && wantStyle === 'auto';
      const autoStyleMode = modeId === 'style' && ((opts && opts.autoModule) || (opts && opts.mod === 'auto'));
      let styleId = styles[0] ? styles[0].id : 'est';
      let pairMod = mod;
      if (autoSingle) {
        styleId = rotatingStyleFor(mod);
      } else if (autoStyleMode) {
        const wanted = (wantStyle && wantStyle !== 'auto' && styles.some(x => x.id === wantStyle)) ? wantStyle : (styles[0] ? styles[0].id : 'est');
        styleId = wanted;
        pairMod = rotatingModuleFor(styleId);
      } else if (modeId === 'style') {
        styleId = (wantStyle && styles.some(x => x.id === wantStyle)) ? wantStyle : (styles[0] ? styles[0].id : 'est');
      } else if (modeId === 'combo') {
        styleId = (!wantStyle || wantStyle === 'auto') ? bestDrillStyle(mod)
          : (styles.some(x => x.id === wantStyle) ? wantStyle : bestDrillStyle(mod));
      }
      const gainMode = (autoSingle || autoStyleMode) ? DRILL_MODES.combo : actualMode;
      const gainProf = modeId !== 'style' || autoStyleMode;
      const gainStyle = modeId !== 'single' || autoSingle;
      // 综合卷不指定模块/风格：结算时随机覆盖 2~4 科、2~3 个风格
      const mixedMods = modeId === 'mixed' ? shuffle(MODULES).slice(0, 2 + Math.floor(Math.random() * 3)) : null;
      const mixedStyles = modeId === 'mixed' ? shuffle(styles.map(x => x.id)).slice(0, 2 + Math.floor(Math.random() * 2)) : null;
      const mods = mixedMods || [pairMod];
      const sts = mixedStyles || [styleId];
      const aff = gainMode.affinity ? affinityOf(styleId, pairMod) : 1;
      // 只有组合/单科自动/单风格自动会积累亲和发现次数；综合卷不积累
      const discoverable = modeId === 'combo' || autoSingle || autoStyleMode;
      if (discoverable) recordAffinityPractice(styleId, pairMod);
      const practiceCount = discoverable ? affinityPracticeOf(styleId, pairMod) : 0;
      const known = discoverable && affinityKnown(styleId, pairMod);
      const parts = targets.map(s => {
        s.weekActs = (s.weekActs || 0) + 1;
        s.prof = s.prof || {}; s.styleProf = s.styleProf || {};
        s.weekPractice = s.weekPractice || {}; s.weekStylePractice = s.weekStylePractice || {};
        let profSum = 0, styleSum = 0;
        if (gainProf) {
          mods.forEach(m => {
            const base = BASE_PROF_GAIN[tierIndex(s.xp[m] || 0)] * gainMode.eff * (modeId === 'mixed' ? 1 : aff) * (1 + coachBonus(s)) * (1 + bankBonus()) * moduleGainMul(m);
            const gain = Math.max(1, Math.round(base * (0.9 + Math.random() * 0.2)));
            const before = s.prof[m] || 0;
            s.prof[m] = Math.max(0, Math.min(100, before + gain));
            profSum += s.prof[m] - before;
            s.weekPractice[m] = true;
          });
        }
        if (gainStyle) {
          const styleTier = autoStyleMode || autoSingle ? tierIndex(s.xp[pairMod] || 0)
            : modeId === 'style' ? Math.round(MODULES.reduce((n, m) => n + tierIndex(s.xp[m] || 0), 0) / MODULES.length)
            : modeId === 'mixed' ? Math.round(mods.reduce((n, m) => n + tierIndex(s.xp[m] || 0), 0) / mods.length)
            : tierIndex(s.xp[mod] || 0);
          sts.forEach(id => {
            const base = BASE_STYLE_GAIN[styleTier] * gainMode.eff * (modeId === 'combo' || autoSingle || autoStyleMode ? aff : 1) * (1 + bankBonus()) * styleGainMul(id);
            const gain = Math.max(1, Math.round(base * (0.9 + Math.random() * 0.2)));
            const before = s.styleProf[id] || 0;
            s.styleProf[id] = Math.max(0, Math.min(100, before + gain));
            styleSum += s.styleProf[id] - before;
            s.weekStylePractice[id] = true;
          });
        }
        // 知识 XP：实际单风格练习五科各 25%；自动遍历/组合按目标模块分摊
        const xpMods = (modeId === 'style' && !autoStyleMode) ? MODULES : mods;
        const xpShare = (modeId === 'style' && !autoStyleMode) ? 0.25 : 1 / Math.max(1, xpMods.length);
        let xpSum = 0;
        xpMods.forEach(m => {
          const base = DRILL_XP_GAIN[tierIndex(s.xp[m] || 0)] * gainMode.eff * xpShare * ceilFactor(s, m) * (1 + coachBonus(s)) * learnMul() * moduleGainMul(m);
          const gain = Math.max(1, Math.round(base * (0.9 + Math.random() * 0.2)));
          const before = s.xp[m] || 0;
          s.xp[m] = clampXP(before + gain);
          xpSum += s.xp[m] - before;
          s.weekPractice[m] = true;
        });
        const sd = Math.max(1, Math.round(rollStress(actualMode.stress, 4) * talentStressMul(s) * (1 - roomCut()) / (s.dil || 1)));
        coachAddStress(s, sd);
        return `${s.name} 知识 +${xpSum} · 熟练 +${profSum} · 风格 +${styleSum}（压力 +${sd}）`;
      });
      const styleName = (STYLE_DEFS.find(x => x.id === styleId) || {}).name || '';
      const label = autoSingle ? `单科自动遍历「${pairMod} → ${styleName}」`
        : autoStyleMode ? `单风格自动遍历「${styleName} → ${pairMod}」`
        : modeId === 'style' ? `风格「${styleName}」`
        : modeId === 'mixed' ? `综合卷 ${mods.join('、')} × ${sts.map(id => (STYLE_DEFS.find(x => x.id === id) || {}).short || id).join('、')}`
        : modeId === 'combo' ? `${pairMod} × ${styleName}${(!wantStyle || wantStyle === 'auto') ? '（自动）' : ''}`
        : pairMod;
      const affTag = discoverable
        ? (known ? `，亲和 ×${affinityOf(styleId, pairMod).toFixed(2)}（已确认）`
          : `，亲和未知（${practiceCount}/${AFFINITY_DISCOVER_COUNT}）`)
        : '';
      const titleText = autoSingle ? '单科自动遍历' : autoStyleMode ? '单风格自动遍历' : actualMode.name;
      pushLog(`[[b:习题课]] ${titleText}「${label}${affTag}」：${parts.join('，')}`);
      setMsg(`已安排习题课（${titleText}）。剩余${sprint ? '冲刺' : ''}体力 ${sprint ? state.finalSprint.energy : state.stamina} 点。`, 'ok');
      save(); uiRender();
      return true;
    }

    if (a.kind === 'experiment') {
      if (!experimentUnlocked()) {
        setMsg('第 1 次考纲改革预告后才会出现实验课。', 'bad'); uiRender(); return false;
      }
      const lv = labLevel();
      if (lv < 1) { setMsg('还没有实验室：先到行政楼建实验室，或去外培做实验。', 'bad'); uiRender(); return false; }
      const def = labDef(lv);
      const parts = targets.map(s => {
        s.weekActs = (s.weekActs || 0) + 1;
        const xpNow = s.xp[EXPERIMENT.module] || 0;
        const profNow = s.prof[EXPERIMENT.module] || 0;
        const tbBonus = textbookDailyBonus(s, EXPERIMENT.module, 'experiment');
        if (tbBonus > 0) noteTextbookDailyUse(s, EXPERIMENT.module);
        const tbMul = 1 + tbBonus;
        const xpGain = Math.max(1, Math.round(60 * def.gain * moduleGainMul(EXPERIMENT.gen) * studentMul(s, EXPERIMENT.module) * (1 + coachBonus(s)) * tbMul * learnMul() * (0.9 + Math.random() * 0.2)));
        const profGain = Math.max(1, Math.round(6 * def.gain * tbMul * (0.9 + Math.random() * 0.2)));
        s.xp[EXPERIMENT.module] = Math.max(xpNow, Math.min(def.knowledgeCap, xpNow + xpGain));
        s.prof[EXPERIMENT.module] = Math.max(profNow, Math.min(def.profCap, profNow + profGain));
        s.peakXP[EXPERIMENT.module] = Math.max(s.peakXP[EXPERIMENT.module] || 0, s.xp[EXPERIMENT.module]);
        const sd = Math.max(1, Math.round(rollStress(a.stress, a.stressSpread) * talentStressMul(s) * (1 - roomCut()) / (s.dil || 1)));
        coachAddStress(s, sd);
        return `${s.name} 实验知识 +${s.xp[EXPERIMENT.module] - xpNow} · 熟练 +${s.prof[EXPERIMENT.module] - profNow}（压力 +${sd}）`;
      });
      pushLog(`[[b:实验课]]（实验室 Lv.${lv}）：${parts.join('，')}`);
      setMsg(`已安排实验课（上限 知识 ${def.knowledgeCap} / 熟练 ${def.profCap}）。`, 'ok');
      save(); uiRender(); return true;
    }

    if (a.id === 'camp' && (campType === 'style' || campType === 'exp')) {
      const campActual = rollCampActual(uiState.campDiff);
      if (campType === 'exp' && !experimentUnlocked()) {
        setMsg('实验外培需要第 1 次考纲改革预告后解锁。', 'bad'); uiRender(); return false;
      }
      const styleId = (opts && opts.style && styleTrainable(opts.style)) ? opts.style
        : (styleTrainable(uiState.campStyle) ? uiState.campStyle : unlockedStyles()[0].id);
      const parts = targets.map(s => {
        s.weekActs = (s.weekActs || 0) + 1;
        const targetMod = campType === 'exp' ? EXPERIMENT.module : mod;
        const tier = tierIndex(s.xp[targetMod] || 0);
        const gap = TIERS.indexOf(campActual) - TIERS.indexOf(tierLabel(s.xp[targetMod] || 0));
        const diffMul = CAMP_GAP_MULT[String(gap)] || 0.15;
        const montMul = contractorCampMul(uiState.campDiff);
        let text = '';
        if (campType === 'exp') {
          const xpGain = Math.max(1, Math.round(CAMP_EXP_GAIN[tier] * diffMul * montMul * moduleGainMul(EXPERIMENT.gen) * (1 + coachBonus(s)) * learnMul() * (0.9 + Math.random() * 0.2)));
          const profGain = Math.max(1, Math.round(CAMP_EXP_PROF[tier] * diffMul * montMul * (0.9 + Math.random() * 0.2)));
          s.xp[EXPERIMENT.module] = Math.max(s.xp[EXPERIMENT.module] || 0, Math.min(MAX_XP, (s.xp[EXPERIMENT.module] || 0) + xpGain));
          s.prof[EXPERIMENT.module] = Math.max(s.prof[EXPERIMENT.module] || 0, Math.min(100, (s.prof[EXPERIMENT.module] || 0) + profGain));
          text = `${s.name} 实验知识 +${xpGain} · 熟练 +${profGain}`;
        } else {
          const styleGain = Math.max(1, Math.round(BASE_STYLE_GAIN[tier] * 1.6 * diffMul * montMul * styleGainMul(styleId) * (0.9 + Math.random() * 0.2)));
          s.styleProf[styleId] = Math.min(100, (s.styleProf[styleId] || 0) + styleGain);
          s.weekStylePractice = s.weekStylePractice || {}; s.weekStylePractice[styleId] = true;
          s.prof[mod] = Math.min(100, (s.prof[mod] || 0) + 1);
          s.weekPractice = s.weekPractice || {}; s.weekPractice[mod] = true;
          text = `${s.name} 风格 +${styleGain} · 模块熟练 +1`;
        }
        const sd = Math.max(1, Math.round(rollStress(CAMP_TYPES[campType].stress, 4) * talentStressMul(s) * (1 - roomCut()) / (s.dil || 1)));
        coachAddStress(s, sd);
        return `${text}（压力 +${sd}）`;
      });
      const label = CAMP_TYPES[campType].name + (campType === 'style' ? `「${STYLE_DEFS.find(x => x.id === styleId).name}」` : '');
      pushLog(`[[b:${label}]]：${parts.join('，')}`);
      setMsg(`已安排${label}。`, 'ok');
      save(); uiRender(); return true;
    }

    if (!sprint && state.weekPlan.length < MAX_PLAN_ACTIONS) {
      state.weekPlan.push({
        act: a.id, mod, gid: uiState.groupId, sid: a.target === 'one' ? sid : null,
        diff: uiState.diff, campDiff: uiState.campDiff,
        mode: (opts && opts.mode) || null, style: (opts && opts.style) || null
      });
    }

    if (a.kind === 'exam') {
      doExam(a, mod);
      save();
      uiRender();
      return true;
    }

    if (a.kind === 'expel') {
      const stu = targets[0];
      const inRetireWeek = !!(state.retire && state.retire.list.length);
      const inPending = state.retire && state.retire.list.some(x => x.sid === stu.id);
      const pressure = inRetireWeek ? 5 : 10;
      const cutPct = inRetireWeek ? 0 : 0.2;   // 退役周不扣财政补贴
      retireStudent(stu.id, '被教练劝退');
      state.students.forEach(x => { coachAddStress(x, pressure); });
      if (cutPct > 0) state.incomeCut = { pct: cutPct, weeks: 2 };
      if (state.retire && !inPending) {
        state.retire.list.forEach(x => { x.chance = Math.min(1, x.chance + 0.08); });
      }
      setMsg(`已劝退 ${stu.name}。全队压力 +${pressure}${cutPct > 0 ? `，接下来两周财政补贴 −${Math.round(cutPct * 100)}%` : '（退役周不扣财政补贴）'}。`, 'bad');
      save();
      uiRender();
      return true;
    }

    if (a.kind === 'persuade') {
      const target = targets[0];
      const item = state.retire.list.find(x => x.sid === sid);
      target.weekActs = (target.weekActs || 0) + 1;
      if (a.id === 'visit') { persuade(item, 0.7); item.visited = true; }
      else { persuade(item, 0.35); item.talked = true; }
      pushLog(`和 [[b:${target.name}]] 谈了谈，退役概率降到 [[b:${Math.round(item.chance * 100)}%]]。`);
      setMsg(`已和 ${target.name} 谈过，退役概率 ${Math.round(item.chance * 100)}%。`, 'ok');
      save();
      uiRender();
      return true;
    }

    if (a.kind === 'heart') {
      const t = targets[0];
      const gain = t.disposition >= 1.2 ? 10 : t.disposition < 0.8 ? 6 : 8;
      t.bond = Math.max(0, Math.min(100, (t.bond || 50) + gain));
      t.lastTalkWeek = state.week;
      coachAddStress(t, -5);
      pushLog(`[[b:谈心]]：和 ${t.name} 聊了聊，师生关系提升到「${bondLabel(t.bond)}」。`);
      setMsg(`和 ${t.name} 谈过心，关系提升。`, 'ok');
      save(); uiRender();
      return true;
    }

    const campActual = a.campDiff ? rollCampActual(uiState.campDiff) : null;

    const parts = targets.map(s => {
      s.weekActs = (s.weekActs || 0) + 1;

      if (a.kind === 'study') {
        const high = s.stress >= STRESS_HIGH;
        const isAllMod = allModule;
        const mods = isAllMod ? MODULES : [mod];
        const tMul = talentStudyMul(s);
        let total = 0;
        let critAny = false;

        mods.forEach(m => {
          let base = studyBase(a, s, m);
          if (a.campDiff) {
            const gap = TIERS.indexOf(campActual) - TIERS.indexOf(tierLabel(s.xp[m]));
            base *= (CAMP_GAP_MULT[String(gap)] || 0.15);
            base *= contractorCampMul(uiState.campDiff);
            if (isAllMod) base *= CAMP_ALL_SHARE;
          } else if (isAllMod) {
            base *= SELF_ALL_SHARE;
          }
          const tbBonus = (a.id === 'class' || a.id === 'self') ? textbookDailyBonus(s, m, 'study') : 0;
          if (tbBonus > 0) noteTextbookDailyUse(s, m);
          let gain = rollAround(Math.max(1, Math.round(base * studentMul(s, m) * tMul * ceilFactor(s, m) * curveFactor(s, state.week) * (1 + coachBonus(s) + tbBonus) * (a.campDiff ? 1 : contractorDailyMul(tierLabel(s.xp[m]))) * learnMul() * academicMul(s))), a.spread);
          if (high) gain = Math.round(gain * 0.8);
          const crit = Math.random() < CRIT_CHANCE;
          if (crit) gain = Math.round(gain * CRIT_MULT);
          critAny = critAny || crit;

          const before = clampXP(s.xp[m]);
          s.xp[m] = clampXP(before + gain * moduleGainMul(m));
          total += s.xp[m] - before;
          if (a.id === 'self' || a.campDiff) {
            s.prof = s.prof || {}; s.weekPractice = s.weekPractice || {};
            // v12.1：复习的熟练奖励 +1→+2（全科复习即五科各+2）；风格外培仍 +2
            s.prof[m] = Math.max(0, Math.min(100, (s.prof[m] || 0) + 2));
            s.weekPractice[m] = true;
          }
        });

        const sd = Math.max(1, Math.round(rollStress(a.stress, a.stressSpread) * talentStressMul(s) * (1 - roomCut()) / (s.dil || 1)));
        coachAddStress(s, sd);
        if (a.campDiff && Math.random() < 0.2) {
          const pool = positiveTalents().filter(id => !hasTalent(s, id));
          if (pool.length) {
            const pick = pool[Math.floor(Math.random() * pool.length)];
            addTalent(s, pick, true);
          }
        }

        const critTag = critAny ? '[[crit:状态爆发]]' : '';
        const scope = isAllMod ? '全模块，' : '';
        const profTag = a.id === 'self' ? ` · 熟练 +2${isAllMod ? '/科' : ''}`
          : (a.campDiff ? ` · 熟练 +2${isAllMod ? '/科' : ''}` : '');
        return `${s.name} [[good:+${total}]]${critTag}（${scope}压力 +${sd}${profTag}）`;
      }

      // 体育锻炼：习惯类负面天赋会削弱效果
      const aNeg = (s.talents || []).filter(id => TALENTS[id] && !TALENTS[id].good && TALENTS[id].cat === 'A');
      let delta = rollStress(a.stress, a.stressSpread);
      if (a.id === 'sport' && aNeg.length > 0) {
        delta = Math.round(delta * Math.max(0.4, 1 - 0.2 * aNeg.length));
      }
      const isCrit = Math.random() < CRIT_CHANCE;
      const realDelta = isCrit ? Math.round(delta * CRIT_MULT) : delta;
      const before = s.stress;
      coachAddStress(s, realDelta);
      const drop = Math.round(before - s.stress);
      const critTag = isCrit ? '[[crit:格外舒畅]]' : '';
      let cured = '';

      // 散步：50% 消任意负面；体育：15% 消习惯类负面
      if (a.id === 'walk' && Math.random() < 0.5) {
        const neg = negativeTalents(s);
        if (neg.length) {
          const pick = neg[Math.floor(Math.random() * neg.length)];
          removeTalent(s, pick, false);
          cured = `，[[good:告别了「${TALENTS[pick].name}」]]`;
        }
      } else if (a.id === 'sport' && aNeg.length && Math.random() < 0.15) {
        const pick = aNeg[Math.floor(Math.random() * aNeg.length)];
        removeTalent(s, pick, false);
        cured = `，[[good:改掉了「${TALENTS[pick].name}」]]`;
      }

      return `${s.name} 压力 [[calm:-${drop}]]${critTag}${cured}`;
    });

    // 单人行动：其余健康学生自动顺带自习（效果打折，不额外消耗体力）
    // 散步（放松）或全模块行动时，其他人按“全模块”自习
    const passive = [];
    const passiveMods = (a.kind === 'relax' || mod === CAMP_ALL_MODULE) ? MODULES : [mod];
    const passiveScope = passiveMods.length > 1 ? CAMP_ALL_MODULE : passiveMods[0];
    if (!sprint && a.target === 'one' && (a.kind === 'study' || a.kind === 'relax')) {
      healthyStudents()
        .filter(s => !targets.includes(s))
        .forEach(s => {
          const share = passiveMods.length > 1 ? PASSIVE_ALL_SHARE : 1;
          const tMul = talentStudyMul(s);
          let total = 0;
          passiveMods.forEach(pm => {
            let gain = rollAround(PASSIVE_GAIN * share * studentMul(s, pm) * tMul * ceilFactor(s, pm) * curveFactor(s, state.week) * (1 + coachBonus(s)) * contractorDailyMul(tierLabel(s.xp[pm])) * learnMul() * academicMul(s), 0.3);
            if (s.stress >= STRESS_HIGH) gain = Math.round(gain * 0.8);   // 高压力同样削弱顺带自习
            const before = clampXP(s.xp[pm]);
            s.xp[pm] = clampXP(before + gain);
            total += s.xp[pm] - before;
          });
          coachAddStress(s, Math.max(1, Math.round(rollStress(PASSIVE_STRESS, 1) * talentStressMul(s) * (1 - roomCut()) / (s.dil || 1))));
          s.weekActs = (s.weekActs || 0) + 1;
          passive.push(`${s.name} [[good:+${total}]]`);
        });
    }

    const diffTag = campActual ? `（标称 ${uiState.campDiff} / 实际 ${campActual}）` : '';
    const label = a.kind === 'study' ? `${a.name}${diffTag}「${mod}」` : a.name;
    const passiveText = passive.length
      ? `；其余人顺带自习「${passiveScope}」 ${passive.join('、')}`
      : '';
    pushLog(`${label} ${parts.join('，')}${passiveText}`);
    setMsg(`已安排${label}。${sprint ? '本冲刺回合' : '本周'}剩余${sprint ? '冲刺' : ''}体力 ${sprint ? state.finalSprint.energy : state.stamina} 点。` + (passive.length ? ` 其余 ${passive.length} 人顺带自习了「${passiveScope}」。` : ''), 'ok');
    save();
    uiRender();
    return true;
  }

  function academicCram() {
    if (state.ended || state.stamina < 1) return false;
    const targets = healthyStudents();
    if (!targets.length) return false;
    state.stamina -= 1;
    targets.forEach(s => {
      const gain = 20 * (1.2 - 0.4 * competitionRoute(s)) * bondAcademicMul(s);
      s.academicReady = Math.min(100, academicReadyOf(s) + gain);
      coachAddStress(s, -3);
    });
    pushLog(`[[b:课内辅导]]：全组课内准备度提升，压力 -3。`);
    setMsg('已安排课内辅导。', 'ok');
    save(); uiRender();
    return true;
  }

  function monthPos(week) { return calMonthInfo(state, week).monthIndex; }
  function monthNumber(week) { return calMonthInfo(state, week).month; }
  function isAcademicWeek(week) {
    if (!calFirstTurnOfMonth(state, week)) return false;
    return ACADEMIC.months.includes(monthNumber(week));
  }

  function runAcademicExam() {
    const season = seasonOf(state.week);
    const prov = state.contests[season + ':prov'];
    const finalists = new Set((prov && prov.qualifiedIds) || []);
    const month = monthNumber(state.week);
    const students = state.students.filter(s => !s.sick && !s.leave && ['高一', '高二', '高三'].includes(gradeLabel(s)));
    if (!students.length) { pushLog('课内考试：没有可参加的学生，本次取消。'); return; }
    const W = ACADEMIC.weights;
    const entries = students.map(s => {
      const exempt = month === ACADEMIC.finalistSkipMonth && finalists.has(s.id);
      if (exempt) return { sid: s.id, name: s.name, grade: gradeLabel(s), score: null, exempt: true };
      const aptAvg = MODULES.reduce((n, m) => n + s.apt[m], 0) / MODULES.length;
      const aptN = Math.max(0, Math.min(1, (aptAvg - 0.9) / 0.6));
      const dili = Math.max(0, Math.min(1, (typeof s.dil === 'number' ? s.dil : 1) - 0.5));
      const dispN = Math.max(0, Math.min(1, ((s.disposition || 1) - 0.2) / 1.8));
      const stressN = Math.max(0, Math.min(1, s.stress / 100));
      const q = W.apt * aptN + W.dili * dili + W.disp * (1 - dispN) + W.stress * (1 - stressN);
      const raw = (ACADEMIC.base + ACADEMIC.span * q) * (1 - ACADEMIC.noise + Math.random() * ACADEMIC.noise * 2);
      const route = competitionRoute(s);
      const readyAdj = (academicReadyOf(s) - 50) * 0.15;
      const score = Math.max(0, Math.min(750, Math.round(raw * (1.02 - 0.04 * route) + readyAdj)));
      return { sid: s.id, name: s.name, grade: gradeLabel(s), score, exempt: false };
    });
    const scored = entries.filter(e => !e.exempt);
    const byGrade = {};
    scored.forEach(e => { (byGrade[e.grade] = byGrade[e.grade] || []).push(e); });
    let fund = 0;
    const summary = {};
    Object.keys(byGrade).forEach(g => {
      const list = byGrade[g];
      const avg = Math.round(list.reduce((n, e) => n + e.score, 0) / list.length);
      const target = ACADEMIC.targets[g] || 700;
      const pass = avg >= target;
      if (pass) fund += list.length * ACADEMIC.fundPerStudent;
      summary[g] = { avg, target, pass };
      list.forEach(e => {
        e.avg = avg;
        e.target = target;
        e.delta = e.score - target;
        const s = state.students.find(x => x.id === e.sid);
        if (!s) return;
        s.academicLog = s.academicLog || [];
        s.academicLog.push({ week: state.week, score: e.score, avg, target });
        if (s.academicLog.length > 6) s.academicLog = s.academicLog.slice(-6);
        if (e.score < target - ACADEMIC.majorGap) {
          academicAddStress(s, ACADEMIC.majorStress);
          academicAddDisposition(s, ACADEMIC.majorDisp);
          e.state = '落后';
        } else if (e.score < target - ACADEMIC.minorGap) {
          academicAddStress(s, ACADEMIC.minorStress);
          academicAddDisposition(s, ACADEMIC.minorDisp);
          e.state = '偏低';
        } else if (e.score >= target + ACADEMIC.excellentGap) {
          academicAddStress(s, ACADEMIC.excellentStress);
          academicAddDisposition(s, ACADEMIC.excellentDisp);
          e.state = '优秀';
        } else {
          e.state = '达标';
        }
      });
    });
    entries.filter(e => e.exempt).forEach(e => { e.state = '免考'; });
    if (fund > 0) state.money += fund;
    gainCoachXp(Object.keys(summary).filter(g => summary[g].pass).length * 10);
    const avg = Math.round(scored.reduce((n, e) => n + e.score, 0) / Math.max(1, scored.length));
    state.lastAcademic = { week: state.week, month, entries, avg, byGrade: summary, fund };
    const lag = scored.filter(e => e.state === '落后' || e.state === '偏低').length;
    const gradeText = Object.keys(summary).map(g => `${g} ${summary[g].avg}/${summary[g].target}`).join('，');
    pushLog(`[[b:课内考试]]：${month} 月，${gradeText}${lag ? `，${lag} 人偏低` : ''}${fund ? `，拨款 [[good:+¥${fund}]]` : ''}${month === ACADEMIC.finalistSkipMonth && entries.some(e => e.exempt) ? '，决赛选手免考' : ''}。`);
  }

  function savePreset(idx) {
    const slot = state.presets[idx];
    if (!slot) return false;
    if (!state.weekPlan || !state.weekPlan.length) return false;
    slot.actions = state.weekPlan.slice(0, MAX_PLAN_ACTIONS);
    pushLog(`[[b:安排方案]]：把本周的 ${slot.actions.length} 个安排保存到方案 ${slot.name}。`);
    save();
    return true;
  }

  function clearPreset(idx) {
    const slot = state.presets[idx];
    if (!slot) return false;
    slot.actions = [];
    save();
    return true;
  }

  function runPreset(idx) {
    const slot = state.presets[idx];
    if (!slot || !slot.actions.length) return false;
    let done = 0;
    let skipped = 0;
    for (const a of slot.actions) {
      if (a.gid) {
        const g = state.groups.find(x => x.id === a.gid);
        if (!g) { skipped++; continue; }
        if (uiState.groupId !== g.id) {
          uiState.groupId = g.id;
          const members = groupMembers(g);
          if (a.sid && members.some(x => x.id === a.sid)) uiState.sid = a.sid;
          else if (members[0]) uiState.sid = members[0].id;
        }
      }
      if (a.diff) uiState.diff = a.diff;
      if (a.campDiff) uiState.campDiff = a.campDiff;
      if (a.sid) uiState.sid = a.sid;
      const ok = applyAction(a.act, a.mod, a.sid);
      if (!ok) break;
      done++;
    }
    if (done === slot.actions.length) {
      pushLog(`[[b:安排方案]]：方案 ${slot.name} 全部执行完成（${done} 项）${skipped ? `，跳过 ${skipped} 项（分组已不存在）` : ''}。`);
    } else {
      pushLog(`[[b:安排方案]]：方案 ${slot.name} 执行到第 ${done + 1} 项中断（体力或经费不足）。`);
    }
    save();
    uiRender();
    return done > 0;
  }

  /** 行政楼：升级实验室 */
  function upgradeLab() {
    const q = labUpgradeQuote();
    if (!q) return { ok: false, msg: '实验室已经满级。' };
    const next = LAB_FACILITY.levels[q.to];
    if ((state.money || 0) < q.money) return { ok: false, msg: `经费不足：实验室 Lv.${q.to} ${q.restore ? '恢复' : ''}需要 ¥${q.money.toLocaleString('zh-CN')}${q.restore ? `（临时降级恢复价，原价 ¥${q.baseMoney.toLocaleString('zh-CN')}）` : ''}。` };
    if ((state.reputation || 0) < q.rep) return { ok: false, msg: `关系点不足：需要 ${q.rep} 点。` };
    state.money -= q.money;
    state.reputation -= q.rep;
    state.facilities.lab = q.to;
    if (q.restore) clearTempDown('lab', q.to);
    pushLog(q.restore
      ? `[[b:恢复实验室]]：实验室恢复到 Lv.${q.to}（临时降级恢复价 ¥${q.money} + 关系点 ${q.rep}，原价 ¥${q.baseMoney} + 关系点 ${q.baseRep}；实验知识上限 ${next.knowledgeCap} / 熟练上限 ${next.profCap}）。`
      : `[[b:实验室]] 升级到 Lv.${q.to}（实验知识上限 ${next.knowledgeCap} / 熟练上限 ${next.profCap}）。`);
    save();
    uiRender();
    return { ok: true, restore: q.restore, paid: q.money, paidRep: q.rep };
  }


  /* ============================== v8 切片 E1：时间自动推进 ============================== */

  function clockSettings() {
    const c = state.clock || {};
    return Object.assign({}, CLOCK.pauseDefaults, c.pauseSettings || {});
  }
  function highStressStudents() {
    return (state.students || [])
      .filter(s => !s.sick && !s.leave && (s.stress || 0) >= CLOCK.stressThreshold)
      .sort((a, b) => (b.stress || 0) - (a.stress || 0));
  }
  function anyStressHigh() { return highStressStudents().length > 0; }
  function namesOf(list, max) {
    const names = list.slice(0, max || 3).map(s => s.name);
    return names.join('、') + (list.length > (max || 3) ? ` 等 ${list.length} 人` : '');
  }
  function pauseStress() {
    const list = highStressStudents();
    if (!list.length) return null;
    return {
      key: 'stress',
      text: `学生压力过高：${list.slice(0, 3).map(s => `${s.name} ${Math.round(s.stress)}`).join('、')}${list.length > 3 ? ` 等 ${list.length} 人` : ''}（阈值 ${CLOCK.stressThreshold}）`,
      detail: '可安排体育/散步/聚餐，或找学生谈心降压；压力 ≥85 的学生不处理会继续累积。'
    };
  }
  function pauseMoney() {
    // 纯预测：不动钱、不发拨款、不改 lastFundingMonth（发放只在 advanceWeek 里做一次）。
    // 每月第1回合（>1）会把本回合将到账的教育局拨款 + 本回合奖金分期算进预计余额；
    // 若「赤字时自动提前兑现待发奖金」开启，还会把待发奖金池（扣除本周将发分期）算作可垫付，
    // 只要垫付后不为负就不会拦住自动推进（真正结算时同样会先兑现补齐）。
    const money = Math.round(state.money || 0);
    const funding = (state.week > 1 && calFirstTurnOfMonth(state, state.week)) ? monthlyFundingQuote().total : 0;
    const bonusDue = bonusDueThisWeek();
    const income = weeklyIncome(state);
    const cost = weeklyCost();
    const projected = money + income + funding + bonusDue - cost;
    if (projected >= 0) return null;
    const pendingAfterDue = Math.max(0, bonusPending() - bonusDue);
    const coverable = (state.bonusAutoCover !== false) ? Math.min(Math.max(0, -projected), pendingAfterDue) : 0;
    if (projected + coverable >= 0) return null;
    const parts = [`现有 ¥${money}`, `本周财政补贴 ¥${income}`];
    if (funding) parts.push(`本周拨款 ¥${funding}`);
    if (bonusDue) parts.push(`本周奖金分期 ¥${bonusDue}`);
    if (coverable) parts.push(`待发奖金提前兑现 ¥${coverable}`);
    parts.push(`支出 ¥${cost}`);
    return {
      key: 'money',
      text: `经费将不足：${parts.join(' + ')} = ¥${projected + coverable}`,
      detail: '先减少高支出安排/设施（可降级/解雇教练），或提高收入；否则本周结算会赤字、经费归零；一学年累计赤字 8 周，学年末会被撤并。'
    };
  }
  function pauseRetire() {
    const list = ((state.retire && state.retire.list) || []).filter(x => {
      const s = findStudent(x.sid);
      return s && canRetire(s);
    });
    if (!list.length) return null;
    const names = list.slice(0, 3).map(x => { const s = findStudent(x.sid); return s ? s.name : '已离队'; });
    return {
      key: 'retire',
      text: `有 ${list.length} 名学生面临退役判定：${names.join('、')}${list.length > 3 ? ' 等' : ''}`,
      detail: '可以先谈话（谈心/家访）降低退役概率，不谈的话两周后会结算。'
    };
  }
  function pauseEvent() {
    const ev = state.events && state.events.pending;
    if (ev) {
      const def = eventById(ev.id);
      const stu = findStudent(ev.sid);
      return {
        key: 'event',
        text: `学生事件：${(def && def.title) || ev.title || ev.id}${stu ? `（${stu.name}）` : ''}`,
        detail: '处理完事件后才能继续自动推进。'
      };
    }
    if (state.schoolEvent) {
      const info = schoolEventInfo();
      const def = info && info.def;
      return {
        key: 'schoolEvent',
        text: `学校事件：${(def && (def.title || def.name)) || state.schoolEvent.id || '待处理'}`,
        detail: '处理完学校事件后才能继续自动推进。'
      };
    }
    if (state.pendingIdea) {
      return {
        key: 'idea',
        text: `学生灵感：${state.pendingIdea.name || ''}「${state.pendingIdea.styleName || ''} × ${state.pendingIdea.module || ''}」`,
        detail: '处理完灵感后才能继续自动推进。'
      };
    }
    return null;
  }
  function pauseRecruit() {
    if (!state.recruitPending) return null;
    return {
      key: 'recruit',
      text: '招生季：需要先完成今年招生',
      detail: `当前在校 ${state.students.length} 人；去行政楼完成招生后才能进入 8 月。`
    };
  }
  function pauseContest(executedWeek) {
    const e = state.lastContest;
    if (!e || e.week !== executedWeek || e.empty) return null;
    const mine = (e.results || []).length;
    return {
      key: 'contest',
      text: `比赛结束：${e.name || '本场比赛'}${mine ? `（本校 ${mine} 人参赛）` : ''}`,
      detail: '查看成绩和奖项后再继续；下一场倒计时在底部时间条。'
    };
  }
  function pauseAcademic(executedWeek) {
    const a = state.lastAcademic;
    if (!a || a.week !== executedWeek) return null;
    return {
      key: 'academic',
      text: `课内考试结束：${a.month} 月，平均 ${Math.round(a.avg || 0)} 分`,
      detail: '查看课内考试报告；期中考成绩会影响家长/学生状态。'
    };
  }
  function pauseEval() {
    const ev = state.lastEval;
    if (!ev) return null;
    const label = ({ excellent: '优秀', pass: '合格', warn: '警示', fail: '不合格' })[ev.result] || ev.result;
    return {
      key: 'eval',
      text: `学年结算：第 ${ev.season} 学年结束（评级 ${ev.rating}）`,
      detail: '查看年度报告；一学年累计赤字 8 周会先黄牌整改，整改期内再犯才撤并。'
    };
  }
  function pauseReform(before) {
    const ann = state.reform ? state.reform.announced : 1;
    const gen = state.reform ? state.reform.generation : 1;
    const diff = [];
    if (ann > (before.reformAnn || 1)) diff.push(`第 ${ann} 代考纲预告`);
    if (gen > (before.reformGen || 1)) diff.push(`第 ${gen} 代考纲生效`);
    if (!diff.length) return null;
    return {
      key: 'reform',
      text: `考纲改革：${diff.join('、')}`,
      detail: '可以提前训练新增风格/模块；新内容前 2 学年考察权重较低。'
    };
  }
  function autoBlockReason() {
    if (state.ended) return { key: 'ended', text: `学校被撤并：${(state.ended && state.ended.reason) || '本局结束'}`, detail: '本局已结束，可以重开。' };
    if (finalSprintActive()) return { key: 'finalSprint', text: '决赛冲刺：请先安排入围者的 2 个额外回合（或放弃冲刺）。', detail: '冲刺面板在教练页；只作用于全国决赛入围者。' };
    const ev = pauseEvent();
    if (ev) return ev;
    const rc = pauseRecruit();
    if (rc) return rc;
    const ps = clockSettings();
    if (ps.money) { const m = pauseMoney(); if (m) return m; }
    if (ps.stress) { const st = pauseStress(); if (st) return st; }
    if (ps.retire) { const rt = pauseRetire(); if (rt) return rt; }
    return null;
  }
  function autoPostPause(executedWeek, before) {
    if (state.ended) return { key: 'ended', text: `学校被撤并：${(state.ended && state.ended.reason) || '本局结束'}`, detail: '本局已结束，可以重开。' };
    if (finalSprintActive()) return { key: 'finalSprint', text: '决赛冲刺：请先安排入围者的 2 个额外回合（或放弃冲刺）。', detail: '冲刺面板在教练页；只作用于全国决赛入围者。' };
    const ps = clockSettings();
    if (ps.eval && ((state.yearly || []).length > (before.yearly || 0) || (state.lastEval && state.lastEval.season === seasonOf(executedWeek)))) {
      const ev = pauseEval();
      if (ev) return ev;
    }
    const ev = pauseEvent();
    if (ev) return ev;
    if (ps.contest) { const c = pauseContest(executedWeek); if (c) return c; }
    if (ps.academic) { const a = pauseAcademic(executedWeek); if (a) return a; }
    if (ps.reform) { const r = pauseReform(before); if (r) return r; }
    if (ps.money) { const m = pauseMoney(); if (m) return m; }
    if (ps.stress) { const st = pauseStress(); if (st) return st; }
    if (ps.retire) { const rt = pauseRetire(); if (rt) return rt; }
    const rc = pauseRecruit();
    if (rc) return rc;
    return null;
  }
  /** 自动推进 n 周，遇到暂停条件即停；不依赖 UI 定时器，便于测试 */
  function advanceAuto(n) {
    const limit = Math.max(1, Math.min(52, Number(n) || 1));
    const clock = state.clock;
    if (!clock || clock.auto === false) {
      return { weeks: 0, pause: { key: 'legacy', text: '当前是回合制模式。' }, summaries: [] };
    }
    if (state.ended) return { weeks: 0, pause: { key: 'ended', text: '学校被撤并，本局结束。' }, summaries: [] };
    const pre = autoBlockReason();
    if (pre) { clock.lastPause = pre; return { weeks: 0, pause: pre, summaries: [] }; }
    const logsBefore = state.log.length;
    let weeks = 0, pause = null;
    for (let i = 0; i < limit; i++) {
      const executedWeek = state.week;
      const before = {
        yearly: (state.yearly || []).length,
        reformAnn: state.reform ? state.reform.announced : 1,
        reformGen: state.reform ? state.reform.generation : 1
      };
      runScheduledWeek();
      advanceWeek();
      weeks += 1;
      pause = autoPostPause(executedWeek, before);
      if (pause) break;
      const ps = clockSettings();
      if (ps.summary && state.week % CLOCK.summaryWeeks === 0 && state.week !== clock.lastSummaryWeek) {
        clock.lastSummaryWeek = state.week;
        pause = { key: 'summary', text: `阶段小结：已到第 ${state.week} 周（每 ${CLOCK.summaryWeeks} 周一次）`, detail: '确认一下课表、经费和学生状态，再继续自动推进。' };
        break;
      }
    }
    const summaries = state.log.slice(logsBefore).map(l => l.text).filter(t => !/^结算：/.test(t)).slice(-12);
    if (pause) clock.lastPause = pause;
    return { weeks, pause, summaries };
  }

  /* ============================== v8 切片 B：课表 / 自动推进 / 注意力 ============================== */

  let batching = false;

  function scheduleSignature(list) {
    return (list || []).map(x => [x.act, x.mod || '', x.mode || '', x.style || '', x.diff || ''].join(':')).join('|');
  }
  function defaultScheduleFor(n) {
    const len = Math.max(1, Math.min(MAX_STAMINA_TOTAL, n || MAX_STAMINA));
    const out = SCHEDULE_DEFAULT.map(x => ({ ...x }));
    while (out.length < len) out.push({ act: 'sport' });
    return out.slice(0, len);
  }
  function normalizeSchedule(list, n) {
    const len = Math.max(1, Math.min(MAX_STAMINA_TOTAL, n || MAX_STAMINA));
    if (!Array.isArray(list)) return defaultScheduleFor(len);
    const out = [];
    for (let i = 0; i < len; i++) {
      const raw = list[i];
      if (!raw || !SCHEDULE_ACTS.includes(raw.act)) { out.push({ act: 'sport' }); continue; }
      const slot = { act: raw.act };
      if (['class', 'self', 'drill', 'camp', 'moduleExam'].includes(raw.act)) {
        let m = raw.mod;
        if (raw.act === 'self' && m === CAMP_ALL_MODULE) {
          slot.mod = CAMP_ALL_MODULE;   // 全科复习：保留全模块选择（只适用于复习）
        } else {
          if (!MODULES.includes(m)) {
            // 读档时 state 尚未建立，只保留已知模块名，训练门槛留到 setGroupSchedule/执行时校验
            const known = EXTRA_MODULES.some(e => e.id === m) || m === EXPERIMENT.module;
            m = known ? m : MODULES[0];
          }
          slot.mod = m;
        }
      }
      if (raw.act === 'drill') {
        slot.mode = DRILL_MODES[raw.mode] ? raw.mode : 'combo';
        slot.style = raw.style === 'auto' ? 'auto' : (STYLE_DEFS.some(x => x.id === raw.style) ? raw.style : 'auto');
        if (slot.mode === 'style' && raw.mod === 'auto') slot.mod = 'auto';
      }
      if (raw.act === 'moduleExam' || raw.act === 'fullExam') {
        slot.diff = DIFFS[raw.diff] ? raw.diff : 'prelim';
        if (raw.act === 'fullExam') delete slot.mod;
      }
      out.push(slot);
    }
    return out;
  }
  function groupSchedule(g) {
    if (!g) return [];
    const len = groupStaminaMax(g);
    if (!Array.isArray(g.schedule) || g.schedule.length !== len) {
      g.schedule = normalizeSchedule(g.schedule, len);
      g.scheduleSig = scheduleSignature(g.schedule);
    }
    return g.schedule;
  }
  function setGroupSchedule(gid, slots) {
    const g = state.groups.find(x => x.id === gid);
    if (!g) return { ok: false, msg: '分组不存在。' };
    const list = normalizeSchedule(slots, groupStaminaMax(g));
    if (list.some(x => x.act === 'experiment') && labLevel() < 1) {
      return { ok: false, msg: '还没有实验室：先在行政楼建实验室，或把实验课换成别的内容。' };
    }
    const lockedSlot = list.find(slot => {
      if (slot.act === 'drill' && slot.style && !styleTrainable(slot.style)) return true;
      if (slot.mod && !MODULES.includes(slot.mod) && slot.mod !== EXPERIMENT.module && !moduleTrainable(slot.mod)) return true;
      return false;
    });
    if (lockedSlot) {
      return { ok: false, msg: '课表里有尚未解锁的模块或风格，请重新选择。' };
    }
    if (scheduleSignature(list) === scheduleSignature(groupSchedule(g))) {
      return { ok: false, msg: '课表没有变化。' };
    }
    const cost = ATTENTION.scheduleCost;
    if ((state.attention || 0) < cost) return { ok: false, msg: `注意力不足：调课需要 ${cost} 点（当前 ${state.attention || 0}）。` };
    state.attention -= cost;
    g.schedule = list;
    g.scheduleSig = scheduleSignature(list);
    pushLog(`[[b:课表]]「${g.name}」已调整（消耗 ${cost} 点注意力）。`);
    save();
    uiRender();
    return { ok: true };
  }

  /** 回合制：只执行当前组的课表（消耗体力，不推进周），供「执行安排」按钮使用 */
  function runGroupSchedule(gid) {
    const g = state.groups.find(x => x.id === gid);
    if (!g) return { ok: false, msg: '分组不存在。' };
    const list = groupSchedule(g);
    const members = state.students.filter(s => s.groupId === g.id && !s.sick && !s.leave);
    if (!members.length) return { ok: false, msg: '本组没有可训练的学生（都在病假/请假）。' };
    if (state.stamina <= 0) return { ok: false, msg: '本组本周体力已用完。' };
    g.scheduleSig = scheduleSignature(list);
    const prevGroup = uiState.groupId;
    const oldRender = uiRender;
    let executed = 0, failed = 0;
    batching = true; suppressSave = true; uiRender = () => {};
    try {
      uiState.groupId = g.id;
      uiState.sid = members[0].id;
      for (const slot of list) {
        if (!slot) continue;
        const a = ACTS[slot.act];
        if (!a) continue;
        if (state.stamina < (a.stamina || 1)) break;
        const isExam = slot.act === 'moduleExam' || slot.act === 'fullExam';
        const prevDiff = uiState.diff;
        if (isExam) uiState.diff = slot.diff || uiState.diff;
        let ok = false;
        try {
          ok = applyAction(slot.act, slot.mod || MODULES[0], members[0].id, { scheduled: true, mode: slot.mode, style: slot.style, autoModule: slot.mod === 'auto', diff: slot.diff });
        } finally {
          if (isExam) uiState.diff = prevDiff;
        }
        if (ok) executed += 1; else failed += 1;
      }
    } finally {
      uiState.groupId = prevGroup;
      batching = false; suppressSave = false; uiRender = oldRender;
    }
    save();
    uiRender();
    if (!executed) return { ok: false, msg: '课表一项都没执行成功：检查外培/实验室/经费等条件。', failed, stamina: g.stamina };
    return { ok: true, executed, failed, stamina: g.stamina };
  }

  /** 按课表执行一周（所有组），期间不写存档、不渲染 */
  function runScheduledWeek() {
    const prevGroup = uiState.groupId;
    const oldRender = uiRender;
    batching = true; suppressSave = true; uiRender = () => {};
    try {
      state.groups.forEach(g => {
        const list = groupSchedule(g);
        g.scheduleSig = scheduleSignature(list);
        uiState.groupId = g.id;
        const members = state.students.filter(s => s.groupId === g.id && !s.sick && !s.leave);
        if (!members.length) return;
        uiState.sid = members[0].id;
        for (const slot of list) {
          if (!slot) continue;
          const a = ACTS[slot.act];
          if (!a) continue;
          if (state.stamina < (a.stamina || 1)) break;
          const isExam = slot.act === 'moduleExam' || slot.act === 'fullExam';
          const prevDiff = uiState.diff;
          if (isExam) uiState.diff = slot.diff || uiState.diff;
          try {
            applyAction(slot.act, slot.mod || MODULES[0], members[0].id, { scheduled: true, mode: slot.mode, style: slot.style, autoModule: slot.mod === 'auto', diff: slot.diff });
          } finally {
            if (isExam) uiState.diff = prevDiff;
          }
        }
      });
    } finally {
      uiState.groupId = prevGroup;
      batching = false; suppressSave = false; uiRender = oldRender;
    }
    save();
  }

  function contestDoneThisWeek(week) {
    return CONTESTS.some(c => {
      const key = seasonOf(week) + ':' + c.id;
      return contestWeek(c) === week && state.contests[key] && state.contests[key].done;
    });
  }
  function autoPauseReason(prevWeek) {
    if (state.ended) return { key: 'ended', text: '学校被撤并，本局结束。' };
    if (finalSprintActive()) return { key: 'finalSprint', text: '决赛冲刺：请先安排入围者的 2 个额外回合（或放弃冲刺）。' };
    if (state.events && state.events.pending) return { key: 'event', text: '有学生事件待处理。' };
    if (state.schoolEvent) return { key: 'schoolEvent', text: '有学校事件待处理。' };
    if (state.recruitPending) return { key: 'recruit', text: '招生季：需要先完成今年招生。' };
    if (state.pendingIdea) return { key: 'idea', text: '有学生的创意待讨论。' };
    if (prevWeek && contestDoneThisWeek(prevWeek)) return { key: 'contest', text: '本周比赛刚刚结束，查看成绩后再推进。' };
    if (prevWeek && state.lastAcademic && state.lastAcademic.week === prevWeek) return { key: 'academic', text: '本周课内考试已结束。' };
    if ((state.students || []).some(s => (s.stress || 0) >= 85)) return { key: 'stress', text: '有学生压力 ≥85，建议先处理。' };
    if (state.retire && state.retire.list && state.retire.list.length) return { key: 'retire', text: '有学生面临退役判定，可先谈话。' };
    return null;
  }
  /** 按课表自动推进，遇到事件/比赛/考试/阈值/4 周复盘时停下 */
  function advanceToNextStop(maxWeeks) {
    const limit = Math.max(1, Math.min(AUTO_ADVANCE.maxWeeks * 3, Number(maxWeeks) || AUTO_ADVANCE.maxWeeks));
    const logsBefore = state.log.length;
    let weeks = 0;
    let reason = null;
    for (let i = 0; i < limit; i++) {
      const pre = autoPauseReason(0);
      if (pre && ['ended', 'event', 'schoolEvent', 'idea', 'recruit', 'stress', 'retire', 'finalSprint'].includes(pre.key)) { reason = pre; break; }
      const executedWeek = state.week;
      runScheduledWeek();
      advanceWeek();
      weeks += 1;
      const post = autoPauseReason(executedWeek);
      if (post) { reason = post; break; }
      if (weeks >= AUTO_ADVANCE.stageWeeks) { reason = { key: 'stage', text: `已推进 ${weeks} 周，建议复盘课表与熟练度。` }; break; }
    }
    if (!reason) reason = { key: 'done', text: `已推进 ${weeks} 周。` };
    const summaries = state.log.slice(logsBefore).map(l => l.text).filter(t => !/^结算：/.test(t)).slice(-12);
    state.lastAutoAdvance = { weeks, reason, summaries, week: state.week };
    save();
    uiRender();
    return state.lastAutoAdvance;
  }

  function advanceWeek() {
    if (state.ended) return;
    if (finalSprintActive()) {
      setMsg('决赛冲刺进行中：请先完成或放弃 2 个冲刺回合。', 'bad');
      return;
    }
    // 读档/直接落在10月最后回合时：先开启冲刺阶段而不是直接进入11月
    if (maybeActivateFinalSprint()) { save(); uiRender(); return; }
    state.weekPlan = [];
    state.students.forEach(s => {
      const decay = 8 * (0.8 + 0.4 * (1 - competitionRoute(s)));
      s.academicReady = Math.max(0, academicReadyOf(s) - decay);
      if (s.academicWeeks > 0) {
        s.academicWeeks -= 1;
        if (s.academicWeeks <= 0) { s.academicMul = 1; s.academicWeeks = 0; }
      }
      if (s.train && s.train.left > 0) {
        s.train.left -= 1;
        if (s.train.left <= 0) {
          s.train = null;
          pushLog(`[[b:${s.name}]] 的「重点培养」结束。`);
        }
      }
    });
    if (state.ended) return;
    applyTrainingDecay();
    state.attentionCap = state.attentionCap || ATTENTION.cap;
    state.attention = Math.min(state.attentionCap, (state.attention || 0) + ATTENTION.recoverPerWeek);
    if (state.recruitPending) autoRecruitStudents();
    // 考试价格冷却：每周回落一层
    Object.keys(state.heat).forEach(k => {
      const diffId = k.split('|')[1];
      const v = (state.heat[k] || 0) * heatRule(diffId).decay;
      if (v > 0.05) state.heat[k] = Math.round(v * 100) / 100; else delete state.heat[k];
    });

    // 每月第1回合（第1学年7月第1回合除外）发一次教育局拨款
    if (state.week > 1 && calFirstTurnOfMonth(state, state.week)) {
      state.lastFundingMonth = (seasonOf(state.week) - 1) * 12 + monthPos(state.week) + 1;
      payMonthlyFunding();
      payBonusInstallments();
    }
    const income = weeklyIncome(state);
    if (state.incomeCut && state.incomeCut.weeks > 0) {
      state.incomeCut.weeks -= 1;
      if (state.incomeCut.weeks <= 0) state.incomeCut = null;
    }

    const cost = weeklyCost();
    let net = state.money + income - cost;
    let coverTaken = 0, coverDetail = '', coverNeed = 0;
    if (net < 0 && state.bonusAutoCover !== false && bonusPending() > 0) {
      coverNeed = Math.ceil(-net - 1e-9);
      const cover = coverShortfallWithBonus(coverNeed);
      coverTaken = cover.taken;
      coverDetail = cover.detail;
      net += coverTaken;
    }
    const shortfall = net < 0 ? -net : 0;
    if (shortfall > 0) state.yearEval.deficits = (state.yearEval.deficits || 0) + 1;
    state.money = Math.max(0, net);
    if (state.money < 1000) state.wasBroke = true;
    if (shortfall > 0) {
      const dz = state.yearEval.deficits || 0;
      pushLog(`[[warn:经费不足]]：本周财政补贴 [[good:+¥${income}]]、支出 [[bad:-¥${cost}]]，缺口 [[b:¥${shortfall}]]，经费归零。本学年赤字 [[b:${dz}/8]] 周${dz >= 6 ? '（再 ' + (8 - dz) + ' 周学年末撤并！）' : '（一学年累计 8 周学年末撤并）'}`);
    } else {
      pushLog(`结算：财政补贴 [[good:+¥${income}]]，支出 [[bad:-¥${cost}]]${state.groups.length > 1 ? `（含 ${state.groups.length - 1} 名助理教练薪资）` : ''}`);
    }
    if (coverTaken > 0) {
      pushLog(`[[b:奖金提前兑现]]：本周缺口 ¥${coverNeed.toLocaleString('zh-CN')}，自动提前兑现待发奖金 [[good:+¥${coverTaken.toLocaleString('zh-CN')}]] 补齐（${coverDetail}）；待发奖金剩余 ¥${bonusPending().toLocaleString('zh-CN')}${shortfall > 0 ? `；仍缺 ¥${Math.ceil(shortfall).toLocaleString('zh-CN')}，记 1 个赤字周` : '，本周不计赤字'}。`);
    }

    gainCoachXp(4);

    // 每 4 周一次模拟考（在本周结束时按当前水平出分）
    if (calLastTurnOfMonth(state, state.week)) {
      runMonthlyReview();
    }

    // 正式比赛：市预赛 / 省复赛 / 全国决赛
    const contestToday = CONTESTS.find(c => contestWeek(c) === state.week);
    if (contestToday) runContest(contestToday.id);
    if (isAcademicWeek(state.week)) runAcademicExam();

    // 高三赛季结束（全国决赛之后）立即毕业离队，不再等到次年 7 月
    if (contestToday && contestToday.id === 'nation') {
      const grads = state.students.filter(x => gradeLabel(x) === '高三');
      if (grads.length) {
        grads.forEach(x => {
          const tiers = MODULES.map(m => tierIndex(x.xp[m]));
          if (tiers.every(i => i >= 4)) gainCoachXp(50);
          else if (tiers.every(i => i >= 3)) gainCoachXp(20);
          retireStudent(x.id, '高三赛季结束，毕业离队');
        });
        pushLog(`[[b:毕业]]：高三赛季结束，${grads.length} 名学生离队。`);
      }
    }

    // 1) 上周病假的人恢复
    state.students.forEach(s => {
      if (s.sick) {
        s.sick = false;
        s.stress = clampStress(s.stress - 20);
        pushLog(`${s.name} 病愈归队，压力降到 ${s.stress}。`);
        if (Math.random() < 0.25) {
          const pool = ['night_owl', 'daiyu', 'mental_math', 'stage_fright'].filter(id => !hasTalent(s, id));
          if (pool.length) addTalent(s, pool[Math.floor(Math.random() * pool.length)], true);
        }
      }
    });

    // 宿舍：每周自动恢复压力
    const dormHeal = dormCut();
    if (dormHeal > 0) {
      state.students.forEach(x => { x.stress = clampStress(x.stress - dormHeal); });
    }
    if (coachSkill('psych') >= COACH_SKILL_MAX) {
      state.students.forEach(x => { x.stress = clampStress(x.stress - 1); });
    }

    // 2) 压力过载的人病倒
    state.students.forEach(s => {
      if (s.stress > STRESS_MAX) {
        const over = s.stress;
        s.sick = true;
        s.stress = SICK_RESET;
        s.sickCount = (s.sickCount || 0) + 1;
        pushLog(`[[b:${s.name}]] 压力过载（${over}），下周病假休息。`);
      }
    });

    state.week += 1;
    // 校本教辅：每周推进编研与研习
    tickTextbookProject();
    tickTextbookStudies();
    // 自命题：每周推进命题项目（免费，3回合）
    tickSelfPaperProject();
    // 考纲改革：提前 1 学年预告（预告期即可训练），生效后考试启用新内容
    {
      const ri = reformInfo();
      const prevAnnounced = (state.reform && state.reform.announced) || 1;
      if (ri.announced > prevAnnounced) {
        const g = ri.announced;
        const parts = [];
        STYLE_DEFS.filter(x => (x.gen || 1) === g).forEach(x => parts.push(`风格「${x.name}」`));
        EXTRA_MODULES.filter(x => x.gen === g).forEach(x => parts.push(`模块「${x.id}」（仅决赛）`));
        if (g === 2) parts.push('实验操作（复赛/决赛固定 80 分）');
        const gate = REFORM.coachGate[g] ? (REFORM.coachGate[g] === 1 ? '需要至少 1 名外校教练' : '需要外校教练 Lv.2') : '无额外门槛（实验需外培或实验室）';
        pushLog(`[[b:考纲改革预告]] 第 ${g - 1} 次改革将新增：${parts.join('、')}。预告期即可训练（${gate}）；第 ${effectiveSeasonOfGen(g)} 学年 7 月第1回合（总第 ${effectiveWeekOfGen(g)} 回合）起考试生效，新内容前 2 学年考察权重 ×${REFORM.contentExamMul}。`);
        state.reform.announced = g;
      }
      if (ri.gen > prevAnnounced && ri.gen > ((state.reform && state.reform.generation) || 1)) {
        pushLog(`[[b:考纲改革]] 第 ${ri.gen - 1} 次改革正式生效：${STYLE_DEFS.filter(x => (x.gen || 1) === ri.gen).map(x => x.name).join('、')}${ri.gen >= 3 ? '；决赛新增理论力学/统计力学/电动力学/量子力学（按代际）' : ''}。`);
        state.reform.generation = ri.gen;
      }
    }
    if (state.week === SUBSIDY.early.weeks + 1) pushLog(`财政补贴进入常规档：前 ${SUBSIDY.early.weeks} 周的高补贴结束。`);
    processContract();

    // 退役判定：比赛后第三回合结算（只处理到期批次）
    if (state.retire && state.retire.list.some(x => x.due === state.week)) {
      let list = state.retire.list.filter(x => x.due === state.week);
      state.retire.list = state.retire.list.filter(x => x.due !== state.week);
      if (!state.retire.list.length) state.retire = null;
      const beforeN = list.length;
      list = list.filter(item => {
        const stu = state.students.find(x => x.id === item.sid);
        return stu && canRetire(stu);
      });
      if (list.length < beforeN) pushLog('[[warn:退役判定]] 有陈旧的退役判定已失效（学生已不具备退役判定资格），已自动取消。');
      list.forEach(item => {
        const stu = state.students.find(x => x.id === item.sid);
        if (!stu) return;
        if (item.chance >= 1) {
          retireStudent(item.sid, '选择了退役');
        } else if (item.chance <= 0) {
          pushLog(`[[b:${stu.name}]] 决定留下来。`);
        } else if (Math.random() < item.chance) {
          retireStudent(item.sid, '选择了退役');
        } else {
          pushLog(`[[b:${stu.name}]] 决定再留一年。`);
        }
      });
    }

    // Lv3 设施维护：每 4 回合扣关系点，付不起的降档
    if (state.week % REP_UPKEEP_EVERY === 0) {
      const items = [];
      (state.coachList || []).forEach(c => { if (c.level === 3 && !c.gifted) items.push({ kind: 'coach', ref: c, label: c.name }); });
      ['bank', 'room', 'dorm'].forEach(k => { if (facLevelOf(k) === 3) items.push({ kind: 'fac', key: k, label: FACILITIES[k].name }); });
      const degradedFac = {};
      let paid = 0;
      const down = [];
      items.forEach(it => {
        if (state.reputation >= REP_LV3_UPKEEP) {
          state.reputation -= REP_LV3_UPKEEP;
          paid += REP_LV3_UPKEEP;
          if (it.kind === 'coach') it.ref.degraded = false;
        } else {
          if (it.kind === 'coach') it.ref.degraded = true;
          else degradedFac[it.key] = true;
          down.push(it.label);
        }
      });
      state.degraded = degradedFac;
      if (paid > 0) pushLog(`Lv3 设施 ${items.length} 个，维护消耗 [[b:${paid}]] 点关系点。`);
      if (down.length) pushLog(`[[warn:关系点不足，${down.join('、')} 降档（效果介于 Lv2 与 Lv3 之间）。]]`);
      else if (items.length) pushLog('全部 Lv3 设施维护正常。');
    }

    // 教练培训进度
    (state.coachList || []).forEach(c => {
      if (!c.training) return;
      c.training.left -= contractorCoachGrowth();
      if (c.training.left <= 0) {
        c.level = c.training.to;
        c.training = null;
        c.degraded = false;
        ensureSelfCoachSetting(c);
        pushLog(`[[b:${c.name}]] 完成培训，升到 Lv.${c.level}。${selfExamUnlocked() ? `之后新建的自命题卷命题倍率 ×${selfPromoMul(c).toFixed(2)}（旧卷不变）。` : ''}`);
      }
    });

    state.students.forEach(s => {
      if (s.leave > 0) {
        s.leave -= 1;
        if (s.leave <= 0) pushLog(`[[b:${s.name}]] 请假结束，归队训练。`);
      }
    });

    const coachStaminaBonus = coachSkill('manage') >= COACH_SKILL_MAX && state.week % 4 === 0 ? 1 : 0;
    state.groups.forEach(g => { g.stamina = groupStaminaMax(g) + coachStaminaBonus; });
    state.students.forEach(s => { s.weekActs = 0; });

    const selNow = findStudent(uiState.sid);
    if (!selNow || selNow.sick) {
      const healthy = healthyStudents()[0];
      if (healthy) uiState.sid = healthy.id;
    }

    // 每年 7 月第1回合：先记录上一学年，再进入招生季
    if (calSeasonStart(state, state.week) && state.week > 1) {
      const sn = seasonOf(state.week - 1);
      recordYearReport(sn);
      updateSchoolsYearly();
      resetTextbookYearSlots();
      // 20 年（或 10 年挑战）生涯结算：第一次到达目标年时弹出一次，不强制结束
      if (sn >= (state.runLength || RUN_LENGTH_DEFAULT) && !state.careerSummary) {
        state.careerSummary = { year: state.runLength || RUN_LENGTH_DEFAULT, season: sn, dismissed: false, week: state.week };
      }
      // 学年结束：重置年度统计；一学年累计赤字 8 周 → 首次黄牌整改，整改期内再犯 → 撤并
      const dzYear = (state.yearEval && state.yearEval.deficits) || 0;
      if (dzYear >= 8) {
        if (state.deficitWarn) {
          state.ended = { season: sn, reason: '黄牌整改期内再次出现一学年累计赤字 8 周，教育局决定撤并学校。' };
          state.deficitWarn = null;
        } else {
          state.deficitWarn = { season: sn, week: state.week, text: '上一学年累计赤字达 8 周，黄牌警告；本学年再达 8 周将撤并' };
          pushLog(`[[warn:黄牌整改]]：本学年累计赤字 ${dzYear} 周，教育局发出黄牌警告：下一学年再出现一学年 8 周赤字将被撤并；期间可用临时降级减少维护费。`);
        }
      } else if (state.deficitWarn) {
        state.deficitWarn = null;
        pushLog('[[b:整改完成]]：本学年赤字未达 8 周，黄牌解除。');
      }
      state.yearEval = { provFirst: 0, deficits: 0 };
      if (!state.ended) {
        state.recruitPending = true;
        buildRecruitPool();
        state.routeNudgeWeek = state.week + 2 + (state.week % 7);
        pushLog(`[[b:招生季]]：7 月到了，去行政楼完成今年的招生，才能进入 8 月。`);
      }
      save();
    }

    const nw = weekInfo(state.week);
    pushLog(`进入${nw.label}（${nw.turnName}），各组体力恢复至上限（尖子组更多）。`);
    state.students.forEach(stu => {
      if (stu.stress > 85 && Math.random() < 0.1) {
        const pool = ['night_owl', 'daiyu', 'mental_math', 'stage_fright'].filter(id => !hasTalent(stu, id));
        if (pool.length) addTalent(stu, pool[Math.floor(Math.random() * pool.length)], true);
      }
    });

    if (state.week === 11) {
      const count = {};
      TIERS.forEach(t => { count[t] = 0; });
      state.students.forEach(s => MODULES.forEach(m => { count[tierLabel(s.xp[m])] += 1; }));
      const sick = state.students.reduce((n, s) => n + (s.sickCount || 0), 0);
      pushLog(`第 10 周末小结：S×${count.S} · A×${count.A} · B×${count.B} · C×${count.C} · D×${count.D} · 病假 ${sick} 次 · 模拟考 ${state.mock.passed}/${state.mock.taken} 次达标`);
    }

    if (state.students.length === 0) {
      pushLog('队伍已空，学校重新招了一批初三学生。');
      autoRecruitStudents();
    }

    if (flavorRandom(state.week * 5) < 0.12) {
      const conflicted = state.students.filter(s => s.route && state.week - (s.routeWeek || 0) >= 3 && routeConflict(s) > 0.4);
      if (conflicted.length) pushLog(routeHint(conflicted[0]));
    }
    if (state.week === state.routeNudgeWeek) {
      pushLog(`[[b:通知]]：${routeNudgeText()}`);
      state.routeNudgeWeek = 0;
    }
    maybeFlavorEvent();
    maybeTriggerEvent();
    maybeTriggerSchoolEvent();
    setMsg(shortfall > 0 ? `经费不足：本周缺口 ¥${shortfall}，经费已归零。` : '', shortfall > 0 ? 'bad' : '');
    weeklyScout();
    checkMilestones();
    updateStanding();
    maybeTriggerIdea();
    // 离开10月后清理过期冲刺状态（正常应由 finish 清理）
    if (state.finalSprint && state.finalSprint.phase !== 'active' && !isLastOctoberTurn(state.week)) state.finalSprint = null;
    save();
    uiRender();
  }

  /* ============================== 经营动作（规则层） ============================== */
  // 只校验、改状态、写日志、存档；提示与重绘由 ui.js 的薄封装负责。

  const GRADE_LABELS = ['初三', '高一', '高二', '高三'];

  function gradeLabel(stu, week) {
    const w = typeof week === 'number' ? week : state.week;
    const joinW = (stu && stu.joinWeek) || 1;
    const joinSeason = seasonOf(joinW);
    const curSeason = seasonOf(w);
    const mi = calMonthInfo(state, w);
    // 升年级锚定 9 月第 1 回合：join 学年 9 月前=初三，9 月起=高一；之后每过一个 9 月升一级。
    const afterSep = mi.monthIndex >= 2;
    const stage = (curSeason - joinSeason) + (afterSep ? 1 : 0);
    if (stage <= 0) return '初三';
    if (stage === 1) return '高一';
    if (stage === 2) return '高二';
    return '高三';
  }

  function randomNameUnique(used) {
    for (let i = 0; i < 500; i++) {
      const n = SURNAMES[Math.floor(Math.random() * SURNAMES.length)] +
                GIVEN[Math.floor(Math.random() * GIVEN.length)];
      if (!used.has(n)) { used.add(n); return n; }
    }
    const fallback = '学生' + (used.size + 1);
    used.add(fallback);
    return fallback;
  }

  function groupSpace(gid) {
    return state.capacity - state.students.filter(x => x.groupId === gid).length;
  }

  function smallestGroupId() {
    let best = null;
    state.groups.forEach(g => {
      if (groupSpace(g.id) <= 0) return;
      if (!best || groupSpace(g.id) > groupSpace(best.id)) best = g;
    });
    return best ? best.id : null;
  }

  function classroomCost() {
    const expansions = Math.max(0, Math.round((state.capacity - GROUP_CAP_BASE) / GROUP_CAP_STEP));
    return CLASSROOM_COST_PER_HEAD * state.students.length * Math.pow(1.6, expansions);
  }

  function buyClassroom() {
    if (state.capacity >= GROUP_CAP_MAX) {
      return { ok: false, msg: `每组已经到上限（${GROUP_CAP_MAX} 人），不能再扩建了。` };
    }
    const cost = classroomCost();
    const repCost = REP_FACILITY.classroom;
    if (state.money < cost) return { ok: false, msg: `经费不足：扩建需要 ¥${cost}。` };
    if (state.reputation < repCost) return { ok: false, msg: `关系点不足：扩建需要 ${repCost} 点关系点（当前 ${state.reputation}）。` };
    state.money -= cost;
    state.reputation -= repCost;
    state.capacity = Math.min(GROUP_CAP_MAX, state.capacity + GROUP_CAP_STEP);
    pushLog(`行政楼：申请到更大的教室，每组容量提高到 [[b:${state.capacity} 人]]（花费 ¥${cost}）。`);
    save();
    return { ok: true };
  }

  function hireAssistantCoach() {
    if (state.groups.length >= MAX_GROUPS) return { ok: false, msg: `最多 ${MAX_GROUPS} 个组。` };
    const hireCost = ASSIST_COSTS[state.groups.length] || ASSIST_COSTS[ASSIST_COSTS.length - 1];
    if (state.money < hireCost) return { ok: false, msg: `经费不足：招募助理教练需要 ¥${hireCost}。` };
    state.money -= hireCost;
    state.coaches = (state.coaches || 0) + 1;
    const n = state.groups.length + 1;
    state.groups.push({ id: 'g' + n, name: n + ' 组', stamina: MAX_STAMINA });
    const salary = ASSIST_SALARIES[state.groups.length - 1] || ASSIST_SALARIES[ASSIST_SALARIES.length - 1];
    pushLog(`招募助理教练：一次性奖金 [[bad:-¥${hireCost}]]，新增「${n} 组」，此后每周薪资 ¥${salary}。`);
    save();
    return { ok: true };
  }

  function moveStudentToGroup(sid, gid) {
    const stu = state.students.find(s => s.id === sid);
    if (!stu || !state.groups.some(g => g.id === gid)) return { ok: false, msg: '目标分组不存在。' };
    if (stu.groupId === gid) return { ok: true };
    if ((stu.weekActs || 0) > 0) {
      return { ok: false, msg: `${stu.name} 本周已经参与过 ${stu.weekActs} 次（含顺带自习），下周才能换组。` };
    }
    const targetCount = state.students.filter(s2 => s2.groupId === gid).length;
    if (targetCount >= state.capacity) {
      const gname = (state.groups.find(g => g.id === gid) || {}).name || '该组';
      return { ok: false, msg: `${gname} 已经坐满（${state.capacity} 人），去行政楼「申请更大的教室」才能再进人。` };
    }
    stu.groupId = gid;
    save();
    return { ok: true };
  }


  /* ====================== 招生候选池 ====================== */

  function candidateScore(stu) {
    return MODULES.reduce((n, m) => {
      const t = measureDisplay(stu, m).tier;
      return n + Math.max(0, TIERS.indexOf(t));
    }, 0);
  }

  /** 招生季开始时生成候选池：每档 名额 + 4 人 */
  function buildRecruitPool() {
    if (state.recruitPool && Object.keys(state.recruitPool).length) return state.recruitPool;
    const pool = {};
    SOURCE_TIERS.forEach((t, i) => {
      if (!scoutUnlocked(i)) return;
      const quota = scoutQuota(i);
      const n = Math.min(12, (Number.isFinite(quota) ? quota : 8) + RECRUIT_EXTRA);
      if (n <= 0) return;
      const list = [];
      for (let k = 0; k < n; k++) {
        const id = `c${state.week}_${i}_${k}`;
        const name = randomNameUnique(new Set(state.students.map(x => x.name).concat(list.map(x => x.name))));
        const stu = newStudent(id, name, startXPForTier(t), 10 + Math.floor(Math.random() * 20), false, t);
        stu.joinWeek = state.week;
        stu.sourceName = t.name;
        stu.candidateTier = i;
        list.push(stu);
      }
      pool[i] = list;
    });
    // 抢生源：候选池里一人被同区间学校接触过
    try {
      const sw = state.schools && state.schools.list ? state.schools : null;
      const rival = sw ? (sw.list.find(x => x.id === sw.rivalId) || sw.list[0]) : null;
      const all = Object.keys(pool).reduce((acc, k) => acc.concat(pool[k]), []);
      if (rival && all.length) {
        const best = all.slice().sort((a, b) => candidateScore(b) - candidateScore(a))[0];
        if (best) best.contested = { schoolId: rival.id, schoolName: rival.name, locked: false };
      }
    } catch (e) { /* 学校生态未就绪时跳过 */ }
    state.recruitPool = pool;
    return pool;
  }

  function findCandidate(id) {
    const pool = state.recruitPool || {};
    for (const k of Object.keys(pool)) {
      const c = pool[k].find(x => x.id === id);
      if (c) return c;
    }
    return null;
  }

  /** 评估候选人：比校内评估更粗糙（scout 最多 2，永远不确认） */
  function assessCandidate(id) {
    const c = findCandidate(id);
    if (!c) return false;
    if ((c.scout || 0) >= 2) { setMsg('对这位候选人的了解已经到头了，入学后再评估。', 'bad'); uiRender(); return false; }
    if (state.week - (typeof c.assessWeek === 'number' ? c.assessWeek : -999) < SCOUT.assessCooldown) { setMsg('刚看过，过几周再来。', 'bad'); uiRender(); return false; }
    if (state.attention < SCOUT.assessAttention) { setMsg(`需要 ${SCOUT.assessAttention} 点注意力。`, 'bad'); uiRender(); return false; }
    if (state.money < SCOUT.assessMoney) { setMsg(`需要 ¥${SCOUT.assessMoney}。`, 'bad'); uiRender(); return false; }
    state.attention -= SCOUT.assessAttention;
    state.money -= SCOUT.assessMoney;
    c.assessWeek = state.week;
    c.scout = Math.min(2, (c.scout || 0) + 1);
    pushLog(`[[b:候选人评估]] ${c.name}：了解更清楚了（${c.scout}/2，入学后才能确认）。`);
    setMsg(c.scout >= 2 ? `${c.name} 的潜力已看清（悬停卡片可查看）。` : `评估完成：${c.name}（${c.scout}/2），再评估一次可看清上限。`, 'ok');
    save(); uiRender();
    return true;
  }

  /** 锁定被抢的候选人 */
  function lockCandidate(id) {
    const c = findCandidate(id);
    if (!c || !c.contested || c.contested.locked) return false;
    if (state.money < RECRUIT_CONTEST.cost) { setMsg(`锁定需要 ¥${RECRUIT_CONTEST.cost}。`, 'bad'); uiRender(); return false; }
    state.money -= RECRUIT_CONTEST.cost;
    c.contested.locked = true;
    const sw = state.schools;
    const school = sw && sw.list.find(x => x.id === c.contested.schoolId);
    if (school) school.friend = Math.max(0, (school.friend || 0) - RECRUIT_CONTEST.friendLoss);
    pushLog(`[[b:抢生源]]：给 ${c.name} 的奖学金谈妥了（¥${RECRUIT_CONTEST.cost}），${c.contested.schoolName} 那边不再接触。`);
    save(); uiRender();
    return true;
  }

  /** 按勾选入学 */
  function recruitSelected(ids) {
    const want = Array.isArray(ids) ? ids : [];
    if (!want.length) { setMsg('还没有勾选任何候选人。', 'bad'); uiRender(); return false; }
    const found = want.map(findCandidate).filter(Boolean);
    if (!found.length) { setMsg('候选人不见了。', 'bad'); uiRender(); return false; }
    // 未锁定的被抢候选人：被抢走，不入队；对方实力 +0.5，关系 +6
    const lost = [];
    const picked = found.filter(c => {
      if (c.contested && !c.contested.locked) {
        lost.push(c);
        const sw = state.schools;
        const school = sw && sw.list.find(x => x.id === c.contested.schoolId);
        if (school) {
          school.strength = Math.min(100, Math.round((school.strength + RECRUIT_CONTEST.rivalStrength) * 10) / 10);
          school.friend = Math.min(100, Math.round(((school.friend || 0) + RECRUIT_CONTEST.friendGain) * 10) / 10);
        }
        pushLog(`[[b:抢生源]]：${c.name} 被 ${c.contested.schoolName} 抢先签下（实力 +${RECRUIT_CONTEST.rivalStrength}，关系 +${RECRUIT_CONTEST.friendGain}）。`);
        return false;
      }
      return true;
    });
    if (!picked.length) { setMsg('候选人都被抢走了——下次记得先锁定。', 'bad'); save(); uiRender(); return false; }
    const perTier = {};
    picked.forEach(c => { perTier[c.candidateTier] = (perTier[c.candidateTier] || 0) + 1; });
    for (const k of Object.keys(perTier)) {
      if (perTier[k] > scoutQuota(Number(k))) { setMsg(`${SOURCE_TIERS[k] ? SOURCE_TIERS[k].name : ''}级超出名额。`, 'bad'); uiRender(); return false; }
    }
    const space = state.groups.reduce((n, g) => n + groupSpace(g.id), 0);
    if (picked.length > space) { setMsg(`教室空位不够：还差 ${picked.length - space} 个。`, 'bad'); uiRender(); return false; }
    let money = 0, rep = 0;
    picked.forEach(c => { const t = SOURCE_TIERS[c.candidateTier]; money += t.recruitCost; rep += t.recruitRep; });
    if (state.money < money) { setMsg(`经费不足：需要 ¥${money}。`, 'bad'); uiRender(); return false; }
    if (state.reputation < rep) { setMsg(`关系点不足：需要 ${rep}。`, 'bad'); uiRender(); return false; }
    state.money -= money;
    state.reputation -= rep;
    const added = [];
    picked.forEach(c => {
      const gid = smallestGroupId();
      if (!gid) return;
      c.groupId = gid;
      c.joinWeek = state.week;
      state.students.push(c);
      added.push(`${c.name}（${c.sourceName}）`);
    });
    if (added.length) {
      const star = picked[0];
      const mod = MODULES[Math.floor(Math.random() * MODULES.length)];
      if (star.ceil[mod] !== 'S') star.ceil[mod] = 'A';
      star.apt[mod] = Math.max(star.apt[mod], 1.25);
    }
    state.recruitPending = false;
    state.recruitPool = {};
    pushLog(`[[b:招生]]：${added.join('、') || '没有招到学生'}，共 ${added.length} 人。`);
    save(); uiRender();
    return added.length > 0;
  }

  function recruitStudents(plan) {
    // plan: [县, 市, 省, 全国] 的人数
    const added = [];
    const created = [];
    const log = [];
    for (let i = 0; i < SOURCE_TIERS.length; i++) {
      let want = Math.max(0, Math.min(plan[i] || 0, scoutQuota(i)));
      while (want > 0) {
        const gid = smallestGroupId();
        if (!gid) { log.push('教室坐满'); want = 0; break; }
        const t = SOURCE_TIERS[i];
        if (state.money < t.recruitCost) { log.push(`${t.name}级经费不足`); want = 0; break; }
        if (state.reputation < t.recruitRep) { log.push(`${t.name}级关系点不足`); want = 0; break; }
        state.money -= t.recruitCost;
        state.reputation -= t.recruitRep;
        const id = 's' + (state.nextSid || 6);
        state.nextSid = (state.nextSid || 6) + 1;
        const name = randomNameUnique(new Set(state.students.map(x => x.name)));
        const stu = newStudent(id, name, startXPForTier(t), 10 + Math.floor(Math.random() * 20), false, t);
        stu.joinWeek = state.week;
        stu.groupId = gid;
        stu.sourceName = t.name;
        state.students.push(stu);
        added.push(`${name}（${t.name}）`);
        created.push(stu);
        want -= 1;
      }
    }
    // 每年招生保底：至少一名新生获得 A 上限 + 该科高学习能力
    if (created.length) {
      const star = created[Math.floor(Math.random() * created.length)];
      const mod = MODULES[Math.floor(Math.random() * MODULES.length)];
      if (star.ceil[mod] !== 'S') star.ceil[mod] = 'A';
      star.apt[mod] = Math.max(star.apt[mod], 1.25);
    }

    state.recruitPending = false;
    pushLog(`[[b:招生]]：${added.join('、') || '没有招到学生'}${added.length ? `，共 ${added.length} 人` : ''}${log.length ? `；${log.join('，')}` : ''}。`);
    save();
    return { ok: true, count: added.length };
  }

  function autoRecruitStudents() {
    const pool = buildRecruitPool();
    const space = state.groups.reduce((n, g) => n + groupSpace(g.id), 0);
    if (space <= 0) {
      state.recruitPending = false;
      pushLog('[[b:招生]]：教室坐满，今年没能招到学生。');
      save();
      return { ok: false, msg: '教室坐满' };
    }
    // 逐档、逐候选检查资源：买不起就跳过，继续找下一名/下一档（不再整批失败）
    let budgetMoney = state.money, budgetRep = state.reputation;
    const picks = [];
    const skipped = [];
    for (let i = SOURCE_TIERS.length - 1; i >= 0 && picks.length < space; i--) {
      if (!scoutUnlocked(i)) continue;
      const t = SOURCE_TIERS[i];
      const list = (pool[i] || []).filter(c => !(c.contested && !c.contested.locked)).slice().sort((a, b) => candidateScore(b) - candidateScore(a));
      for (const c of list) {
        if (picks.length >= space) break;
        const usedTier = picks.filter(id => { const cc = (pool[i] || []).find(x => x.id === id); return !!cc && cc.candidateTier === i; }).length;
        if (usedTier >= scoutQuota(i)) continue;
        const cost = t.recruitCost || 0, repCost = t.recruitRep || 0;
        if (budgetMoney < cost) { skipped.push(`${c.name}（${t.name}经费不足）`); continue; }
        if (budgetRep < repCost) { skipped.push(`${c.name}（${t.name}关系点不足）`); continue; }
        budgetMoney -= cost; budgetRep -= repCost; picks.push(c.id);
      }
    }
    if (!picks.length) {
      pushLog(`[[b:招生]]：没有在预算内招到学生（经费/关系点不足）${skipped.length ? `；跳过 ${skipped.length} 人` : ''}。`);
      save();
      return { ok: false, msg: '经费/关系点不足，今年自动招生未录取' };
    }
    const r = recruitSelected(picks);
    if (skipped.length) pushLog(`[[b:招生]]：自动招生跳过 ${skipped.length} 名买不起的候选（${skipped.slice(0, 4).join('、')}${skipped.length > 4 ? ' 等' : ''}）。`);
    return r;
  }

  function skipRecruitSeason() {
    state.recruitPool = {};
    state.recruitPending = false;
    pushLog('招生季：今年没有招生。');
    save();
    return { ok: true };
  }

  function investMethodology(kind, amount) {
    const n = Math.max(0, Math.min(state.reputation, Math.floor(Number(amount) || 0)));
    if (!n) return { ok: false, msg: '投入点数无效。' };
    const cap = kind === 'learn'
      ? Math.ceil(METHOD.learn.cap / METHOD.learn.perPoint)
      : Math.ceil(METHOD.select.cap / METHOD.select.perPoint);
    const remaining = Math.max(0, cap - (state.method[kind] || 0));
    const real = Math.min(n, remaining);
    if (!real) return { ok: false, msg: '已经投满。' };
    state.reputation -= real;
    state.method[kind] = (state.method[kind] || 0) + real;
    const name = kind === 'learn' ? '学习方法论' : '选拔方法论';
    pushLog(`[[b:方法论]]：向${name}投入 [[b:${real}]] 点关系点（累计 ${state.method[kind]}）。`);
    save();
    return { ok: true };
  }

  function hireSchoolCoach() {
    const coaches = state.coachList || [];
    if (coaches.length >= state.groups.length) {
      return { ok: false, msg: '每个分组最多 1 名教练，先开新组或解雇现有的。' };
    }
    if (state.money < COACH_HIRE_COST) return { ok: false, msg: `经费不足：招募需要 ¥${COACH_HIRE_COST}。` };
    state.money -= COACH_HIRE_COST;
    const used = new Set(coaches.map(c => c.name));
    let name = '';
    for (let i = 0; i < 60; i++) {
      const n = SURNAMES[Math.floor(Math.random() * SURNAMES.length)] + '老师';
      if (!used.has(n)) { name = n; break; }
    }
    if (!name) name = '教练' + (coaches.length + 1);
    const free = state.groups.find(g => !coaches.some(c => c.groupId === g.id));
    const c = { id: 'co' + (Date.now() % 100000), name, level: 1, groupId: free ? free.id : null, training: null, degraded: false };
    ensureSelfCoachSetting(c);
    coaches.push(c);
    state.coachList = coaches;
    pushLog(`[[b:招募]]：外校教练 [[b:${name}]] 加入（Lv.1）${free ? `，带${free.name}` : '，暂时待命'}。`);
    save();
    return { ok: true };
  }

  function trainSchoolCoach(id) {
    const c = (state.coachList || []).find(x => x.id === id);
    if (!c || c.level >= 3 || c.training) return { ok: false, msg: '该教练现在不能培训。' };
    const info = COACH_TRAIN[c.level + 1];
    const money = Math.round(info.money * contractorCoachCostMul());   // 机构教练培训折扣：与 UI 显示一致
    if (state.money < money) return { ok: false, msg: `经费不足：培训需要 ¥${money}。` };
    if (state.reputation < info.rep) return { ok: false, msg: `关系点不足：培训需要 ${info.rep} 点关系点。` };
    state.money -= money;
    state.reputation -= info.rep;
    c.training = { to: c.level + 1, left: info.turns };
    pushLog(`[[b:${c.name}]] 开始培训（Lv.${c.level} → Lv.${c.level + 1}，¥${money}，${info.turns} 回合）。`);
    save();
    return { ok: true };
  }

  function assignSchoolCoach(id, gid) {
    const c = (state.coachList || []).find(x => x.id === id);
    if (!c) return { ok: false, msg: '找不到该教练。' };
    if (gid && !state.groups.some(g => g.id === gid)) return { ok: false, msg: '目标分组不存在。' };
    if (gid) {
      (state.coachList || []).forEach(x => { if (x.id !== id && x.groupId === gid) x.groupId = null; });
    }
    c.groupId = gid || null;
    const g = state.groups.find(x => x.id === gid);
    pushLog(`[[b:${c.name}]] ${g ? `转到${g.name}` : '进入待命'}。`);
    save();
    return { ok: true };
  }

  function dismissSchoolCoach(id) {
    const c = (state.coachList || []).find(x => x.id === id);
    if (!c) return { ok: false, msg: '找不到该教练。' };
    if (state.money < COACH_FIRE.money || state.reputation < COACH_FIRE.rep) {
      return { ok: false, msg: `解雇需要 ¥${COACH_FIRE.money} 和 ${COACH_FIRE.rep} 点关系点。` };
    }
    state.money -= COACH_FIRE.money;
    state.reputation -= COACH_FIRE.rep;
    state.coachList = state.coachList.filter(x => x.id !== id);
    pushLog(`[[b:${c.name}]] 被解雇（遣散费 ¥${COACH_FIRE.money}，关系点 −${COACH_FIRE.rep}）。`);
    save();
    return { ok: true };
  }

  function upgradeFacilityLevel(id) {
    if (id === 'coach') return { ok: false, msg: '外校教练请用招募 / 培训操作。' };
    const f = FACILITIES[id];
    if (!f) return { ok: false, msg: '设施不存在。' };
    const q = facilityUpgradeQuote(id);
    if (!q) return { ok: false, msg: '已经满级。' };
    const verb = q.restore ? '恢复' : '升级';
    if (state.money < q.money) return { ok: false, msg: `经费不足：${verb}需要 ¥${q.money}${q.restore ? `（临时降级恢复价，原价 ¥${q.baseMoney}）` : ''}。` };
    if (q.rep && state.reputation < q.rep) {
      return { ok: false, msg: `关系点不足：${verb}到 Lv.${q.to} 需要 ${q.rep} 点关系点（当前 ${state.reputation}）。` };
    }
    state.money -= q.money;
    if (q.rep) state.reputation -= q.rep;
    state.facilities[id] = q.to;
    if (q.restore) clearTempDown(id, q.to);
    pushLog(q.restore
      ? `[[b:恢复设施]]：${f.name}恢复到 Lv.${q.to}（临时降级恢复价 ¥${q.money}${q.rep ? ` + 关系点 ${q.rep}` : ''}，原价 ¥${q.baseMoney}${q.baseRep ? ` + 关系点 ${q.baseRep}` : ''}）。`
      : `行政楼：${f.name}升到 Lv.${q.to}。`);
    save();
    return { ok: true, restore: q.restore, paid: q.money, paidRep: q.rep };
  }

  /**
   * 临时降级（A）：只降等级、减维护费；不返还已付经费/关系点；恢复等级要重新支付升级费。
   * 仅对有维护费的设施有意义（宿舍/学校支持无维护费，不提供降级）。
   */
  function downgradeFacilityLevel(id) {
    if (id === 'coach') return { ok: false, msg: '外校教练请用解雇操作。' };
    const f = FACILITIES[id];
    if (!f) return { ok: false, msg: '设施不存在。' };
    const lv = state.facilities[id] || 0;
    if (lv <= 0) return { ok: false, msg: `${f.name}已经是最低等级。` };
    const nextLv = lv - 1;
    const saved = facilityMaintAt(id, lv) - facilityMaintAt(id, nextLv);
    if (saved <= 0) return { ok: false, msg: `${f.name}没有维护费，临时降级不会减少支出。` };
    state.facilities[id] = nextLv;
    if (state.degraded && state.degraded[id]) delete state.degraded[id];
    markTempDown(id, lv);
    const next = f.levels[lv];
    const baseRep = repCostOf(id, lv);
    const rq = restoreQuote(next.cost, baseRep);
    pushLog(`[[b:临时降级]]：${f.name} Lv.${lv} → Lv.${nextLv}（维护费 -¥${saved}/周；不返还已付费用；恢复 Lv.${lv} 需再付恢复价 ¥${rq.money}${rq.rep ? ` + 关系点 ${rq.rep}` : ''}，原价 ¥${next.cost}${baseRep ? ` + 关系点 ${baseRep}` : ''}）。`);
    save();
    return { ok: true, saved, level: nextLv, restoreMoney: rq.money, restoreRep: rq.rep };
  }

  /** 实验室临时降级：只降等级、减维护费；实验上限降低（已有知识保留）；恢复需重新付升级费+关系点 */
  function downgradeLab() {
    const lv = labLevel();
    if (lv <= 0) return { ok: false, msg: '实验室尚未建设，无法降级。' };
    const nextLv = lv - 1;
    const saved = labMaintAt(lv) - labMaintAt(nextLv);
    state.facilities.lab = nextLv;
    markTempDown('lab', lv);
    const prevDef = LAB_FACILITY.levels[lv];
    const rq = restoreQuote(prevDef.cost, prevDef.rep);
    pushLog(`[[b:临时降级]]：实验室 Lv.${lv} → Lv.${nextLv}（维护费 -¥${saved}/周；实验上限降至 ${nextLv > 0 ? `知识 ${LAB_FACILITY.levels[nextLv].knowledgeCap} / 熟练 ${LAB_FACILITY.levels[nextLv].profCap}` : '不可上实验课'}；不返还已付费用；恢复 Lv.${lv} 需再付恢复价 ¥${rq.money} + 关系点 ${rq.rep}，原价 ¥${prevDef.cost} + 关系点 ${prevDef.rep}）。`);
    save();
    return { ok: true, saved, level: nextLv, restoreMoney: rq.money, restoreRep: rq.rep };
  }

  function resetGame(opts) {
    if (typeof window !== 'undefined' && window.GameRng) {
      const rng = window.GameRng;
      if (opts && Number.isFinite(Number(opts.seed))) rng.reseed(opts.seed);
      else if (rng.initialSeed != null) rng.reseed(rng.initialSeed);
      else rng.reseed(rng.newSeed());
    }
    state = newState(opts && opts.neutral);
    if (opts && opts.runLength) state.runLength = opts.runLength === 10 ? 10 : RUN_LENGTH_DEFAULT;
    if (opts && opts.assistant) state.assistant = true;
    updateStanding();
    ensureSchools();
    setMsg('', '');
    save();
    uiRender();
  }

  /* ============================== 渲染 ============================== */

  const STORAGE_OK = (function () {
    try {
      const k = SAVE_KEY + '.probe';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  })();

  const ACH_KEY = 'phys-coach-achievements-v1';
  let achPending = [];

  function achProfile() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(ACH_KEY) : null;
      const p = raw ? JSON.parse(raw) : {};
      return { unlocked: p.unlocked || {}, points: Number(p.points) || 0 };
    } catch (e) { return { unlocked: {}, points: 0 }; }
  }

  function achSaveProfile(p) {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(ACH_KEY, JSON.stringify(p)); } catch (e) {}
  }

  function achTitle(points) {
    let t = ACH_TITLES[0];
    ACH_TITLES.forEach(x => { if (points >= x.min) t = x; });
    return t.name;
  }

  function checkAchievements() {
    if (!state) return false;
    const p = achProfile();
    let changed = false;
    ACHIEVEMENTS.forEach(a => {
      if (p.unlocked[a.id]) return;
      let ok = false;
      try { ok = !!a.check(state); } catch (e) { ok = false; }
      if (!ok) return;
      p.unlocked[a.id] = { week: state.week, season: seasonOf(state.week) };
      p.points += ACH_TIER_POINTS[a.tier] || 1;
      achPending.push(a);
      changed = true;
    });
    if (changed) achSaveProfile(p);
    return changed;
  }

  function takeAchievementToasts() {
    const list = achPending.slice();
    achPending = [];
    return list;
  }

  let suppressSave = false;
  let lastSaveError = null;
  const SAVE_BACKUP_MAX_CHARS = 1000000;   // 主档+整份备份过大时不再保留备份，优先保证主档写入

  /* ===== 存档瘦身（v13.1）：成绩只存一份，逐题复盘只留最近几场 =====
   * 旧结构把同一场比赛存了 3 份（contests / lastContest / contestHistory），
   * 且 awards 里每个奖项又复制了一份带 qs 的完整 result；20 年局能到 ~2.9MB。
   * 新结构：contestHistory 是成绩的唯一来源；contests 与 lastContest 读档时重建；
   * 最近 HISTORY_DETAIL_KEEP 场保留逐题数据/直播回放，更早的只留分数、名次、奖项与晋级名单。 */
  const SAVE_FORMAT_COMPACT = 2;
  const HISTORY_DETAIL_KEEP = 3;

  function slimAwardBuckets(awards) {
    if (!awards || typeof awards !== 'object') return awards || {};
    const out = {};
    Object.keys(awards).forEach(k => {
      const list = awards[k];
      if (!Array.isArray(list)) { out[k] = list; return; }
      out[k] = list.map(x => (x && typeof x === 'object')
        ? { sid: x.sid, name: x.name, total: x.total, rank: x.rank, totalN: x.totalN, award: x.award || k }
        : x);
    });
    return out;
  }

  function slimResultSummary(r) {
    if (!r || typeof r !== 'object') return r;
    return { sid: r.sid, name: r.name, total: r.total, rank: r.rank, totalN: r.totalN, award: r.award || null };
  }

  function compactContestEntry(h, trimDetail, awardsAlreadySlim) {
    if (!h || typeof h !== 'object') return h;
    const e = Object.assign({}, h);
    if (!awardsAlreadySlim && e.awards) e.awards = slimAwardBuckets(e.awards);
    if (trimDetail) {
      e.results = (e.results || []).map(slimResultSummary);
      delete e.paper;
      delete e.aces;
      delete e.peerAces;
      e.detailTrimmed = true;
    }
    return e;
  }

  function compactSavePayload(st) {
    const out = Object.assign({}, st);
    const hist = Array.isArray(st.contestHistory) ? st.contestHistory.slice() : [];
    // 极端兜底：lastContest 还没进 history 时补进去（正常流程两者同引用、已在 history）
    if (st.lastContest && !hist.some(h => h && h.week === st.lastContest.week && h.id === st.lastContest.id)) hist.push(st.lastContest);
    const cut = Math.max(0, hist.length - HISTORY_DETAIL_KEEP);
    out.contestHistory = hist.map((h, i) => compactContestEntry(h, i < cut, false));
    // 只保留「不在 history 里」的完赛标记（弃赛/旧档/人工注入），避免丢失赛程状态
    const covered = new Set(hist.filter(h => h && h.id && Number.isFinite(h.week)).map(h => seasonOf(h.week) + ':' + h.id));
    const extra = {};
    Object.keys(st.contests || {}).forEach(k => {
      const r = st.contests[k];
      if (covered.has(k) || !r || !r.done) return;
      extra[k] = { done: true, empty: !!r.empty, results: [], awards: {}, qualifiedIds: r.qualifiedIds || [], teamIds: r.teamIds || [], passedIds: r.passedIds || [], fieldSize: r.fieldSize || 0, reward: r.reward || 0, bonus: r.bonus || null, lines: r.lines || [], max: r.max || 0, aces: [], peerAces: [] };
    });
    if (Object.keys(extra).length) out._contestExtra = extra; else delete out._contestExtra;
    delete out.contests;      // 读档时由 contestHistory 重建
    delete out.lastContest;   // 读档时取 contestHistory 最后一场
    out._saveFormat = SAVE_FORMAT_COMPACT;
    return out;
  }

  function hydrateCompactSave(obj) {
    if (!obj || obj._saveFormat !== SAVE_FORMAT_COMPACT) return obj;
    delete obj._saveFormat;
    const hist = Array.isArray(obj.contestHistory) ? obj.contestHistory : [];
    if (!obj.contests || typeof obj.contests !== 'object') obj.contests = {};
    hist.forEach(h => {
      if (!h || !h.id || !Number.isFinite(h.week)) return;
      const key = seasonOf(h.week) + ':' + h.id;
      if (!obj.contests[key]) obj.contests[key] = Object.assign({ done: true }, h);
      else if (!obj.contests[key].done) obj.contests[key].done = true;
    });
    if (obj._contestExtra && typeof obj._contestExtra === 'object') {
      Object.keys(obj._contestExtra).forEach(k => { if (!obj.contests[k]) obj.contests[k] = obj._contestExtra[k]; });
      delete obj._contestExtra;
    }
    obj.lastContest = hist.length ? hist[hist.length - 1] : (obj.lastContest || null);
    return obj;
  }

  function save() {
    if (suppressSave) return;
    if (!STORAGE_OK) return;
    let raw = null;
    try {
      if (typeof window !== 'undefined' && window.GameRng) state.rngState = window.GameRng.getState();
      raw = JSON.stringify(compactSavePayload(state));
      const prev = localStorage.getItem(SAVE_KEY);
      const bakSize = (localStorage.getItem(SAVE_BAK_KEY) || '').length;
      // 备份只在“主档+备份”都不会逼近配额时保留；长局/大量考试记录时删掉旧备份，避免主档写不进去
      const allowBackup = raw.length <= SAVE_BACKUP_MAX_CHARS && (!prev || prev.length <= SAVE_BACKUP_MAX_CHARS) && bakSize <= SAVE_BACKUP_MAX_CHARS;
      if (!allowBackup) {
        try { localStorage.removeItem(SAVE_BAK_KEY); } catch (e) {}
      } else if (prev && prev !== raw) {
        try {
          if (isValidSave(JSON.parse(prev))) localStorage.setItem(SAVE_BAK_KEY, prev);
        } catch (e) { /* 旧档损坏就不覆盖备份 */ }
      }
      try {
        localStorage.setItem(SAVE_KEY, raw);
      } catch (e1) {
        // 最后手段：丢弃备份后再尝试写主档
        try { localStorage.removeItem(SAVE_BAK_KEY); localStorage.setItem(SAVE_KEY, raw); }
        catch (e2) {
          lastSaveError = String((e2 && e2.message) || e2);
          if (typeof console !== 'undefined' && console.warn) console.warn('[存档] 写入失败：' + lastSaveError);
          if (typeof setMsg === 'function') setMsg('存档写入失败：浏览器本地存储空间不足。请清理本站点数据或换用无痕窗口外的正常浏览器。', 'bad');
          return;
        }
      }
      if (lastSaveError) { lastSaveError = null; if (typeof setMsg === 'function') setMsg('', ''); }
    } catch (e) {
      lastSaveError = String((e && e.message) || e);
      if (typeof console !== 'undefined' && console.warn) console.warn('[存档] 写入失败：' + lastSaveError);
      if (typeof setMsg === 'function') setMsg('存档写入失败：浏览器本地存储空间不足或不可用。', 'bad');
      return;
    }
    checkAchievements();
  }

  function isValidSave(obj) {
    if (!obj || !Number.isInteger(obj.v) || obj.v < 1 || obj.v > SAVE_VERSION) return false;
    if (typeof obj.week !== 'number' || typeof obj.money !== 'number') return false;
    if (obj.v >= 4) {
      if (!Array.isArray(obj.groups) || obj.groups.length === 0) return false;
    } else if (typeof obj.stamina !== 'number') {
      return false;
    }
    if (!Array.isArray(obj.students) || obj.students.length === 0) return false;
    return obj.students.every(s =>
      s && typeof s.id === 'string' && typeof s.name === 'string' &&
      s.xp && MODULES.every(m => typeof s.xp[m] === 'number')
    );
  }

  function migrate(obj) {
    if (obj.v === 1) {
      obj.students.forEach(s => {
        s.stress = 20;
        s.sick = false;
        s.weekActs = 0;
        s.sickCount = 0;
      });
      obj.log = Array.isArray(obj.log) ? obj.log : [];
      obj.log.push({ w: obj.week, text: '存档已升级：加入压力系统，学生压力从 20 起步。' });
      obj.v = 2;
    }
    if (obj.v === 2) {
      if (!Array.isArray(obj.weekExams)) obj.weekExams = [];
      else obj.weekExams = obj.weekExams.filter(e => e && typeof e.week === 'number' && e.week >= (obj.week || 1) - 1).slice(-12);
      if (typeof obj.nextExamId !== 'number') obj.nextExamId = obj.weekExams.length + 1;
      obj.lastExam = obj.lastExam || null;
      obj.mock = obj.mock || { taken: 0, passed: 0 };
      obj.log = Array.isArray(obj.log) ? obj.log : [];
      obj.log.push({ w: obj.week, text: '存档已升级：加入考试与每四周一次的模拟考。' });
      obj.v = 3;
    }
    if (obj.v === 3) {
      obj.groups = [{ id: 'g1', name: '1 组', stamina: Math.min(MAX_STAMINA, obj.stamina || MAX_STAMINA) }];
      obj.coaches = 0;
      obj.students.forEach(s => { s.groupId = 'g1'; });
      delete obj.stamina;
      obj.ui = obj.ui || {};
      obj.ui.groupId = 'g1';
      obj.log = Array.isArray(obj.log) ? obj.log : [];
      obj.log.push({ w: obj.week, text: '存档已升级：加入分组，所有人的体力按组计算。' });
      obj.v = 4;
    }
    if (obj.v === 4) {
      obj.students.forEach(stu => {
        if (!stu.apt) {
          stu.apt = {};
          MODULES.forEach(m => { stu.apt[m] = rndApt(); });
        }
        if (typeof stu.dil !== 'number') stu.dil = rndApt();
      });
      obj.log = Array.isArray(obj.log) ? obj.log : [];
      obj.log.push({ w: obj.week, text: '存档已升级：学生获得隐藏的学习能力与勤奋指数。' });
      obj.v = 5;
    }
    if (obj.v === 5) {
      obj.students.forEach(stu => {
        stu.talents = Array.isArray(stu.talents) ? stu.talents : [];
        if (stu.talents.length === 0) {
          const pool = TALENT_IDS.slice();
          const n = 2 + Math.floor(Math.random() * 2);
          for (let i = 0; i < n && pool.length; i++) {
            stu.talents.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
          }
        }
      });
      obj.log = Array.isArray(obj.log) ? obj.log : [];
      obj.log.push({ w: obj.week, text: '存档已升级：加入天赋系统。' });
      obj.v = 6;
    }
    if (obj.v === 6) {
      obj.students.forEach(stu => { if (!stu.ceil) stu.ceil = makeCeil(); });
      obj.log = Array.isArray(obj.log) ? obj.log : [];
      obj.log.push({ w: obj.week, text: '存档已升级：学生有了潜力上限。' });
      obj.v = 7;
    }
    if (obj.v === 7) {
      obj.students.forEach(stu => normalizeStudentV8(stu));
      obj.reform = obj.reform || { generation: 1 };
      obj.log = Array.isArray(obj.log) ? obj.log : [];
      obj.log.push({ w: obj.week, text: '存档已升级：加入熟练度/记忆/风格系统。' });
      obj.v = 8;
    }
    if (obj.v === 8) {
      obj.clock = {
        auto: true, suspended: true, speed: CLOCK.defaultSpeed,
        pauseSettings: { ...CLOCK.pauseDefaults },
        lastPause: { key: 'ready', text: '自动推进已就绪：点击开始' },
        lastSummaryWeek: 0
      };
      obj.log = Array.isArray(obj.log) ? obj.log : [];
      obj.log.push({ w: obj.week, text: '存档已升级：加入时间自动推进（可在设置里切回回合制）。' });
      obj.v = 9;
    }
    // v13 校历 + 决赛冲刺：旧档保留已过旧学年的 24 回合解释，下一学年起切到 32 回合新校历
    if (!obj.calendar || typeof obj.calendar !== 'object') {
      const w0 = Math.max(1, Number(obj.week) || 1);
      const leg = w0 <= 1 ? 0 : (((w0 - 1) % 24 === 0) ? w0 - 1 : Math.ceil(w0 / 24) * 24);
      obj.calendar = { version: 2, legacyThroughWeek: leg };
    }
    if (typeof obj.calendar.legacyThroughWeek !== 'number' || !Number.isFinite(obj.calendar.legacyThroughWeek)) obj.calendar.legacyThroughWeek = 0;
    obj.calendar.legacyThroughWeek = Math.max(0, Math.round(obj.calendar.legacyThroughWeek / 24) * 24);
    if (obj.finalSprint === undefined) obj.finalSprint = null;
    return obj;
  }

  let loadedFromBackup = false;
  function loadFromKey(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      let obj = JSON.parse(raw);
      if (!isValidSave(obj)) {
        // 无效存档也保留原文，避免启动时被新档覆盖后无法排查/恢复
        try { localStorage.setItem(key + '.corrupt', raw); } catch (e2) {}
        return null;
      }
      obj = hydrateCompactSave(migrate(obj));
      obj.ui = obj.ui || {};
      if (!ACTS[obj.ui.act]) obj.ui.act = 'self';
      if (!MODULES.includes(obj.ui.mod) && !(obj.ui.act === 'self' && obj.ui.mod === CAMP_ALL_MODULE)) obj.ui.mod = '力学';
      if (!DIFFS[obj.ui.diff]) obj.ui.diff = 'prelim';
      if (!TIERS.includes(obj.ui.campDiff)) obj.ui.campDiff = 'C';
      if (!obj.heat || typeof obj.heat !== 'object') obj.heat = {};
      // 分组规范化
      if (!Array.isArray(obj.groups) || obj.groups.length === 0) {
        obj.groups = [{ id: 'g1', name: '1 组', stamina: MAX_STAMINA }];
      }
      obj.groups = obj.groups.slice(0, MAX_GROUPS).map((g, i) => ({
        id: g.id || 'g' + (i + 1),
        name: g.name || (i + 1) + ' 组',
        stamina: Math.max(0, Math.min(MAX_STAMINA_TOTAL, typeof g.stamina === 'number' ? g.stamina : MAX_STAMINA)),
        schedule: normalizeSchedule(g.schedule, Math.max(0, Math.min(MAX_STAMINA_TOTAL, typeof g.stamina === 'number' ? g.stamina : MAX_STAMINA))),
        scheduleSig: scheduleSignature(normalizeSchedule(g.schedule, Math.max(0, Math.min(MAX_STAMINA_TOTAL, typeof g.stamina === 'number' ? g.stamina : MAX_STAMINA))))
      }));
      obj.coaches = Math.max(0, Math.min(MAX_GROUPS - 1, typeof obj.coaches === 'number' ? obj.coaches : obj.groups.length - 1));
      const gids = obj.groups.map(g => g.id);
      obj.students.forEach(s => { if (!gids.includes(s.groupId)) s.groupId = gids[0]; });
      if (!gids.includes(obj.ui.groupId)) obj.ui.groupId = gids[0];
      if (!obj.students.some(s => s.id === obj.ui.sid && s.groupId === obj.ui.groupId)) {
        const m0 = obj.students.find(s => s.groupId === obj.ui.groupId);
        if (m0) obj.ui.sid = m0.id;
      }
      if (!obj.contests) obj.contests = {};
      // v13 校历：旧存档已过的旧学年按 24 回合解释；下一学年起使用 32 回合新校历
      if (!obj.calendar || typeof obj.calendar !== 'object') {
        const w0 = Math.max(1, Number(obj.week) || 1);
        const leg = w0 <= 1 ? 0 : (((w0 - 1) % 24 === 0) ? w0 - 1 : Math.ceil(w0 / 24) * 24);
        obj.calendar = { version: 2, legacyThroughWeek: leg };
      }
      if (typeof obj.calendar.legacyThroughWeek !== 'number' || !Number.isFinite(obj.calendar.legacyThroughWeek)) obj.calendar.legacyThroughWeek = 0;
      obj.calendar.legacyThroughWeek = Math.max(0, Math.round(obj.calendar.legacyThroughWeek / 24) * 24);
      if (obj.calendar.legacyThroughWeek > 0 && obj.contract && typeof obj.contract.dueWeek === 'number' && obj.contract.dueWeek > obj.calendar.legacyThroughWeek) {
        obj.contract.dueWeek = obj.calendar.legacyThroughWeek + 1;
      }
      if (obj.finalSprint === undefined) obj.finalSprint = null;
      if (!obj.nextSid) obj.nextSid = obj.students.length + 1;
      if (typeof obj.capacity !== 'number') obj.capacity = GROUP_CAP_BASE;
      if (typeof obj.reputation !== 'number') obj.reputation = 0;
      if (typeof obj.fame !== 'number') obj.fame = 0;
      if (!Array.isArray(obj.fameLog)) obj.fameLog = [];
      if (!obj.lastContest || typeof obj.lastContest !== 'object') obj.lastContest = null;
      if (!obj.lastAcademic || typeof obj.lastAcademic !== 'object') obj.lastAcademic = null;
      if (!Array.isArray(obj.contestHistory)) obj.contestHistory = [];
      if (!Array.isArray(obj.weekPlan)) obj.weekPlan = [];
      if (!Array.isArray(obj.presets) || obj.presets.length !== 3) {
        obj.presets = [{ name: 'A', actions: [] }, { name: 'B', actions: [] }, { name: 'C', actions: [] }];
      }
      if (!obj.degraded || typeof obj.degraded !== 'object') obj.degraded = {};
      if (!obj.facilities) obj.facilities = { bank: 0, room: 0, dorm: 0, lab: 0 };
      if (typeof obj.facilities.lab !== 'number') obj.facilities.lab = 0;
      // 旧存档：facilities.coach（按届/年级，值 = 教练等级）→ 教练实体，按顺序分配到组
      if (obj.facilities.coach && !Array.isArray(obj.coachList)) {
        const old = obj.facilities.coach;
        const levels = [];
        if (typeof old === 'number') {
          if (old > 0) levels.push(old);                      // 旧全局等级：一名教练
        } else {
          Object.keys(old).forEach(k => {                     // {1: 等级, 2: 等级, 3: 等级} / {高一: 等级, …}
            const lv = Math.min(3, Number(old[k]) || 0);
            if (lv > 0) levels.push(lv);
          });
        }
        obj.coachList = levels.slice(0, MAX_GROUPS).map((lv, i) => {
          const g = (obj.groups || [])[i] || null;
          return { id: 'co' + (i + 1), name: '旧教练' + (i + 1), level: lv, groupId: g ? g.id : null, training: null, degraded: false };
        });
        delete obj.facilities.coach;
      }
      if (!Array.isArray(obj.coachList)) obj.coachList = [];
      if (!obj.method || typeof obj.method !== 'object') obj.method = { learn: 0, select: 0 };
      obj.method.learn = Math.max(0, Number(obj.method.learn) || 0);
      obj.method.select = Math.max(0, Number(obj.method.select) || 0);
      if (typeof obj.source !== 'number') obj.source = 0;
      // 外培资质：旧存档默认已解锁（避免更新后突然不能外培）
      if (typeof obj.campUnlocked !== 'boolean') obj.campUnlocked = true;
      if (!obj.reform || typeof obj.reform !== 'object') obj.reform = { generation: 1, announced: 1 };
      if (typeof obj.reform.announced !== 'number') obj.reform.announced = 1;
      if (!obj.affinityPractice || typeof obj.affinityPractice !== 'object') obj.affinityPractice = {};
      if (typeof obj.seed !== 'number') { obj.seed = 0; obj.seedLegacy = true; }
      if (typeof obj.rngState !== 'number') obj.rngState = 0;
      if (typeof obj.seedLegacy !== 'boolean') obj.seedLegacy = false;
      if (typeof obj.attention !== 'number') obj.attention = ATTENTION.start;
      const defaultClock = () => ({
        auto: true, suspended: true, speed: CLOCK.defaultSpeed,
        pauseSettings: { ...CLOCK.pauseDefaults },
        lastPause: { key: 'ready', text: '自动推进已就绪：点击开始' },
        lastSummaryWeek: 0
      });
      if (!obj.clock || typeof obj.clock !== 'object') obj.clock = defaultClock();
      else {
        const dc = defaultClock();
        obj.clock.auto = typeof obj.clock.auto === 'boolean' ? obj.clock.auto : dc.auto;
        obj.clock.speed = CLOCK.speeds.includes(obj.clock.speed) ? obj.clock.speed : dc.speed;
        obj.clock.pauseSettings = Object.assign({}, dc.pauseSettings, obj.clock.pauseSettings || {});
        // 载入后默认暂停，避免打开页面就跑一年
        obj.clock.suspended = true;
        obj.clock.lastPause = dc.lastPause;
        if (typeof obj.clock.lastSummaryWeek !== 'number') obj.clock.lastSummaryWeek = 0;
      }
      if (typeof obj.attentionCap !== 'number') obj.attentionCap = ATTENTION.cap;
      if (typeof obj.tutorialDone !== 'boolean') obj.tutorialDone = true;
      if (typeof obj.schoolClass !== 'number' || obj.schoolClass < 1 || obj.schoolClass > 3) obj.schoolClass = 1;
      if (!Array.isArray(obj.yearly)) obj.yearly = [];
      if (!Array.isArray(obj.alumni)) obj.alumni = [];
      if (!obj.yearStart || typeof obj.yearStart !== 'object') {
        obj.yearStart = { money: obj.money || 0, reputation: obj.reputation || 0, fame: obj.fame || 0, retired: obj.retired || 0 };
      }
      if (!obj.events || typeof obj.events !== 'object') {
        obj.events = { pending: null, history: [], lastEventWeek: -99, lastByStudent: {}, lastByStudentEvent: {}, lastBirthdaySeason: 0 };
      } else {
        if (typeof obj.events.pending === 'undefined') obj.events.pending = null;
        if (!Array.isArray(obj.events.history)) obj.events.history = [];
        if (!obj.events.lastByStudent) obj.events.lastByStudent = {};
        if (!obj.events.lastByStudentEvent || typeof obj.events.lastByStudentEvent !== 'object') obj.events.lastByStudentEvent = {};
      if (!obj.events.lastById || typeof obj.events.lastById !== 'object') obj.events.lastById = {};
      }
      if (!Array.isArray(obj.artQueue)) obj.artQueue = [];
      if (!obj.artSeen || typeof obj.artSeen !== 'object') obj.artSeen = {};
      if (typeof obj.eventsEnabled !== 'boolean') obj.eventsEnabled = typeof navigator !== 'undefined' && typeof window !== 'undefined' && !!window.document;
      if (!obj.coach || typeof obj.coach !== 'object') {
        obj.coach = { xp: 0, level: 1, points: 0, earned: 0, skills: { teaching: 0, psych: 0, manage: 0 }, milestones: {}, freeRespec: true, lastRespecWeek: -999 };
      } else {
        obj.coach.skills = Object.assign({ teaching: 0, psych: 0, manage: 0 }, obj.coach.skills || {});
        obj.coach.milestones = obj.coach.milestones || {};
        if (typeof obj.coach.xp !== 'number') obj.coach.xp = 0;
        if (typeof obj.coach.level !== 'number') obj.coach.level = coachLevelForXp(obj.coach.xp);
        if (typeof obj.coach.points !== 'number') obj.coach.points = 0;
        if (typeof obj.coach.earned !== 'number') obj.coach.earned = 0;
        if (typeof obj.coach.freeRespec !== 'boolean') obj.coach.freeRespec = true;
        if (typeof obj.coach.lastRespecWeek !== 'number') obj.coach.lastRespecWeek = -999;
      }
      obj.ui = obj.ui || {};
      if (typeof obj.ui.helpOpen !== 'boolean') obj.ui.helpOpen = false;
      if (typeof obj.ui.helpSection !== 'string') obj.ui.helpSection = 'quickstart';
      if (typeof obj.ui.tutorialStep !== 'number') obj.ui.tutorialStep = 0;
      if (typeof obj.ui.historyOpen !== 'boolean') obj.ui.historyOpen = false;
      if (typeof obj.ui.historyYear !== 'number') obj.ui.historyYear = null;
      if (typeof obj.ui.alumniOpen !== 'boolean') obj.ui.alumniOpen = false;
      if (typeof obj.ui.alumniFilter !== 'string') obj.ui.alumniFilter = 'all';
      if (!obj.contract || typeof obj.contract !== 'object') {
        obj.contract = null;
      } else {
        if (CONTRACTOR_ID_MAP[obj.contract.id]) obj.contract.id = CONTRACTOR_ID_MAP[obj.contract.id];
        const ct = contractorById(obj.contract.id);
        if (!ct) obj.contract = null;
        else obj.contract = {
          id: ct.id,
          dueWeek: Math.max(obj.week, Number(obj.contract.dueWeek) || obj.week + 24),
          lastSwitchWeek: Number(obj.contract.lastSwitchWeek) || obj.week,
          graceLeft: Math.max(0, Math.min(CONTRACT_GRACE_WEEKS, Number(obj.contract.graceLeft) || 0))
        };
      }
      // 档位不设上限：保留已买到的档数，缺失/非法时按该级起始档补齐
      if (!Array.isArray(obj.scout) || obj.scout.length !== SOURCE_TIERS.length) {
        obj.scout = SOURCE_TIERS.map(t => t.startStep || 0);
      }
      obj.scout = SOURCE_TIERS.map((t, i) => Math.max(t.startStep || 0, Math.floor(Number(obj.scout[i]) || 0)));
      obj.recruitPending = !!obj.recruitPending;
      obj.source = Math.max(0, Math.min(SOURCE_TIERS.length - 1, obj.source));
      obj.coachList = obj.coachList.slice(0, MAX_GROUPS).map((c, i) => ({
        id: c.id || ('co' + (i + 1)),
        name: c.name || ('教练' + (i + 1)),
        level: Math.max(1, Math.min(3, c.level || 1)),
        groupId: c.groupId || null,
        training: c.training && c.training.to ? { to: c.training.to, left: Math.max(0.1, Number(c.training.left) || 1) } : null,
        degraded: !!c.degraded,
        gifted: !!c.gifted,
        contractorId: c.contractorId || null,
        setting: c.setting && typeof c.setting === 'object' ? c.setting : null
      }));
      ['bank', 'room', 'dorm'].forEach(k => { if (typeof obj.facilities[k] !== 'number') obj.facilities[k] = 0; });
      if (obj.retire && obj.retire.week && Array.isArray(obj.retire.list)) {
        obj.retire.list.forEach(x => { if (!x.due) x.due = obj.retire.week; });
      }
      if (obj.retire && Array.isArray(obj.retire.list)) {
        obj.retire.list = obj.retire.list.filter(item => {
          const stu = (obj.students || []).find(s => s.id === item.sid);
          if (!stu) return false;
          const g = gradeLabel(stu, obj.week);
          return g === '高二' || g === '高三';
        });
        if (!obj.retire.list.length) obj.retire = null;
      }
      obj.students.forEach(s => {
        if (!Array.isArray(s.talents)) s.talents = [];
        if (!s.ceil) s.ceil = makeCeil();
        if (!s.curve) s.curve = 'normal';
        if (!s.apt) { s.apt = {}; MODULES.forEach(m => { s.apt[m] = 1; }); }
        EXTRA_MODULES.forEach(e => {
          const src = EXTRA_POTENTIAL_SOURCE[e.id] || MODULES[0];
          if (typeof s.apt[e.id] !== 'number') s.apt[e.id] = typeof s.apt[src] === 'number' ? s.apt[src] : 1;
          if (!s.ceil[e.id]) s.ceil[e.id] = s.ceil[src] || 'A';
        });
        if (typeof s.dil !== 'number') s.dil = 1;
        if (typeof s.joinSeason !== 'number') s.joinSeason = 1;
        if (typeof s.joinWeek !== 'number') s.joinWeek = 1;
        if (typeof s.mockCount !== 'number') s.mockCount = 0;
        if (!Array.isArray(s.contestLog)) s.contestLog = [];
        if (!Array.isArray(s.academicLog)) s.academicLog = [];
        if (s.train && !(s.train.left > 0)) s.train = null;
        if (!s.trainCount || typeof s.trainCount !== 'object') s.trainCount = {};
        normalizeStudentV8(s);
        if (typeof s.academicMul !== 'number') s.academicMul = 1;
        if (typeof s.academicWeeks !== 'number') s.academicWeeks = 0;
        s.stress = clampStress(typeof s.stress === 'number' ? s.stress : 0);
        if (typeof s.leave !== 'number') s.leave = 0;
        if (typeof s.academicReady !== 'number') s.academicReady = 50;
        if (typeof s.bond !== 'number') s.bond = 50;
        if (typeof s.lastTalkWeek !== 'number') s.lastTalkWeek = -99;
        if (typeof s.alumniRecorded !== 'boolean') s.alumniRecorded = false;
        s.sick = !!s.sick;
        s.weekActs = typeof s.weekActs === 'number' ? s.weekActs : 0;
        s.sickCount = typeof s.sickCount === 'number' ? s.sickCount : 0;
      });
      if (!Array.isArray(obj.log)) obj.log = [];
      // 旧存档：日志里的 HTML 标记迁移成 UI 渲染用的 [[tone:...]] 记号
      obj.log = obj.log.map(it => {
        if (!it || typeof it.text !== 'string' || !/<b>|<\/b>|<span class="(?:up|down|warn|crit|calm)">/.test(it.text)) return it;
        const text = it.text
          .replace(/<span class="up">/g, '[[good:').replace(/<span class="down">/g, '[[bad:')
          .replace(/<span class="warn">/g, '[[warn:').replace(/<span class="crit">/g, '[[crit:').replace(/<span class="calm">/g, '[[calm:').replace(/<\/span>/g, ']]')
          .replace(/<b>/g, '[[b:').replace(/<\/b>/g, ']]');
        return { w: it.w, text, tone: it.tone || '' };
      });
      if (!obj.lastExam || (!Array.isArray(obj.lastExam.entries) && !Array.isArray(obj.lastExam.groups))) obj.lastExam = null;
      if (!obj.mock || typeof obj.mock.taken !== 'number') obj.mock = { taken: 0, passed: 0, excellent: 0 };
      if (typeof obj.schoolRating !== 'number') {
        const t = typeof obj.eduTrust === 'number' ? obj.eduTrust : 50;
        obj.schoolRating = t >= 80 ? 4 : t >= 60 ? 3 : t >= 40 ? 2 : t >= 20 ? 1 : 0;
      }
      if (typeof obj.upgradeCd !== 'number') obj.upgradeCd = 0;
      if (typeof obj.ratingLow !== 'boolean') obj.ratingLow = false;
      if (typeof obj.wasBroke !== 'boolean') obj.wasBroke = false;
      if (obj.schoolEvent === undefined) obj.schoolEvent = null;
      if (typeof obj.lastSchoolEventWeek !== 'number') obj.lastSchoolEventWeek = -99;
      if (typeof obj.schoolEventCount !== 'number') obj.schoolEventCount = 0;
      if (!obj.stats || typeof obj.stats !== 'object') obj.stats = { provFirst: 0, team: 0, natGold: 0, camp: 0 };
      (obj.students || []).forEach(s => { if (s.route && !ROUTES.some(r => r.id === s.route)) delete s.route; });
      if (typeof obj.eduLow !== 'boolean') obj.eduLow = false;
      if (typeof obj.routeNudgeWeek !== 'number') obj.routeNudgeWeek = 0;
      if (typeof obj.flavorSeed !== 'number') obj.flavorSeed = 0;
      if (typeof obj.lastFlavorWeek !== 'number') obj.lastFlavorWeek = -99;
      if (!obj.yearEval || typeof obj.yearEval !== 'object') obj.yearEval = { provFirst: 0, deficits: 0 };
      if (typeof obj.ratingProvFirst !== 'number') obj.ratingProvFirst = Math.max(0, Math.floor((obj.yearEval && obj.yearEval.provFirst) || 0));
      obj.ratingProvFirst = Math.max(0, Math.floor(obj.ratingProvFirst || 0));
      if (obj.deficitWarn === undefined) obj.deficitWarn = null;
      if (!obj.tempDown || typeof obj.tempDown !== 'object' || Array.isArray(obj.tempDown)) obj.tempDown = {};
      obj.bonusQueue = Array.isArray(obj.bonusQueue) ? obj.bonusQueue.filter(it => it && typeof it === 'object' && (it.left || 0) > 0 && (it.remaining || 0) > 0) : [];
      if (typeof obj.bonusAutoCover !== 'boolean') obj.bonusAutoCover = true;
      if (obj.lastEval === undefined) obj.lastEval = null;
      if (obj.runLength !== 10 && obj.runLength !== 20) obj.runLength = RUN_LENGTH_DEFAULT;
      if (typeof obj.assistant !== 'boolean') obj.assistant = false;
      if (obj.careerSummary === undefined) obj.careerSummary = null;
      if (obj.evalPopup === undefined) obj.evalPopup = null;
      if (typeof obj.mock.excellent !== 'number') obj.mock.excellent = 0;
      if (!obj.mockRank || typeof obj.mockRank !== 'object') obj.mockRank = {};
      if (obj.standing === undefined) obj.standing = null;
      if (!Array.isArray(obj.standingHistory)) obj.standingHistory = [];
      if (typeof obj.inviteDone !== 'number') obj.inviteDone = 0;
      if (obj.lastInvite === undefined) obj.lastInvite = null;
      if (!obj.tierHistory || typeof obj.tierHistory !== 'object') obj.tierHistory = {};
      if (!obj.recruitPool || typeof obj.recruitPool !== 'object') obj.recruitPool = {};
      if (!obj.milestones || typeof obj.milestones !== 'object') obj.milestones = {};
      if (!Array.isArray(obj.milestoneQueue)) obj.milestoneQueue = [];
      if (!obj.trainedThisWeek || typeof obj.trainedThisWeek !== 'object') obj.trainedThisWeek = {};
      if (obj.pendingIdea === undefined) obj.pendingIdea = null;
      if (!obj.ideaCount || typeof obj.ideaCount !== 'object') obj.ideaCount = {};
      if (!obj.epiphany || typeof obj.epiphany !== 'object') obj.epiphany = {};
      (obj.students || []).forEach(s => {
        if (typeof s.scout !== 'number') s.scout = 0;
        if (!s.measure || typeof s.measure !== 'object') s.measure = {};
        if (typeof s.timeObs !== 'number') s.timeObs = 0;
        if (typeof s.assessWeek !== 'number') s.assessWeek = -999;
        // v9.41：旧版独立竞赛级 mastery 并入 XP（每级 +300 XP；只升不回退）
        if (s.mastery && typeof s.mastery === 'object') {
          MODULES.concat([EXPERIMENT.module]).forEach(m => {
            const lv = Math.max(0, Math.min(2, Number(s.mastery[m]) || 0));
            if (lv > 0) s.xp[m] = Math.max(s.xp[m] || 0, Math.min(MAX_XP, TIER_XP[4] + lv * 300));
          });
          s.mastery = {};
        }
      });
      if (obj.lastIdea === undefined) obj.lastIdea = null;
      if (!Array.isArray(obj.ideaLibrary)) obj.ideaLibrary = [];
      if (typeof obj.nextIdeaId !== 'number') obj.nextIdeaId = obj.ideaLibrary.length + 1;
      // 旧档迁移：已顿悟的「风格×模块」自动进入灵感库（各提供1次成熟灵感）
      Object.keys(obj.epiphany || {}).forEach(k => {
        if (!obj.epiphany[k]) return;
        const [stId, modId] = String(k).split('|');
        if (!stId || !modId) return;
        if (obj.ideaLibrary.some(e => e && e.style === stId && e.module === modId)) return;
        obj.ideaLibrary.push({ id: 'il' + (obj.nextIdeaId++), style: stId, module: modId, potency: 1, uses: 1, usedCount: 0, createdWeek: obj.week || 1, createdSeason: seasonOf(obj.week || 1) });
      });
      if (!Array.isArray(obj.textbooks)) obj.textbooks = [];
      if (obj.textbookProject === undefined) obj.textbookProject = null;
      if (!obj.textbookAssign || typeof obj.textbookAssign !== 'object') obj.textbookAssign = {};
      if (!Array.isArray(obj.textbookStudies)) obj.textbookStudies = [];
      if (typeof obj.nextTextbookId !== 'number') obj.nextTextbookId = obj.textbooks.length + 1;
      if (obj.lastTextbookResult === undefined) obj.lastTextbookResult = null;
      // 自命题 v12：旧档补默认值；每名外校教练补个人命题能力
      if (!Array.isArray(obj.authoredPapers)) obj.authoredPapers = [];
      if (obj.examPaperProject === undefined) obj.examPaperProject = null;
      if (typeof obj.nextSelfPaperId !== 'number' || !Number.isFinite(obj.nextSelfPaperId)) obj.nextSelfPaperId = (obj.authoredPapers || []).length + 1;
      if (obj.lastSelfPaperResult === undefined) obj.lastSelfPaperResult = null;
      (obj.coachList || []).forEach(c => { if (c) ensureSelfCoachSetting(c); });
      (obj.textbooks || []).forEach(b => {
        if (!TEXTBOOK_DIFF[b.difficulty]) b.difficulty = 'first';
        if (typeof b.feedbackBonus !== 'number') b.feedbackBonus = 0;
        if (!Array.isArray(b.feedbackByStudents)) b.feedbackByStudents = [];
        if (typeof b.feedbackTotal !== 'number') b.feedbackTotal = b.feedbackByStudents.length;
        if (b.module !== EXPERIMENT.module && !b.breakthroughCapable && (b.quality || 0) >= TEXTBOOK.lowQuality) {
          b.breakthroughCapable = true;
          b.breakthroughsLeft = Math.max(b.breakthroughsLeft || 0, textbookSlotCap(b.quality));
          if (b.quality >= TEXTBOOK.classicQuality) { b.masteryCapable = true; b.masteriesLeft = Math.max(b.masteriesLeft || 0, textbookMasterySlots(b.quality)); }
        }
      });
      (obj.groups || []).forEach(g => { if (typeof g.ideaCooldown !== 'number') g.ideaCooldown = -999; });
      uiState = normalizeUI(obj.ui);
      delete obj.ui;
      if (typeof obj.playerStrength !== 'number') obj.playerStrength = 48;
      if (!obj.funding || typeof obj.funding !== 'object') obj.funding = { last: 0, parts: [] };
      if (typeof obj.lastFundingMonth !== 'number') obj.lastFundingMonth = 0;
      if (!obj.schools || !Array.isArray(obj.schools.list)) {
        const lv = (obj.schoolRating || 0) >= 4 ? 'province' : (obj.schoolRating || 0) >= 3 ? 'city' : 'county';
        obj.schools = buildSchools(lv, obj.playerStrength);
      }
      if (key === SAVE_BAK_KEY) loadedFromBackup = true;
      return attachUI(withStaminaAlias(obj));
    } catch (e) {
      // 保留损坏原文，方便之后排查（不阻塞读档）
      try { const raw = localStorage.getItem(key); if (raw) localStorage.setItem(key + '.corrupt', raw); } catch (e2) {}
      if (typeof console !== 'undefined' && console.warn) console.warn('[存档] 读档失败：' + key, e);
      return null;
    }
  }

  /** 先读主档，失败则回退到上一份可用备份 */
  function load() {
    loadedFromBackup = false;
    const main = loadFromKey(SAVE_KEY);
    if (main) return main;
    const bak = loadFromKey(SAVE_BAK_KEY);
    return bak || null;
  }
  function wasBackupLoaded() { return loadedFromBackup; }

  /* ===== 存档导出 / 导入（v13.2）=====
   * 导出文件是带元信息的 JSON：{ format, formatVersion, game, exportedAt, summary, save }。
   * save 内部仍是 compact 存档（与 localStorage 主档同构）；也兼容导入旧版原始存档 / 直接从 localStorage 复制的 JSON。
   * 导入不会做任何 eval；只 JSON.parse + isValidSave + 既有 migrate/normalize 读档链。 */
  const SAVE_EXPORT_FORMAT = 'phys-coach-save';
  const SAVE_IMPORT_MAX_CHARS = 12 * 1024 * 1024;

  function saveSummaryOf(st) {
    const week = Math.max(1, Number(st && st.week) || 1);
    let label = `第 ${seasonOf(week)} 年 · 第 ${week} 回合`;
    try { if (typeof weekInfo === 'function') label = weekInfo(week).label || label; } catch (e) {}
    const seed = Number(st && st.seed);
    return { week, season: seasonOf(week), label, students: ((st && st.students) || []).length, seed: Number.isFinite(seed) ? seed : null, money: Math.round(Number(st && st.money) || 0) };
  }

  function exportSave() {
    if (!state) return { ok: false, error: '当前没有可导出的存档。' };
    try {
      if (typeof window !== 'undefined' && window.GameRng) state.rngState = window.GameRng.getState();
      const payload = compactSavePayload(state);
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
      const summary = saveSummaryOf(state);
      const file = { format: SAVE_EXPORT_FORMAT, formatVersion: 1, game: '物理竞赛教练模拟器', gameVersion: 'v13.3', exportedAt: now.toISOString(), summary, save: payload };
      const json = JSON.stringify(file);
      const seed = summary.seed == null ? 'na' : summary.seed;
      return { ok: true, json, bytes: json.length, filename: `phys-coach-save-y${summary.season}-w${summary.week}-seed${seed}-${stamp}.json`, summary };
    } catch (e) {
      return { ok: false, error: '导出失败：' + String((e && e.message) || e) };
    }
  }

  function parseImportText(text) {
    if (typeof text !== 'string') return { ok: false, error: '没有读取到存档内容。' };
    let t = text.replace(/^\uFEFF/, '').trim();
    if (!t) return { ok: false, error: '存档内容为空。' };
    if (t.length > SAVE_IMPORT_MAX_CHARS) return { ok: false, error: '存档文件过大（超过 12MB），已拒绝读取。' };
    let obj;
    try { obj = JSON.parse(t); } catch (e) { return { ok: false, error: '不是有效的 JSON 文件，请确认选择的是导出的存档 .json。' }; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, error: '不是《物理竞赛教练模拟器》的存档文件。' };
    let meta = null;
    let rawObj = obj;
    if (obj.format === SAVE_EXPORT_FORMAT) {
      if (!obj.save || typeof obj.save !== 'object' || Array.isArray(obj.save)) return { ok: false, error: '导出文件缺少存档内容。' };
      meta = obj; rawObj = obj.save;
    } else if (obj.format || obj.type || obj.exportedAt) {
      return { ok: false, error: '无法识别的存档文件格式。' };
    }
    if (!isValidSave(rawObj)) return { ok: false, error: '存档版本不兼容，或缺少必要字段（可能来自更新/更旧的版本）。' };
    let preview = null;
    try { preview = hydrateCompactSave(migrate(JSON.parse(JSON.stringify(rawObj)))); } catch (e) { return { ok: false, error: '存档内容损坏：' + String((e && e.message) || e) }; }
    if (!preview || !Array.isArray(preview.students) || !Array.isArray(preview.groups)) return { ok: false, error: '存档内容不完整，已拒绝导入。' };
    const summary = saveSummaryOf(preview);
    summary.exportedAt = meta && meta.exportedAt ? String(meta.exportedAt) : null;
    summary.source = meta ? 'export-file' : 'raw-save';
    summary.bytes = JSON.stringify(rawObj).length;
    summary.oldFormat = rawObj._saveFormat !== SAVE_FORMAT_COMPACT;
    const warnings = [];
    if (summary.week <= 1) warnings.push('这是开局存档，导入后会回到第 1 年。');
    if (summary.oldFormat) warnings.push('这是旧版存档，导入后会自动瘦身（最近 3 场保留逐题/回放，更早的只留汇总）。');
    return { ok: true, raw: JSON.stringify(rawObj), summary, warnings };
  }

  function inspectSave(text) {
    const r = parseImportText(text);
    if (!r.ok) return { ok: false, error: r.error };
    return { ok: true, summary: r.summary, warnings: r.warnings };
  }

  function importSave(text) {
    const parsed = parseImportText(text);
    if (!parsed.ok) return parsed;
    if (!STORAGE_OK) return { ok: false, error: '当前浏览器无法写入本地存档（localStorage 不可用）。' };
    let prevMain = null, prevBak = null;
    try { prevMain = localStorage.getItem(SAVE_KEY); prevBak = localStorage.getItem(SAVE_BAK_KEY); } catch (e) {}
    try { localStorage.setItem(SAVE_KEY, parsed.raw); }
    catch (e) { return { ok: false, error: '写入失败：浏览器本地存储空间不足，或当前为隐私模式。原存档未改动。' }; }
    let loaded = null;
    try { loaded = loadFromKey(SAVE_KEY); } catch (e) { loaded = null; }
    if (!loaded) {
      // 读入失败：恢复原主档/备份，避免导入坏档把当前进度弄丢
      try {
        if (prevMain != null) localStorage.setItem(SAVE_KEY, prevMain); else localStorage.removeItem(SAVE_KEY);
        if (prevBak != null) localStorage.setItem(SAVE_BAK_KEY, prevBak); else localStorage.removeItem(SAVE_BAK_KEY);
        localStorage.removeItem(SAVE_KEY + '.corrupt');
      } catch (e) {}
      return { ok: false, error: '存档读入失败（内容可能损坏或版本不兼容），已恢复原存档。' };
    }
    state = loaded;
    lastSaveError = null;
    // 尽量保留导入前的旧档为备份；写不进去也不影响导入结果
    try {
      if (prevMain && prevMain !== parsed.raw && prevMain.length <= SAVE_BACKUP_MAX_CHARS) {
        try { if (isValidSave(JSON.parse(prevMain))) localStorage.setItem(SAVE_BAK_KEY, prevMain); } catch (e) {}
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify(compactSavePayload(state)));
    } catch (e) {}
    try { if (typeof uiRender === 'function') uiRender(); } catch (e) {}
    return { ok: true, summary: saveSummaryOf(state) };
  }


  /** 5. 赛后个人诊断：只用本场卷面/切线/可见压力，不读取隐藏潜力 */
  function examDiagnosis(rec, sid) {
    const r = ((rec && rec.results) || []).find(x => x.sid === sid);
    if (!r || !Array.isArray(r.qs) || !r.qs.length) return null;
    const stu = state.students.find(x => x.id === sid);
    const qs = r.qs;
    const total = r.total || 0;
    const lines = ((rec && rec.lines) || []).filter(l => l && typeof l.score === 'number').slice().sort((a, b) => b.score - a.score);
    const next = lines.filter(l => l.score > total).sort((a, b) => a.score - b.score)[0] || null;
    const passed = lines.filter(l => l.score <= total).sort((a, b) => b.score - a.score)[0] || null;
    const lossMod = {}, lossStyle = {}, lossTier = {};
    let thScore = 0, thPts = 0, exScore = 0, exPts = 0;
    qs.forEach(q => {
      const pts = q.points || 0, sc = q.score || 0;
      const loss = Math.max(0, pts - sc), mod = q.module || '未知';
      lossMod[mod] = (lossMod[mod] || 0) + loss;
      if (q.style) lossStyle[q.style] = (lossStyle[q.style] || 0) + loss;
      if (q.tier) lossTier[q.tier] = (lossTier[q.tier] || 0) + loss;
      const isExp = q.section === 'experiment' || q.special === 'experiment' || mod === EXPERIMENT.module;
      if (isExp) { exPts += pts; exScore += sc; } else { thPts += pts; thScore += sc; }
    });
    const top = (obj, n) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, loss]) => ({ name, loss }));
    const topModules = top(lossMod, 2);
    const topStyles = top(lossStyle, 2).map(x => ({ name: styleNameOf(x.name), id: x.name, loss: x.loss }));
    const suggestions = [];
    if (next) suggestions.push(`离${next.name}还差 ${Math.max(1, Math.ceil(next.score - total))} 分`);
    if (exPts > 0 && exScore / exPts < 0.55) suggestions.push(`实验得分 ${exScore}/${exPts}，可排实验课或外培·实验`);
    if (topModules[0] && topModules[0].loss > 0) suggestions.push(`${topModules[0].name}失分最多（−${topModules[0].loss}），可安排该科知识课/习题课`);
    if (topStyles[0] && topStyles[0].loss >= 5) suggestions.push(`风格「${topStyles[0].name}」失分最多（−${topStyles[0].loss}），可穿插该风格习题`);
    if (stu && (stu.stress || 0) >= STRESS_HIGH) suggestions.push('本场压力偏高，注意先放松再训练');
    return {
      sid, name: r.name || (stu && stu.name) || '', total, max: rec.max || null,
      nextLine: next ? { name: next.name, score: next.score, gap: Math.max(0, Math.ceil(next.score - total)) } : null,
      passedLine: passed ? { name: passed.name, score: passed.score, margin: total - passed.score } : null,
      theory: { score: thScore, points: thPts }, experiment: { score: exScore, points: exPts },
      topModules, topStyles, topTiers: top(lossTier, 3), suggestions: suggestions.slice(0, 3)
    };
  }

  /** 10. 可选教练助手：给出并设置当前组的保守推荐课表（不读取隐藏潜力/不自动花资源） */
  function assistantRecommendSchedule(gid) {
    if (!state.assistant) return { ok: false, msg: '教练助手未开启。' };
    const g = state.groups.find(x => x.id === gid);
    if (!g) return { ok: false, msg: '分组不存在。' };
    const cap = groupStaminaMax(g);
    const mem = state.students.filter(s => s.groupId === g.id && !s.sick && !s.leave);
    if (!mem.length) return { ok: false, msg: '本组没有可安排的学生。' };
    const avgStress = mem.reduce((n, s) => n + (s.stress || 0), 0) / mem.length;
    const avgXp = MODULES.map(m => ({ m, v: mem.reduce((n, s) => n + (s.xp[m] || 0), 0) / mem.length })).sort((a, b) => a.v - b.v);
    let slots = [];
    if (avgStress >= 68) {
      for (let i = 0; i < cap; i++) slots.push({ act: 'walk' });
    } else if (avgStress >= 55) {
      slots.push({ act: 'walk' }, { act: 'class', mod: avgXp[0].m });
      while (slots.length < cap) slots.push({ act: 'self', mod: avgXp[0].m });
    } else {
      const weak = avgXp[0].m;
      const plan = [{ act: 'class', mod: weak }, { act: 'self', mod: weak }, { act: 'drill', mode: 'combo' }];
      for (let i = 0; i < cap; i++) slots.push(plan[i] || { act: 'sport' });
    }
    const r = setGroupSchedule(gid, slots);
    if (r && r.ok) {
      pushLog(`[[b:教练助手]]：为 ${g.name} 推荐课表（按平均压力 ${Math.round(avgStress)} / 最弱科 ${avgXp[0].m}）。`);
      save();
    }
    return r && typeof r === 'object' ? r : { ok: !!r };
  }

  /* ============================== 赛事实时回放（纯展示：结果先定、过程后演） ============================== */
  /** 理论考试统一 3 小时；若卷面含实验题，另有独立实验考试 1 小时（见 buildLiveReplay.sessions） */
  function liveDurationOf(kind, rec) {
    return 180;
  }
  const LIVE_EXP_MIN = 60;   // 实验考试独立 1 小时（2~3 题 / 80 分）

  /**
   * 生成考试过程回放（纯函数、确定性、不参与计分）。
   * - 结果先定：每题得分严格等于 en.qs[].score，最终总分严格等于 en.total（差额用「最终核算」事件对齐）
   * - 过程后演：理论 180 分钟（36 轮 × 5 分钟）+ 有实验题时独立实验 60 分钟（12 轮）；
   *   理论题按预期得分率排序，实验题按卷面顺序（不跳过）；状态类天赋只影响顺序/跳题/快慢，不改分数
   * @param {string} kind 'contest' | 'exam'
   * @param {object} rec  lastContest / contestHistory 项，或 lastExam
   * @param {object} [opts] { title }
   */
  function buildLiveReplay(kind, rec, opts) {
    const o = opts || {};
    const paper = Array.isArray(rec && rec.paper) ? rec.paper : [];
    const entries = ((kind === 'exam' ? (rec && rec.entries) : (rec && rec.results)) || []).slice();
    const tickMin = 5;
    const THEORY_MIN = 180;
    const expModule = (typeof EXPERIMENT !== 'undefined' && EXPERIMENT && EXPERIMENT.module) || '实验操作';
    const isExpQ = q => !!(q && (q.special === 'experiment' || q.module === expModule));
    const hasExp = entries.some(en => (en.qs || []).some(isExpQ)) || paper.some(isExpQ);
    const theoryTicks = Math.round(THEORY_MIN / tickMin);                 // 36
    const expTicks = hasExp ? Math.round(LIVE_EXP_MIN / tickMin) : 0;     // 12
    const totalTicks = theoryTicks + expTicks;
    const sessions = [{ kind: 'theory', name: '理论考试', durationMin: THEORY_MIN, tickMin, ticks: theoryTicks, startTick: 0, endTick: theoryTicks }];
    if (hasExp) sessions.push({ kind: 'experiment', name: '实验考试', durationMin: LIVE_EXP_MIN, tickMin, ticks: expTicks, startTick: theoryTicks, endTick: totalTicks });
    const durationMin = THEORY_MIN + (hasExp ? LIVE_EXP_MIN : 0);
    const title = o.title || (rec && (rec.title || rec.name)) || '考试';
    const styleShort = (id) => { const st = (typeof STYLE_DEFS !== 'undefined' ? STYLE_DEFS : []).find(x => x.id === id); return st ? st.short : ''; };
    const students = [];
    const allLogs = [];
    entries.forEach((en, enIdx) => {
      const qs = (Array.isArray(en.qs) ? en.qs : []).slice();
      const qSeq = q => (typeof q.parentNo === 'number' ? q.parentNo * 100 + (q.subNo || 0) : (typeof q.no === 'number' ? q.no : 0));
      const marks = en.marks || {};
      const talents = Array.isArray(en.talents) ? en.talents : [];
      const has = id => talents.includes(id);
      const stress = typeof en.stressNow === 'number' ? en.stressNow : 0;
      const blanks = new Set(Array.isArray(marks.blanks) ? marks.blanks : []);
      const ev = [];
      const clampT = t => Math.max(0, Math.min(totalTicks - 1, Math.round(t)));
      const add = (tick, type, text, extra) => ev.push(Object.assign({ tick: clampT(tick), type, text }, extra || {}));
      const annotate = q => {
        const pts = Math.max(1, q.points || 1);
        const exp = typeof q.exp === 'number' ? q.exp : (q.score || 0);
        return Object.assign({}, q, { pts, exp, rate: Math.max(0.05, Math.min(1, exp / pts)) });
      };
      const thInfo = qs.filter(q => !isExpQ(q)).map(annotate);
      const exInfo = qs.filter(isExpQ).map(annotate);
      // 状态类天赋只影响过程表现（顺序 / 跳题 / 快慢），不改任何得分
      const fast = has('genius');
      const slowStart = has('night_owl');
      const sluggish = has('depression') && stress >= 60;
      const shaky = has('daiyu');
      const calm = (has('tough') && stress >= 60) || (has('optimist') && stress <= 60);
      const skipZero = !fast && !calm && (shaky || sluggish || stress >= 70);
      const theoryOrder = thInfo.slice().sort((a, b) => (b.rate - a.rate) || (qSeq(a) - qSeq(b)));
      const blocks = [];
      // ---- 理论考试：0 ~ 36 轮 ----
      {
        const weights = theoryOrder.map(q => Math.max(1, q.pts * (0.6 + (1 - q.rate) * 1.1) + (q.rate < 0.4 ? 1.5 : 0)));
        const wsum = weights.reduce((a, b) => a + b, 0) || 1;
        const budget = Math.max(4, Math.min(theoryTicks - 1, Math.round(theoryTicks * (fast ? 0.78 : (sluggish ? 0.86 : 0.92)))));
        let cursor = 0;
        theoryOrder.forEach((q, i) => {
          const zero = (q.score || 0) <= 0;
          const blank = blanks.has(q.no);
          if (zero && !blank && skipZero && i >= 1 && cursor < budget - 2) {
            add(cursor, 'skip', `看了一眼 T${q.no} ${q.module}，先跳过`, { no: q.no });
            blocks.push({ q, start: null, end: null, skipped: true, session: 'theory' });
            return;
          }
          let len = Math.max(1, Math.round(budget * weights[i] / wsum));
          if (slowStart && i === 0) len += 1;
          const start = Math.min(cursor, Math.max(0, theoryTicks - 2));
          const end = Math.min(theoryTicks - 2, start + len - 1);
          cursor = end + 1;
          blocks.push({ q, start, end, skipped: false, session: 'theory' });
        });
      }
      // ---- 实验考试：独立 60 分钟（第 36 ~ 48 轮），按卷面顺序、不跳过 ----
      if (exInfo.length) {
        const wts = exInfo.map(q => Math.max(1, q.pts * (0.7 + (1 - q.rate) * 0.8)));
        const wsum = wts.reduce((a, b) => a + b, 0) || 1;
        const budget = Math.max(exInfo.length, Math.min(expTicks - 1, Math.round(expTicks * (fast ? 0.82 : 0.92))));
        let cursor = theoryTicks;
        exInfo.forEach((q, i) => {
          const len = Math.max(1, Math.round(budget * wts[i] / wsum));
          const start = Math.min(cursor, theoryTicks + Math.max(0, expTicks - 2));
          const end = Math.min(totalTicks - 2, start + len - 1);
          cursor = end + 1;
          blocks.push({ q, start, end, skipped: false, session: 'experiment' });
        });
      }
      // ---- 得分/事件 ----
      blocks.forEach(b => {
        const q = b.q, no = q.no, pts = b.q.pts, total = q.score || 0;
        if (b.skipped) return;
        const s = b.start, e = b.end;
        add(s, 'select', `开始 T${no} ${q.module}${q.style && styleShort(q.style) ? ' · ' + styleShort(q.style) : ''}`, { no });
        if (blanks.has(no)) {
          add(Math.min(e, s + 1), 'bad', `心算惯犯 触发：T${no} 计算失误，本题直接判零`, { no });
          return;
        }
        if (total <= 0) {
          add(e, 'info', `T${no} ${q.module} 卡住了，没拿到分${q.tag === 'down' ? '（发挥失常）' : ''}`, { no });
          return;
        }
        const parts = [];
        if (total >= pts) {
          if (pts >= 8) { const a = Math.ceil(pts / 2); parts.push({ v: a, label: '第1问' }, { v: pts - a, label: '第2问' }); }
          else parts.push({ v: pts, label: '' });
        } else if (total >= 7) {
          const a = Math.ceil(total / 2); parts.push({ v: a, label: '第1问' }, { v: total - a, label: '第2问' });
        } else parts.push({ v: total, label: '' });
        const partTicks = parts.map((pt, j) => {
          if (parts.length === 1) return e;
          const t = Math.round(s + (e - s) * (j + 1) / parts.length);
          return Math.max(s, Math.min(e, j === parts.length - 1 ? e : t));
        });
        const byTick = {};
        parts.forEach((pt, j) => { const t = partTicks[j]; byTick[t] = (byTick[t] || 0) + pt.v; });
        const ts = Object.keys(byTick).map(Number).sort((a, b2) => a - b2);
        ts.forEach((t, k) => {
          const v = byTick[t];
          const isLast = k === ts.length - 1;
          const full = isLast && total >= pts;
          const label = full ? '满分' : (parts.length > 1 ? (k === 0 ? '第1问' : '第2问') : '');
          add(t, full ? 'full' : 'score', `T${no} ${q.module}${label ? ' ' + label : ''} +${v}${full ? '（满分）' : ''}`, { score: v, no });
        });
        if (q.tag === 'up' && typeof q.exp === 'number' && total > q.exp) add(e, 'good', `超常发挥！T${no} 比预期多拿 ${total - q.exp} 分`, { no });
        if (q.tag === 'down' && typeof q.exp === 'number' && total < q.exp) add(e, 'bad', `发挥失常：T${no} 比预期少 ${q.exp - total} 分`, { no });
      });
      // 状态类天赋（过程风味；不影响分数）
      if (slowStart) add(0, 'state', '习惯性熬夜：打了个哈欠，开局有点慢热');
      if (fast) add(1, 'talent', `归纳领域大神：一眼看出 T${theoryOrder[0] ? theoryOrder[0].no : 1} 的关键关系，做得更快`);
      if (has('tough') && stress >= 60) add(1, 'state', '抗压狂魔：越难越稳，心态没崩');
      if (has('optimist') && stress <= 60) add(1, 'state', '乐天派：笑着抖腿，手一点不抖');
      if (shaky && stress >= 60) add(0, 'state', '林黛玉：脸色发白，遇到难题容易先跳过');
      if (sluggish) add(2, 'state', '抑郁倾向：走神了几分钟');
      if (has('stage_fright')) {
        const sf = marks.stageFright;
        if (typeof sf === 'number' && sf < 0.999) add(0, 'bad', `怯场者 发作：手有点抖，发挥打了折扣（×${sf.toFixed(2)}）`);
        else add(0, 'state', '怯场者：有点紧张，深呼吸稳住');
      }
      if (marks.adrenaline && marks.adrenaline > 1.001) {
        add(Math.round(theoryTicks * 0.35), 'talent', `肾上腺素使用者 激发！进入状态，越做越顺（后续发挥 ×${marks.adrenaline.toFixed(2)}）`);
      }
      if (marks.highStress) add(1, 'state', '压力偏高：思路有点发紧');
      // 做完后的检查时段（不提前交卷）
      const thEnd = blocks.reduce((m, b) => b.session === 'theory' && !b.skipped ? Math.max(m, b.end || 0) : m, 0);
      if (theoryOrder.length && thEnd <= theoryTicks - 2) add(Math.min(theoryTicks - 2, thEnd + 1), 'sys', hasExp ? '做完理论题，开始检查' : '做完所有题目，开始检查');
      if (exInfo.length) {
        const exEnd = blocks.reduce((m, b) => b.session === 'experiment' && !b.skipped ? Math.max(m, b.end || 0) : m, 0);
        if (exEnd <= totalTicks - 3) add(Math.min(totalTicks - 2, exEnd + 1), 'sys', '做完实验题，开始检查');
      }
      // 最终核算：直播总分严格等于真实总分（路线 / 怯场 / 取整）
      const sumQ = qs.reduce((n, q) => n + (q.score || 0), 0);
      const delta = (en.total || 0) - sumQ;
      if (delta !== 0) {
        const reasons = [];
        if (typeof marks.route === 'number' && Math.abs(marks.route - 1) > 0.001) reasons.push(`路线修正 ×${marks.route.toFixed(2)}`);
        if (typeof marks.stageFright === 'number' && marks.stageFright < 0.999) reasons.push(`怯场修正 ×${marks.stageFright.toFixed(2)}`);
        if (!reasons.length) reasons.push('卷面核算');
        add(totalTicks - 1, 'adjust', `最终核算：${reasons.join(' · ')} ${delta > 0 ? '+' : ''}${delta} 分`, { score: delta });
      }
      // 生成逐 tick 快照
      ev.sort((a, b) => a.tick - b.tick);
      const frames = [];
      let acc = 0;
      const qNow = {}, attempted = {}, skipped = {};
      for (let t = 0; t < totalTicks; t++) {
        ev.forEach(e => {
          if (e.tick !== t) return;
          if (e.type === 'select') attempted[e.no] = true;
          if (e.type === 'skip') skipped[e.no] = true;
          if (e.type === 'score' || e.type === 'full') { acc += e.score || 0; qNow[e.no] = (qNow[e.no] || 0) + (e.score || 0); }
          if (e.type === 'adjust') acc += e.score || 0;
        });
        let cur = null, curStart = 0;
        blocks.forEach(b => { if (!b.skipped && t >= b.start && t <= b.end) { cur = b.q.no; curStart = b.start; } });
        const checking = cur === null && t < totalTicks - 1;
        frames.push({ score: acc, cur, curStart, checking, qScores: Object.assign({}, qNow), attempted: Object.assign({}, attempted), skipped: Object.assign({}, skipped), done: t >= totalTicks - 1 });
      }
      if (frames.length) frames[frames.length - 1].score = en.total || 0;
      const sid = en.sid || ('s' + enIdx);
      const name = en.name || ('学生' + (enIdx + 1));
      students.push({ sid, name, total: en.total || 0, qs, talents, marks, frames, events: ev, order: theoryOrder.map(q => q.no), expOrder: exInfo.map(q => q.no) });
      ev.forEach(e => allLogs.push({ tick: e.tick, sid, name, type: e.type, text: e.text, order: enIdx }));
    });
    allLogs.sort((a, b) => (a.tick - b.tick) || (a.order - b.order));
    const totalQ = paper.length || (students[0] ? students[0].qs.length : 0);
    const firstQs = entries[0] && Array.isArray(entries[0].qs) ? entries[0].qs : [];
    const expN = firstQs.filter(isExpQ).length;
    const thN = firstQs.length - expN;
    const sourceQs = firstQs.length ? firstQs : paper;
    const theoryPts = sourceQs.filter(q => !isExpQ(q)).reduce((n, q) => n + (q.points || 0), 0) || THEORY_MAX;
    const expPts = sourceQs.filter(isExpQ).reduce((n, q) => n + (q.points || 0), 0) || (hasExp ? EXPERIMENT_MAX : 0);
    const intro = hasExp
      ? `开考：${students.length} 名考生进入考场；理论考试 180 分钟（${thN} 小问 / ${theoryPts} 分）+ 实验考试 60 分钟（${expN} 小问 / ${expPts} 分，总分 ${theoryPts + expPts}）`
      : `开考：${students.length} 名考生进入考场，理论考试 180 分钟（${totalQ} 小问 / ${theoryPts} 分）`;
    allLogs.unshift({ tick: 0, type: 'sys', text: intro, order: -1 });
    if (hasExp) allLogs.push({ tick: theoryTicks, type: 'sys', text: `理论考试结束，进入实验考试（${LIVE_EXP_MIN} 分钟 / ${expPts} 分）`, order: -1 });
    allLogs.push({ tick: totalTicks - 1, type: 'sys', text: '考试结束，等待阅卷', order: 999 });
    allLogs.sort((a, b) => (a.tick - b.tick) || (a.order - b.order));
    return { kind, id: rec && rec.id, week: rec && rec.week, title, durationMin, tickMin, ticks: totalTicks, theoryTicks, expTicks, hasExperiment: hasExp, sessions, students, logs: allLogs, lines: (rec && rec.lines) || [] };
  }

  window.GameEngine = {
    init: initEngine,
    api: {
    initEngine, seasonOf, seasonStartWeekOf, seasonEndWeekOf, contestWeek, contestWeekInSeason, contestKey, high3Locked, nextMonthlyReviewWeek, calendarTurnsForSeason, facLevel, facValues,
    facLevelOf, facValue, cohortOf, coachGradeOf, coachOfGroup, contractorById,
    currentContractor, contractorCampMul, contractorCoachGrowth, contractorCoachCostMul, contractorCampCostMul, contractorDailyMul,
    giftCoachOf, makeGiftCoach, syncGiftCoach, unlockCamp, terminateContract, signContractor,
    processContract, coachLevelFor, coachValueFor, coachBonus, coachSoftBonus, bankBonus,
    EXAM_MAX, THEORY_MAX, FULL_MAX, EXPERIMENT_MAX,
    roomCut, dormCut, virtualScores, paperMax, paperTheoryMax, paperExperimentMax, paperHasExperiment, contestFieldFor,
    publicPeers, rivalRuleText, RIVAL_PUBLIC_BAND, RIVAL_STYLE_BASE, RIVAL_ENV_BASE,
    competitionRoute, academicSensitivity, academicReadyOf,
    studentBestAward, ceilFactor, high3AcademicAvg, contractorHandover, recordHigh3Outcome, retireStudent, awardKey,
    repMult, addRep, fameTitle, addFame, repCostOf, lv3Count,
    weekInfo, fitCurve, xpMean, heatRule, campMoney, rndApt,
    knowledgeRate, tierInfo, profOf, styleProfOf, unlockedStyles, affinityOf, memLevelOf, questionRate,
    ATTENTION, SCOUT, IDEA, INVITATIONS, TEXTBOOK, TEXTBOOK_DIFF, FUNDING, SCHOOL_LEVEL_LABEL, REP_GROWTH, scheduleSignature, groupSchedule, setGroupSchedule, runScheduledWeek, runGroupSchedule, advanceToNextStop, autoPauseReason,
    advanceAuto, autoBlockReason, autoPostPause, clockSettings, setRenderSilent,
    finalSprintActive, finalSprintFinalists, finalSprintHealthy, finalSprintMaxEnergy, maybeActivateFinalSprint, finalSprintNextTurn, finishFinalSprintAndAdvance, finalSprintInfo, isLastOctoberTurn,
    reformInfo, effectiveWeekOfGen, effectiveSeasonOfGen, announceWeekOfGen, styleTrainable, moduleTrainable, availableModules, examStyles, experimentUnlocked, experimentAvailable,
    labLevel, labDef, upgradeLab, downgradeLab, downgradeFacilityLevel, facilityUpgradeQuote, labUpgradeQuote, facilityRestoreQuote, labRestoreQuote, facilityMaintAt, labMaintAt, classStaminaBonus, MAX_STAMINA_TOTAL, contentAgeMul, moduleGainMul, styleGainMul, paperTierPoolForModule, bestDrillStyle,
    affinityPracticeOf, affinityKnown, affinityKey, rotatingStyleFor, rotatingModuleFor,
    makeNamePool, academicMul, learnMul, selectionQuantile, selectionFloorCeil, applySelectionFloor,
    sourceTier, schoolTier, scoutStep, scoutUnlocked, scoutQuota, calcScoutPayment,
    upgradeScout, rndAptIn, startXPForTier, makeCurve, curveFactor, makeCeil,
    ceilFactor, newStudent, seasonRange, recordYearReport, artById, queueArtOnce, eduRating, scoutLockReason, applyForUpgrade, upgradeRequirements, schoolCondition, maybeTriggerSchoolEvent, resolveSchoolEvent, schoolEventInfo, schoolEventById, conditionTarget, achProfile, achTitle, checkAchievements, takeAchievementToasts, setStudentRoute, setGroupRoute, routeWindowOpen, routeOf, effectiveRoute, routeContestMul,
    closeArt, eventById, eventTargets, eventStaminaGroups, eventSkillLevel, eventChoiceLock,
    eventApplyEffects, resolveEvent, maybeTriggerEvent, eventText, hasTalent, talentById,
    addTalent, removeTalent, talentStudyMul, talentStressMul, talentScoreMul, negativeTalents,
    positiveTalents, examMul, talentStudyMulAvg, studentMul, groupStaminaMax, withStaminaAlias,
    randomStartXP, newState, clampXP, clampStress, tierIndex, tierLabel,
    tierProgress, studentPoints, totalPoints, newbieSubsidy, weeklyIncome, currentGroup,
    groupMembers, healthyStudents, findStudent, facilityMaintenance, coachSalary, coachSkill,
    schoolClassDef, classLearnMul, classPressureMul, classRetireMul, academicAddStress, academicAddDisposition,
    upgradeSchoolClass, coachLevelForXp, gainCoachXp, coachMilestone, coachTeachingMul, coachStressMul,
    coachDispositionMul, coachManageCostMul, coachManageMaintMul, coachAddStress, coachAddDisposition, allocateCoachSkill, eventMoneyCost, monthlyFundingQuote,
    respecCoach, weeklyCost, rnd, rollAround, rollStress, rollCampActual,
    estimateStudyGain, shuffle, makePaper, scoreQuestion, scorePaper, withTags,
    expectedScoreFor, avgTierLabel, doExam, mockDiffByCount, mockRankOf, teamScoreNow, updateStanding, studentStandingOf, examDiagnosis, assistantRecommendSchedule, contestEstimate, invitationAt, invitationInfo, invitationStudents, runInvitational, runMonthlyReview, maybeTriggerIdea, resolveIdea, ideaChanceFor, affinityBonusOf, assessStudent, ceilingSetOf, aptWordOf, weeklyScout, checkMilestones, takeMilestoneToasts, ensureSchools, updateSchoolsYearly, payMonthlyFunding, contestAces, computePlayerStrength, playerStrengthOf, schoolLevelOf, measureDisplay, measureEvidence, measureStateOf, observeMeasure, observeDaily, observeExam, rateToTier, lockCandidate, buildRecruitPool, assessCandidate, recruitSelected, findCandidate, candidateScore, bondRetireMul, bondAcademicMul,
    bondLabel, retireChance, resolveOf, persuade, canRetire, scheduleRetire,
    runContest, runMockExam, buildLiveReplay, liveDurationOf, pushLog, setMsg, examHeatKey, examPrice, payBonus, payBonusInstallments, bonusPlan, bonusPending, bonusMonthly, bonusDueThisWeek, coverShortfallWithBonus, BONUS_PAYOUT,
    textbookUnlocked, textbookLeadOptions, textbookLeadName, textbookAuthorEligible, textbookStyleEligible, textbookNormalEligible, textbookBreakthroughEligible, textbookCeilingConfirmedS, textbookQualityBase, textbookBreakthroughCapable, textbookMasterySlots, textbookMasteryEligible, startTextbookProject, textbookTitle, useIdeaForTextbook, tickTextbookProject, textbookDailyBonus, noteTextbookDailyUse, isAdvancedTextbookUser, applyTextbookFeedback, textbookDifficultyDef, textbookDifficultyName, textbookDifficultyMatches, textbookTargetXpFor, textbookCanGainInsight, textbookInsightThreshold, textbookInsightGain, textbookTriggerLeap, applyTextbookInsight, applyTextbookAuthorBoost, textbookStageName, textbookWeeklyStudy, assignTextbook, startTextbookStudy, finishTextbookStudy, tickTextbookStudies, resetTextbookYearSlots, textbookStudyInfo, textbookSlotCap,
    ideaLibraryMatch, ideaLibraryBonus, addIdeaLibraryEntry, useLibraryIdea,
    SELF_EXAM, selfSettingLevel, ensureSelfCoachSetting, selfExamUnlocked, selfSettingTitle, selfSettingNextXp,
    selfHeadCoachMul, selfSchoolMul, selfSupportMul, selfCoachGrowthMul, selfPromoMul, selfQualityMul, selfUseFactor, selfXpProgress,
    selfQualityForRaw, selfCoachQualityRange, selfCoaches, selfPaperPool, selfPaperScopeText, selfPaperTitle,
    selectedSelfPaper, selfPaperProjectInfo, selfPaperProjectActive, startSelfPaperProject, tickSelfPaperProject,
    actionMoney, studyBase, costText, startTraining, applyAction, academicCram,
    monthPos, monthNumber, isAcademicWeek, runAcademicExam, savePreset, clearPreset,
    runPreset, advanceWeek, gradeLabel, randomNameUnique, groupSpace, smallestGroupId,
    classroomCost, buyClassroom, hireAssistantCoach, moveStudentToGroup, recruitStudents, autoRecruitStudents,
    skipRecruitSeason, investMethodology, hireSchoolCoach, trainSchoolCoach, assignSchoolCoach, dismissSchoolCoach,
    upgradeFacilityLevel, resetGame, save, isValidSave, migrate, load, wasBackupLoaded, exportSave, inspectSave, importSave
    }
  };
