  // 注入 UI 回调：engine 通过 uiRender 刷新，不直接引用 render
  if (window.GameEngine) window.GameEngine.init({ render });

  const loaded = load();
  state = loaded || newState();
  if (loaded) syncGiftCoach();
  const deepHelp = typeof helpHashId === 'function' ? helpHashId() : '';
  if (deepHelp && (window.HELP_SECTIONS || []).some(x => x.id === deepHelp)) {
    state.ui.helpOpen = true;
    state.ui.helpSection = deepHelp;
    state.tutorialDone = true;
  }
  save();
  renderFoot();
  render();

  /* 调试接口：控制台可调用，也用于自动化冒烟测试 */
  window.PhysCoach = {
    getState: () => state,
    act: (a, m, s) => applyAction(a, m, s),
    advance: () => advanceWeek(),
    reset: opts => resetGame(opts),
    recruit: () => recruitCoach(),
    hireCoach: () => hireCoach(),
    trainCoach: id => trainCoach(id),
    assignCoach: (id, gid) => assignCoach(id, gid),
    fireCoach: id => dismissCoach(id),
    upgrade: id => upgradeFacility(id),
    classroom: () => upgradeClassroom(),
    scout: i => upgradeScout(i),
    invest: (kind, n) => investMethod(kind, n),
    savePreset: i => savePreset(i),
    runPreset: i => runPreset(i),
    clearPreset: i => clearPreset(i),
    autoRecruit: () => autoRecruit(),
    skipRecruit: () => skipRecruit(),
    recruitBatch: plan => recruitBatch(plan),
    grade: sid => { const stu = state.students.find(x => x.id === sid); return stu ? gradeLabel(stu) : null; },
    switchGroup: id => switchGroup(id),
    move: (sid, gid) => moveStudent(sid, gid),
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
    openHistory: () => openHistory(),
    openAlumni: () => openAlumni(),
    classLearnMul: () => classLearnMul(),
    classPressureMul: () => classPressureMul(),
    classRetireMul: () => classRetireMul(),
    resolveEvent: (choiceId) => resolveEvent(choiceId),
    maybeTriggerEvent: () => maybeTriggerEvent(),
    queueArt: (id) => queueArtOnce(id),
    closeArt: () => closeArt(),
    openHelp: (section) => openHelp(section),
    closeHelp: () => closeHelp(),
    helpNext: () => helpNext(),
    helpPrev: () => helpPrev(),
    helpFinish: () => helpFinish(),
    signContractor: id => signContractor(id),
    constants: {
      MAX_GROUPS, ASSIST_BONUS, ASSIST_SALARY, ASSIST_COSTS, ASSIST_SALARIES, GROUP_CAP_BASE, GROUP_CAP_STEP, GROUP_CAP_MAX, CLASSROOM_COST_PER_HEAD,
      MODULES, TIERS, TIER_XP, ACTS, MAX_STAMINA, WEEKLY_COST_PER_STUDENT, TALENTS, SEASON_WEEKS,
      BASE_INCOME, INCOME_PER_POINT, STRESS_MAX, STRESS_HIGH, FACILITIES, MAINTENANCE, COACH_HIRE_COST, COACH_SALARY, SOURCE_TIERS, sourceTier, startXPForTier, COACH_TRAIN, COACH_FIRE, coachSalary, coachBonus, coachLevelFor, bankBonus, REP_MOCK_STEP, REP_AWARD, REP_GRADE_MULT, REP_FACILITY, REP_LV3_UPKEEP, REP_UPKEEP_EVERY, REP_TO_MONEY, MONEY_TO_REP, OFFSET_MAX_RATIO, METHOD, MAX_PLAN_ACTIONS, GENIUS_MINOR_CHANCE, GENIUS_MAJOR_CHANCE, learnMul, selectionQuantile, MOCK_LINES, MOCK_PASS, MOCK_EXCELLENT, MOCK_BONUS, MOCK_BONUS_EXCELLENT, MOCK_INTERVAL, MOCK_GRACE, roomCut, facilityMaintenance, fameTitle, FAME_AWARD, FAME_TITLES, FAME_DIMINISH, mockDiffByCount, MOCK_GRACE,
      CONTEST_FIELDS, FIELD_BELL_SCALE, NEWBIE_SUBSIDY, newbieSubsidy, weeklyIncome, totalPoints, ELITE_GROUP_CAP, groupStaminaMax, TRAIN_PROGRAM, CONTRACTORS, CAMP_UNLOCK_REP, CONTRACT_GRACE_WEEKS, CONTRACT_SWITCH_CD, currentContractor, contractorCampMul, contractorDailyMul, contractorCoachGrowth, contractorCampCostMul, CONTRACTOR_ID_MAP, COACH_LEVEL_XP, COACH_SKILL_MAX, COACH_SKILLS, COACH_RESPEC, SCHOOL_CLASSES, campMoney, estimateStudyGain, unlockCamp, signContractor
    }
  };
