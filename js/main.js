  const U = window.GameUI;
  // 主题：现代清爽主题（已移除旧 8bit/paper 主题切换；旧链接参数会被忽略）
  try { document.documentElement.removeAttribute('data-theme'); } catch (e) {}
  // 配色：?palette=xxx 优先，其次本地记忆
  try {
    const validPal = ['blue', 'teal', 'green', 'warm', 'violet', 'ink'];
    const p = new URLSearchParams(location.search).get('palette');
    const savedPal = localStorage.getItem('phys-palette');
    const pick = validPal.includes(p) ? p : (validPal.includes(savedPal) ? savedPal : '');
    if (pick) document.documentElement.setAttribute('data-palette', pick);
  } catch (e) {}

  // 注入 UI 回调：engine 通过 uiRender 刷新，不直接引用 render
  if (window.GameEngine) window.GameEngine.init({ render: U.render });

  // 挑战链接 ?seed=N&fresh=1：有存档时先确认再覆盖，否则直接开种子局
  let urlSeed = null, freshSeed = false, loaded = null;
  try {
    const params = new URLSearchParams(location.search);
    const raw = params.get('seed');
    if (raw != null && raw !== '') {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0 && n <= 0xffffffff) urlSeed = n >>> 0;
    }
    freshSeed = params.get('fresh') === '1' && urlSeed !== null;
  } catch (e) {}
  let hadSaveBefore = false;
  try { hadSaveBefore = !!(localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_BAK_KEY)); } catch (e) {}
  let freshStarted = false;
  if (freshSeed) {
    const key = typeof SAVE_KEY !== 'undefined' ? SAVE_KEY : 'phys-coach-sim-v1';
    const hasSave = !!localStorage.getItem(key);
    const ok = !hasSave || (typeof confirm === 'function' ? confirm(`用种子 ${urlSeed} 开始挑战会覆盖当前存档，继续？`) : true);
    loaded = ok ? null : load();
    freshStarted = ok;
  } else {
    loaded = load();
  }
  state = loaded || newState();
  if (!loaded && !freshStarted && hadSaveBefore) {
    // 读档失败时保留原始存档：不要立刻用新 state 覆盖 main/备份
    uiState.loadFailed = true;
    try { if (typeof console !== 'undefined' && console.warn) console.warn('[存档] 读取失败，已保留原始存档，未自动覆盖。'); } catch (e) {}
  } else {
    uiState.loadFailed = false;
  }
  if (window.GameEngine && GameEngine.api.ensureSchools) GameEngine.api.ensureSchools();
  // 挑战链接只强制开局一次：去掉 fresh 参数，之后刷新正常读档
  if (freshStarted) {
    try {
      const u = new URL(location.href);
      u.searchParams.delete('fresh');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }
  if (loaded && window.GameRng && typeof loaded.rngState === 'number') {
    window.GameRng.setState(loaded.rngState);
  } else if (loaded && window.GameRng && typeof loaded.seed === 'number' && loaded.seed) {
    window.GameRng.reseed(loaded.seed);
  }
  if (loaded && window.GameEngine && window.GameEngine.api.wasBackupLoaded && window.GameEngine.api.wasBackupLoaded()) {
    setMsg('主存档损坏，已从上一份可用备份恢复（可能回退少量进度）。', 'bad');
  }
  if (loaded) syncGiftCoach();
  const deepHelp = typeof U.helpHashId === 'function' ? U.helpHashId() : '';
  if (deepHelp && (window.HELP_SECTIONS || []).some(x => x.id === deepHelp)) {
    uiState.helpOpen = true;
    uiState.helpSection = deepHelp;
    state.tutorialDone = true;
  }
  // 首次访问（没有存档、也不是挑战链接）：先显示标题页
  if (!loaded && !freshStarted && !deepHelp) uiState.startScreen = true;
  // 有旧档却读失败时跳过这次自动 save，避免一启动就把旧 main 覆盖成空档
  if (loaded || !hadSaveBefore || freshStarted) save();
  if (typeof U.markLiveSeen === 'function') U.markLiveSeen();
  U.renderFoot();
  U.render();

  /* 调试接口：控制台可调用，也用于自动化冒烟测试 */
  window.PhysCoach = {
    getState: () => state,
    act: (a, m, s, opts) => applyAction(a, m, s, opts),
    advance: () => advanceWeek(),
    getSchedule: gid => { const g = state.groups.find(x => x.id === gid); return g ? groupSchedule(g).map(x => ({ ...x })) : null; },
    runSchedule: gid => runGroupSchedule(gid),
    setSchedule: (gid, slots) => setGroupSchedule(gid, slots),
    advanceToNextStop: (n) => advanceToNextStop(n),
    lastAutoAdvance: () => state.lastAutoAdvance || null,
    getAttention: () => ({ attention: state.attention, cap: state.attentionCap }),
    advanceAuto: (n) => advanceAuto(n),
    getClock: () => ({ ...(state.clock || {}) }),
    setAutoMode: (on) => { state.clock.auto = !!on; state.clock.suspended = true; state.clock.lastPause = on ? { key: 'ready', text: '自动推进已就绪：点击开始' } : { key: 'legacy', text: '回合制模式' }; save(); uiRender(); return state.clock.auto; },
    setClockSpeed: (sp) => { state.clock.speed = CLOCK.speeds.includes(sp) ? sp : 1; save(); uiRender(); return state.clock.speed; },
    startClock: () => { state.clock.suspended = false; state.clock.lastPause = null; save(); uiRender(); return true; },
    pauseClock: (reason) => { state.clock.suspended = true; state.clock.lastPause = reason || { key: 'manual', text: '手动暂停' }; save(); uiRender(); return true; },
    setPauseSetting: (k, v) => { if (!(k in CLOCK.pauseDefaults)) return false; state.clock.pauseSettings[k] = !!v; save(); uiRender(); return true; },
    upgradeLab: () => upgradeLab(),
    downgradeLab: () => downgradeLab(),
    downgradeFacility: id => downgradeFacilityLevel(id),
    reformInfo: () => reformInfo(),
    labLevel: () => labLevel(),
    reset: opts => resetGame(opts),
    recruit: () => U.recruitCoach(),
    hireCoach: () => U.hireCoach(),
    trainCoach: id => U.trainCoach(id),
    assignCoach: (id, gid) => U.assignCoach(id, gid),
    fireCoach: id => U.dismissCoach(id),
    upgrade: id => U.upgradeFacility(id),
    classroom: () => U.upgradeClassroom(),
    scout: i => upgradeScout(i),
    invest: (kind, n) => U.investMethod(kind, n),
    savePreset: i => savePreset(i),
    runPreset: i => runPreset(i),
    clearPreset: i => clearPreset(i),
    autoRecruit: () => U.autoRecruit(),
    skipRecruit: () => U.skipRecruit(),
    recruitBatch: plan => U.recruitBatch(plan),
    grade: sid => { const stu = state.students.find(x => x.id === sid); return stu ? gradeLabel(stu) : null; },
    switchGroup: id => U.switchGroup(id),
    move: (sid, gid) => U.moveStudent(sid, gid),
    train: (sid, mod) => startTraining(sid, mod),
    unlockCamp: () => unlockCamp(),
    gainCoachXp: (n) => gainCoachXp(n, '调试'),
    coachSkill: (id) => coachSkill(id),
    allocateCoachSkill: (id) => allocateCoachSkill(id),
    respecCoach: () => respecCoach(),
    upgradeSchoolClass: () => upgradeSchoolClass(),
    academicCram: () => academicCram(),
    retire: (sid, reason) => retireStudent(sid, reason),
    competitionRoute: (sid) => { const st = state.students.find(x => x.id === sid); return st ? competitionRoute(st) : null; },
    academicSensitivity: (sid) => { const st = state.students.find(x => x.id === sid); return st ? academicSensitivity(st) : null; },
    recordYearReport: (season) => recordYearReport(season),
    openHistory: () => U.openHistory(),
    openAlumni: () => U.openAlumni(),
    classLearnMul: () => classLearnMul(),
    classPressureMul: () => classPressureMul(),
    classRetireMul: () => classRetireMul(),
    resolveEvent: (choiceId) => resolveEvent(choiceId),
    maybeTriggerEvent: () => maybeTriggerEvent(),
    queueArt: (id) => queueArtOnce(id),
    closeArt: () => closeArt(),
    openHelp: (section) => U.openHelp(section),
    closeHelp: () => U.closeHelp(),
    helpNext: () => U.helpNext(),
    helpPrev: () => U.helpPrev(),
    helpFinish: () => U.helpFinish(),
    signContractor: id => signContractor(id),
    evaluate: () => applyForUpgrade(),
    upgradeRequirements: () => upgradeRequirements(),
    achievements: () => achProfile(),
    checkAchievements: () => checkAchievements(),
    setRoute: (sid, id) => setStudentRoute(sid, id),
    setGroupRoute: (gid, id) => setGroupRoute(gid, id),
    routeOf: sid => { const s = state.students.find(x => x.id === sid); return s ? routeOf(s) : null; },
    effectiveRoute: sid => { const s = state.students.find(x => x.id === sid); return s ? effectiveRoute(s) : null; },
    rating: () => eduRating(),
    mockRankOf: (avg, diff) => mockRankOf(avg, diff),
    updateStanding: () => updateStanding(),
    teamScoreNow: () => teamScoreNow(),
    studentStandingOf: (sid, diff) => { const s = state.students.find(x => x.id === sid); return s ? studentStandingOf(s, diff) : null; },
    contestEstimate: (sid, id) => { const s = state.students.find(x => x.id === sid); return s ? contestEstimate(s, id) : null; },
    invitationInfo: () => invitationInfo(),
    invitationAt: w => invitationAt(w),
    runInvitational: id => runInvitational(id),
    runMonthlyReview: () => runMonthlyReview(),
    resolveIdea: a => resolveIdea(a),
    maybeTriggerIdea: () => maybeTriggerIdea(),
    bonusPending: () => bonusPending(),
    bonusMonthly: () => bonusMonthly(),
    bonusAutoCover: () => state.bonusAutoCover !== false,
    setBonusAutoCover: (on) => { state.bonusAutoCover = !!on; save(); uiRender(); return state.bonusAutoCover; },
    assessStudent: sid => assessStudent(sid),
    takeMilestoneToasts: () => takeMilestoneToasts(),
    checkMilestones: () => checkMilestones(),
    maybeTriggerSchoolEvent: () => maybeTriggerSchoolEvent(),
    resolveSchoolEvent: (id) => resolveSchoolEvent(id),
    schoolEventInfo: () => schoolEventInfo(),
    buildRecruitPool: () => buildRecruitPool(),
    recruitSelected: ids => recruitSelected(ids),
    assessCandidate: id => assessCandidate(id),
    lockCandidate: id => lockCandidate(id),
    findCandidate: id => findCandidate(id),
    ensureSchools: () => ensureSchools(),
    updateSchoolsYearly: () => updateSchoolsYearly(),
    payMonthlyFunding: () => payMonthlyFunding(),
    contestAces: () => contestAces(),
    computePlayerStrength: () => computePlayerStrength(),
    playerStrengthOf: () => playerStrengthOf(),
    schoolLevelOf: () => schoolLevelOf(),
    measureDisplay: (sid, mod) => { const s = state.students.find(x => x.id === sid) || findCandidate(sid); return s ? measureDisplay(s, mod) : null; },
    observeMeasure: (sid, mod, rate, weight, serious) => { const s = state.students.find(x => x.id === sid); if (!s) return false; observeMeasure(s, mod, rate, weight, serious); return true; },
    ceilingSetOf: (sid, mod) => { const s = state.students.find(x => x.id === sid); return s ? ceilingSetOf(s, mod) : []; },
    aptWordOf: (sid, mod) => { const s = state.students.find(x => x.id === sid); return s ? aptWordOf(s, mod) : []; },
    affinityBonusOf: (style, mod) => affinityBonusOf(style, mod),
    ideaChanceFor: (sid, style) => { const s = state.students.find(x => x.id === sid); return s ? ideaChanceFor(s, style, state.students.filter(x => x.groupId === s.groupId)) : null; },
    constants: {
      MAX_GROUPS, ASSIST_COSTS, ASSIST_SALARIES, GROUP_CAP_BASE, GROUP_CAP_STEP, GROUP_CAP_MAX, CLASSROOM_COST_PER_HEAD,
      MODULES, TIERS, TIER_XP, MAX_XP, ACTS, MAX_STAMINA, WEEKLY_COST_PER_STUDENT, TALENTS, SEASON_WEEKS,
      STRESS_MAX, STRESS_HIGH, FACILITIES, MAINTENANCE, COACH_HIRE_COST, COACH_SALARY, SOURCE_TIERS, sourceTier, startXPForTier, FUNDING, SCHOOL_LEVEL_LABEL, COACH_TRAIN, COACH_FIRE, coachSalary, coachBonus, coachLevelFor, bankBonus, REP_MOCK_STEP, REP_AWARD, REP_GRADE_MULT, REP_FACILITY, REP_LV3_UPKEEP, REP_UPKEEP_EVERY, REP_TO_MONEY, MONEY_TO_REP, OFFSET_MAX_RATIO, METHOD, MAX_PLAN_ACTIONS, learnMul, selectionQuantile, MOCK_LINES, MOCK_BONUS, MOCK_BONUS_EXCELLENT, MOCK_INTERVAL, MOCK_GRACE, MOCK_RANK, roomCut, facilityMaintenance, fameTitle, FAME_AWARD, FAME_TITLES, FAME_DIMINISH, mockDiffByCount,
      CLOCK, ATTENTION, AUTO_ADVANCE, SCHEDULE_ACTS, SCHEDULE_DEFAULT,
      CAMP_TYPES, CAMP_ALL_MODULE, CAMP_EXP_GAIN, CAMP_EXP_PROF, EXTRA_MODULES, EXPERIMENT, REFORM, LAB_FACILITY, MODULE_WEIGHTS,
      INVITATIONS, REP_GROWTH, IDEA, EPIPHANY_BONUS, AFFINITY_EXAM_BONUS, SCOUT, ATTENTION, MEASURE, REP_AWARD, REP_GRADE_MULT, STYLE_DEFS, STYLE_AFFINITY, STYLE_WEIGHTS, DRILL_MODES, BASE_PROF_GAIN, BASE_STYLE_GAIN, DRILL_XP_GAIN, EXAM_PROF_PER_Q, EXAM_STYLE_PER_Q, TIER_RATE, STYLE_SWING, MEMORY_DECAY, MEMORY_LEVEL_AT, KNOWLEDGE_DECAY, PROF_INIT_BASE, PROF_INIT_PER_TIER, STYLE_INIT, AFFINITY_EXAM_MIN, EXAM_K_WEIGHT, EXAM_P_WEIGHT, GLOBAL_LEARN_MUL, CEIL_SOFT,
      CONTEST_FIELDS, CONTEST_REWARD, FIELD_BELL_SCALE, SUBSIDY, newbieSubsidy, weeklyIncome, totalPoints, ELITE_GROUP_CAP, groupStaminaMax, classStaminaBonus, MAX_STAMINA_TOTAL, TRAIN_PROGRAM, CONTRACTORS, CAMP_UNLOCK_REP, CONTRACT_GRACE_WEEKS, CONTRACT_SWITCH_CD, currentContractor, contractorCampMul, contractorDailyMul, contractorCoachGrowth, contractorCampCostMul, CONTRACTOR_ID_MAP, COACH_LEVEL_XP, COACH_SKILL_MAX, COACH_SKILLS, COACH_RESPEC, SCHOOL_CLASSES, campMoney, estimateStudyGain, unlockCamp, signContractor,
      THEORY_MAX, EXPERIMENT_MAX, FULL_MAX, EXAM_MAX, EXAM_CALIBRATION, NATION_FINAL_SCALE, RIVAL_PUBLIC_BAND, RIVAL_STYLE_BASE, RIVAL_ENV_BASE, INVITE_GOLD_TOP, RUN_LENGTHS, RUN_LENGTH_DEFAULT, TEXTBOOK, TEXTBOOK_DIFF, SELF_EXAM, CALENDAR
    }
  };
