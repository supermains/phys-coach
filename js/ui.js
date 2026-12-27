(function (Engine) {
  // UI 对 engine 的依赖全部从 GameEngine.api 解构，不再直接读全局函数
  const {
    contestWeek, contestWeekInSeason, contestKey, seasonOf, seasonStartWeekOf, seasonEndWeekOf, high3Locked, nextMonthlyReviewWeek, calendarTurnsForSeason, facValues, coachOfGroup, currentContractor, contractorCampMul,
    contractorCoachCostMul, unlockCamp, terminateContract, signContractor, fameTitle, repCostOf,
    weekInfo, fitCurve, heatRule, learnMul, selectionQuantile, schoolTier, announceWeekOfGen, effectiveSeasonOfGen,
    scoutStep, scoutUnlocked, scoutQuota, calcScoutPayment, upgradeScout, closeArt,
    eventTargets, eventChoiceLock, resolveEvent, eventText, eventMoneyCost, examMul, groupStaminaMax,
    clampXP, tierIndex, tierProgress, studentPoints, totalPoints, newbieSubsidy,
    weeklyIncome, monthlyFundingQuote, bonusPending, bonusMonthly, bonusDueThisWeek, BONUS_PAYOUT, currentGroup, groupMembers, healthyStudents, findStudent, facilityMaintenance, eduRating, scoutLockReason, schoolCondition, upgradeRequirements, classStaminaBonus, achProfile, achTitle, takeAchievementToasts, setStudentRoute, setGroupRoute, routeWindowOpen, routeOf,
    coachSalary, coachSkill, schoolClassDef, upgradeSchoolClass, allocateCoachSkill, respecCoach,
    weeklyCost, estimateStudyGain, expectedScoreFor, bondLabel, resolveOf, persuade, canRetire,
    setMsg, examHeatKey, actionMoney, costText, startTraining, applyAction,
    profOf, styleProfOf, unlockedStyles, affinityOf, affinityPracticeOf, affinityKnown, bestDrillStyle, rotatingStyleFor, rotatingModuleFor, memLevelOf,
    coachBonus, bankBonus,
    campMoney, reformInfo, effectiveWeekOfGen, experimentUnlocked, experimentAvailable, availableModules,
    paperMax, paperTheoryMax, paperExperimentMax, paperHasExperiment, EXAM_MAX, THEORY_MAX, FULL_MAX, EXPERIMENT_MAX,
    publicPeers, rivalRuleText, RIVAL_PUBLIC_BAND, examDiagnosis, assistantRecommendSchedule,
    labLevel, labDef, upgradeLab, downgradeLab, downgradeFacilityLevel, facilityUpgradeQuote, facilityRestoreQuote, labUpgradeQuote, labRestoreQuote, contentAgeMul, moduleGainMul, styleGainMul,
    academicCram, monthNumber, isAcademicWeek, savePreset, clearPreset, runPreset,
    invitationInfo, runInvitational, resolveIdea, assessStudent, ensureSchools, FUNDING, SCHOOL_LEVEL_LABEL, buildRecruitPool, assessCandidate, recruitSelected, candidateScore, ceilingSetOf, aptWordOf, ATTENTION, SCOUT, measureDisplay, contestEstimate,
    TEXTBOOK, TEXTBOOK_DIFF, textbookUnlocked, textbookLeadOptions, textbookLeadName, textbookAuthorEligible, textbookStyleEligible, textbookNormalEligible, textbookBreakthroughEligible, textbookQualityBase, textbookBreakthroughCapable, startTextbookProject, textbookTitle, useIdeaForTextbook, textbookDailyBonus, assignTextbook, startTextbookStudy, textbookStudyInfo, textbookSlotCap, textbookDifficultyDef, textbookDifficultyName, textbookDifficultyMatches, textbookWeeklyStudy,
    useLibraryIdea, ideaLibraryMatch, ideaLibraryBonus,
    SELF_EXAM, selfSettingLevel, ensureSelfCoachSetting, selfExamUnlocked, selfSettingTitle, selfSettingNextXp,
    selfHeadCoachMul, selfSchoolMul, selfSupportMul, selfCoachGrowthMul, selfPromoMul, selfQualityMul, selfUseFactor, selfXpProgress,
    selfQualityForRaw, selfCoachQualityRange, selfCoaches, selfPaperPool, selfPaperScopeText, selfPaperTitle,
    selectedSelfPaper, selfPaperProjectInfo, selfPaperProjectActive, startSelfPaperProject,
    advanceWeek, advanceAuto, gradeLabel, randomNameUnique, groupSpace, smallestGroupId, classroomCost,
    finalSprintActive, finalSprintFinalists, finalSprintHealthy, finalSprintMaxEnergy, finalSprintNextTurn, finishFinalSprintAndAdvance, finalSprintInfo,
    groupSchedule, setGroupSchedule, runGroupSchedule, advanceToNextStop,
    buyClassroom, hireAssistantCoach, moveStudentToGroup, recruitStudents, autoRecruitStudents, skipRecruitSeason,
    investMethodology, hireSchoolCoach, trainSchoolCoach, assignSchoolCoach, dismissSchoolCoach, upgradeFacilityLevel,
    resetGame, save
  } = Engine.api;

  /* 存档备份弹窗的临时 UI 状态（不写入存档；刷新后清空） */
  let saveModalOpen = false;
  let saveImportCandidate = null;
  let saveNotice = null;
  let savePasteValue = '';
  try {
    if (typeof sessionStorage !== 'undefined') {
      const n = sessionStorage.getItem('phys-save-notice');
      if (n) { sessionStorage.removeItem('phys-save-notice'); setMsg(n, 'ok'); }
    }
  } catch (e) {}

  function esc(s) {
    return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  /* ===== 配色方案 ===== */
  const PALETTES = [
    { id: 'blue',   name: '蓝白', desc: '清爽校园蓝（默认）',      sw: ['#f2f4f8', '#ffffff', '#2f6fed', '#0f172a', '#eef3fe'] },
    { id: 'teal',   name: '青碧', desc: '冷静青绿，久看不累',      sw: ['#edf4f4', '#ffffff', '#0e8a89', '#0f172a', '#e6f5f4'] },
    { id: 'green',  name: '墨绿', desc: '物理教室黑板绿',          sw: ['#eff5f1', '#ffffff', '#1f8a63', '#0f172a', '#e8f6ef'] },
    { id: 'warm',   name: '朱红', desc: '暖纸朱红，手账质感',      sw: ['#f7f4ef', '#ffffff', '#c8453d', '#1f2937', '#fdefed'] },
    { id: 'violet', name: '靛紫', desc: '安静靛紫，偏创作感',      sw: ['#f3f1fb', '#ffffff', '#6d5bd0', '#0f172a', '#efecfc'] },
    { id: 'ink',    name: '墨金', desc: '黑白墨色 + 金色点缀',     sw: ['#f4f2ec', '#ffffff', '#1f2937', '#b08a3c', '#f4f1e8'] }
  ];
  const PALETTE_KEY = 'phys-palette';
  function paletteNow() {
    let id = 'blue';
    try { id = document.documentElement.getAttribute('data-palette') || localStorage.getItem(PALETTE_KEY) || 'blue'; } catch (e) {}
    return PALETTES.some(p => p.id === id) ? id : 'blue';
  }
  function setPalette(id) {
    const p = PALETTES.find(x => x.id === id) || PALETTES[0];
    try {
      document.documentElement.setAttribute('data-palette', p.id);
      localStorage.setItem(PALETTE_KEY, p.id);
    } catch (e) {}
    return p.id;
  }
  function renderPaletteModal() {
    if (!uiState.paletteOpen) return '';
    const cur = paletteNow();
    const opts = PALETTES.map(p => `
      <button class="pal-opt${p.id === cur ? ' on' : ''}" type="button" data-palette-set="${p.id}" aria-pressed="${p.id === cur}">
        <span class="pal-swatch">${p.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span>
        <b>${p.name}${p.id === cur ? '<span class="pal-chk">当前 ✓</span>' : ''}</b>
        <span>${p.desc}</span>
      </button>`).join('');
    return `<div class="pal-overlay">
      <div class="pal-backdrop" data-palette-close="1"></div>
      <div class="pal-panel" role="dialog" aria-modal="true" aria-label="配色方案">
        <div class="card-head"><span class="card-title">配色方案</span><button class="btn-ghost" type="button" data-palette-close="1">关闭</button></div>
        <div class="pal-note">选择后立即生效并记住；所有界面统一使用现代主题。</div>
        <div class="pal-grid">${opts}</div>
        <div class="pal-foot"><button class="btn-ghost" type="button" data-palette-close="1">完成</button></div>
      </div>
    </div>`;
  }

  /** 日志文本：[[tone:...]] 由 UI 上色，其余一律转义 */
  function logHtml(text) {
    const s = String(text);
    const re = /\[\[(b|good|bad|warn|crit|calm):([\s\S]*?)\]\]/g;
    let out = '', last = 0, m;
    while ((m = re.exec(s))) {
      out += esc(s.slice(last, m.index));
      out += `<span class="log-${m[1]}">${esc(m[2])}</span>`;
      last = re.lastIndex;
    }
    return out + esc(s.slice(last));
  }

  /* ===== v8：风格短名 / 习题课风格 ===== */
  function styleDefOf(id) { return (STYLE_DEFS || []).find(x => x.id === id) || null; }
  function styleShortOf(id) { const d = styleDefOf(id); return d ? d.short : ''; }
  /** 实验操作题：无风格标签（复赛/决赛固定 80 分） */
  function isExperimentQ(q) {
    return !!q && (q.special === 'experiment' || q.module === EXPERIMENT.module);
  }
  /** 题目风格后缀「 · 对称」；实验题写「 · 无风格」；旧数据没有 style 字段时不输出，避免 undefined */
  function qStyleTag(q) {
    if (isExperimentQ(q)) return ' · 无风格';
    const short = q && q.style ? styleShortOf(q.style) : '';
    return short ? ` · ${short}` : '';
  }
  /** 亲和发现状态：0~2 次只给模糊印象，3 次后才显示精确倍率 */
  function affinityInfo(styleId, mod) {
    const count = affinityPracticeOf(styleId, mod);
    const known = affinityKnown(styleId, mod);
    const aff = affinityOf(styleId, mod);
    const tier = aff >= 1.10 ? '契合' : (aff <= 0.95 ? '不搭' : '一般');
    return { count, known, aff, tier };
  }
  /** 习题课实际生效的风格：自动 = 已知最优；无已知时按练习次数最少轮换 */
  function drillStyleId() {
    const list = unlockedStyles();
    if (uiState.drillMode === 'single') {
      return uiState.drillSingleAuto ? rotatingStyleFor(uiState.mod) : (list[0] ? list[0].id : 'est');
    }
    if (uiState.drillStyle !== 'auto' && list.some(x => x.id === uiState.drillStyle)) return uiState.drillStyle;
    return bestDrillStyle(uiState.mod);
  }
  /** 单题标签：模块 · 风格（有则显示，实验题写「无风格」） · 难度 + 得分；答题卡/赛事卡共用 */
  function qChipHtml(q, styleId) {
    const exp = isExperimentQ(q);
    const style = exp ? '' : (styleId || (q && q.style) || '');
    const short = style ? styleShortOf(style) : '';
    const tag = exp ? ' · 无风格' : (short ? ` · ${short}` : '');
    return `<span class="qchip${exp ? ' exp' : ''}${q.tag === 'up' ? ' q-up' : q.tag === 'down' ? ' q-down' : ''}" title="预期 ${q.exp} 分">${q.no}. ${q.module}${tag}${q.tier ? ' ' + q.tier : ''} <b>${q.score}</b>/${q.points}${q.tag === 'up' ? ' ↑超常' : q.tag === 'down' ? ' ↓失误' : ''}</span>`;
  }

  /* ============================== v8 切片 E1：时间自动推进 ============================== */
  let clockTimer = null;

  function autoMode() { return !!(state.clock && state.clock.auto); }
  function autoRunning() { return autoMode() && !state.clock.suspended && !state.ended; }
  function clockIntervalMs() { return Math.max(150, Math.round((CLOCK.baseMs || 1200) / (state.clock.speed || 1))); }
  function stopClockTimer() {
    if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
  }
  function ensureClockTimer() {
    if (!autoRunning()) { stopClockTimer(); return; }
    if (typeof setInterval !== 'function') return;
    if (clockTimer) return;
    clockTimer = setInterval(clockTick, clockIntervalMs());
  }
  function clockTick() {
    if (!autoRunning()) { stopClockTimer(); return; }
    let res;
    try {
      if (Engine.api.setRenderSilent) Engine.api.setRenderSilent(true);
      res = advanceAuto(1);
    } finally {
      if (Engine.api.setRenderSilent) Engine.api.setRenderSilent(false);
    }
    if (res && res.pause) {
      state.clock.suspended = true;
      state.clock.lastPause = res.pause;
      state.lastAutoAdvance = { weeks: res.weeks, reason: res.pause, summaries: res.summaries, week: state.week };
      if (res.pause.key === 'summary') uiState.autoSummaryOpen = true;
      save();
    }
    render();
  }
  function clockPauseNow(reason) {
    state.clock.suspended = true;
    state.clock.lastPause = reason || { key: 'manual', text: '手动暂停' };
    stopClockTimer();
    save();
    render();
  }
  function renderClockBar() {
    const bar = document.getElementById('clockBar');
    if (!bar) return;
    const wk = weekInfo(state.week).short;
    if (!autoMode()) {
      bar.innerHTML = `<span class="clock-week">${esc(wk)}</span><span class="clock-label">回合制</span><button class="btn-ghost clock-btn" type="button" data-clock-auto="1">切回自动</button>`;
      return;
    }
    const running = autoRunning();
    const speed = state.clock.speed || 1;
    // 主「继续」只在底部 dock；顶栏只放速度 / 设置 / 运行状态
    bar.innerHTML = `
      <span class="clock-week">${esc(wk)}</span>
      <span class="clock-label${running ? ' running' : ''}">${running ? '自动推进中' : '已暂停'}</span>
      <button class="btn-ghost clock-btn clock-speed-cycle" type="button" data-clock-speed-cycle="1" title="切换速度（1x / 2x / 4x）">${speed}x</button>
      <button class="btn-ghost clock-btn" type="button" data-clock-settings="1" title="自动推进设置">⚙</button>`;
  }
  const PAUSE_LABELS = {
    ready: '准备就绪', manual: '手动暂停', hidden: '切到后台', event: '学生事件',
    recruit: '招生季', contest: '比赛结束', academic: '课内考试', eval: '学年评估',
    money: '经费不足', stress: '学生压力', retire: '退役判定', reform: '考纲改革',
    summary: '阶段小结', ended: '本局结束', legacy: '回合制',
    schoolEvent: '学校事件', idea: '学生灵感', finalSprint: '决赛冲刺'
  };
  function renderPauseActions(lp) {
    const btn = (attr, label) => `<button class="btn-ghost" type="button" ${attr}>${label}</button>`;
    switch (lp.key) {
      case 'stress':
      case 'retire': return btn('data-tab="coach"', '去处理');
      case 'money': return btn('data-tab="admin" data-admin-tab="facility"', '去降级/解雇止损');
      case 'recruit': return btn('data-tab="admin"', '去招生');
      case 'summary': return btn('data-auto-summary-open="1"', '查看小结');
      case 'finalSprint': return btn('data-tab="coach"', '去安排冲刺');
      case 'contest':
      case 'academic': return btn('data-tab="coach"', '查看记录');
      default: return '';
    }
  }
  function renderAutoBanner() {
    if (!autoMode()) return '';
    const lp = state.clock.lastPause || {};
    if (autoRunning()) {
      return `<div class="auto-banner compact running"><span class="auto-pause-tag ok">自动推进中</span><span>${state.clock.speed || 1}x · 按课表推进</span><button class="btn-ghost" type="button" data-clock-toggle="1">暂停</button></div>`;
    }
    // 就绪 / 手动 / 切后台：只留一行状态，不再占大块；主继续按钮统一在底部 dock
    if (lp.key === 'ready' || lp.key === 'manual' || lp.key === 'hidden') {
      return `<div class="auto-banner compact"><span class="auto-pause-tag">${PAUSE_LABELS[lp.key] || '已暂停'}</span><span>自动推进已就绪 · 点底部「继续」开始按课表推进，可在 ⚙ 调整暂停条件</span><button class="btn-ghost" type="button" data-clock-settings="1" title="自动推进设置">设置 ⚙</button></div>`;
    }
    const label = PAUSE_LABELS[lp.key] || '自动暂停';
    const when = weekInfo(state.week).short;
    return `<div class="auto-banner paused">
      <div class="auto-pause-main">
        <div class="auto-pause-head"><span class="auto-pause-tag">${label}</span><span class="auto-pause-when">${when}</span></div>
        <div class="auto-pause-text">${esc(lp.text || '自动推进已暂停')}</div>
        ${lp.detail ? `<div class="auto-pause-detail">${esc(lp.detail)}</div>` : ''}
      </div>
      <div class="auto-pause-actions">${renderPauseActions(lp)}<button class="btn-primary" type="button" data-clock-toggle="1">继续</button></div>
    </div>`;
  }

  function renderClockSettings() {
    if (!uiState.clockSettingsOpen) return '';
    const ps = Object.assign({}, CLOCK.pauseDefaults, state.clock.pauseSettings || {});
    const labels = { contest: '比赛结束', academic: '课内考试结束', eval: '学年评估', money: '经费不足', stress: '学生高压', retire: '退役待处理', reform: '考纲改革', summary: '定期小结' };
    return `<div class="clock-settings-overlay">
      <div class="clock-settings-panel card">
        <div class="card-head"><span class="card-title">自动推进设置</span><button class="btn-ghost" type="button" data-clock-settings-close="1">关闭</button></div>
        <div class="field"><div class="field-label"><span>推进模式</span><span>${autoMode() ? '自动时钟' : '回合制（旧）'}</span></div>
          <div class="picks">
            <button class="pick" type="button" data-clock-auto="1" aria-pressed="${autoMode()}">自动推进</button>
            <button class="pick" type="button" data-clock-auto="0" aria-pressed="${!autoMode()}">回合制</button>
          </div></div>
        <div class="field"><div class="field-label"><span>默认速度</span><span>1x = ${CLOCK.baseMs}ms/周</span></div>
          <div class="picks">${CLOCK.speeds.map(sp => `<button class="pick" type="button" data-clock-speed="${sp}" aria-pressed="${(state.clock.speed || 1) === sp}">${sp}x</button>`).join('')}</div></div>
        <div class="field"><div class="field-label"><span>暂停条件</span><span>事件 / 招生季 / 撤并始终暂停</span></div>
          <div class="picks">${Object.keys(labels).map(k => `<button class="pick" type="button" data-clock-setting="${k}" aria-pressed="${!!ps[k]}">${ps[k] ? '✓ ' : ''}${labels[k]}</button>`).join('')}</div></div>
        <div class="field"><div class="field-label"><span>考试直播回放</span><span>省复赛/全国决赛含放榜；市预赛与周内考试为轻量回放</span></div>
          <div class="picks">
            <button class="pick" type="button" data-live-auto="1" aria-pressed="${livePrefOn()}">开启</button>
            <button class="pick" type="button" data-live-auto="0" aria-pressed="${!livePrefOn()}">关闭</button>
          </div></div>
        <div class="field"><div class="field-label"><span>赤字时提前兑现奖金</span><span>周结算出现缺口时，自动从待发奖金按到期先后提前兑现补齐（本周不记赤字周；不足部分才记）</span></div>
          <div class="picks">
            <button class="pick" type="button" data-bonus-cover="1" aria-pressed="${state.bonusAutoCover !== false}">开启</button>
            <button class="pick" type="button" data-bonus-cover="0" aria-pressed="${state.bonusAutoCover === false}">关闭</button>
          </div></div>
        <div class="schedule-hint">载入存档后默认暂停；切到后台也会暂停。随时可以切回回合制。</div>
      </div></div>`;
  }

  /* ===== v8 切片 C/D：考纲改革 / 外培 4 类 / 实验室 ===== */

  /** 当前外培类型（旧档/异常值回退模块外培） */
  function campTypeNow() {
    return CAMP_TYPES[uiState.campType] ? uiState.campType : 'module';
  }
  /** 综合集训强制按全模块计价；其余看模块选择 */
  function campAllModuleNow() {
    return campTypeNow() === 'mixed' || uiState.mod === CAMP_ALL_MODULE;
  }
  /** 当前外培实际费用（按类型 × 人数 × 机构折扣） */
  function campCostNow() {
    return campMoney(campAllModuleNow(), campTypeNow());
  }
  /** 外培选定风格：未解锁时回退到第一个已解锁风格（与引擎一致） */
  function campStyleNow() {
    const list = unlockedStyles();
    return list.some(x => x.id === uiState.campStyle) ? uiState.campStyle : (list[0] ? list[0].id : 'est');
  }
  /** 行动卡/预览里的实际花费：外培按类型计价，其余沿用引擎 */
  function actMoneyNow(a) {
    return a && a.id === 'camp' ? campCostNow() : actionMoney(a);
  }
  /** 当前可训练的模块（基础 5 + 已解锁改革模块） */
  function trainableModules() {
    const list = availableModules();
    return list && list.length ? list : MODULES.slice();
  }
  /** 已解锁的进阶模块（实验操作 + 决赛专属模块），用于名单/详情 */
  function advancedModules() {
    const out = [];
    const rg = reformInfo();
    const introGen = Math.max(rg.gen || 1, rg.announced || 1, rg.trainGen || 1);
    if (introGen >= EXPERIMENT.gen) out.push(EXPERIMENT.module);
    EXTRA_MODULES.forEach(e => { if (e.gen <= introGen) out.push(e.id); });
    return out;
  }
  function moduleLabel(mod) {
    return esc(mod);
  }
  /** 实验室维护费（未建设为 0） */
  function labMaintenance() {
    return LAB_FACILITY.maintenance[labLevel()] || 0;
  }

  /** 差额提示：还差多少钱 / 关系点 */
  function shortfallText(cost, rep) {
    const dm = Math.max(0, Math.round((cost || 0) - state.money));
    const dr = Math.max(0, Math.round((rep || 0) - state.reputation));
    const parts = [];
    if (dm > 0) parts.push(`¥${dm.toLocaleString('zh-CN')}`);
    if (dr > 0) parts.push(`${dr} 关系点`);
    return parts.length ? `还差 ${parts.join('、')}` : '';
  }

  function avgStress() {
    if (!state.students.length) return 0;
    return Math.round(state.students.reduce((sum, s) => sum + s.stress, 0) / state.students.length);
  }

  function renderGroupBar() {
    const clsBonus = classStaminaBonus ? classStaminaBonus() : 0;
    const clsName = clsBonus ? schoolClassDef(state.schoolClass || 1).name : '';
    const tabs = state.groups.map(g => {
      const on = g.id === uiState.groupId;
      const cap = groupStaminaMax(g);
      const elite = cap > MAX_STAMINA + clsBonus;
      const pips = Array.from({ length: cap }, (_, i) =>
        `<i class="gpip${i < g.stamina ? ' on' : ''}${i >= MAX_STAMINA ? ' elite' : ''}"></i>`).join('');
      return `
        <button class="gtab${on ? ' sel' : ''}" type="button" data-group="${g.id}" aria-pressed="${on}" title="${esc(g.name)} · 体力 ${g.stamina}/${cap} · ${groupMembers(g).length} 人${elite ? ' · 尖子组' : ''}${clsBonus ? ` · ${clsName} +${clsBonus}` : ''}">
          <span class="gname">${esc(g.name)}${(() => { const c = coachOfGroup(g.id); return c ? `<span class="gcoach">Lv${c.level}</span>` : ""; })()}</span>
          <span class="gpips">${pips}</span>
          <span class="gcount">${groupMembers(g).length}/${state.capacity} 人${elite ? ` · 尖子组` : ''}${clsBonus ? ` · 班制+${clsBonus}` : ''}</span>
        </button>`;
    }).join('');

    const canRecruit = state.groups.length < MAX_GROUPS;
    const nextCost = ASSIST_COSTS[state.groups.length] || ASSIST_COSTS[ASSIST_COSTS.length - 1];
    const nextSalary = ASSIST_SALARIES[state.groups.length] || ASSIST_SALARIES[ASSIST_SALARIES.length - 1];
    const luxury = state.groups.length >= 3;
    const shortTxt = state.money < nextCost ? ` · 还差 ¥${(nextCost - state.money).toLocaleString('zh-CN')}` : '';
    const tip = `周薪 ¥${nextSalary} · 多开一个组${luxury ? '（奢侈）' : ''}${shortTxt}`;
    const recruit = canRecruit
      ? `<button class="btn-recruit" type="button" data-recruit="1" ${state.money < nextCost ? 'disabled' : ''} title="招募助理教练：${tip}">
           ＋ 招募助理教练 <b>¥${nextCost}</b><small>${tip}</small>
         </button>`
      : '<span class="recruit-max">已满员（最多 ' + MAX_GROUPS + ' 组）</span>';

    return `<div class="groupbar">${tabs}${recruit}</div>`;
  }

  function switchGroup(id) {
    if (!state.groups.some(g => g.id === id)) return;
    uiState.groupId = id;
    const members = groupMembers();
    if (!members.some(s => s.id === uiState.sid) && members[0]) uiState.sid = members[0].id;
    save();
    render();
  }

  function upgradeClassroom() {
    const r = buyClassroom();
    setMsg(r.ok ? '' : r.msg, r.ok ? '' : 'bad');
    render();
  }

  function recruitCoach() {
    const r = hireAssistantCoach();
    setMsg(r.ok ? '' : r.msg, r.ok ? '' : 'bad');
    render();
  }

  function moveStudent(sid, gid) {
    const r = moveStudentToGroup(sid, gid);
    if (!r.ok) { setMsg(r.msg, 'bad'); render(); return; }
    const members = groupMembers();
    if (!members.some(s => s.id === uiState.sid) && members[0]) uiState.sid = members[0].id;
    setMsg('', '');
    render();
  }


  /* ===== 全省名次（个体）：最强学生 + 走势 ===== */

  /* ===== 省内形势（学校生态 A + B） ===== */
  function renderSchools() {
    const sw = state.schools || (ensureSchools && ensureSchools());
    if (!sw) return '';
    const rows = [{ id: '__me', name: '你（本校）', strength: state.playerStrength || 48, color: '#2b2a27', me: true, ace: null }]
      .concat(sw.list)
      .sort((a, b) => b.strength - a.strength);
    const max = Math.max.apply(null, rows.map(x => x.strength).concat([1]));
    const rankOf = id => rows.findIndex(x => x.id === id) + 1;
    let show = rows.slice(0, 6);
    if (!show.some(x => x.me)) show = show.slice(0, 5).concat(rows.find(x => x.me));
    const body = show.map(x => {
      const rk = rankOf(x.id);
      const isRival = x.id === sw.rivalId;
      const pct = Math.max(4, Math.round(x.strength / max * 100));
      return `<div class="sch-row${x.me ? ' me' : ''}">
        <span class="sch-rank">${rk}</span>
        <span class="sch-dot" style="background:${x.color}"></span>
        <span class="sch-name">${esc(x.name)}${isRival ? ' <b class="sch-rival">◆</b>' : ''}</span>
        <span class="sch-motto">${x.me ? '—' : esc(x.motto || '')}</span>
        <span class="sch-ace">${x.ace ? `「${esc(x.ace.name)} · ${esc(x.ace.grade)}」` : '—'}</span>
        <span class="sch-bar"><i style="width:${pct}%"></i></span>
        <span class="sch-str">${Math.round(x.strength)}</span>
      </div>`;
    }).join('');
    const fund = state.funding && state.funding.last
      ? `本月拨款 <b>+¥${state.funding.last}</b>（${(state.funding.parts || []).map(p => p.name).join(' + ')}）`
      : '本月拨款 <b>—</b>';
    return `<div class="card sch-card">
      <div class="card-head">
        <span class="card-title">省内形势 · ${SCHOOL_LEVEL_LABEL[sw.level] || '区级'}</span>
        <span class="card-note">${fund}</span>
      </div>
      <div class="sch-table">
        <div class="sch-head"><span>#</span><span></span><span>学校</span><span>校训</span><span>招牌学生</span><span>实力</span><span></span></div>
        ${body}
      </div>
      <div class="sch-foot">共 ${rows.length} 所同区间学校 · 你排第 <b>${rankOf('__me')}</b> · ◆ 实力最接近的对手</div>
    </div>`;
  }

  function renderStanding() {
    const st = state.standing;
    if (!st) return '';
    const hist = (Array.isArray(state.standingHistory) ? state.standingHistory : []).slice(-16);
    const prev = hist.length >= 2 ? hist[hist.length - 2] : null;
    const delta = prev && st.rank ? prev.rank - st.rank : null;
    const deltaTxt = delta === null
      ? '<span class="note">本周开始记录</span>'
      : delta > 0 ? `<b class="up">↑${delta}</b>` : delta < 0 ? `<b class="down">↓${-delta}</b>` : '<span class="note">持平</span>';

    if (!st.rank) {
      return `<div class="card standing"><div class="standing-head"><span class="card-title">全省名次</span></div>
        <div class="standing-main"><div class="standing-rank"><span>暂无在队学生</span></div></div></div>`;
    }

    let spark = '';
    if (hist.length >= 2) {
      const W = 168, H = 44, PAD = 3;
      const maxRank = st.total || 3000;
      const pts = hist.map((h, i) => {
        const x = PAD + (W - PAD * 2) * (i / (hist.length - 1));
        const y = PAD + (H - PAD * 2) * ((h.rank - 1) / (maxRank - 1));
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      const last = pts[pts.length - 1].split(',');
      spark = `<svg class="standing-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="${pts.join(' ')}" fill="none" stroke="${delta !== null && delta < 0 ? '#c0392b' : '#2f7a4f'}" stroke-width="2"/>
        <circle cx="${last[0]}" cy="${last[1]}" r="2.4" fill="#2b2a27"/>
      </svg>`;
    }

    const top = (st.top || []).slice(0, 3).map(t =>
      `<span class="standing-top-item">${esc(t.name)} <b>第 ${t.rank}</b></span>`).join('');

    return `<div class="card standing">
      <div class="standing-head">
        <span class="card-title">全省名次</span>
        <span class="card-note">按观测估计 · 含未参赛学生；比赛名次看赛季赛事卡</span>
      </div>
      <div class="standing-main">
        <div class="standing-rank">
          <b>${st.rank}</b><span> / ${st.total}</span>
        </div>
        <div class="standing-meta">
          <div>最优：<b>${esc(st.name)}</b> · ${st.grade || ''} · 实力分 <b>${st.score}</b></div>
          <div>较上周 ${deltaTxt}</div>
        </div>
        ${spark}
      </div>
      ${top ? `<div class="standing-tops">${top}</div>` : ''}
    </div>`;
  }


  /* ===== 创意讨论（待处理） ===== */
  function renderIdeaCard() {
    const p = state.pendingIdea;
    if (!p) return '';
    const g = state.groups.find(x => x.id === p.group);
    if (!g || g.id !== (currentGroup() || {}).id) return '';
    const cost = (typeof IDEA !== 'undefined' && IDEA.cost) || 2;
    const canRun = state.stamina >= cost;
    const pct = Math.round(p.chance * 100);
    const tone = pct >= 60 ? 'ok' : pct >= 40 ? 'mid' : 'bad';
    return `<div class="card idea">
      <div class="card-head">
        <span class="card-title"><img class="card-px" src="assets/icons/idea.png" width="16" height="16" alt="" draggable="false">创意讨论</span>
        <span class="card-note">提出者 ${esc(p.name)} · 第 ${p.week} 周</span>
      </div>
      <div class="idea-body">
        <div class="idea-title">「${esc(p.styleName)} × ${esc(p.module)}」</div>
        <div class="idea-chance ${tone}">成功率 <b>${pct}%</b></div>
        <div class="invite-row"><span>成功</span><b>顿悟：该组合考试 +5% · 熟练 +5 · 提案者风格 +6 · 关系点 +3</b></div>
        <div class="invite-row"><span>失败</span><b>熟练 −2 · 不扣知识 · 压力 +10（提案者 +3）</b></div>
        <div class="invite-row"><span>消耗</span><b>当前组 2 点体力（不是整周）</b></div>
        <div class="idea-actions">
          <button class="idea-btn primary" type="button" data-idea="accept" ${canRun ? '' : 'disabled'}>花 2 点体力讨论 ▸</button>
          <button class="idea-btn" type="button" data-idea="decline">放弃</button>
        </div>
        ${canRun ? '' : `<div class="invite-why">当前组至少需要 2 点体力</div>`}
      </div>
    </div>`;
  }

  /* ===== 季度邀请赛 ===== */
  function renderInviteCard() {
    const info = invitationInfo();
    if (!info) return '';
    const inv = info.inv;
    const gateTxt = inv.gate === 'shot' ? '全省模拟排名前 25 的健康学生' : '全校健康在校学生';
    const tierTxt = `前列 ¥${inv.money[0]} / 中段 ¥${inv.money[1]} / 参与 ¥${inv.money[2]}`;
    const groupTxt = info.groupCaps.length ? info.groupCaps.map(g => `${g.name}（${g.cap} 点）`).join('、') : '—';
    const why = info.done ? '本周已经参赛' : (!info.staminaOk ? (info.shortGroups && info.shortGroups.length ? `以下组未保留整周体力：${info.shortGroups.map(g => g.name).join('、')}` : `需要每个参赛组保留整周体力`) : (!info.list.length ? '没有符合资格的学生' : ''));
    return `<div class="card invite">
      <div class="card-head">
        <span class="card-title">${esc(inv.name)}</span>
        <span class="card-note">${monthNumber(state.week)} 月 · ${DIFFS[inv.diff].name}难度</span>
      </div>
      <div class="invite-body">
        <div class="invite-row"><span>资格</span><b>${gateTxt}</b></div>
        <div class="invite-row"><span>符合条件</span><b>${info.list.length} 人</b></div>
        <div class="invite-row"><span>参赛组</span><b>${groupTxt}</b></div>
        <div class="invite-row"><span>消耗</span><b>参赛学生所在组各消耗整周体力（共 ${info.cap} 点）</b></div>
        <div class="invite-row"><span>名单</span><b>${info.list.slice(0, 8).map(x => esc(x.name)).join('、')}${info.list.length > 8 ? ` 等 ${info.list.length} 人` : ''}</b></div>
        <div class="invite-row"><span>奖金</span><b>${tierTxt}</b></div>
        <div class="invite-row"><span>发放</span><b>即发 40% · 其余 60% 分 ${(BONUS_PAYOUT && BONUS_PAYOUT.months) || 12} 个月</b></div>
        <div class="invite-row"><span>附带</span><b>关系点 + 名声 + 随机模块熟练 +${inv.prof}</b></div>
        <button class="btn-primary invite-btn" type="button" data-invite="${inv.id}" ${info.canRun ? '' : 'disabled'}>派这 ${info.groupCaps.length} 个组参赛 ▸</button>
        ${why ? `<div class="invite-why">${why}</div>` : ''}
      </div>
    </div>`;
  }

  /** 紧凑信息条：体力 / 经费 / 最强学生 / 全队状态 / 全省名次（替代 4 张统计卡 + 名次大卡） */
  function renderInfoStrip() {
    const st = state.standing || null;
    const cap = groupStaminaMax();
    const pips = Array.from({ length: cap }, (_, i) =>
      `<span class="pip${i < state.stamina ? ' on' : ''}${i >= MAX_STAMINA ? ' elite' : ''}"></span>`).join('');
    const avg = avgStress();
    const hist = Array.isArray(state.standingHistory) ? state.standingHistory : [];
    const prev = hist.length >= 2 ? hist[hist.length - 2] : null;
    const delta = st && st.rank && prev && prev.rank ? prev.rank - st.rank : null;
    const deltaTxt = delta === null ? '' : delta > 0 ? ` <b class="up">↑${delta}</b>` : delta < 0 ? ` <b class="down">↓${-delta}</b>` : '';
    const rank = st && st.rank ? `${st.rank}<small>/${st.total || 3000}</small>${deltaTxt}` : '—';
    const best = st && st.name ? `${esc(st.name)}${st.grade ? ' · ' + esc(st.grade) : ''}` : '—';
    const bestTitle = st && st.rank ? `全省第 ${st.rank} · 实力分 ${st.score}` : '';
    const dz = (state.yearEval && state.yearEval.deficits) || 0;
    const wIncome = weeklyIncome(), wCost = weeklyCost();
    const wFunding = (state.week > 1 && state.week % 2 === 1) ? (monthlyFundingQuote ? monthlyFundingQuote().total : 0) : 0;
    const wBonus = bonusDueThisWeek ? bonusDueThisWeek() : 0;
    const wPending = bonusPending ? bonusPending() : 0;
    const wGap = state.money + wIncome + wFunding + wBonus - wCost;
    const wCover = (state.bonusAutoCover !== false && wGap < 0) ? Math.min(-wGap, Math.max(0, wPending - wBonus)) : 0;
    const wGapAfter = wGap + wCover;
    const wCovered = wGap < 0 && wCover > 0 && wGapAfter >= 0;
    const moneyCls = state.money <= 0 ? (wCovered ? ' is-low' : ' is-zero') : (state.money < 2000 || wGapAfter < 0 || (wGap < 0 && !wCovered) ? ' is-low' : '');
    const gapTxt = wGap < 0
      ? (wCovered
        ? ` · 本周缺口 ¥${-wGap}（待发奖金提前兑现 ¥${wCover} 补齐，不计赤字）`
        : ` · 本周预计缺口 ¥${-wGap}${wCover ? `（待发奖金提前兑现 ¥${wCover} 补齐，仍缺 ¥${-wGapAfter}）` : ''}`)
      : '';
    const moneyTitle = `本周财政补贴 +¥${wIncome}${wFunding ? ` · 本周拨款 +¥${wFunding}` : ''}${wBonus ? ` · 本周奖金分期 +¥${wBonus}` : ''} · 支出 ¥${wCost}${gapTxt} · 关系点 ${state.reputation}`;
    return `<div class="info-strip">
      <div class="is-item is-stamina" title="本组体力：教练时间，全队共用">
        <span class="is-label">本组体力</span><span class="is-val">${state.stamina}<small>/${cap}</small></span><span class="is-pips">${pips}</span>
      </div>
      <div class="is-item${moneyCls}" title="${esc(moneyTitle)}">
        <span class="is-label">经费</span><span class="is-val">¥${state.money.toLocaleString('zh-CN')}</span>
      </div>
      ${bonusPending() > 0 ? `<div class="is-item is-bonus" title="成绩奖金 40% 已即发，其余 60% 分 ${(BONUS_PAYOUT && BONUS_PAYOUT.months) || 12} 个月发放（每月月初到账）；待发 ¥${bonusPending().toLocaleString('zh-CN')}，下月约 +¥${bonusMonthly().toLocaleString('zh-CN')}${state.bonusAutoCover !== false ? '；周结算出现赤字时自动提前兑现补齐（可在 ⚙ 关闭）' : '；赤字自动提前兑现已关闭'}"><span class="is-label">待发奖金</span><span class="is-val">¥${bonusPending().toLocaleString('zh-CN')}<small> · 月发约 ¥${bonusMonthly().toLocaleString('zh-CN')}</small></span></div>` : ''}
      ${state.deficitWarn ? `<div class="is-item is-warn danger" title="上一学年累计赤字达 8 周，已发黄牌；本学年再达 8 周学年末撤并，回到 8 周以下则解除黄牌"><span class="is-label">黄牌整改</span><span class="is-val">再满 8 周撤并</span></div>` : ''}
      ${wCover > 0 ? `<div class="is-item is-cover" title="周结算出现缺口时，自动从待发奖金按到期先后提前兑现补齐；补齐部分不计赤字周（可在 ⚙ 关闭）"><span class="is-label">赤字垫付</span><span class="is-val">¥${wCover}<small>${wGapAfter < 0 ? ` · 仍缺 ¥${-wGapAfter}` : ' · 本周不计赤字'}</small></span></div>` : ''}
      ${dz > 0 ? `<div class="is-item is-deficit${dz >= 5 ? ' danger' : ''}" title="一学年内累计赤字达到 8 周会先黄牌整改；整改期内再达 8 周学年末撤并；每次周结算缺口记 1 周，可在帮助 → 办学评估查看"><span class="is-label">本学年赤字</span><span class="is-val">${dz}<small>/8 周</small></span></div>` : ''}
      <div class="is-item" title="${esc(bestTitle)}">
        <span class="is-label">最强学生</span><span class="is-val is-name">${best}</span>
      </div>
      <div class="is-item" title="全队平均压力；病假 ${state.students.filter(x => x.sick).length} 人 · 高压 ${state.students.filter(x => !x.sick && x.stress >= STRESS_HIGH).length} 人">
        <span class="is-label">全队状态</span><span class="is-val">${avg}<small>/100</small></span>
      </div>
      <div class="is-item is-standing" title="按观测估计 · 含未参赛学生；比赛名次看赛季赛事卡">
        <span class="is-label">全省名次</span><span class="is-val">${rank}</span>
      </div>
    </div>`;
  }

  function renderStats() {
    const st = state.standing || null;
    const cap = groupStaminaMax();
    const pips = Array.from({ length: cap }, (_, i) =>
      `<span class="pip${i < state.stamina ? ' on' : ''}${i >= MAX_STAMINA ? ' elite' : ''}"></span>`
    ).join('');
    const avg = avgStress();
    const sub = newbieSubsidy(state);
    const sickN = state.students.filter(s => s.sick).length;
    const highN = state.students.filter(s => !s.sick && s.stress >= STRESS_HIGH).length;

    return `
      <div class="card stat">
        <div>
          <div class="stat-label">本组体力 · ${esc(currentGroup().name)}</div>
          <div class="stat-value tabnum">${state.stamina} <span class="stat-unit">/ ${cap}</span></div>
          <div class="stat-sub">教练时间，全队共用${(() => { const cb = classStaminaBonus(); const eb = Math.max(0, cap - MAX_STAMINA - cb); return `${eb > 0 ? `（尖子组 ${groupMembers().length} 人，+${eb}）` : ''}${cb > 0 ? `（${schoolClassDef(state.schoolClass || 1).name} +${cb}）` : ''}`; })()}</div>
        </div>
        <div class="pips">${pips}</div>
      </div>
      <div class="card stat">
        <div>
          <div class="stat-label">经费</div>
          <div class="stat-value tabnum">¥${state.money.toLocaleString('zh-CN')}</div>
          <div class="stat-sub">财政补贴 +¥${weeklyIncome(state)} · 支出 ¥${weeklyCost()} · 关系点 ${state.reputation}</div>
        </div>
      </div>
      <div class="card stat">
        <div>
          <div class="stat-label">最强学生</div>
          <div class="stat-value stat-name">${st && st.name ? esc(st.name) : '—'}</div>
          <div class="stat-sub">${st && st.rank ? `全省第 ${st.rank} / ${st.total} · ${esc(st.grade || '')}` : '暂无在队学生'} · 名声 ${state.fame}（${fameTitle(state.fame).name}）</div>
        </div>
      </div>
      <div class="card stat">
        <div>
          <div class="stat-label">全队状态</div>
          <div class="stat-value tabnum">${avg} <span class="stat-unit">/ 100</span></div>
          <div class="stat-sub">平均压力 · 病假 ${sickN} 人 · 高压 ${highN} 人</div>
        </div>
      </div>
    `;
  }

  function renderStress(s) {
    if (s.sick) {
      return `<span class="stress"><span class="sick-badge">病假中</span></span>`;
    }
    if (s.leave) {
      return `<span class="stress"><span class="sick-badge">请假中</span></span>`;
    }
    const v = Math.round(s.stress);
    const lvl = v > STRESS_MAX ? 3 : v >= 80 ? 2 : v >= 50 ? 1 : 0;
    return `
      <span class="stress st-${lvl}" title="压力 ${v} / ${STRESS_MAX}，超过 ${STRESS_MAX} 会在周末病倒">
        <span class="sv">${v}</span>
        <span class="sbar"><i style="width:${Math.min(100, v)}%"></i></span>
      </span>
    `;
  }

  const MEASURE_LABEL = { none: '印象', rough: '粗估', approx: '大概（±15%）', exact: '精确' };
  function measureAgeText(m) {
    if (m.lastWeek == null) return '还没测过';
    const when = m.lastSeriousWeek != null ? `上次评测：第 ${m.lastSeriousWeek} 回合` : `上次观测：第 ${m.lastWeek} 回合`;
    return `${when}（${m.ageWeeks} 周前）`;
  }
  function renderModCell(s, mod) {
    const m = measureDisplay(s, mod);
    const ti = m.tier === '?' ? -1 : TIERS.indexOf(m.tier);
    const pct = Math.round((m.progress || 0) * 100);
    const prof = Math.round(profOf(s, mod));
    const count = (s.drillCount && s.drillCount[mod]) || 0;
    const memLv = memLevelOf(count);
    const label = MEASURE_LABEL[m.state] || '未测';
    const coarse = m.state === 'none' && Array.isArray(m.range) && m.range.length > 1;
    let bar;
    if (m.state === 'approx' || m.state === 'exact') {
      bar = `<span class="bar"><i style="width:${pct}%;opacity:${m.state === 'approx' ? 0.5 : 1}"></i></span>`;
    } else if (m.state === 'rough') {
      // 粗估：只有档位、没有可靠进度 → 斜纹条，提醒玩家别当成真实水平
      bar = '<span class="bar bar-rough" data-tip="粗估：只确定档位，没有可靠进度（多考试才能看到进度条）"></span>';
    } else {
      bar = '<span class="bar bar-q" data-tip="印象：±1 档，训练/考试后会收窄"></span>';
    }
    const mc = modColorOf(mod);
    const chipTxt = m.tier === '?' ? '?' : coarse ? m.tier + '?' : m.tier;
    const chipCls = m.tier === '?' ? 'chip chip-q' : `chip t-${ti}`;
    const chip = `<span class="${chipCls}" style="color:${mc};border-color:${mc}">${chipTxt}</span>`;
    const tipTitle = m.tier === '?' ? '未测' : coarse ? `${m.tier} 左右（±1 档，印象）` : `${m.tier}（${label}）`;
    return `
      <div class="mod t-${ti < 0 ? 'q' : ti}" data-tip="${esc(mod)}：${tipTitle} · ${measureAgeText(m)} · 熟练 ${prof}/100 · 记忆 Lv${memLv}（累计练习 ${count} 次）">
        <span class="mlabel" style="color:${modColorOf(mod)}">${mod}</span>
        ${chip}
        ${bar}
      </div>
    `;
  }

  function renderRetireRisk(s) {
    const g = gradeLabel(s);
    if (g !== '高二' && g !== '高三') return '';
    const item = state.retire && state.retire.list.find(x => x.sid === s.id);
    if (!item) {
      // 高三不参与“退役概率”判定：落榜当场退，撑到全国决赛当周毕业
      if (g === '高三') return '<span class="risk stay" title="高三不参与退役概率判定：落榜当场退役；撑到全国决赛当周毕业离队">应届</span>';
      return '';
    }
    const pct = item.chance >= 1 ? '必定退役' : (item.chance <= 0 ? '确定留队' : `退役 ${Math.round(item.chance * 100)}%`);
    return `<span class="risk${item.chance <= 0 ? ' stay' : ''}" title="下周结算时判定">${pct}</span>`;
  }

  // gradeLabel / randomNameUnique / groupSpace / smallestGroupId 已迁到 engine.js

  function recruitBatch(plan) {
    recruitStudents(plan);
    render();
  }

  function autoRecruit() {
    autoRecruitStudents();
    render();
  }

  function skipRecruit() {
    skipRecruitSeason();
    render();
  }

  function renderSourceCard() {
    const rows = SOURCE_TIERS.map((t, i) => {
      const step = scoutStep(i);
      const unlocked = scoutUnlocked(i);
      const quota = scoutQuota(i);
      const extra = Math.max(0, step - SCOUT_PIP_MAX);
      const pay = calcScoutPayment(t);
      const canBuy = pay.ok && (!t.fameReq || state.fame >= t.fameReq);
      const maxRepOffset = Math.floor(t.stepCost * OFFSET_MAX_RATIO / REP_TO_MONEY);
      const maxMoneyOffset = Math.floor(t.stepRep * OFFSET_MAX_RATIO);
      const pips = Array.from({ length: Math.max(SCOUT_PIP_MIN, Math.min(step, SCOUT_PIP_MAX)) }, (_, k) =>
        `<span class="scout-pip ${k < step ? 'on' : ''} ${k >= 4 ? 'hi' : ''}"></span>`).join('');
      const quotaText = quota === Infinity ? '不限' : quota + ' 人';
      return `
        <div class="scout-row ${unlocked ? '' : 'locked'}">
          <div class="scout-main">
            <div class="scout-name">${t.name}级生源 <span class="fac-lv">${step} 档</span>
              ${extra > 0 ? `<span class="coach-tag">+${extra}</span>` : ''}
              ${unlocked ? '' : `<span class="coach-tag bad">${scoutLockReason(i)}</span>`}
            </div>
            <div class="scout-sub">每年 ${quotaText} · 每人 ¥${t.recruitCost}${t.recruitRep ? ` + ${t.recruitRep} 关系点` : ''}${t.fameReq ? ` · 名声 >=${t.fameReq}` : ''}</div>
            <div class="scout-sub">${t.ceil.some(([k]) => k === 'S') ? '上限：含 S 档' : '上限：A（无 S）· 省队通常需要 S 档，A 档可靠超常发挥偶尔擦线'}</div>
            <div class="scout-pips">${pips}</div>
          </div>
          <div class="scout-action">
            ${unlocked
              ? `<button class="btn-primary" data-scout="${i}" type="button" ${canBuy ? '' : 'disabled'}>提升额度 · ¥${t.stepCost}${t.stepRep ? ` · 关系点 ${t.stepRep}` : ''}</button>`
              : '<span class="fac-max">未解锁</span>'}
            ${unlocked && !canBuy ? `<div class="fac-maint bad">${t.fameReq && state.fame < t.fameReq ? `名声还差 ${t.fameReq - state.fame}` : shortfallText(t.stepCost, t.stepRep)}</div>` : ''}
            ${unlocked ? `<div class="fac-maint">可用关系点抵扣，最多 ${maxRepOffset} 点（¥${maxRepOffset * REP_TO_MONEY}）${maxMoneyOffset ? ` · 反之可用 ¥${maxMoneyOffset * MONEY_TO_REP} 抵 ${maxMoneyOffset} 点` : ''}</div>` : ''}
            <div class="fac-maint">第 4 档起可提高下一级额度</div>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="card">
        <div class="card-head">
          <span class="card-title">招生生源</span>
          <span class="card-note">名声 ${state.fame} · 关系点 ${state.reputation}</span>
        </div>
        <div class="scout-list">${rows}</div>
      </div>`;
  }

  function renderRecruitPanel() {
    if (!state.recruitPending) return '';
    const pool = buildRecruitPool();
    const picks = uiState.recruitPicks || (uiState.recruitPicks = {});
    const space = state.groups.reduce((n, g) => n + groupSpace(g.id), 0);
    const selIds = Object.keys(picks).filter(id => picks[id]);
    let money = 0, rep = 0;
    const perTier = {};
    selIds.forEach(id => {
      for (const k of Object.keys(pool)) {
        const c = pool[k].find(x => x.id === id);
        if (c) { const t = SOURCE_TIERS[c.candidateTier]; money += t.recruitCost; rep += t.recruitRep; perTier[k] = (perTier[k] || 0) + 1; }
      }
    });

    const tierBlocks = SOURCE_TIERS.map((t, i) => {
      if (!scoutUnlocked(i)) return '';
      const quota = scoutQuota(i);
      const list = pool[i] || [];
      if (!list.length) return '';
      const cards = list.map(c => {
        const tiers = MODULES.map(m => {
          const d = measureDisplay(c, m);
          return `<span class="rc-tier">${d.tier === '?' ? '?' : d.tier}</span>`;
        }).join('');
        const on = !!picks[c.id];
        const scout = c.scout || 0;
        const canAssess = scout < 2 && state.attention >= SCOUT.assessAttention && state.money >= SCOUT.assessMoney;
        const assessWhy = scout >= 2 ? '' : state.attention < SCOUT.assessAttention ? `注意力不足（需 ${SCOUT.assessAttention}）` : state.money < SCOUT.assessMoney ? `经费不足（需 ¥${SCOUT.assessMoney}）` : '';
        const potTip = MODULES.map(m => `${m}：上限 ${ceilingSetOf(c, m).join(' / ')} · 能力 ${aptWordOf(c, m).join(' / ')}`).join('\n');
        return `<div class="rc-card${on ? ' on' : ''}">
          <div class="rc-top">
            <b>${esc(c.name)}</b>
            <span class="rc-src" title="${t.ceil.some(([k]) => k === 'S') ? '本档最高含 S' : '本档最高 A（无 S）：省队通常需要 S 档，但极端发挥可擦线'}">${t.name}${t.ceil.some(([k]) => k === 'S') ? '' : ' · 最高 A'}</span>
            ${scout >= 2 ? '<span class="rc-note" data-tip="潜力已确认：\n' + esc(potTip) + '">已看清</span>' : scout >= 1 ? `<span class="rc-note" data-tip="再评估一次可看清：\n${esc(potTip)}">已评估 1/2</span>` : ''}
            ${c.contested ? `<span class="rc-note hot">◆ 被 ${esc(c.contested.schoolName)} 接触过</span>` : ''}
          </div>
          <div class="rc-tiers">${tiers}</div>
          <div class="rc-talents">${renderTalents(c)}</div>
          <div class="rc-pot" data-tip="潜力（每次评估收窄一次，看清前只是范围）：\n${esc(potTip)}">潜力：${scout >= 2 ? '已确认（悬停查看）' : scout >= 1 ? '部分确认（悬停查看）' : '未知（评估可收窄）'}</div>
          <div class="rc-actions">
            <button class="rc-btn" type="button" data-recassess="${c.id}" ${canAssess ? '' : 'disabled'} title="花 ${SCOUT.assessAttention} 注意力 + ¥${SCOUT.assessMoney}，最多看到 2/2">评估</button>${assessWhy ? `<span class="rc-why">${assessWhy}</span>` : ''}
            ${c.contested && !c.contested.locked ? `<button class="rc-btn lock" type="button" data-reclock="${c.id}" ${state.money >= 3000 ? '' : 'disabled'} title="给奖学金锁定：否则确认时会被对方签走">锁定 ¥3,000</button>` : ''}
            ${c.contested && c.contested.locked ? '<span class="rc-locked">已锁定 ✓</span>' : ''}
            ${(c.contested && !c.contested.locked)
              ? `<button class="rc-btn pick" type="button" disabled title="先锁定，否则确认时会被对方签走">选</button>`
              : `<button class="rc-btn pick${on ? ' on' : ''}" type="button" data-recpick="${c.id}">${on ? '已选' : '选'}</button>`}
          </div>
        </div>`;
      }).join('');
      return `<div class="rc-group">
        <div class="rc-head"><b>${t.name}级</b><span>名额 ${perTier[i] || 0} / ${quota} · ¥${t.recruitCost}/人${t.recruitRep ? ` + ${t.recruitRep} 关系点` : ''}</span></div>
        <div class="rc-list">${cards}</div>
      </div>`;
    }).join('');

    return `
      <div class="card recruit-panel">
        <div class="card-head">
          <span class="card-title">招生季 · 第 ${seasonOf(state.week)} 年 7 月</span>
          <span class="card-note">教室空位 ${space} · 候选人按教练初步评估排序</span>
        </div>
        <div class="rc-wrap">${tierBlocks || '<div class="roster-empty">还没有解锁任何生源档位。</div>'}</div>
        <div class="recruit-foot">
          <span>已选 ${selIds.length} 人 · ¥${money}${rep ? ` · 关系点 ${rep}` : ''}${selIds.length > space ? ` · <b class="short">空位还差 ${selIds.length - space}</b>` : ''}${state.money < money ? ` · <b class="short">经费还差 ¥${(money - state.money).toLocaleString('zh-CN')}</b>` : ''}${state.reputation < rep ? ` · <b class="short">关系点还差 ${rep - state.reputation}</b>` : ''}</span>
          <span class="recruit-actions">
            <button class="btn-ghost" data-recauto="1" type="button">自动招满</button>
            <button class="btn-ghost" data-recskip="1" type="button">今年不招</button>
            <button class="btn-primary" data-recconfirm="1" type="button" ${!selIds.length || selIds.length > space || state.money < money || state.reputation < rep ? 'disabled' : ''}>确认招生</button>
          </span>
        </div>
        <div class="fac-note">候选人只显示教练的初步评估（粗估档位）；入学后可以再评估/考试看清。</div>
      </div>`;
  }

  function renderMethodCard() {
    const rep = state.reputation;
    const learnPts = state.method.learn || 0;
    const selectPts = state.method.select || 0;
    const learnCapPts = Math.ceil(METHOD.learn.cap / METHOD.learn.perPoint);
    const selectCapPts = Math.ceil(METHOD.select.cap / METHOD.select.perPoint);
    // 只反映“学习方法论”的投入，不把兴趣小组 ×0.94 等外部倍率算进来
    const learnBonus = Math.min(METHOD.learn.cap, learnPts * METHOD.learn.perPoint) * 100;
    const q = selectionQuantile();
    const row = (kind, title, pts, capPts, effect, hint) => {
      const left = Math.max(0, capPts - pts);
      const maxInvest = Math.min(rep, left);
      const pct = Math.min(100, pts / capPts * 100).toFixed(0);
      return `
        <div class="method-row">
          <div class="method-main">
            <div class="scout-name">${title} <span class="fac-lv">已投入 ${pts} 点</span></div>
            <div class="scout-sub">${effect}${hint ? ` · ${hint}` : ''}</div>
            <div class="method-bar"><i style="width:${pct}%"></i></div>
            ${left > 0
              ? `<input type="range" class="method-range" data-method-range="${kind}" min="0" max="${maxInvest}" value="0" ${maxInvest ? '' : 'disabled'}>
                 <span class="method-pick" data-method-pick="${kind}">0</span> 点`
              : '<span class="fac-max">已满</span>'}
          </div>
          <div class="method-action">
            <button class="btn-primary" data-method="${kind}" type="button" ${maxInvest ? '' : 'disabled'}>投入</button>
            ${left > 0 && !maxInvest ? '<div class="fac-maint bad">关系点不足</div>' : ''}
          </div>
        </div>`;
    };
    return `
      <div class="card">
        <div class="card-head">
          <span class="card-title">方法论</span>
          <span class="card-note">关系点 ${rep} · 投入不可撤回</span>
        </div>
        <div class="method-list">
          ${row('learn', '学习方法论', learnPts, learnCapPts, `全体学习 XP <b>+${learnBonus.toFixed(1)}%</b>`, `上限 +${Math.round(METHOD.learn.cap * 100)}%`)}
          ${row('select', '选拔方法论', selectPts, selectCapPts, `新生上限保底 <b>${q.toFixed(1)} 分位</b>`, `起步 XP 下限 +${Math.round(selectionQuantile())}`)}
        </div>
      </div>`;
  }

  function investMethod(kind, amount) {
    const input = document.querySelector('[data-method-range="' + kind + '"]');
    const n = amount !== undefined ? amount : (input && input.value);
    const r = investMethodology(kind, n);
    setMsg(r.ok ? '' : r.msg, r.ok ? '' : 'bad');
    render();
  }

  function renderContractCard() {
    const ct = currentContractor();
    const c = state.contract;
    const campOpen = state.campUnlocked;
    const muls = x => TIERS.map(t => {
      const v = x.campMul[t];
      return `<span class="cmp ${v > 1 ? 'up' : v < 1 ? 'down' : ''}">${t} ${v.toFixed(2)}×</span>`;
    }).join('');
    const dmuls = x => TIERS.map(t => {
      const v = x.dailyMul[t];
      return `<span class="cmp ${v > 1 ? 'up' : v < 1 ? 'down' : ''}">${t} ${v.toFixed(2)}×</span>`;
    }).join('');
    const cur = ct ? `
      <div class="contract-current">
        <div>
          <b>${ct.name}</b> <span class="fac-lv">${ct.level === 3 ? '全能' : '普通'}机构</span>
          ${c.graceLeft > 0
            ? `<span class="coach-tag bad">宽限期剩 ${c.graceLeft} 回合 · 还差 ¥${(ct.annualFee - state.money).toLocaleString('zh-CN')}</span>`
            : `<span class="fac-maint">下次续费：第 ${c.dueWeek} 回合（还剩 ${Math.max(0, c.dueWeek - state.week)} 回合）</span>`}
        </div>
        <button class="btn-ghost btn-coach" data-contract-terminate="1" type="button">解约</button>
      </div>` : '';
    const rows = CONTRACTORS.map(x => {
      const isCur = !!(c && c.id === x.id);
      const fameOk = !x.fameReq || state.fame >= x.fameReq;
      const moneyOk = state.money >= x.annualFee;
      const cd = c && !isCur ? Math.max(0, CONTRACT_SWITCH_CD - (state.week - (c.lastSwitchWeek || 0))) : 0;
      const can = !isCur && fameOk && moneyOk && !cd;
      const reason = isCur ? '' : (!fameOk ? `名声还差 ${x.fameReq - state.fame}` : (!moneyOk ? `还差 ¥${(x.annualFee - state.money).toLocaleString('zh-CN')}` : (cd ? `换约冷却 ${cd} 回合` : '')));
      return `
        <div class="contract-row ${isCur ? 'on' : ''}">
          <div class="contract-main">
            <div class="contract-name">${x.name} <span class="fac-lv">${x.level === 3 ? '全能' : '普通'}机构</span>${isCur ? '<span class="coach-tag">当前</span>' : ''}</div>
            <div class="scout-sub">年费 ¥${x.annualFee.toLocaleString('zh-CN')}${x.fameReq ? ` · 名声 >=${x.fameReq}` : ''} · 教练成长 ×${x.coachGrowth}${x.coachCostMul !== 1 ? ` · 培训费 ×${x.coachCostMul}` : ''}${x.giftCoach ? ` · 赠 Lv${x.giftCoach.level} 教练` : ''}${x.campCostMul !== 1 ? ` · 外培费 ×${x.campCostMul}` : ''}</div>
            <div class="camp-muls"><b>外培</b> ${muls(x)}</div>
            <div class="camp-muls"><b>日常</b> ${dmuls(x)}</div>
          </div>
          <div class="contract-action">
            ${isCur ? '<span class="fac-max">当前机构</span>' : `<button class="btn-primary btn-contract" data-contract="${x.id}" type="button" ${can ? '' : 'disabled'}>${c ? '换约' : '签约'} · ¥${x.annualFee.toLocaleString('zh-CN')}</button>`}
            ${reason ? `<div class="fac-maint bad">${reason}</div>` : ''}
          </div>
        </div>`;
    }).join('');
    return `
      <div class="card">
        <div class="card-head">
          <span class="card-title">竞赛机构 <button class="help-dot" data-help-section="camp" type="button" title="查看外培与机构帮助">?</button></span>
          <span class="card-note">外培资质 · 外培/日常加成 · 教练成长 · 赠教练</span>
        </div>
        <div class="camp-unlock">
          <div>
            <div class="contract-name">外培资质 ${campOpen ? '<span class="coach-tag">已解锁</span>' : '<span class="coach-tag bad">未解锁</span>'}</div>
            <div class="scout-sub">花 ${CAMP_UNLOCK_REP} 关系点永久解锁外培；机构会提升外培和日常训练收益，不强制绑定。</div>
          </div>
          ${campOpen ? '' : `<button class="btn-primary" data-camp-unlock="1" type="button" ${state.reputation >= CAMP_UNLOCK_REP ? '' : 'disabled'}>解锁 · ${CAMP_UNLOCK_REP} 关系点</button>${state.reputation < CAMP_UNLOCK_REP ? `<div class="fac-maint bad">还差 ${CAMP_UNLOCK_REP - state.reputation} 关系点</div>` : ''}`}
        </div>
        ${cur}
        <div class="contract-list">${rows}</div>
        <div class="fac-note">年费每学年（32 回合）自动续费；经费不足进入 ${CONTRACT_GRACE_WEEKS} 回合宽限，仍未缴费则解约（赠教练离队，已聘教练保留）。换约后 ${CONTRACT_SWITCH_CD} 回合内不能再换。</div>
      </div>`;
  }

  function renderCoachCard() {
    const coaches = state.coachList || [];
    const full = coaches.length >= state.groups.length;
    const rows = coaches.map(c => {
      const v = facValues(FACILITIES.coach, c.level, c.degraded);
      const next = c.level < 3 ? COACH_TRAIN[c.level + 1] : null;
      const trainMoney = next ? Math.round(next.money * contractorCoachCostMul()) : 0;
      const status = c.training
        ? `<span class="coach-tag">培训中 · 剩 ${Math.ceil(c.training.left)} 回合</span>`
        : (c.degraded ? '<span class="coach-tag bad">关系点不足 · 降档中</span>' : '');
      const giftTag = c.gifted ? '<span class="coach-tag">机构派驻 · 薪水由机构承担</span>' : '';
      return `
        <div class="coach-row">
          <div class="coach-main">
            <div class="coach-name">${esc(c.name)} <span class="fac-lv">Lv.${c.level}</span> ${giftTag} ${status}</div>
            <div class="coach-sub">+${Math.round(v.bonus * 100)}% 学习收益 · 触顶后 ${Math.round((CEIL_SOFT + (v.soft || 0)) * 100)}% · ${c.gifted ? '薪水由机构承担' : `薪水 ¥${COACH_SALARY[c.level]}/周`}</div>
          </div>
          <div class="coach-actions">
            <select class="gsel" data-coachgroup="${c.id}" ${c.training ? '' : ''}>
              <option value="">待命</option>
              ${state.groups.map(g => `<option value="${g.id}"${g.id === c.groupId ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}
            </select>
            ${next && !c.training
              ? `<button class="btn-ghost btn-coach" data-train-coach="${c.id}" type="button" ${state.money >= trainMoney && state.reputation >= next.rep ? '' : 'disabled'}>培训 Lv.${c.level + 1} · ¥${trainMoney} · 关系点 ${next.rep}</button>${state.money < trainMoney || state.reputation < next.rep ? `<span class="short">${shortfallText(trainMoney, next.rep)}</span>` : ''}`
              : ''}
            ${c.gifted ? '<span class="fac-maint">随机构更换</span>' : `<button class="btn-ghost btn-coach bad" data-fire-coach="${c.id}" type="button">解雇</button>`}
          </div>
        </div>`;
    }).join('');

    return `
      <div class="card">
        <div class="card-head">
          <span class="card-title">外校教练</span>
          <span class="card-note">已聘 ${coaches.length} / ${state.groups.length} · 薪水 ¥${coachSalary()}/周 · 关系点 ${state.reputation}</span>
        </div>
        <div class="coach-list">
          ${rows || '<div class="roster-empty">还没有外校教练。招募后可以分配到组，只提升该组学生。</div>'}
          <button class="btn-primary" data-hire-coach="1" type="button" ${full || state.money < COACH_HIRE_COST ? 'disabled' : ''}>招募外校教练 · ¥${COACH_HIRE_COST}</button>
          ${!full && state.money < COACH_HIRE_COST ? `<div class="fac-maint bad">还差 ¥${(COACH_HIRE_COST - state.money).toLocaleString('zh-CN')}</div>` : ''}
          ${full ? '<div class="fac-note">每个分组最多配 1 名教练；先开新组（机构派驻教练不可解雇）。</div>' : ''}
        </div>
      </div>`;
  }

  function hireCoach() {
    const r = hireSchoolCoach();
    setMsg(r.ok ? '' : r.msg, r.ok ? '' : 'bad');
    render();
  }

  function trainCoach(id) {
    const r = trainSchoolCoach(id);
    setMsg(r.ok ? '' : r.msg, r.ok ? '' : 'bad');
    render();
  }

  function assignCoach(id, gid) {
    assignSchoolCoach(id, gid);
    render();
  }

  function dismissCoach(id) {
    const c = (state.coachList || []).find(x => x.id === id);
    if (!c) return;
    const ok = typeof confirm === 'function'
      ? confirm(`确定解雇 ${c.name} 吗？需要支付 ¥${COACH_FIRE.money} 遣散费、扣 ${COACH_FIRE.rep} 点关系点。`)
      : true;
    if (!ok) return;
    const r = dismissSchoolCoach(id);
    setMsg(r.ok ? '' : r.msg, r.ok ? '' : 'bad');
    render();
  }

  function renderTrainingCard() {
    const list = state.students.slice().sort((a, b) => {
      const ta = a.train && a.train.left > 0 ? 1 : 0;
      const tb = b.train && b.train.left > 0 ? 1 : 0;
      return tb - ta;
    });
    const rows = list.map(s => {
      const doneMap = s.trainCount || {};
      const training = !!(s.train && s.train.left > 0);
      const avail = MODULES.filter(m => !(doneMap[m] > 0));
      const hasAvail = avail.length > 0;
      const selected = training ? s.train.mod : (hasAvail ? avail[0] : MODULES[0]);
      const mods = MODULES.map(m => {
        const done = (doneMap[m] || 0) > 0;
        const disabledOpt = done || (training && m !== selected);
        const label = done ? `${m}（已培养）` : m;
        return `<option value="${m}"${disabledOpt ? ' disabled' : ''}${m === selected ? ' selected' : ''}>${label}</option>`;
      }).join('');
      const canStart = !training && hasAvail && state.money >= TRAIN_PROGRAM.cost;
      const btnText = training ? `培养中 · 剩 ${s.train.left} 回合` : (hasAvail ? `培养 ¥${TRAIN_PROGRAM.cost.toLocaleString('zh-CN')}` : '已培养');
      return `
        <div class="train-row">
          <span class="train-who">
            <b>${esc(s.name)}</b>
            <small>${gradeLabel(s)} · ${esc((state.groups.find(g => g.id === s.groupId) || {}).name || '—')}${training ? ` · 培养中（剩 ${s.train.left} 回合）` : ''}</small>
          </span>
          <select class="gsel" data-train-mod="${s.id}" ${training || !hasAvail ? 'disabled' : ''}>${mods}</select>
          <span class="train-action">
            <button class="btn-train" type="button" data-train-go="${s.id}" ${canStart ? '' : 'disabled'} title="${hasAvail && state.money < TRAIN_PROGRAM.cost ? `还差 ¥${(TRAIN_PROGRAM.cost - state.money).toLocaleString('zh-CN')}` : ''}">${btnText}</button>
            ${hasAvail && !training && state.money < TRAIN_PROGRAM.cost ? `<span class="train-short">还差 ¥${(TRAIN_PROGRAM.cost - state.money).toLocaleString('zh-CN')}</span>` : ''}
          </span>
        </div>`;
    }).join('');
    return `
      <div class="card">
        <div class="card-head">
          <span class="card-title">重点培养</span>
          <span class="card-note">${TRAIN_PROGRAM.turns} 回合 · 每人每科 1 次 · 同时最多 ${TRAIN_PROGRAM.maxPerTurn * 2} 人</span>
        </div>
        <div class="train-list">${rows || '<div class="roster-empty">还没有学生。</div>'}</div>
        <div class="fac-note">指定学生的指定科目，<b>${TRAIN_PROGRAM.turns} 回合内该科潜力上限视为 S</b>（暂时解除上限，含触顶后不再增长的限制），花 ¥${TRAIN_PROGRAM.cost.toLocaleString('zh-CN')}。不影响其他学生与学习收益。</div>
      </div>`;
  }


  function renderSchoolClassCard() {
    const cur = schoolClassDef(state.schoolClass || 1);
    const next = SCHOOL_CLASSES.find(x => x.level === cur.level + 1);
    const cost = next && next.cost;
    const reason = cost
      ? (state.money < cost.money ? `还差 ¥${(cost.money - state.money).toLocaleString('zh-CN')}`
        : state.reputation < cost.reputation ? `关系点还差 ${cost.reputation - state.reputation}`
        : state.fame < (cost.fame || 0) ? `名声还差 ${(cost.fame || 0) - state.fame}` : '')
      : '';
    const can = !!cost && !reason;
    const effect = x => `<span class="class-eff">学习 ×${x.learnMul.toFixed(2)}</span><span class="class-eff">课内压力 ×${x.pressureMul.toFixed(2)}</span><span class="class-eff">退役概率 ×${x.retireMul.toFixed(2)}</span>${x.stamina ? `<span class="class-eff">体力 +${x.stamina}/组</span>` : ''}`;
    return `
      <div class="card school-class">
        <div class="card-head">
          <span class="card-title">学校支持 · 竞赛班建制</span>
          <span class="card-note">一次性投入，无年费</span>
        </div>
        <div class="school-class-row">
          <div>
            <div class="school-class-name">${cur.name}</div>
            <div class="school-class-effects">${effect(cur)}</div>
            <div class="scout-sub">${cur.desc}</div>
          </div>
          <span class="coach-tag">当前</span>
        </div>
        ${next ? `<div class="school-class-row next">
          <div>
            <div class="school-class-name">${next.name} <span class="fac-lv">升级后</span></div>
            <div class="school-class-effects">${effect(next)}</div>
            <div class="scout-sub">${next.desc}</div>
          </div>
          <div class="class-action">
            <button class="btn-primary" data-school-class="1" type="button" ${can ? '' : 'disabled'}>升级 · ¥${cost.money.toLocaleString('zh-CN')} · ${cost.reputation} 关系点${cost.fame ? ` · 名声 ${cost.fame}` : ''}</button>
            ${reason ? `<div class="fac-maint bad">${reason}</div>` : ''}
          </div>
        </div>` : '<div class="school-class-row"><span class="fac-max">已到最高档</span></div>'}
        <div class="fac-note">竞赛班影响全队学习、课内低分带来的压力/退役倾向，以及学生退役概率；升级后永久生效。</div>
      </div>`;
  }

  function renderFacilityCards() {
    const cards = [];
    const addCard = (key, f, title, lv) => {
      const cur = facValues(f, lv, state.degraded && state.degraded[key]);
      const q = facilityUpgradeQuote(key);
      const next = q ? f.levels[q.to] : null;
      const steps = f.levels.map((x, i) =>
        `<span class="fac-step ${i <= lv ? 'on' : ''}">${i === 0 ? (f.empty || '未建设') : `Lv.${i} ${f.step ? f.step(x) : ''}`}</span>`
      ).join('');
      const maint = maintenanceOf(key, lv);
      const nextMaint = q ? maintenanceOf(key, q.to) : maint;
      const upHint = q ? cashHint(nextMaint - maint, q.money) : null;
      const canBuy = q ? state.money >= q.money && state.reputation >= q.rep : false;
      const downMaint = lv >= 1 ? maintenanceOf(key, lv - 1) : 0;
      const canDown = lv >= 1 && (maint - downMaint) > 0;
      const downQuote = canDown ? facilityRestoreQuote(key, lv) : null;
      const downTip = downQuote ? `只减维护费，不返还已付费用；恢复 Lv.${lv} 需再付 ¥${downQuote.money.toLocaleString('zh-CN')}${downQuote.rep ? ` + 关系点 ${downQuote.rep}` : ''}（原价 50%）` : '';
      const degradeNote = lv >= 3 ? (state.degraded && state.degraded[key] ? ' · 关系点不足，效果降档中' : ' · 关系点 1 / 4 回合') : '';
      cards.push(`
        <div class="fac">
          <div class="fac-info">
            <div class="fac-name">${title} <span class="fac-lv">Lv.${lv} / 3</span></div>
            <div class="fac-desc">${f.desc}</div>
            <div class="fac-steps">${steps}</div>
            <div class="fac-state">当前：<b>${f.effect(cur)}</b> · 维护 ${maint ? '¥' + maint + '/周' : '无'}${degradeNote}</div>
          </div>
          <div class="fac-action">
            <div class="fac-btns">
              ${q
                ? `<button class="btn-primary" data-facility="${key}" type="button" ${canBuy ? '' : 'disabled'} title="${q.restore ? `临时降级恢复价：原价 ¥${q.baseMoney.toLocaleString('zh-CN')}${q.baseRep ? ` + 关系点 ${q.baseRep}` : ''} 的 50%；已付费用不返还` : ''}">${q.restore ? '恢复' : '升级'} Lv.${q.to} · ¥${q.money.toLocaleString('zh-CN')}${q.rep ? ` · 关系点 ${q.rep}` : ''}</button>`
                : '<span class="fac-max">已满级</span>'}
              ${canDown ? `<button class="btn-ghost fac-down" data-facility-down="${key}" type="button" title="${downTip}">临时降级 Lv.${lv - 1} · 省 ¥${maint - downMaint}/周</button>` : ''}
            </div>
            ${q && !canBuy ? `<div class="fac-short">${shortfallText(q.money, q.rep)}</div>` : ''}
            ${upHint ? `<div class="fac-cash${upHint.risk ? ' bad' : ''}">${upHint.risk ? '⚠ ' : ''}${cashHintText(upHint, nextMaint - maint, q.restore ? '恢复' : '升级')}</div>` : ''}
          </div>
        </div>`);
    };

    // 教室容量（独立于设施等级）
    {
      const full = state.capacity >= GROUP_CAP_MAX;
      const cost = classroomCost();
      const repCost = REP_FACILITY.classroom;
      const pips = Array.from({ length: Math.floor((GROUP_CAP_MAX - GROUP_CAP_BASE) / GROUP_CAP_STEP) + 1 }, (_, i) => {
        const cap = GROUP_CAP_BASE + i * GROUP_CAP_STEP;
        return `<span class="fac-step ${cap <= state.capacity ? 'on' : ''}">${cap} 人</span>`;
      }).join('');
      cards.push(`
        <div class="fac">
          <div class="fac-info">
            <div class="fac-name">教室容量 <span class="fac-lv">每组 ${state.capacity} 人</span></div>
            <div class="fac-desc">决定每个分组最多能坐多少学生。招生时如果所有组都坐满，多出来的新生无法入学。</div>
            <div class="fac-steps">${pips}</div>
          </div>
          <div class="fac-action">
            ${full
              ? '<span class="fac-max">已到上限</span>'
              : `<button class="btn-primary" data-classroom="1" type="button" ${state.money >= cost && state.reputation >= repCost ? '' : 'disabled'}>申请更大的教室 · ¥${cost} · 关系点 ${repCost}</button>${state.money < cost || state.reputation < repCost ? `<div class="fac-maint bad">${shortfallText(cost, repCost)}</div>` : ''}`}
            <div class="fac-now">当前：每组 ${state.capacity} 人（${state.groups.length} 个组）</div>
            <div class="fac-maint">搬迁费 = ¥${CLASSROOM_COST_PER_HEAD} × ${state.students.length} 人 = ¥${cost}</div>
          </div>
        </div>`);
    }

    addCard('bank', FACILITIES.bank, FACILITIES.bank.name, state.facilities.bank || 0);
    addCard('room', FACILITIES.room, FACILITIES.room.name, state.facilities.room || 0);
    addCard('dorm', FACILITIES.dorm, FACILITIES.dorm.name, state.facilities.dorm || 0);

    // 实验室：实验课解锁 + 实验知识/熟练上限（改革预告后可训练）
    {
      const lv = labLevel();
      const def = labDef(lv);
      const q = labUpgradeQuote();
      const next = q ? LAB_FACILITY.levels[q.to] : null;
      const expOk = experimentUnlocked();
      const steps = [1, 2, 3].map(i => {
        const d = LAB_FACILITY.levels[i];
        return `<span class="fac-step ${lv >= i ? 'on' : ''}">Lv.${i} 知识 ${d.knowledgeCap} · 熟练 ${d.profCap}</span>`;
      }).join('');
      const curLabMaint = lv > 0 ? labMaintenance() : 0;
      const nextLabMaint = q ? (LAB_FACILITY.maintenance[q.to] || 0) : curLabMaint;
      const labHint = q ? cashHint(nextLabMaint - curLabMaint, q.money) : null;
      const canBuy = q ? state.money >= q.money && state.reputation >= q.rep : false;
      const downLabMaint = lv >= 1 ? (LAB_FACILITY.maintenance[lv - 1] || 0) : 0;
      const labSaved = curLabMaint - downLabMaint;
      const labDownQuote = lv >= 1 ? labRestoreQuote(lv) : null;
      const labDownTip = labDownQuote ? `只减维护费，不返还已付费用；恢复 Lv.${lv} 需再付 ¥${labDownQuote.money.toLocaleString('zh-CN')}${labDownQuote.rep ? ` + 关系点 ${labDownQuote.rep}` : ''}（原价 50%）` : '';
      const expNote = expOk ? (lv > 0 ? ' · 实验课已开放' : ' · 建好后可排实验课') : ' · 第 1 次考纲改革预告后可训练实验';
      cards.push(`
        <div class="fac lab-fac">
          <div class="fac-info">
            <div class="fac-name">实验室 <span class="fac-lv">Lv.${lv} / 3</span></div>
            <div class="fac-desc">解锁课表动作「实验课」；实验室路线可持续但实验知识/熟练上限低于外培。实验操作在第 1 次考纲改革后固定占复赛/决赛 80 分。</div>
            <div class="fac-steps">${steps}</div>
            <div class="fac-state">当前：<b>${lv > 0 ? `实验上限 知识 ${def.knowledgeCap} / 熟练 ${def.profCap}` : '未建设，实验课不可用'}</b> · 维护 ${lv > 0 ? '¥' + curLabMaint + '/周' : '无'}${expNote}</div>
          </div>
          <div class="fac-action">
            <div class="fac-btns">
              ${q
                ? `<button class="btn-primary" data-lab-upgrade="1" type="button" ${canBuy ? '' : 'disabled'} title="${q.restore ? `临时降级恢复价：原价 ¥${q.baseMoney.toLocaleString('zh-CN')} + 关系点 ${q.baseRep} 的 50%；已付费用不返还` : ''}">${q.restore ? '恢复' : '升级'} Lv.${q.to} · ¥${q.money.toLocaleString('zh-CN')} · 关系点 ${q.rep}</button>`
                : '<span class="fac-max">已满级</span>'}
              ${lv >= 1 ? `<button class="btn-ghost fac-down" data-lab-down="1" type="button" title="${labDownTip}">临时降级 Lv.${lv - 1} · 省 ¥${labSaved}/周</button>` : ''}
            </div>
            ${q && !canBuy ? `<div class="fac-short">${shortfallText(q.money, q.rep)}</div>` : ''}
            ${labHint ? `<div class="fac-cash${labHint.risk ? ' bad' : ''}">${labHint.risk ? '⚠ ' : ''}${cashHintText(labHint, nextLabMaint - curLabMaint, q.restore ? '恢复' : '升级')}</div>` : ''}
          </div>
        </div>`);
    }
    return `
      <div class="card">
        <div class="card-head">
          <span class="card-title">设施投资</span>
          <span class="card-note">每周维护合计 ¥${facilityMaintenance()} · 关系点 ${state.reputation}</span>
        </div>
        <div class="fac-list">${cards.join('')}</div>
      </div>`;
  }

  function renderRouteModal() {
    const s = uiState.routeSid ? state.students.find(x => x.id === uiState.routeSid) : null;
    if (!s) return '';
    const cur = routeOf(s);
    const locked = high3Locked(s);
    const open = routeWindowOpen();
    return `<div class="route-overlay">
      <div class="route-panel">
        <div class="route-head"><b>${esc(s.name)}</b><span>学习路线</span><button class="btn-ghost" data-route-close="1" type="button">关闭</button></div>
        <div class="route-opts">${ROUTES.map(r => `
          <button class="route-opt ${r.id === cur ? 'on' : ''}" data-route-set="${r.id}" type="button" ${open && !locked ? '' : 'disabled'}>
            <b>${r.name}</b>
          </button>`).join('')}</div>
        <div class="route-note">${locked ? '高三决赛后路线已锁定。' : '可在 7 月招生季或 1 月调整。'}</div>
      </div>
    </div>`;
  }


  /* ===== 学生档案弹窗 ===== */
  const CURVE_LABEL = { early: '早熟', normal: '标准', late: '晚成' };
  function renderProfileModal() {
    const s = uiState.profileSid ? state.students.find(x => x.id === uiState.profileSid) : null;
    if (!s) return '';
    const scout = s.scout || 0;
    const confirmed = scout >= SCOUT.obsConfirm;
    const cooldown = Math.max(0, SCOUT.assessCooldown - (state.week - (typeof s.assessWeek === 'number' ? s.assessWeek : -999)));
    const assessBlocked = (s.scout || 0) >= SCOUT.obsConfirm ? '已确认'
      : cooldown > 0 ? `冷却 ${cooldown} 周`
      : state.attention < SCOUT.assessAttention ? `需要 ${SCOUT.assessAttention} 注意力（当前 ${state.attention}）`
      : state.money < SCOUT.assessMoney ? `需要 ¥${SCOUT.assessMoney}`
      : '';

    const adv = advancedModules();
    const mods = MODULES.concat(adv);
    const modRows = mods.map(m => {
      const mm = measureDisplay(s, m);
      const tier = mm.tier;
      const pct = Math.round((mm.progress || 0) * 100);
      const prof = Math.round(profOf(s, m));
      const mem = memLevelOf((s.drillCount && s.drillCount[m]) || 0);
      const coarse = mm.state === 'none' && Array.isArray(mm.range) && mm.range.length > 1;
      const stateTxt = mm.tier === '?' ? '未测'
        : coarse ? `印象 ${mm.tier} 左右（±1 档）`
        : mm.state === 'rough' ? '粗估（单档）'
        : mm.state === 'approx' ? '大概 ±15%'
        : '精确 ±3%';
      const prog = (mm.state === 'approx' || mm.state === 'exact')
        ? `<span class="pf-prog"><i style="width:${pct}%;opacity:${mm.state === 'approx' ? 0.5 : 1}"></i></span>`
        : mm.state === 'rough'
          ? '<span class="pf-prog pf-prog-rough" title="粗估：只有档位，没有可靠进度"></span>'
          : '<span class="pf-prog pf-prog-q" title="印象：±1 档"></span>';
      return `<div class="pf-mod" data-tip="${esc(m)}：${mm.tier === '?' ? '未测' : mm.tier} · ${measureAgeText(mm)}">
        <span class="pf-mod-name" style="color:${modColorOf(m)}">${esc(m)}</span>
        <span class="pf-tier">${tier}</span>
        ${prog}
        <span class="pf-num">${prof}</span>
        <span class="pf-mem" data-tip="观测可信度：${stateTxt}（${mm.tier === '?' ? '还没测过' : '最近一次结果'}） · 记忆 Lv${mem}（累计练习越多越抗遗忘）">观测：${stateTxt} · 记忆 Lv${mem}</span>
      </div>`;
    }).join('');

    const potRows = mods.map(m => {
      if (m === EXPERIMENT.module) {
        return `<div class="pf-pot-row">
          <span>实验操作</span>
          <b>按实验途径</b>
          <em>外培 / 实验室</em>
        </div>`;
      }
      const set = ceilingSetOf(s, m);
      const words = aptWordOf(s, m);
      return `<div class="pf-pot-row">
        <span>${esc(m)}</span>
        <b>${set.join(' / ')}</b>
        <em>${words.join(' / ')}</em>
      </div>`;
    }).join('');

    const styles = unlockedStyles().map(st => {
      const v = Math.round(styleProfOf(s, st.id));
      return `<div class="pf-style"><span>${esc(st.name)}</span><i><b style="width:${v}%"></b></i><em>${v}</em></div>`;
    }).join('');

    const contests = (s.contestLog || []).slice().reverse().map(c =>
      `<div class="pf-contest"><span>${esc(c.name)}</span><b>${c.total} 分</b><em>${c.rank ? '第 ' + c.rank : ''}${c.award ? ' · ' + esc(c.award) : ''}</em></div>`
    ).join('') || '<div class="pf-empty">还没有比赛记录。</div>';

    const doneTrain = s.trainCount || {};
    const trainAvail = MODULES.filter(m => !((doneTrain[m] || 0) > 0));
    const training = !!(s.train && s.train.left > 0);
    const canTrain = !training && trainAvail.length > 0 && state.money >= TRAIN_PROGRAM.cost;
    const trainWhy = training ? `培养中：${s.train.mod} · 剩 ${s.train.left} 回合`
      : trainAvail.length === 0 ? '所有科目都已培养过'
      : state.money < TRAIN_PROGRAM.cost ? `还差 ¥${(TRAIN_PROGRAM.cost - state.money).toLocaleString('zh-CN')}`
      : '';
    const trainPick = uiState.trainPick === s.id
      ? `<div class="pf-train-pick">${trainAvail.map(m => `<button class="pf-btn" type="button" data-profile-train-mod="${m}">${m}</button>`).join('')}<button class="pf-btn ghost" type="button" data-profile-train-cancel="1">取消</button></div>`
      : '';

    const curveHint = scout >= 2
      ? `<div class="pf-hint">成长曲线：<b>${CURVE_LABEL[s.curve] || '标准'}</b>（推测）</div>`
      : `<div class="pf-hint">成长曲线：<span class="muted">观察不足，再评估几次</span></div>`;

    return `<div class="pf-overlay">
      <div class="pf-panel">
        <div class="pf-head">
          <div class="pf-name">${esc(s.name)}
            <span class="pf-grade">${gradeLabel(s)}</span>
            <span class="route-chip r-${routeOf(s)}">${(ROUTES.find(r => r.id === routeOf(s)) || ROUTES[1]).short}</span>
            <span class="pf-bond">${bondLabel(s.bond || 50)}</span>
            ${s.sick ? '<span class="pf-flag sick">病假</span>' : ''}${s.leave ? '<span class="pf-flag">请假</span>' : ''}
          </div>
          <div class="pf-sub">压力 <b>${Math.round(s.stress || 0)}</b> · 本周 ${s.weekActs || 0} 次 · 上限观测 <b>${scout}/${SCOUT.obsConfirm}</b>${confirmed ? '' : ' <span class="pf-q">?</span>'}</div>
          <button class="pf-close" type="button" data-profile-close="1">✕</button>
        </div>

        <div class="pf-cols">
          <div class="pf-col">
            <div class="pf-label">科目（等级 / 进度 / 熟练 / 观测 · 记忆）</div>
            <div class="pf-mods">${modRows}</div>
            <div class="pf-label">潜力${confirmed ? '' : ' <span class="pf-q">?</span>'}
              <button class="assess-btn" type="button" data-assess="${s.id}" ${assessDisabled(s) ? 'disabled' : ''} title="花 ${SCOUT.assessAttention} 点注意力看清他的上限与学习能力，不改变等级判断">潜力评估 −${SCOUT.assessAttention}⚡ −¥${SCOUT.assessMoney}</button>
            </div>
            <div class="pf-pots">${potRows}</div>
            ${assessBlocked ? `<div class="pf-why">${assessBlocked}</div>` : ''}
            ${curveHint}
          </div>
          <div class="pf-col">
            <div class="pf-label">风格熟练</div>
            <div class="pf-styles">${styles}</div>
            <div class="pf-label">天赋</div>
            <div class="pf-talents">${renderTalents(s)}</div>
            <div class="pf-label">比赛记录（${(s.contestLog || []).length} 场）</div>
            <div class="pf-contests">${contests}</div>
          </div>
        </div>

        ${trainPick}
        <div class="pf-actions">
          <button class="pf-btn" type="button" data-heart="${s.id}">谈心（1 体力）</button>
          <button class="pf-btn" type="button" data-profile-train="${s.id}" ${canTrain ? '' : 'disabled'}>重点培养 ¥${TRAIN_PROGRAM.cost.toLocaleString('zh-CN')}</button>
          <button class="pf-btn" type="button" data-route-open="${s.id}">改路线</button>
          <button class="pf-btn ghost" type="button" data-profile-close="1">关闭</button>
        </div>
        ${trainWhy ? `<div class="pf-why">${trainWhy}</div>` : ''}
      </div>
    </div>`;
  }

  function renderAchievementsModal() {
    if (!uiState.achOpen) return '';
    const p = achProfile();
    const cats = [];
    ACHIEVEMENTS.forEach(a => { if (!cats.includes(a.cat)) cats.push(a.cat); });
    const body = cats.map(cat => {
      const list = ACHIEVEMENTS.filter(a => a.cat === cat);
      const got = list.filter(a => p.unlocked[a.id]).length;
      return `<div class="ach-cat">
        <div class="ach-cat-head"><b>${cat}</b><span>${got}/${list.length}</span></div>
        <div class="ach-grid">${list.map(a => {
          const on = !!p.unlocked[a.id];
          return `<div class="ach ${a.tier} ${on ? 'on' : 'off'}">
            <b>${a.name}</b><small>${esc(a.desc)}</small>
          </div>`;
        }).join('')}</div>
      </div>`;
    }).join('');
    return `<div class="ach-overlay">
      <div class="ach-panel">
        <div class="ach-head">
          <span class="card-title">成就</span>
          <span class="ach-points">${p.points} 分 · ${achTitle(p.points)}</span>
          <button class="btn-ghost" data-ach-close="1" type="button">关闭</button>
        </div>
        <div class="ach-body">${body}</div>
      </div>
    </div>`;
  }

  function showAchievementToasts() {
    if (uiState.startScreen) return;
    if (typeof document === 'undefined' || !document.body || !document.createElement) return;
    const list = takeAchievementToasts();
    list.forEach((a, i) => {
      const el = document.createElement('div');
      el.className = 'ach-toast ' + a.tier;
      el.textContent = '成就解锁 · ' + a.name;
      document.body.appendChild(el);
      if (el.remove) setTimeout(() => el.remove(), 3200 + i * 400);
    });
  }

  const EVAL_LABEL = { excellent: '优秀', pass: '合格', warn: '警示', fail: '不合格' };
  const EVAL_QUOTE = {
    excellent: '局里很满意，明年招生我帮您多留几个好苗子。',
    pass: '过线了，不过别松劲，隔壁学校盯得紧。',
    warn: '这次有点悬，局里让我带句话：明年得拿出东西。',
    fail: '……局里的文件我放这儿了，您自己看吧。'
  };

  function renderEvalModal() {
    const e = state.evalPopup;
    if (!e) return '';
    const rows = e.checks.map(c => {
      if (c.exempt) {
        return `<div class="eval-row ok">
          <span>对 ${c.label}</span>
          <span class="eval-val"><b>豁免</b><small>${c.detail || '本学年不要求省一'}</small></span>
        </div>`;
      }
      const val = c.id === 'finance' ? `${c.value} 次` : `${c.value}`;
      const tgt = c.id === 'finance' ? `<= ${c.target} 次` : `${c.target}`;
      return `<div class="eval-row ${c.ok ? 'ok' : 'bad'}">
        <span>${c.ok ? '对' : '错'} ${c.label}</span>
        <span class="eval-val"><b>${val} / ${tgt}</b>${c.detail ? `<small>${c.detail}</small>` : ''}</span>
      </div>`;
    }).join('');
    return `<div class="eval-overlay">
      <div class="eval-panel">
        <div class="eval-kicker">教育局 · ${e.mode === 'upgrade' ? '办学评估（申报升级）' : '年度办学评估'} <button class="btn-ghost eval-help" type="button" data-help-section="eval">说明</button></div>
        <div class="eval-title">${e.mode === 'upgrade' ? `${e.fromName || e.rating} → ${e.nextName || e.rating} · 申报评估` : `第 ${e.season} 学年 · ${EVAL_LABEL[e.result]}`}</div>
        <div class="eval-checks">${rows}</div>
        <div class="eval-trust">评级 <b>${e.rating}</b>${e.mode === 'upgrade' ? ` · 实力 ${e.strength}/${e.strengthNeed}` : ''}</div>
        <div class="eval-gain">${e.mode === 'upgrade' ? (e.result === 'excellent' ? `评级提升：${e.fromName || ''} → ${e.nextName || e.rating}` : `维持 ${e.fromName || e.rating}（下次可再申请）`) : `${e.reward ? `奖金 ¥${e.reward.toLocaleString('zh-CN')} · ` : ''}${e.grant ? `评级拨款 ¥${e.grant.toLocaleString('zh-CN')}` : ''}${!e.reward && !e.grant ? '本次没有拨款' : ''}`}</div>
        <div class="eval-quote">“${EVAL_QUOTE[e.result]}”</div>
        <button class="btn-primary eval-continue" data-eval-close="1" type="button">知道了</button>
      </div>
    </div>`;
  }

  function renderEnding() {
    if (!state.ended) return '';
    return `<div class="ending-overlay">
      <div class="ending-panel">
        <div class="ending-kicker">教育局通知</div>
        <div class="ending-title">学校被撤并</div>
        <div class="ending-text">${esc(state.ended.reason)}</div>
        <div class="ending-stats">执掌 ${state.ended.season} 学年 · 名声 ${state.fame} · 校友 ${(state.alumni || []).length} 人</div>
        <div class="ending-tip">下次留意顶部「本学年赤字 X/8 周」：首次满 8 周会先黄牌整改，整改期内再满 8 周才撤并；升级前先看卡片上的「升级后周结余/可撑周数」，现金见底时可到行政楼「临时降级」设施或实验室（只减维护费，恢复需再付升级费），或解雇教练止损。</div>
        <button class="btn-primary ending-restart" data-restart="1" type="button">重新开始</button>
      </div>
    </div>`;
  }


  function renderUpgradeCard() {
    const req = upgradeRequirements ? upgradeRequirements() : null;
    if (!req) return '';
    if (req.max) {
      return `<div class="card upgrade-card"><div class="card-head"><span class="card-title">办学评估 · 申报升级</span><span class="card-note">已是最高评级</span></div>
        <div class="upg-row">当前评级：<b>${eduRating().name}</b> · 没有更高评级可申报</div></div>`;
    }
    const left = Math.max(0, Math.round(req.strengthNeed - playerStrengthOf()));
    const cd = Math.max(0, (state.upgradeCd || 0) - state.week);
    const t = req.target || {};
    const cond = schoolCondition();
    const ye = state.yearEval || { deficits: 0 };
    const prog = req.progress != null ? req.progress : Math.max(0, state.ratingProvFirst || 0);
    const provNeed = t.provFirst || 0;
    const condNeed = t.condition || 0;
    const provOk = prog >= provNeed;
    const condOk = cond.total >= condNeed;
    const financeOk = (ye.deficits || 0) === 0;
    const can = left <= 0 && cd <= 0 && !state.ended && provOk && condOk && financeOk;
    return `<div class="card upgrade-card">
      <div class="card-head"><span class="card-title">办学评估 · 申报升级</span><span class="card-note">${req.cur ? req.cur.name : eduRating().name} → ${req.rating.name}</span></div>
      <div class="upg-body">
        <div class="upg-row">实力：<b>${Math.round(playerStrengthOf())}</b> / 需要 <b>${req.strengthNeed}</b>${left > 0 ? `（还差 ${left}）` : ' ✓'}</div>
        <div class="upg-checks">
          <div class="upg-check ${provOk ? 'ok' : 'bad'}">
            <span>省一 · 当前评级期间累计</span><b>${prog} / ${provNeed}${provOk ? ' ✓' : ''}</b>
            <em>${provOk ? '已达标' : `还差 ${provNeed - prog} 个`}${provNeed > 0 ? ' · 升级成功后重新累计下一级' : ''}</em>
          </div>
          <div class="upg-check ${condOk ? 'ok' : 'bad'}">
            <span>办学条件</span><b>${cond.total} / ${condNeed}${condOk ? ' ✓' : ''}</b>
            <em>${condOk ? '已达标' : `还差 ${condNeed - cond.total}`} · 设施 ${cond.facilities} · 教练 ${cond.coaches} · 建制 ${cond.schoolClass}</em>
          </div>
          <div class="upg-check ${financeOk ? 'ok' : 'bad'}">
            <span>财务 · 本学年赤字</span><b>${ye.deficits || 0} / 0 周${financeOk ? ' ✓' : ''}</b>
            <em>${financeOk ? '本学年无赤字' : '本学年已有赤字，下学年清零后再申请'} · 满 8 周先黄牌，整改期内再满 8 周撤并</em>
          </div>
        </div>
        ${cd > 0 ? `<div class="upg-row bad">冷却中：还需 ${cd} 周</div>` : ''}
        <button class="btn-primary upg-btn" type="button" data-upgrade-apply="1" ${can ? '' : 'disabled'}>申请评估</button>
        <div class="upg-note">条件按「当前评级 → 下一评级」固定，不随学年变化；通过后评级 +1、省一进度清零，按下一级重新累计。失败冷却 12 周，省一进度保留。${!can && cd <= 0 && left <= 0 ? ' 检查项还有未达标项，达标后才能申请。' : ''}</div>
      </div>
    </div>`;
  }

  /* ====================== 校本教辅 UI（v9.39） ====================== */
  function textbookDraftOpen(mode, bookId) {
    const b = bookId ? (state.textbooks || []).find(x => x.id === bookId) : null;
    const mod = b ? b.module : MODULES[0];
    const style = b ? (b.style || null) : (unlockedStyles()[0] ? unlockedStyles()[0].id : 'est');
    const diff = b ? (b.difficulty || 'first') : 'first';
    const eligible = state.students.filter(x => textbookAuthorEligible(x, mod, diff));
    const leads = textbookLeadOptions();
    uiState.textbookDraft = {
      mode: mode === 'revise' ? 'revise' : 'new', bookId: b ? b.id : null,
      module: mod, style: mod === EXPERIMENT.module ? null : style, difficulty: diff,
      leadId: leads[0] || '', studentIds: eligible.length ? [eligible[0].id] : []
    };
    uiState.textbookCreateOpen = true;
    render();
  }
  function renderTextbookDraft() {
    const d = uiState.textbookDraft;
    if (!d) return '';
    const revise = d.mode === 'revise';
    const mods = MODULES.concat(experimentUnlocked() ? [EXPERIMENT.module] : []);
    const styles = unlockedStyles();
    const leads = textbookLeadOptions();
    const isExp = d.module === EXPERIMENT.module;
    const diff = d.difficulty || 'first';
    const def = textbookDifficultyDef(diff);
    const eligible = state.students.filter(s => textbookAuthorEligible(s, d.module, diff));
    const modOpts = (revise ? [d.module] : mods).map(m => `<option value="${esc(m)}" ${m === d.module ? 'selected' : ''}>${esc(m)}</option>`).join('');
    const styleOpts = styles.map(x => `<option value="${esc(x.id)}" ${x.id === d.style ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
    const leadOpts = leads.map(id => `<option value="${esc(id)}" ${id === d.leadId ? 'selected' : ''}>${esc(textbookLeadName(id))}</option>`).join('');
    const diffOpts = Object.values(TEXTBOOK_DIFF).map(x => `<option value="${x.id}" ${x.id === diff ? 'selected' : ''}>${esc(x.name)}（适合 ${x.minTiers.join('/')}，目标 ${x.targetTier}，作者 ${x.authors.tier}+${Math.round(x.authors.progress*100)}% / 熟练${x.authors.prof}）</option>`).join('');
    const authorRows = eligible.length ? eligible.map(s => {
      const on = (d.studentIds || []).includes(s.id);
      return `<button class="btn-ghost" type="button" data-tb-author="${s.id}" aria-pressed="${on}">${on ? '✓ ' : ''}${esc(s.name)}（${esc(gradeLabel(s))}，${d.module} ${TIERS[tierIndex(s.xp[d.module] || 0)]}，熟练 ${Math.round((s.prof || {})[d.module] || 0)}）</button>`;
    }).join(' ') : `<span class="warn">没有达到【${esc(def.name)}】助编门槛的学生（需该科 A 档进度与熟练达标）</span>`;
    const cost = revise ? TEXTBOOK.reviseCost : TEXTBOOK.createCost;
    const weeks = revise ? TEXTBOOK.reviseWeeks : TEXTBOOK.createWeeks;
    return `<div class="card" style="margin-bottom:10px">
      <div class="card-head"><span class="card-title">${revise ? '修订教辅（难度不可变）' : '编研新教辅'}</span><span class="card-note">${weeks} 周 · ¥${cost.toLocaleString('zh-CN')} · 同时只可进行 1 个项目</span></div>
      <div class="field"><div class="field-label">学科</div>${revise ? `<b>${esc(d.module)}</b>` : `<select data-tb-field="module">${modOpts}</select>`}</div>
      <div class="field"><div class="field-label">教辅难度（编写时固定，修订不能改）</div>${revise ? `<b>${esc(def.name)}</b>` : `<select data-tb-field="difficulty">${diffOpts}</select>`}</div>
      ${isExp ? '<div class="note">实验教辅不需要风格；在实验课中配发日常教材可生效。</div>' : `<div class="field"><div class="field-label">配套风格</div><select data-tb-field="style">${styleOpts}</select></div>`}
      <div class="field"><div class="field-label">主编（需主教练 Lv4+教学Lv3，或空闲 Lv3 外校教练）</div><select data-tb-field="lead">${leadOpts || '<option value="">没有合格主编</option>'}</select></div>
      <div class="field"><div class="field-label">学生助编（1~2 人，${esc(def.name)}门槛：${esc(def.authors.tier)}档进度≥${Math.round(def.authors.progress*100)}%且熟练≥${def.authors.prof}）</div>${authorRows}</div>
      <div class="note">已选学生：${(d.studentIds || []).map(id => esc((findStudent(id) || {}).name || id)).join('、') || '—'} · 无灵感质量上限 ${TEXTBOOK.noInspirationCap}，灵感可大幅提高质量。成书时作者直接获得成书提升。</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn-primary" type="button" data-tb-submit="1" ${(!d.leadId || !(d.studentIds || []).length) ? 'disabled' : ''}>${revise ? '开始修订' : '开始编研'}</button><button class="btn-ghost" type="button" data-tb-close="1">取消</button></div>
    </div>`;
  }
  function renderTextbookAssignments(books) {
    if (!books.length) return '';
    const mods = [...new Set(books.map(b => b.module))];
    const rows = mods.map(m => {
      const bl = books.filter(b => b.module === m && !b.retired);
      const gs = state.groups.map(g => {
        const cur = ((state.textbookAssign || {})[g.id] || {})[m] || '';
        const opts = ['<option value="">不配发</option>'].concat(bl.map(b => `<option value="${b.id}" ${cur === b.id ? 'selected' : ''}>${esc(b.title)}（${esc(textbookDifficultyDef(b.difficulty || 'first').name)}·质量${b.quality}）</option>`)).join('');
        return `<label>${esc(g.name)} <select data-tb-assign-module="${esc(m)}" data-tb-assign-group="${g.id}">${opts}</select></label>`;
      }).join(' ');
      return `<div style="margin:4px 0"><b>${esc(m)}</b>：${gs}</div>`;
    }).join('');
    return `<div class="card" style="margin-bottom:10px"><div class="card-head"><span class="card-title">日常教材配发</span><span class="card-note">每组每科 1 本 · 只作用知识课/复习/实验课；配发即对所有在读学生生效（不再要求已有基础）</span></div>${rows}</div>`;
  }
  function renderTextbookBookCard(b) {
    const def = textbookDifficultyDef(b.difficulty || 'first');
    const names = (b.authorNames || []).length ? b.authorNames : (b.authors || []).map(id => (findStudent(id) || {}).name || '往届学生');
    const groups = state.groups.map(g => {
      const cur = ((state.textbookAssign || {})[g.id] || {})[b.module] || '';
      return `${esc(g.name)}${cur === b.id ? '（日常教材）' : ''}`;
    }).join('、');
    const fuseBtn = (state.textbookProject && state.pendingIdea && (state.textbookProject.ideas || []).length < TEXTBOOK.maxInspiration)
      ? `<button class="btn-primary" type="button" data-tb-fuse-idea="1">把当前灵感融入教辅</button>` : '';
    return `<div class="card" style="margin-bottom:10px">
      <div class="card-head"><span class="card-title">《${esc(b.title)}》</span><span class="card-note">${b.retired ? '已退役' : `质量 ${b.quality}/100 · ${b.edition >= 3 || b.quality >= TEXTBOOK.classicQuality ? '经典版' : b.edition >= 2 ? '修订版' : '初版'} · 传承 ${b.heritage || 0}`}</span></div>
      <div style="font-size:12px;line-height:1.8;color:var(--muted,#666)">
        学科：<b>${esc(b.module)}${b.style ? ` · ${esc((STYLE_DEFS.find(x => x.id === b.style) || {}).name || b.style)}` : ''}</b> · 难度：<b>${esc(def.name)}</b>（适合 ${def.minTiers.join('/')}；质变目标 ${def.targetTier}${def.id === 'advanced' ? '；经典高难可到S+' : ''}） · 主编：${esc(b.leadName || textbookLeadName(b.leadId))} · 助编：${esc(names.join('、'))}<br>
        适用学生：本组需在难度区间内才享受日常加成；日常每名学生每周最多1次随机感悟，普通研习可更快积累。<br>
        质量反馈：+${b.feedbackBonus || 0}/${TEXTBOOK.feedbackMax}（A/S 使用者 ${b.feedbackTotal || 0} 人，已计入质量） · 已用：日常 ${b.dailyUses || 0} · 普通研习 ${b.ordinaryUses || 0} · 已质变 ${b.leaps || 0} 人次 · 日常配发：${groups || '—'}<br>
        灵感融合：+${b.inspirationBonus || 0} 质量
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
        ${state.textbookProject ? '<button class="btn-ghost" type="button" disabled>编研项目进行中</button>' : `<button class="btn-ghost" type="button" data-tb-revise="${b.id}">修订</button>`}
        <button class="btn-ghost" type="button" data-tb-study-open="${b.id}">安排本周普通研习</button>
        ${fuseBtn}
      </div>
    </div>`;
  }
  function renderIdeaLibrary(proj) {
    const entries = state.ideaLibrary || [];
    if (!entries.length) return `<div class="note" style="margin-bottom:8px">灵感库为空：创意讨论成功后会沉淀「风格×模块」的成熟灵感；编研时每次使用消耗 1 次，同组合再次讨论成功会提升强度与次数。</div>`;
    const cards = entries.map(e => {
      const match = proj ? ideaLibraryMatch(e, proj.module, proj.style) : null;
      const used = !!(proj && (proj.libraryIds || []).includes(e.id));
      const can = !!(proj && match && (e.uses || 0) > 0 && !used && (proj.ideas || []).length < TEXTBOOK.maxInspiration);
      const bonus = match ? ideaLibraryBonus(e, match) : null;
      const stName = (STYLE_DEFS.find(x => x.id === e.style) || {}).name || e.style;
      return `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:5px 0;border-bottom:1px solid rgba(127,127,127,.15)">
        <b>「${esc(stName)} × ${esc(e.module)}」</b><span class="note">强度 ${e.potency || 1}/3 · 剩余 ${e.uses || 0} 次${bonus ? ` · 用于本项目 +${bonus}` : ''}${used ? ' · 已用于本项目' : ''}</span>
        <button class="btn-ghost" type="button" data-tb-use-library="${e.id}" ${can ? '' : 'disabled'}>${can ? '使用成熟灵感' : (used ? '已使用' : !proj ? '需进行中的项目' : !match ? '学科/风格不匹配' : (e.uses||0) <= 0 ? '无可用次数' : '灵感槽已满')}</button>
      </div>`;
    }).join('');
    return `<div class="card" style="margin-bottom:10px"><div class="card-head"><span class="card-title">灵感库</span><span class="card-note">成功讨论自动入库；每个教辅项目最多 2 个灵感（待处理或成熟）</span></div>${cards}</div>`;
  }
  function renderTextbookSection() {
    const unlocked = textbookUnlocked();
    const items = unlocked ? '' : `<div class="note">尚未达到编研条件：需要 学校评级省示范（当前 ${state.schoolRating}） · 名声 ≥ ${TEXTBOOK.unlockFame}（当前 ${Math.round(state.fame || 0)}） · 至少 2 名 Lv3 外校教练（当前 ${(state.coachList || []).filter(c => !c.training && c.level >= 3).length} 名）</div>`;
    const proj = state.textbookProject;
    const projHtml = proj ? `<div class="card" style="margin-bottom:10px;border-color:#6ea8ff">
      <div class="card-head"><span class="card-title">编研项目进行中 · ${proj.mode === 'revise' ? '修订' : '编研'}</span><span class="card-note">${esc(proj.module)}${proj.style ? ' · ' + esc((STYLE_DEFS.find(x => x.id === proj.style) || {}).name || proj.style) : ''} · ${esc(textbookDifficultyDef(proj.difficulty || (state.textbookProject && state.textbookProject.difficulty) || 'first').name)} · 还需 ${proj.weeksLeft} 周</span></div>
      <div class="note">主编 ${esc(textbookLeadName(proj.leadId))} · 学生助编 ${(proj.studentIds || []).map(id => esc((findStudent(id) || {}).name || id)).join('、')} · 灵感 ${(proj.ideas || []).length}/${TEXTBOOK.maxInspiration}（当前质量 +${proj.inspirationBonus || 0}，已有灵感 +${proj.priorInspiration || 0}）</div>
      ${state.pendingIdea ? `<div class="note">待处理灵感：${esc(state.pendingIdea.name)}「${esc(state.pendingIdea.styleName)} × ${esc(state.pendingIdea.module)}」${(proj.ideas || []).length < TEXTBOOK.maxInspiration ? '' : '（本项目灵感槽已满）'}</div>` : ''}
    </div>` : '';
    const books = (state.textbooks || []).filter(b => !b.retired);
    let studyHtml = '';
    if (uiState.textbookStudyOpen && uiState.textbookStudyBook) {
      const b = books.find(x => x.id === uiState.textbookStudyBook);
      if (b) {
        const def = textbookDifficultyDef(b.difficulty || 'first');
        const g = currentGroup();
        const cand = state.students.filter(s => s.groupId === g.id && !s.sick && !s.leave);
        const rows = cand.map(s => {
          const inf = textbookStudyInfo(s.id, b.id);
          const status = inf ? `阶段：${esc(inf.stage)}${inf.leapt ? ' · 已质变' : ''}${inf.author ? ' · 作者' : ''}` : '';
          return `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0"><b>${esc(s.name)}</b><span class="note">${status}</span>
            <button class="btn-ghost" type="button" data-tb-study="${b.id}" data-tb-sid="${s.id}" ${inf && inf.canStudy ? '' : 'disabled'}>普通研习（本周 / 1体力）</button>
          </div>`;
        }).join('') || '<div class="note">当前组没有可研习的健康学生。</div>';
        studyHtml = `<div class="card" style="margin-bottom:10px"><div class="card-head"><span class="card-title">安排本周普通研习 · 《${esc(b.title)}》</span><button class="help-x" type="button" data-tb-study-close="1">×</button></div><div class="note">${esc(currentGroup().name)} · 难度 ${esc(def.name)}：仅适合 ${def.minTiers.join('/')} 当前等级的学生；每名学生每周一次，1点组体力。普通研习获得知识/熟练/风格，并额外累积感悟（被动日常也会随机积累，但更慢）。感悟达标的那一周自动质变，无需再点突破/竞赛级研习。</div>${rows}</div>`;
      }
    }
    return `${items}
      ${projHtml}
      ${renderIdeaLibrary(proj)}
      ${studyHtml}
      <div style="margin-bottom:8px;display:flex;gap:8px;flex-wrap:wrap">
        ${unlocked && !proj ? '<button class="btn-primary" type="button" data-tb-open-new="1">＋ 编研新教辅</button>' : ''}
        ${!unlocked ? '' : `<span class="note">当前主编候选 ${textbookLeadOptions().length} 人；无灵感质量上限 ${TEXTBOOK.noInspirationCap}，灵感最多 ${TEXTBOOK.maxInspiration} 个</span>`}
      </div>
      ${uiState.textbookCreateOpen && uiState.textbookDraft ? renderTextbookDraft() : ''}
      ${renderTextbookAssignments(books)}
      ${books.length ? books.map(renderTextbookBookCard).join('') : '<div class="note">还没有校本教辅。编研需要学生助编满足所选难度对应的 A 档进度与熟练门槛。</div>'}
    `;
  }

  /* ============================== v12 自命题：命题室 ============================== */

  function selfDraftAuthor() {
    const coaches = selfCoaches();
    if (!coaches.length) return null;
    let c = coaches.find(x => x.id === uiState.selfAuthorId) || null;
    if (!c) { c = coaches[0]; uiState.selfAuthorId = c.id; }
    ensureSelfCoachSetting(c);
    const need = SELF_EXAM.diffLevel[uiState.selfDifficulty] || 1;
    if (c.setting.level < need) {
      uiState.selfDifficulty = c.setting.level >= 3 ? 'final' : (c.setting.level >= 2 ? 'semi' : 'prelim');
    }
    return c;
  }
  function selfRoleLabel(level) { return selfSettingTitle(level); }
  function selfSectionVisible() {
    return selfExamUnlocked() || ((state.authoredPapers || []).length > 0) || !!state.examPaperProject;
  }
  function selfExamActionVisible() {
    return selfExamUnlocked() || ((state.authoredPapers || []).length > 0);
  }
  function renderSelfExamSection() {
    const usable = selfExamUnlocked();
    const coaches = selfCoaches();
    const author = selfDraftAuthor();
    const projRaw = state.examPaperProject;
    const proj = projRaw ? selfPaperProjectInfo(projRaw) : null;
    const papers = (state.authoredPapers || []).slice().reverse();
    const supportTxt = `主教练 ×${selfHeadCoachMul().toFixed(2)} · 学校 ×${selfSchoolMul().toFixed(2)}（合计 ×${selfSupportMul().toFixed(2)}）`;
    const curDiff = DIFFS[uiState.selfDifficulty] || DIFFS.prelim;
    const range = author ? selfCoachQualityRange(author, curDiff.id) : null;
    const practiceNote = !usable
      ? '<div class="note">当前未满足“出卷”条件：需要签约机构 + 至少1名外校教练。已有自命题卷仍可在行动面板使用，但不再获得新的命题经验。</div>'
      : `<div class="note">主教练和学校只提供<b>倍率</b>加成：${esc(supportTxt)}。新手（命题经验 &lt; ${SELF_EXAM.noviceXp}）质量封顶 ${SELF_EXAM.noviceCap}，外购卷基准 ${SELF_EXAM.externalQuality}。</div>`;
    const coachCards = coaches.length ? coaches.map(c => {
      ensureSelfCoachSetting(c);
      const st = c.setting;
      const isAuthor = author && author.id === c.id;
      const r = selfCoachQualityRange(c, curDiff.id);
      const next = selfSettingNextXp(st.level);
      const lo = SELF_EXAM.thresholds[st.level - 1] || 0;
      const pct = next ? Math.max(0, Math.min(100, Math.round((st.xp - lo) / Math.max(1, next - lo) * 100))) : 100;
      const novice = st.xp < SELF_EXAM.noviceXp;
      return `<div class="self-coach${isAuthor ? ' sel' : ''}">
        <div class="self-coach-head">
          <b>${esc(c.name)}</b>
          <span class="self-badge">教练 Lv.${c.level}</span>
          <span class="self-badge">命题 Lv.${st.level} · ${esc(selfSettingTitle(st.level))}</span>
          ${novice ? `<span class="self-badge novice">新手期 ≤${SELF_EXAM.noviceCap}</span>` : ''}
          ${isAuthor ? '<span class="self-badge pickbadge">出卷作者</span>' : ''}
        </div>
        <div class="self-bar"><i style="width:${pct}%"></i></div>
        <div class="note">命题经验 <b>${st.xp}</b>${next ? ` / ${next}（距下一级 ${next - st.xp}）` : '（已满级）'} · 已出卷 ${st.papers} · 被考 ${st.uses} 人次</div>
        <div class="note">当前难度「${esc(curDiff.name)}」预计质量 <b>${r.lo}~${r.hi}</b> · 教练升级倍率 ×${selfPromoMul(c).toFixed(2)} · 成长倍率 ×${selfCoachGrowthMul(c).toFixed(2)}</div>
        <div class="self-coach-foot">
          <button class="pick${isAuthor ? ' on' : ''}" type="button" data-self-author="${esc(c.id)}" ${proj ? 'disabled' : ''}>${isAuthor ? '已选为作者' : '选择他出题'}</button>
          ${st.level < 3 && !c.training ? '<span class="note">教练升级后，新卷才吃新倍率；旧卷不变</span>' : ''}
        </div>
      </div>`;
    }).join('') : '<div class="note">当前没有外校教练；先去行政楼「合作」签约机构/「师资」招募外校教练。</div>';
    let projectHtml = '';
    if (proj) {
      const pa = proj.coach;
      const remained = Math.max(0, proj.leftWeeks || 0);
      projectHtml = `<div class="card self-project">
        <div class="card-head"><span class="card-title">命题项目进行中</span><span class="card-note">还需 ${remained} 回合</span></div>
        <div>作者：<b>${esc(proj.authorName || (pa && pa.name) || '外校教练')}</b> · ${esc(selfPaperScopeText(proj.scope, proj.module))} · ${esc((DIFFS[proj.difficulty] || DIFFS.prelim).name)}卷</div>
        ${proj.paused ? `<div class="msg bad">${esc(proj.pauseReason || '项目暂停：需恢复机构/外校教练条件')}</div>` : `<div class="note">项目免费进行中，每回合结算推进；完成前不能开新项目。</div>`}
        <div class="self-bar"><i style="width:${Math.round((SELF_EXAM.weeks - remained) / SELF_EXAM.weeks * 100)}%"></i></div>
      </div>`;
    }
    let newHtml = '';
    if (!proj && usable && author) {
      const maxLv = author.setting.level;
      const diffChips = DIFF_ORDER.map(id => {
        const need = SELF_EXAM.diffLevel[id] || 1;
        const ok = maxLv >= need;
        return `<button class="pick" type="button" data-self-diff="${id}" aria-pressed="${curDiff.id === id}"${ok ? '' : ' disabled'} title="${ok ? '' : `需要命题 Lv.${need}`}">${DIFFS[id].name}${need > 1 ? ` · 需Lv.${need}` : ''}</button>`;
      }).join('');
      const moduleChips = MODULES.map(m => `<button class="pick" type="button" data-self-module="${esc(m)}" aria-pressed="${uiState.selfModule === m}">${esc(m)}</button>`).join('');
      const styleChips = `<button class="pick" type="button" data-self-style="balanced" aria-pressed="${uiState.selfStyleFocus === 'balanced'}">均衡</button>` +
        unlockedStyles().map(st => `<button class="pick" type="button" data-self-style="${esc(st.id)}" aria-pressed="${uiState.selfStyleFocus === st.id}">${esc(st.name)}</button>`).join('');
      newHtml = `<div class="card self-new">
        <div class="card-head"><span class="card-title">新建自命题卷</span><span class="card-note">免费 · ${SELF_EXAM.weeks} 回合 · 同时只能做一个项目</span></div>
        <div class="note" style="margin-bottom:6px">作者：<b>${esc(author.name)}</b>（在上方教练卡中选择；新手也会先出弱于外购卷的卷子）</div>
        <div class="field">
          <div class="field-label"><span>范围</span><span>${uiState.selfScope === 'full' ? '综合卷覆盖五科' : '单科卷集中一科'}</span></div>
          <div class="picks">
            <button class="pick" type="button" data-self-scope="full" aria-pressed="${uiState.selfScope === 'full'}">综合卷</button>
            <button class="pick" type="button" data-self-scope="module" aria-pressed="${uiState.selfScope === 'module'}">单科卷</button>
          </div>
        </div>
        ${uiState.selfScope === 'module' ? `<div class="field"><div class="field-label"><span>学科</span></div><div class="picks">${moduleChips}</div></div>` : ''}
        <div class="field">
          <div class="field-label"><span>命题难度</span><span>命题等级越高，可出更难/上限更高的卷</span></div>
          <div class="picks">${diffChips}</div>
        </div>
        <div class="field">
          <div class="field-label"><span>风格</span><span>指定风格时理论题集中练该风格</span></div>
          <div class="picks">${styleChips}</div>
        </div>
        <div class="self-new-meta">
          <div>预计质量：<b>${range ? `${range.lo}~${range.hi}` : '—'}</b> <span class="muted">（按当前能力估算，随机 ±${SELF_EXAM.rawRandom}；新手期封顶 ${SELF_EXAM.noviceCap}）</span></div>
          <div>质量倍率：约 ×${selfQualityMul(Math.round((range ? range.lo + range.hi : 60) / 2)).toFixed(2)} · 外购基准 ${SELF_EXAM.externalQuality} = ×1.00</div>
          <div>主教练/学校倍率：${esc(supportTxt)}</div>
          <div class="note">出卷本身不给命题经验；只有学生实际考他出的卷子，作者才会成长。</div>
        </div>
        <button class="btn-primary" type="button" data-self-start="1">开始命题（${SELF_EXAM.weeks}回合 · ¥0）</button>
      </div>`;
    } else if (!proj && usable && !author) {
      newHtml = '<div class="note">需要至少 1 名外校教练才能开始命题。</div>';
    }
    const paperRows = papers.length ? papers.map(p => {
      const q = p.quality || 0;
      const qcls = q >= 65 ? 'good' : (q >= 60 ? 'ok' : 'low');
      const u = selfUseFactor(p.uses);
      const mul = selfQualityMul(q) * u;
      const useTxt = p.uses ? `已用 ${p.uses} 次 · 本次倍率 ×${mul.toFixed(2)}` : `未使用 · 首次倍率 ×${mul.toFixed(2)}`;
      return `<div class="self-paper">
        <div class="self-paper-main">
          <div class="self-paper-title"><b>${esc(p.title || '自命题卷')}</b>
            <span class="self-badge">${esc((DIFFS[p.difficulty] || DIFFS.prelim).name)}</span>
            <span class="self-badge">${esc(selfPaperScopeText(p.scope, p.module))}</span>
            ${p.styleFocus && p.styleFocus !== 'balanced' ? `<span class="self-badge">${esc((STYLE_DEFS.find(x => x.id === p.styleFocus) || {}).name || p.styleFocus)}</span>` : ''}
          </div>
          <div class="note">作者 ${esc(p.authorName || '—')} · 命题 Lv.${p.levelAtCreate || 1} · 教练 Lv.${p.coachLevelAtCreate || 1} · ${esc(p.createdWeekLabel || '')}</div>
          <div class="note">质量 <b class="self-q ${qcls}">${q}</b>/100 <span class="muted">（${q < SELF_EXAM.externalQuality ? '低于外购基准60' : q === SELF_EXAM.externalQuality ? '等于外购基准60' : '高于外购基准60'}）</span> · ${useTxt}</div>
        </div>
        <div class="self-paper-actions">
          <button class="btn-ghost" type="button" data-self-arrange="${esc(p.id)}">安排考试</button>
        </div>
      </div>`;
    }).join('') : '<div class="note">还没有自命题卷。满足准入后，选择一名外校教练，出你的第一份自命题卷。</div>';
    return `<div class="self-section">
      <div class="card">
        <div class="card-head">
          <span class="card-title">命题室</span>
          <span class="card-note">${usable ? `已解锁 · 外校教练 ${coaches.length} 人` : '出卷未解锁 / 旧卷可用'}</span>
        </div>
        ${practiceNote}
        <div class="self-subhead">外校教练的命题能力</div>
        <div class="self-coach-grid">${coachCards}</div>
      </div>
      ${projectHtml}
      ${newHtml}
      <div class="card self-library">
        <div class="card-head"><span class="card-title">试卷库</span><span class="card-note">${papers.length} 份 · 旧卷不会因教练升级自动变强</span></div>
        ${paperRows}
        <div class="note">命题经验只来自学生实际做卷：参赛学生越多、作者教练等级越高，成长越快；同一张卷反复使用，经验与考试收益都会逐次衰减（×1.00/0.75/0.55/0.45/0.35）。</div>
      </div>
    </div>`;
  }
  function renderAdmin() {
    const allowed = ['source', 'staff', 'facility', 'partner', 'textbook'].concat(selfSectionVisible() ? ['exam'] : []);
    const adminTab = allowed.includes(uiState.adminTab) ? uiState.adminTab : 'source';
    const tabs = [
      ['source', '招生'],
      ['staff', '师资'],
      ['facility', '设施'],
      ['partner', '合作'],
      ['textbook', '校本教辅']
    ].concat(selfSectionVisible() ? [['exam', '命题室']] : []).map(([id, label]) => `<button class="subtab ${adminTab === id ? 'on' : ''}" data-admin-tab="${id}" type="button">${label}</button>`).join('');
    const upgradeCard = renderUpgradeCard();
    let body = '';
    if (adminTab === 'source') {
      body = `<div class="grid single"><div class="col">${renderSourceCard()}</div></div>`;
    } else if (adminTab === 'staff') {
      body = `${renderCoachProfileCard()}
        <div class="grid admin2">
          <div class="col">${renderMethodCard()}${renderCoachCard()}</div>
          <div class="col">${renderTrainingCard()}</div>
        </div>`;
    } else if (adminTab === 'facility') {
      const cond = schoolCondition();
      const uReq = upgradeRequirements ? upgradeRequirements() : null;
      const condGoalTxt = uReq ? (uReq.max ? '已最高评级' : `目标 ${uReq.target.condition}（升${uReq.rating.name}）`) : '';
      body = `<div class="cond-line">办学条件 <b>${cond.total}</b> / ${condGoalTxt} <span>设施 ${cond.facilities} · 教练 ${cond.coaches} · 建制 ${cond.schoolClass}</span></div>${renderSchoolClassCard()}${renderFacilityCards()}`;
    } else if (adminTab === 'partner') {
      body = `<div class="grid single"><div class="col">${renderContractCard()}</div></div>`;
    } else if (adminTab === 'exam') {
      body = `<div class="grid single"><div class="col">${renderSelfExamSection()}</div></div>`;
    } else {
      body = `<div class="grid single"><div class="col">${renderTextbookSection()}</div></div>`;
    }
    return `
      <div class="stats">${renderStats()}</div>
      <div class="msg ${uiMsg.tone}" aria-live="polite">${uiMsg.text}</div>
      ${upgradeCard}
      <div class="subtabs">${tabs}</div>
      ${body}`;
  }

  function upgradeFacility(id) {
    const f = FACILITIES[id];
    const lv = state.facilities[id] || 0;
    const q = facilityUpgradeQuote(id);
    if (q && typeof confirm === 'function') {
      const mt = maintenanceOf(id, lv), nm = maintenanceOf(id, q.to);
      const h = cashHint(nm - mt, q.money);
      if (h.risk) {
        const verb = q.restore ? '恢复' : '升级';
        const yes = confirm(`${verb}后每周预计缺口 ¥${h.gap}，现金约 ${h.runway} 周后见底（一学年赤字 8 周会先黄牌、整改期再犯才撤并）；${verb}后仍可「临时降级」止损。确定${verb}？`);
        if (!yes) return;
      }
    }
    const r = upgradeFacilityLevel(id);
    setMsg(r.ok ? '' : r.msg, r.ok ? '' : 'bad');
    render();
  }
  function downgradeFacility(id) {
    const f = FACILITIES[id];
    const lv = state.facilities[id] || 0;
    if (!f || lv < 1) return;
    const saved = maintenanceOf(id, lv) - maintenanceOf(id, lv - 1);
    const rq = facilityRestoreQuote(id, lv);
    const yes = typeof confirm === 'function'
      ? confirm(`临时降级 ${f.name} Lv.${lv} → Lv.${lv - 1}：\n· 维护费 -¥${saved}/周；效果/上限按 Lv.${lv - 1} 生效\n· 不返还已付经费/关系点\n· 恢复 Lv.${lv} 按原价 50% 付恢复费：¥${rq.money.toLocaleString('zh-CN')}${rq.rep ? ` + 关系点 ${rq.rep}` : ''}（原价 ¥${rq.baseMoney.toLocaleString('zh-CN')}${rq.baseRep ? ` + 关系点 ${rq.baseRep}` : ''}）\n确定降级？`)
      : true;
    if (!yes) return;
    const r = downgradeFacilityLevel(id);
    if (r.ok) setMsg(`已临时降级 ${f.name} 到 Lv.${r.level}，维护费 -¥${r.saved}/周；恢复 Lv.${lv} 需付恢复价 ¥${r.restoreMoney}${r.restoreRep ? ` + 关系点 ${r.restoreRep}` : ''}（原价 50%）。`, 'ok');
    else setMsg(r.msg || '无法降级。', 'bad');
    render();
  }
  function downgradeLabUI() {
    const lv = labLevel();
    if (lv < 1) return;
    const saved = (LAB_FACILITY.maintenance[lv] || 0) - (LAB_FACILITY.maintenance[lv - 1] || 0);
    const rq = labRestoreQuote(lv);
    const yes = typeof confirm === 'function'
      ? confirm(`临时降级 实验室 Lv.${lv} → Lv.${lv - 1}：\n· 维护费 -¥${saved}/周；实验上限降低（已有知识保留）\n· 不返还已付经费/关系点\n· 恢复 Lv.${lv} 按原价 50% 付恢复费：¥${rq.money.toLocaleString('zh-CN')} + 关系点 ${rq.rep}（原价 ¥${rq.baseMoney.toLocaleString('zh-CN')} + 关系点 ${rq.baseRep}）\n确定降级？`)
      : true;
    if (!yes) return;
    const r = downgradeLab();
    if (r.ok) setMsg(`已临时降级实验室到 Lv.${r.level}，维护费 -¥${r.saved}/周；恢复 Lv.${lv} 需付恢复价 ¥${r.restoreMoney} + 关系点 ${r.restoreRep}（原价 50%）。`, 'ok');
    else setMsg(r.msg || '无法降级。', 'bad');
    render();
  }

  function nextContestHint() {
    const next = CONTESTS.map(c => ({ c, w: contestWeek(c) }))
      .filter(x => x.w >= state.week && !(state.contests[contestKey(x.c)] && state.contests[contestKey(x.c)].done))
      .sort((a, b) => a.w - b.w)[0];
    if (!next) return '本赛季赛事已结束';
    const left = next.w - state.week;
    return left === 0 ? `本周：${next.c.name}` : `下次：${next.c.name}（还有 ${left} 回合）`;
  }

  function renderTalents(s) {
    const list = (s.talents || []).map(id => TALENTS[id]).filter(Boolean)
      .sort((a, b) => (b.good ? 1 : 0) - (a.good ? 1 : 0));
    if (!list.length) return '<span class="talents empty">—</span>';
    const catName = { A: '习惯类', B: '考场类', C: '心态类' };
    return `<span class="talents">${list.map(t =>
      `<span class="tal ${t.good ? 'good' : 'bad'}" data-tip="${t.name}（${catName[t.cat] || ''}·${t.good ? '正面' : '负面'}）\n${t.desc}">${t.short}</span>`
    ).join('')}</span>`;
  }

  function assessDisabled(s) {
    if ((s.scout || 0) >= SCOUT.obsConfirm) return true;
    if (state.week - (typeof s.assessWeek === 'number' ? s.assessWeek : -999) < SCOUT.assessCooldown) return true;
    return state.attention < SCOUT.assessAttention || state.money < SCOUT.assessMoney;
  }

  /** 名单工具条：组内平均能力概览，填满原本空荡的一行 */
  function renderRosterToolbar() {
    const members = groupMembers();
    const n = members.length || 1;
    const mods = MODULES.concat(advancedModules());
    const avgStress = Math.round(members.reduce((k, s) => k + (s.stress || 0), 0) / n);
    const avgProf = Math.round(members.reduce((k, s) =>
      k + mods.reduce((a, m) => a + Math.round(profOf(s, m)), 0) / mods.length, 0) / n);
    const order = ['D', 'C', 'B', 'A', 'S'];
    // 只统计已知档位；全是未知时显示 ?（不再把“未测”误当成 D 档）
    const known = [];
    members.forEach(s => mods.forEach(m => {
      const t = measureDisplay(s, m).tier;
      if (order.includes(t)) known.push(order.indexOf(t));
    }));
    const avgTier = known.length
      ? order[Math.max(0, Math.min(order.length - 1, Math.round(known.reduce((a, b) => a + b, 0) / known.length)))]
      : '?';
    return `<div class="roster-toolbar">全组设为
      ${ROUTES.map(r => `<button type="button" data-route-group="${r.id}" ${routeWindowOpen() ? '' : 'disabled'} title="设为${r.name}">${r.short}</button>`).join('')}
      <span class="roster-summary">${members.length} 人 · 平均压力 ${avgStress} · 平均等级 ${avgTier} · 平均熟练 ${avgProf}</span>
    </div>`;
  }

  function renderRoster() {
    const members = groupMembers();
    if (members.length === 0) {
      return '<div class="roster-empty">这一组还没有学生。把上面的学生分配到这一组，或者切到别的组。</div>';
    }

    const rows = members.map(s => {
      const sel = s.id === uiState.sid;
      const acts = s.weekActs || 0;
      // 当前选中模块（习题课/复习等）的熟练与记忆：名单上给一小段；全科复习不再误显示为力学
      const allReview = uiState.mod === CAMP_ALL_MODULE;
      const curMod = trainableModules().includes(uiState.mod) ? uiState.mod : MODULES[0];
      const curProf = Math.round(profOf(s, curMod));
      const curLv = memLevelOf((s.drillCount && s.drillCount[curMod]) || 0);
      const advMods = advancedModules();
      const allMods = MODULES.concat(advMods);
      // title 只展示观测口径的熟练/记忆/上限/能力，不再泄露未观测的真实等级
      const allTitle = allMods.map(m => `${m} 熟练 ${Math.round(profOf(s, m))}/100 · 记忆 Lv${memLevelOf((s.drillCount && s.drillCount[m]) || 0)} · 上限 ${ceilingSetOf(s, m).join('/')} · 学习能力 ${aptWordOf(s, m).join('/')}`).join('；');
      const curMeta = allReview ? '全科复习' : `熟练 ${curProf} · 记忆 Lv${curLv}`;
      return `
        <div class="row${sel ? ' sel' : ''}${s.sick ? ' sick' : ''}" data-sid="${s.id}" role="button" tabindex="0"
             aria-pressed="${sel}" aria-label="选择学生 ${esc(s.name)}${s.sick ? '（病假中）' : ''}">
          <div class="row-main">
          <span class="name" data-profile="${s.id}" title="打开档案">${esc(s.name)}${(s.scout || 0) < SCOUT.obsConfirm ? '<span class="scout-badge" title="潜力还没看准：花注意力评估">?</span>' : ''}<span class="grade">${gradeLabel(s)}</span><span class="route-chip r-${routeOf(s)}" data-route-open="${s.id}" title="学习路线（点此调整）">${(ROUTES.find(r => r.id === routeOf(s)) || ROUTES[1]).short}</span><span class="bond-tag ${(s.bond || 50) >= 80 ? "b2" : (s.bond || 50) >= 60 ? "b1" : (s.bond || 50) < 30 ? "b0" : ""}">${bondLabel(s.bond || 50)}</span><small class="stu-meta" title="熟练=得分率，记忆 Lv 越高遗忘越慢。各科：${esc(allTitle)}">五科 ${studentPoints(s)} 分 · 本周 ${acts} 次 · ${curMeta}</small></span>
          ${renderStress(s)}
          <span class="gcell">
            <select class="gsel" data-move="${s.id}" ${(s.weekActs || 0) > 0 ? 'disabled' : ''}
                    title="${(s.weekActs || 0) > 0 ? `本周已参与 ${s.weekActs} 次，下周才能换组` : '调整分组'}"
                    aria-label="把 ${esc(s.name)} 分到">
              ${state.groups.map(g => `<option value="${g.id}"${g.id === s.groupId ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}
            </select>

          </span>
          </div>
          <div class="row-tags"><span class="tags-label">天赋</span>${renderTalents(s)}<span class="rcell">${renderRetireRisk(s)}</span></div>
          <div class="mods">${MODULES.concat(advMods).map(m => renderModCell(s, m)).join('')}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="roster">${rows}</div>
      <div class="contests">
        <div class="contests-head">
          <span class="t">赛季赛事</span>
          <span class="h">${nextContestHint()}</span>
          ${(state.lastContest || state.lastInvite) ? '<button class="link-btn" type="button" data-result-open="1">上场成绩</button>' : ''}
        </div>
        <div class="contest-grid">
          ${CONTESTS.map(c => {
            const r = state.contests[contestKey(c)];
            let status = '未开始', cls = 'pending';
            if (r && r.done) {
              if (c.id === 'city') { status = r.empty ? '弃赛' : `晋级 ${(r.passedIds || []).length} 人`; cls = r.empty ? 'bad' : 'good'; }
              else if (c.id === 'prov') { const n = Object.values(r.awards || {}).flat().length; status = r.empty ? '弃赛' : `获奖 ${n} 人`; cls = n ? 'good' : 'bad'; }
              else { const n = Object.values(r.awards || {}).flat().length; status = r.empty ? '弃赛' : `奖牌 ${n} 枚`; cls = n ? 'good' : 'bad'; }
            } else if (state.week > contestWeek(c)) { status = '已错过'; cls = 'bad'; }
            let estline = '';
            if (!(r && r.done) && state.week <= contestWeek(c)) {
              const sn = seasonOf(state.week);
              const prevOf = id => (state.contests[sn + ':' + id] || {});
              let pool = [];
              if (c.id === 'city') pool = state.students.filter(x => !x.sick && !x.leave && ['高一', '高二', '高三'].includes(gradeLabel(x)));
              else if (c.id === 'prov') pool = state.students.filter(x => !x.sick && !x.leave && (prevOf('city').passedIds || []).includes(x.id));
              else pool = state.students.filter(x => !x.sick && !x.leave && (prevOf('prov').qualifiedIds || []).includes(x.id));
              if (pool.length) {
                const est = pool.map(x => contestEstimate(x, c.id)).sort((a, b) => b.score - a.score)[0];
                const txt = c.id === 'city' ? `预计 ${est.lo}~${est.hi} 分` : `预计 第 ${est.rankLo}~${est.rankHi} 名`;
                estline = `<div class="ce" data-tip="按${c.name}赛场规模与分布 + 教练${est.conf}估计；实际会有波动。预估分 ${est.lo}~${est.hi}">${txt}</div>`;
              } else {
                estline = `<div class="ce dim">暂无参赛学生</div>`;
              }
            }
            return `<div class="contest-cell ${cls}">
              <div class="cn">${c.name}</div>
              <div class="cw">第 ${contestWeek(c)} 回合</div>
              <div class="cs ${cls}">${status}</div>
              ${estline}
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  const ACT_TABS = [
    { id: 'train', name: '训练', groups: ['学习安排'], defaultAct: 'self' },
    { id: 'exam', name: '考试', groups: ['考核安排'], defaultAct: 'moduleExam' },
    { id: 'manage', name: '管理', groups: ['学生管理', '安抚学生'], defaultAct: 'heartTalk' },
    { id: 'relax', name: '放松', groups: ['放松安排'], defaultAct: 'walk' }
  ];
  function actTabOf(actId) {
    const tab = ACT_TABS.find(t => t.groups.some(g => {
      const grp = ACT_GROUPS.find(x => x.title === g);
      return grp && grp.ids.includes(actId);
    }));
    return tab ? tab.id : 'train';
  }
  function renderActs() {
    const sprint = finalSprintActive();
    const sprintActs = ['self', 'class', 'drill', 'camp', 'experiment', 'moduleExam', 'fullExam', 'selfExam', 'walk', 'sport', 'meal'];
    if (sprint && !sprintActs.includes(uiState.act)) uiState.act = 'class';
    const tabsAll = sprint ? ACT_TABS.filter(t => t.id !== 'manage') : ACT_TABS;
    const curTab = actTabOf(uiState.act);
    const tabDef = tabsAll.find(t => t.id === curTab) || tabsAll[0];
    const tabsHtml = tabsAll.map(t =>
      `<button class="act-tab${t.id === curTab ? ' on' : ''}" type="button" data-act-tab="${t.id}" aria-pressed="${t.id === curTab}">${t.name}</button>`).join('');
    const groups = ACT_GROUPS
      .filter(g => tabDef.groups.includes(g.title) && (!g.onlyWhenRetire || (state.retire && state.retire.list.length)))
      .filter(g => !sprint || ['学习安排', '考核安排', '放松安排'].includes(g.title))
      .map(g => ({ ...g, ids: g.ids.filter(id => id !== 'selfExam' || selfExamActionVisible()) }))
      .filter(g => g.ids.length);
    const assistBar = sprint ? '' : `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:4px 0 6px">
      <button class="btn-ghost" type="button" data-assistant-toggle="1">教练助手：${state.assistant ? '开' : '关'}</button>
      ${state.assistant ? '<button class="btn-ghost" type="button" data-assistant-recommend="1">推荐本组课表</button>' : ''}
      ${(state.retire && state.retire.list && state.retire.list.length >= 2) ? '<button class="btn-ghost" type="button" data-retire-batch-open="1">批量退役谈话</button>' : ''}
      ${state.runLength === 10 ? '<span class="note">10 年挑战模式</span>' : ''}
    </div>`;
    return assistBar + `<div class="act-tabs" role="tablist" aria-label="行动分类">${tabsHtml}</div>` + groups.map(g => `
      <div class="act-group">${g.title}</div>
      ${g.ids.map(id => {
        const a = ACTS[id];
        const on = uiState.act === id;
        const stressChip = a.kind === 'relax'
          ? `<span class="cost stress-down">压力 ${a.stress}</span>`
          : a.kind === 'exam'
            ? '<span class="cost stress-up">压力 视得分</span>'
            : a.kind === 'drill'
              ? '<span class="cost stress-up">压力 10~14</span>'
              : a.kind === 'persuade'
              ? '<span class="cost stress-down">降退役概率</span>'
              : a.kind === 'heart'
                ? '<span class="cost stress-down">关系 +8</span>'
              : a.kind === 'expel'
                ? '<span class="cost stress-up">全队 +10</span>'
                : `<span class="cost stress-up">压力 +${a.stress}</span>`;
        const need = actMoneyNow(a);
        const extraChip = id === 'experiment'
          ? (!experimentUnlocked() ? '<span class="cost stress-down">需改革预告</span>'
            : labLevel() < 1 ? '<span class="cost stress-down">需实验室</span>' : '')
          : '';
        return `
          <button class="act" type="button" data-act="${id}" aria-pressed="${on}">
            <span>
              <span class="act-name">${a.name}</span>
              <span class="act-desc" style="display:block">${a.desc}</span>
            </span>
            <span class="act-cost">
              <span class="cost">${sprint ? '冲刺' : ''}体力 ${a.stamina}</span>
              ${need > 0 ? `<span class="cost money">¥${need}</span>` : ''}
              ${extraChip}
              ${stressChip}
            </span>
          </button>
        `;
      }).join('')}
    `).join('');
  }

  function rangeText(a, base) {
    const b = typeof base === 'number' ? base : a.gain;
    const lo = Math.round(b * (1 - a.spread));
    const hi = Math.round(b * (1 + a.spread));
    return `${lo}–${hi}`;
  }

  function spanTxt(lo, hi) {
    return lo === hi ? `+${lo}` : `+${lo} ~ +${hi}`;
  }

  function dispTierIdx(s, m) {
    const t = measureDisplay(s, m).tier;
    const i = ['D', 'C', 'B', 'A', 'S'].indexOf(t);
    return i < 0 ? 0 : i;
  }
  function renderSelfExamPanel() {
    const papers = (state.authoredPapers || []).slice().reverse();
    if (!papers.length) {
      return `<div class="field">
        <div class="field-label"><span>自命题卷</span><span>还没有可用的卷子</span></div>
        <div class="note">自命题考试需要一张本校教练出的卷子。先到行政楼「命题室」出卷（免费，3回合）；当前题目练习收益会按卷子质量和已用次数计算。</div>
        <div class="picks"><button class="pick" type="button" data-self-goto-admin="1">去命题室</button></div>
      </div>`;
    }
    let sel = selectedSelfPaper() || papers[0];
    if (sel && uiState.selfPaperId !== sel.id) uiState.selfPaperId = sel.id;
    const rows = papers.map(p => {
      const q = p.quality || 0;
      const u = selfUseFactor(p.uses);
      const mul = selfQualityMul(q) * u;
      return `<button class="pick self-paper-pick" type="button" data-self-pick-paper="${esc(p.id)}" aria-pressed="${sel && sel.id === p.id}">
        <b>${esc(p.title || '自命题卷')}</b>
        <small>质量 ${q} · ${esc((DIFFS[p.difficulty] || DIFFS.prelim).name)} · 已用 ${p.uses || 0} 次 · 本次 ×${mul.toFixed(2)}</small>
      </button>`;
    }).join('');
    return `<div class="field">
      <div class="field-label"><span>选择自命题卷</span><span>作者 · 质量 · 已用次数</span></div>
      <div class="picks self-paper-picks">${rows}</div>
    </div>`;
  }

  function renderPreview() {
    const a = ACTS[uiState.act];
    if (uiState.mod === CAMP_ALL_MODULE && a.id !== 'camp' && a.id !== 'self') uiState.mod = '力学';
    const mod = uiState.mod;
    const stu = findStudent(uiState.sid);
    const all = a.target === 'all';
    // 空组保护：findStudent 在空组返回 null；全体行动也没有可统计的学生
    if (!groupMembers().length) {
      return '<div class="preview">本组还没有学生，先把学生分配过来。</div>';
    }
    const healthyN = healthyStudents().length;
    const skipped = state.students.filter(s => s.sick);
    const lines = [];

    if (a.kind === 'persuade') {
      lines.push(`目标：<b>${esc(stu.name)}</b>`);
      const item = state.retire && state.retire.list.find(x => x.sid === uiState.sid);
      if (item) {
        const strength = a.id === 'visit' ? 0.7 : 0.35;
        const after = Math.max(0, Math.min(1, item.chance * (1 - strength * (1 - resolveOf(stu)))));
        lines.push(`当前退役概率：<b>${Math.round(item.chance * 100)}%</b> → 预计 <b>${Math.round(after * 100)}%</b>`);
        if (item.visited) lines.push('<span class="warn">这名学生已经谈过了</span>');
      } else {
        lines.push('<span class="warn">现在没有待退役的学生</span>');
      }
      lines.push(`消耗：体力 ${a.stamina}${a.money ? ` · ¥${a.money}` : ' · 免费'}`);
      return `<div class="preview">${lines.join('<br>')}</div>`;
    }

    if (a.kind === 'expel') {
      const inRetireWeek = !!(state.retire && state.retire.list.length);
      lines.push(`目标：<b>${esc(stu.name)}</b>（劝退后立即离队，不可撤销）`);
      lines.push(inRetireWeek
        ? '退役周：全队压力 <b>+5</b>，<b>不扣财政补贴</b>（代价减半）'
        : '代价：全队压力 <b>+10</b>，财政补贴 <b>−20%</b> 两周');
      lines.push('消耗：体力 1 · 免费');
      return `<div class="preview">${lines.join('<br>')}</div>`;
    }

    if (a.kind === 'heart') {
      lines.push(`目标：<b>${esc(stu.name)}</b> · 当前关系「${bondLabel(stu.bond || 50)}」`);
      lines.push('效果：师生关系 +8，压力 -5；同一学生 4 回合冷却');
      lines.push('消耗：体力 1 · 免费');
      return `<div class="preview">${lines.join('<br>')}</div>`;
    }

    if (a.kind === 'exam') {
      const selfPaper = a.exam === 'self' ? selectedSelfPaper() : null;
      if (a.exam === 'self' && !selfPaper) {
        return '<div class="preview">还没有自命题卷。先到行政楼「命题室」出卷，或切换到综合/模块考试。</div>';
      }
      const isSelf = a.exam === 'self';
      const isModule = isSelf ? selfPaper.scope === 'module' : a.exam === 'module';
      const diff = DIFFS[isSelf ? selfPaper.difficulty : uiState.diff] || DIFFS.prelim;
      const pool = isModule ? [isSelf ? selfPaper.module : mod] : MODULES;
      const takers = healthyStudents();
      const gainMul = isSelf ? selfQualityMul(selfPaper.quality) * selfUseFactor(selfPaper.uses) : 1;
      // 只用「教练的观测估计」预测，精度不超过界面已展示的信息：
      // 粗估/已过期时只按档位中枢估算（不暴露内部连续估计），大概/精确才用估计值
      const bandOf = (t) => {
        let worst = 0;   // 0 精确 / 1 大概 / 2 粗估 / 3 未测
        pool.forEach(m => {
          const st = measureDisplay(t, m).state;
          const rank = st === 'none' ? 3 : st === 'rough' ? 2 : st === 'approx' ? 1 : 0;
          if (rank > worst) worst = rank;
        });
        return worst >= 3 ? 0.25 : worst === 2 ? 0.20 : worst === 1 ? 0.10 : 0.03;
      };
      const rateOf = (t, m) => {
        const d = measureDisplay(t, m);
        const tl = d.tier === '?' ? 'D' : d.tier;
        const mid = TIER_MEAN[tl] || 0.5;
        return (d.state === 'approx' || d.state === 'exact') && d.shown != null ? d.shown : mid;
      };
      const examMaxNow = isSelf ? paperMax(selfPaper.paper) : (isModule ? EXAM_MAX : (experimentAvailable() ? FULL_MAX : EXAM_MAX));
      const ests = takers.map(t => {
        const rate = pool.reduce((n, m) => n + rateOf(t, m), 0) / pool.length;
        const score = Math.round(rate * examMaxNow);
        const band = Math.max(12, Math.round(score * bandOf(t)));
        return {
          name: t.name,
          lo: Math.max(0, score - band),
          hi: Math.min(examMaxNow, score + band),
          xp: Math.round(diff.base * fitCurve(score / examMaxNow) * examMul(t, isModule ? (isSelf ? selfPaper.module : mod) : null) * gainMul)
        };
      });

      if (isSelf) {
        lines.push(`目标：<b>全体 ${takers.length} 人</b> · 自命题 · ${esc(selfPaperScopeText(selfPaper.scope, selfPaper.module))} · ${diff.name}卷 · 作者 ${esc(selfPaper.authorName || '外校教练')}`);
        lines.push(`卷面质量：<b>${selfPaper.quality}</b>/100（收益 ×${selfQualityMul(selfPaper.quality).toFixed(2)}） · 已用 ${selfPaper.uses || 0} 次（本次复用 ×${selfUseFactor(selfPaper.uses).toFixed(2)}） · 合计练习倍率 <b>×${gainMul.toFixed(2)}</b>`);
        if ((selfPaper.quality || 0) < SELF_EXAM.externalQuality) lines.push('<span class="warn">这张卷质量低于外购基准60，练习收益会低于买卷。</span>');
      } else {
        lines.push(`目标：<b>全体 ${takers.length} 人</b>${isModule ? ` · ${esc(mod)}` : '（全科）'} · ${diff.name}卷（${diff.desc}）${!isModule && experimentAvailable() ? ' · 理论320+实验80（总分400）' : ' · 理论320'}`);
      }
      lines.push('预计得分：' + ests.map(e => `${esc(e.name)} <b>${e.lo}~${e.hi}</b>`).join(' · ') + ' <span class="muted">（按观测估计，实际会有波动）</span>');
      const xs = ests.map(e => e.xp);
      lines.push(`预计提升：每人约 +${Math.min(...xs)} ~ +${Math.max(...xs)} XP（合计约 +${xs.reduce((n, v) => n + v, 0)}）`);
      lines.push(`压力：约 +${diff.stress} ~ ${diff.stress - Math.round(EXAM_STRESS_PER_SCORE * examMaxNow)}（考得越高压力越小）`);
      if (!isSelf) {
        const heat = state.heat[examHeatKey(a)] || 0;
        if (heat > 0) {
          const factor = heatRule(uiState.diff).curve(heat);
          lines.push(`<span class="warn">同档连考：价格 +${Math.round((factor - 1) * 100)}%（${heatRule(uiState.diff).hint}）</span>`);
        }
      } else {
        lines.push(`费用：<b>¥0</b>（学校自命题）；考后 ${esc(selfPaper.authorName || '作者教练')} 获得命题经验（按参加人数与教练等级）`);
      }
      if (skipped.length) lines.push(`病假缺考：${skipped.map(t => esc(t.name)).join('、')}`);
      if (takers.some(t => t.stress >= STRESS_HIGH)) {
        lines.push('<span class="warn">队里有学生压力 >=70，临场发挥会打折扣</span>');
      }
    } else if (a.kind === 'study') {
      const campKind = a.id === 'camp' ? campTypeNow() : null;
      const campStyle = campKind === 'style' ? campStyleNow() : null;
      const scopeLabel = (campKind === 'mixed' || mod === CAMP_ALL_MODULE) ? '全模块' : esc(mod);
      lines.push(`目标：<b>${all ? `全体 ${healthyN} 人` : esc(stu.name)}</b> · ${scopeLabel}`);

      if (a.id === 'camp') {
        const cdef = CAMP_TYPES[campKind] || CAMP_TYPES.module;
        lines.push(`外培类型：<b>${esc(cdef.name)}</b> · ¥${cdef.moneyPerHead}/人 × ${Math.max(1, groupMembers().length)} 人 = <b>¥${campCostNow()}</b>`);
        if (campKind === 'exp') {
          if (!experimentUnlocked()) lines.push('<span class="warn">实验外培：第 1 次考纲改革预告后解锁</span>');
          else if (labLevel() < 1) lines.push('实验操作可练到 S 级；也可在行政楼建实验室走可持续但低上限的路线');
        } else if (campKind === 'style') {
          const sd = styleDefOf(campStyle) || { name: campStyle, short: campStyle };
          lines.push(`训练风格：<b>${esc(sd.name)}</b>（只涨风格熟练、所选模块熟练 +1，不涨知识）`);
        } else if (campKind === 'mixed') {
          lines.push('综合集训：覆盖五科，单科收益按全模块分摊（¥220/人）');
        }
      }

      if (a.id === 'self') {
        lines.push(`熟练：${mod === CAMP_ALL_MODULE ? '五科各 +2' : esc(mod) + ' +2'}，并记本周练习（防遗忘）`);
      }
      if (a.campDiff) {
        lines.push(`标称 <b>${uiState.campDiff}</b> 级训练，实际难度会在上下浮动一档`);
        if (!state.campUnlocked) lines.push(`<span class="warn">外培未解锁：先到行政楼花 ${CAMP_UNLOCK_REP} 关系点解锁外培资质</span>`);
        else if (currentContractor()) lines.push(`机构加成：<b>×${contractorCampMul(uiState.campDiff).toFixed(2)}</b>（${currentContractor().name}）`);
      }

      if (a.id === 'camp' && campKind === 'style') {
        lines.push(`预计风格熟练：每人约 <b>+4 ~ +12</b>（难度与水平越匹配越多；接近 100 时收益变小）`);
        lines.push('风格熟练只影响对应风格的题（最多 ±10%），不涨知识');
        if (skipped.length) lines.push(`病假不参加：${skipped.map(s => esc(s.name)).join('、')}`);
      } else if (a.id === 'camp' && campKind === 'exp') {
        if (experimentUnlocked()) {
          const takers = finalSprintActive() ? healthyStudents() : state.students.filter(t => !t.sick);
          if (takers.length) {
            const tiers = takers.map(t => dispTierIdx(t, EXPERIMENT.module));
            const lo = CAMP_EXP_GAIN[Math.min(...tiers)];
            const hi = CAMP_EXP_GAIN[Math.max(...tiers)];
            lines.push(`预计：每人实验知识 <b>+${lo} ~ +${hi}</b> · 熟练 <b>+4 ~ +8</b>（按当前实验知识档位；难度匹配后浮动）`);
          }
          lines.push('实验知识可练到 S（常规实验室上限更低）；实验题固定 80 分、不吃风格修正');
        }
        if (skipped.length) lines.push(`病假不参加：${skipped.map(s => esc(s.name)).join('、')}`);
      } else if (all) {
        const per = (finalSprintActive() ? healthyStudents() : state.students.filter(t => !t.sick)).map(t => estimateStudyGain(a, t, mod));
        const lo = Math.min(...per), hi = Math.max(...per);
        const span = lo === hi ? `+${lo}` : `${lo}–${hi}`;
        if (a.levelGain) {
          const tag = mod === CAMP_ALL_MODULE ? '五科合计' : '';
          lines.push(`预期：每人 <b>${span}</b> XP（${tag}按观测估计，实际有波动）`);
        } else if (a.levelFactor) {
          lines.push(`预期：每人 <b>${span}</b> XP（按观测估计，实际有波动）`);
        } else {
          lines.push(`预期：每人 <b>+${a.gain}</b> XP 左右（波动 ${rangeText(a)}）`);
        }
        if (a.levelFactor) {
          lines.push('学生等级越高，知识课收益越低（D 100% → S 72%）');
        }
        if (state.students.some(s => !s.sick && s.stress >= STRESS_HIGH)) {
          lines.push('<span class="warn">其中压力 >=70 的学生收益打八折</span>');
        }
        if (skipped.length) lines.push(`病假不参加：${skipped.map(s => esc(s.name)).join('、')}`);
      } else {
        const gain = estimateStudyGain(a, stu, mod);
        if (mod === CAMP_ALL_MODULE) {
          lines.push(`预期：五科合计 <b>+${gain}</b> XP 左右（每科约 ${Math.round(gain / MODULES.length)}）`);
        } else {
          lines.push(`预期：<b>+${gain}</b> XP 左右（按观测估计，实际有波动）`);
        }
        if (a.campDiff) {
          lines.push(`难度与水平越接近越有效；标称与实际差得越远，收益越低`);
        }
        if (stu.stress >= STRESS_HIGH) {
          lines.push('<span class="warn">压力偏高，本次收益打八折（已计入）</span>');
        }
      }

      lines.push(`压力：${all ? '每人 ' : ''}+${a.stress - a.stressSpread} ~ +${a.stress + a.stressSpread}（勤奋越高，压力涨得越少）`);
    } else if (a.kind === 'experiment') {
      const lv = labLevel();
      lines.push(`目标：<b>全体 ${healthyN} 人</b> · 实验操作（无风格）`);
      if (!experimentUnlocked()) {
        lines.push('<span class="warn">第 1 次考纲改革预告后才会出现实验课（目前只能用其他科目训练）</span>');
      } else if (lv < 1) {
        lines.push('<span class="warn">还没有实验室：先到行政楼建实验室，或去外培做实验</span>');
      } else {
        const def = labDef(lv);
        lines.push(`实验室 Lv.${lv}：实验知识上限 <b>${def.knowledgeCap}</b> · 熟练上限 <b>${def.profCap}</b> · 维护 ¥${labMaintenance()}/周`);
        if (lv < 3) {
          const next = LAB_FACILITY.levels[lv + 1];
          lines.push(`升级到 Lv.${lv + 1}：知识上限 ${next.knowledgeCap} · 熟练上限 ${next.profCap}（¥${next.cost.toLocaleString('zh-CN')} + ${next.rep} 关系点）`);
        }
        const xp = Math.max(1, Math.round(60 * def.gain));
        const prof = Math.max(1, Math.round(6 * def.gain));
        lines.push(`预计：每人 实验知识 <b>+${xp}</b> 左右 · 熟练 <b>+${prof}</b> 左右（已到上限则不再涨）`);
        lines.push('实验题固定 80 分、无风格修正；常规知识课/习题课练不了实验操作');
      }
      lines.push(`压力：每人约 +${a.stress - a.stressSpread} ~ +${a.stress + a.stressSpread}（勤奋越高涨得越少）`);
      if (skipped.length) lines.push(`病假不参加：${skipped.map(s => esc(s.name)).join('、')}`);
    } else if (a.kind === 'drill') {
      const modeId = DRILL_MODES[uiState.drillMode] ? uiState.drillMode : 'combo';
      const mode = DRILL_MODES[modeId];
      const autoSingle = modeId === 'single' && uiState.drillSingleAuto;
      const autoStyleMode = modeId === 'style' && uiState.drillStyleAutoModule;
      const styles = unlockedStyles();
      let styleId = drillStyleId();
      let pairMod = mod;
      if (autoSingle) styleId = rotatingStyleFor(mod);
      if (autoStyleMode) { styleId = (uiState.drillStyle && uiState.drillStyle !== 'auto' && styles.some(x => x.id === uiState.drillStyle)) ? uiState.drillStyle : (styles[0] ? styles[0].id : 'est'); pairMod = rotatingModuleFor(styleId); }
      const styleDef = styleDefOf(styleId) || { id: styleId, name: styleId, short: styleId };
      const takers = healthyStudents();
      const gainMode = (autoSingle || autoStyleMode) ? DRILL_MODES.combo : mode;
      const aff = gainMode.affinity ? affinityOf(styleId, pairMod) : 1;
      const mods = modeId === 'mixed' ? MODULES : [pairMod];
      const sts = modeId === 'mixed' ? styles.map(x => x.id) : [styleId];
      const titleText = autoSingle ? `单科自动遍历` : autoStyleMode ? `单风格自动遍历` : mode.name;
      const scope = autoSingle ? `固定 ${esc(mod)}，轮换风格 → ${esc(styleDef.name)}`
        : autoStyleMode ? `固定 ${esc(styleDef.name)}，轮换模块 → ${esc(pairMod)}`
        : modeId === 'style' ? `${esc(styleDef.name)}`
        : modeId === 'mixed' ? '随机 2~4 科 × 2~3 种风格（结算时抽定）'
        : `${esc(pairMod)}${modeId === 'combo' ? ` × ${esc(styleDef.name)}${uiState.drillStyle === 'auto' ? '（自动）' : ''}` : ''}`;
      lines.push(`目标：<b>全体 ${takers.length} 人</b> · <b>${esc(titleText)}</b> · ${scope}`);
      const discoverable = modeId === 'combo' || autoSingle || autoStyleMode;
      if (discoverable) {
        const info = affinityInfo(styleId, pairMod);
        if (info.known) {
          const cls = info.aff >= 1.1 ? 'up' : (info.aff <= 0.9 ? 'down' : '');
          lines.push(`亲和：<b class="${cls}">×${info.aff.toFixed(2)}（已确认）</b> · 该组合卷面题全队 +1.5% 得分率`);
        } else if (info.count > 0) {
          lines.push(`亲和：初步印象「${info.tier}」 · 已练 ${info.count}/${AFFINITY_DISCOVER_COUNT} 次，再练 ${AFFINITY_DISCOVER_COUNT - info.count} 次确认`);
        } else {
          lines.push(`亲和：未知（0/${AFFINITY_DISCOVER_COUNT}） · 组合练习 3 次可确认`);
        }
      }
      if (!takers.length) {
        lines.push('<span class="warn">本组学生都在病假/请假中，这周无法上习题课</span>');
      } else if (modeId === 'mixed') {
        const avgTier = s => Math.round(MODULES.reduce((n, m) => n + dispTierIdx(s, m), 0) / MODULES.length);
        const perMod = takers.map(s => Math.max(1, Math.round(BASE_PROF_GAIN[avgTier(s)] * mode.eff * (1 + coachBonus(s)) * (1 + bankBonus()))));
        const perSty = takers.map(s => Math.max(1, Math.round(BASE_STYLE_GAIN[avgTier(s)] * mode.eff)));
        lines.push('覆盖：<b>随机 2~4 科 + 2~3 种风格</b>（结算时抽定；不指定模块/风格）');
        lines.push(`预计：每科熟练 <b>+${Math.min(...perMod)} ~ +${Math.max(...perMod)}</b>，每种风格 <b>+${Math.min(...perSty)} ~ +${Math.max(...perSty)}</b>（会分摊到抽中的科目）`);
        lines.push(`压力：每人 <b>+${Math.max(1, mode.stress - 4)} ~ +${mode.stress + 4}</b>左右（勤奋越高涨得越少）`);
        if (skipped.length) lines.push(`病假不参加：${skipped.map(s => esc(s.name)).join('、')}`);
      } else {
        const gainProf = modeId !== 'style' || autoStyleMode;
        const gainStyle = modeId !== 'single' || autoSingle;
        if (gainProf) {
          const per = takers.map(s => mods.reduce((n, m) => {
            const base = BASE_PROF_GAIN[dispTierIdx(s, m)] * gainMode.eff * (modeId === 'mixed' ? 1 : aff) * (1 + coachBonus(s)) * (1 + bankBonus());
            return n + Math.max(0, Math.min(Math.round(base), 100 - Math.round(profOf(s, m))));
          }, 0));
          lines.push(`预计模块熟练：每人 <b>${spanTxt(Math.min(...per), Math.max(...per))}</b>（${mods.map(m => esc(m)).join('、')}${mods.length > 1 ? '，合计' : ''}；接近 100 时收益变小）`);
        }
        const xpMods = (modeId === 'style' && !autoStyleMode) ? MODULES : mods;
        const xpShare = (modeId === 'style' && !autoStyleMode) ? 0.25 : 1 / Math.max(1, xpMods.length);
        const perXp = takers.map(s => xpMods.reduce((n, m) => {
          const base = DRILL_XP_GAIN[dispTierIdx(s, m)] * gainMode.eff * xpShare * (1 + coachBonus(s)) * learnMul() * moduleGainMul(m);
          return n + Math.max(1, Math.round(base));
        }, 0));
        lines.push(`预计知识：每人 <b>${spanTxt(Math.min(...perXp), Math.max(...perXp))}</b> XP（按观测估计，实际有波动）`);
        if (gainStyle) {
          const styleTier = s => (autoSingle || autoStyleMode) ? dispTierIdx(s, pairMod)
            : modeId === 'style' ? Math.round(MODULES.reduce((n, m) => n + dispTierIdx(s, m), 0) / MODULES.length)
            : modeId === 'mixed' ? Math.round(mods.reduce((n, m) => n + dispTierIdx(s, m), 0) / mods.length)
            : dispTierIdx(s, mod);
          const per = takers.map(s => sts.reduce((n, id) => {
            const base = BASE_STYLE_GAIN[styleTier(s)] * gainMode.eff * (gainMode.affinity ? aff : 1) * (1 + bankBonus());
            return n + Math.max(0, Math.min(Math.round(base), 100 - Math.round(styleProfOf(s, id))));
          }, 0));
          lines.push(`预计风格熟练：每人 <b>${spanTxt(Math.min(...per), Math.max(...per))}</b>（${sts.map(id => esc(styleShortOf(id))).join('、')}${sts.length > 1 ? '，两种风格合计' : ''}）`);
        }
        lines.push(`压力：每人 <b>+${Math.max(1, mode.stress - 4)} ~ +${mode.stress + 4}</b>左右（勤奋越高涨得越少）`);
        if (skipped.length) lines.push(`病假不参加：${skipped.map(s => esc(s.name)).join('、')}`);
      }
    } else {

      const redMin = Math.abs(a.stress) - a.stressSpread;
      const redMax = Math.abs(a.stress) + a.stressSpread;
      lines.push(`目标：<b>${all ? `全体 ${healthyN} 人` : esc(stu.name)}</b>`);
      lines.push(`预期：压力 <b>-${Math.abs(a.stress)}</b> 左右（波动 -${redMin} ~ -${redMax}）`);
      if (a.id === 'sport') lines.push('有习惯类负面天赋（熬夜/林黛玉）的学生，降压效果打折；小概率改掉这类天赋');
      if (all) {
        if (skipped.length) lines.push(`病假不参加：${skipped.map(s => esc(s.name)).join('、')}`);
      } else {
        lines.push(`当前压力：<b>${Math.round(stu.stress)}</b> / ${STRESS_MAX}`);
      }
    }

    if (a.target === 'one' && healthyN > 1) {
      const allPassive = a.kind === 'relax' || mod === CAMP_ALL_MODULE;
      const label = allPassive ? CAMP_ALL_MODULE : esc(mod);
      const amount = allPassive
        ? `每科约 +${Math.round(PASSIVE_GAIN * PASSIVE_ALL_SHARE)} XP`
        : `约 +${PASSIVE_GAIN} XP`;
      lines.push(`其余 ${healthyN - 1} 人顺带自习「${label}」：${amount}（不额外消耗体力）`);
    }

    const needMoney = actMoneyNow(a);
    const costLine = a.id === 'camp' ? `体力 ${a.stamina} · ¥${needMoney} · 压力 +${a.stress}` : costText(a);
    const enoughStamina = state.stamina >= a.stamina;
    const enoughMoney = state.money >= needMoney;
    lines.push(enoughStamina
      ? `消耗：${costLine} ｜ 剩余体力 <b>${state.stamina}</b> → <b>${state.stamina - a.stamina}</b>`
      : `消耗：${costLine} ｜ 体力只有 <b>${state.stamina}</b> 点，需要 ${a.stamina} 点`);
    if (!enoughMoney) lines.push(`<span class="warn">经费不够：还差 ¥${needMoney - state.money}</span>`);

    return `<div class="preview">${lines.join('<br>')}</div>`;
  }

  /** v8 习题课：模式与风格选择（只列已解锁风格） */
  /** 习题模式选择：固定放在模块/风格选择器之前 */
  function renderDrillModePanel() {
    const modeId = DRILL_MODES[uiState.drillMode] ? uiState.drillMode : 'combo';
    const mode = DRILL_MODES[modeId];
    return `
      <div class="field">
        <div class="field-label"><span>习题模式</span><span>${esc(mode.name)} · 效率 ×${mode.eff.toFixed(2)} · 压力 +${mode.stress - 4} ~ +${mode.stress + 4}</span></div>
        <div class="picks drill-picks">
          ${Object.keys(DRILL_MODES).map(id => {
            const m = DRILL_MODES[id];
            return `<button class="pick" type="button" data-drillmode="${id}" aria-pressed="${modeId === id}"
              title="${esc(m.name)}：效率 ×${m.eff.toFixed(2)}，压力约 +${m.stress}${m.affinity ? '，受风格×模块亲和影响' : '，不受亲和影响'}">${esc(m.name)}</button>`;
          }).join('')}
        </div>
      </div>`;
  }

  /** 模块/风格/覆盖范围说明（模式选择在 renderDrillModePanel 中，排在最上面） */
  function renderDrillPanel() {
    const modeId = DRILL_MODES[uiState.drillMode] ? uiState.drillMode : 'combo';
    const styles = unlockedStyles();
    const curStyle = drillStyleId();
    const members = groupMembers();
    const styleTip = (st) => {
      const avg = Math.round(members.reduce((n, s) => n + styleProfOf(s, st.id), 0) / (members.length || 1));
      return `${st.name}：全组平均熟练 ${avg}/100（初始 4 个风格，考纲改革后解锁更多）`;
    };
    return `
      ${modeId === 'single' ? `
      <div class="field">
        <div class="field-label"><span>风格</span><span>${uiState.drillSingleAuto ? '自动轮换 5 种风格：每次练一个组合，双涨模块/风格熟练' : '只练模块熟练；想同时练风格可开自动遍历'}</span></div>
        <div class="picks drill-picks">
          <button class="pick" type="button" data-drill-single-auto="1" aria-pressed="${uiState.drillSingleAuto}">自动遍历风格</button>
          <button class="pick" type="button" data-drill-single-auto="0" aria-pressed="${!uiState.drillSingleAuto}">只练模块</button>
        </div>
      </div>` : modeId === 'mixed' ? `
      <div class="field">
        <div class="field-label"><span>覆盖范围</span><span>综合卷随机覆盖 2~4 科 + 2~3 种风格（结算时抽定，不需要选择模块/风格）</span></div>
      </div>` : `
      ${modeId === 'style' ? `
      <div class="field">
        <div class="field-label"><span>模块</span><span>${uiState.drillStyleAutoModule ? '自动轮换 5 个模块：每次练一个组合，双涨模块/风格熟练' : '只练风格熟练；想同时练模块可开自动遍历'}</span></div>
        <div class="picks drill-picks">
          <button class="pick" type="button" data-drill-auto-module="1" aria-pressed="${uiState.drillStyleAutoModule}">自动遍历模块</button>
          <button class="pick" type="button" data-drill-auto-module="0" aria-pressed="${!uiState.drillStyleAutoModule}">只练风格</button>
        </div>
      </div>` : ''}
      <div class="field">
        <div class="field-label"><span>风格</span><span>已解锁 ${styles.length} / ${STYLE_DEFS.length} · 风格熟练越高，对应风格题目得分越高</span></div>
        <div class="picks drill-picks">
          ${modeId === 'combo' ? `<button class="pick" type="button" data-drillstyle="auto" aria-pressed="${uiState.drillStyle === 'auto'}" title="已知亲和里选最优；没有已知时按练习次数最少轮换，自然发现">自动（已知最优/轮流发现）</button>` : ''}
          ${styles.length
            ? styles.map(st => `<button class="pick" type="button" data-drillstyle="${st.id}" aria-pressed="${uiState.drillStyle !== 'auto' && curStyle === st.id}" title="${esc(styleTip(st))}">${esc(st.short)}</button>`).join('')
            : '<span class="warn">没有已解锁风格</span>'}
        </div>
      </div>`}`;
  }

  /* ===== v8 切片 B：组级课表 / 调课弹窗 / 自动推进小结 ===== */

  const SCHEDULE_UI_ACTS = ['class', 'self', 'drill', 'camp', 'experiment', 'moduleExam', 'fullExam', 'sport', 'walk', 'meal'];
  const SCHEDULE_UI_LABEL = { class: '知识课', self: '复习', drill: '习题课', sport: '体育', walk: '散步', meal: '聚餐', camp: '外培', experiment: '实验课', moduleExam: '模块考试', fullExam: '综合考试' };

  /** 课表动作中文名（schedule 里的 act 与 ACTS 键名一致） */
  function scheduleActLabel(id) {
    const a = ACTS[id];
    return SCHEDULE_UI_LABEL[id] || (a && a.name) || String(id || '');
  }
  /** 槽位体力消耗：外培/考试 2 点，其余 1 点 */
  function scheduleSlotCost(slot) {
    const a = slot && ACTS[slot.act];
    return (a && a.stamina) || 1;
  }
  /** 考试槽位的实际费用（含同档连考热度） */
  function scheduleExamCost(slot) {
    const a = slot && ACTS[slot.act];
    if (!a || a.kind !== 'exam') return 0;
    const diff = DIFFS[slot.diff] ? slot.diff : 'prelim';
    const base = a.moneyByDiff ? (a.moneyByDiff[diff] || 0) : 0;
    const heat = state.heat[examHeatKey(a)] || 0;
    return Math.round(base * heatRule(diff).curve(heat));
  }
  /** 顶栏/课表卡共用的注意力读数（旧档缺字段时按默认值兜底） */
  function scheduleAttention() {
    const cap = state.attentionCap || ATTENTION.cap;
    const val = typeof state.attention === 'number' ? state.attention : ATTENTION.start;
    return { val: Math.max(0, Math.min(cap, val)), cap };
  }
  /** 课表槽位的次级说明（模块 / 习题模式+风格 / 减压） */
  function scheduleDetail(slot) {
    if (!slot) return '';
    const a = ACTS[slot.act];
    if (slot.act === 'drill') {
      const modeId = DRILL_MODES[slot.mode] ? slot.mode : 'combo';
      const mode = DRILL_MODES[modeId];
      const st = (STYLE_DEFS || []).find(x => x.id === slot.style);
      const mod = slot.mod || MODULES[0];
      if (modeId === 'single') return slot.style === 'auto' ? `单科自动遍历 · ${mod}（轮换风格）` : `${mode.name} · ${mod}`;
      if (modeId === 'mixed') return `${mode.name} · 随机 2~4 科`;
      if (modeId === 'style') return slot.mod === 'auto' ? `单风格自动遍历 · ${st ? st.name : '风格'}（轮换模块）` : `${mode.name} · ${st ? st.name : '风格'}`;
      if (slot.style === 'auto' || !st) {
        const auto = bestDrillStyle(mod);
        const info = affinityInfo(auto, mod);
        return `${mode.name} · ${mod} × 自动（${info.known ? '已确认' : '轮流发现'}）`;
      }
      return `${mode.name} · ${mod} × ${st.name}`;
    }
    if (slot.act === 'class' || slot.act === 'self') return slot.mod || MODULES[0];
    if (slot.act === 'camp') return `${slot.mod || MODULES[0]} · 按人数收费`;
    if (slot.act === 'experiment') {
      const lv = labLevel();
      const def = labDef(lv);
      return lv > 0 ? `实验室 Lv.${lv} · 知识上限 ${def.knowledgeCap}` : '还没有实验室';
    }
    if (slot.act === 'moduleExam' || slot.act === 'fullExam') {
      const diff = DIFFS[slot.diff] ? slot.diff : 'prelim';
      const money = scheduleExamCost(slot);
      return `${DIFFS[diff].name} · ${slot.act === 'moduleExam' ? (slot.mod || MODULES[0]) + ' · ' : ''}¥${money}`;
    }
    if (a && typeof a.stress === 'number') return `压力 ${a.stress}`;
    return '';
  }
  /** 取当前组的课表草稿；长度与体力上限不符时先复制一份真实课表 */
  function scheduleDraftOf() {
    const g = currentGroup();
    const want = g ? groupStaminaMax(g) : 3;
    if (!Array.isArray(uiState.scheduleDraft) || uiState.scheduleDraft.length !== want) {
      uiState.scheduleDraft = g ? groupSchedule(g).map(x => ({ ...x })) : [];
    }
    return uiState.scheduleDraft;
  }
  /** 切换动作后补齐该动作需要的字段（与引擎 normalizeSchedule 对齐） */
  function scheduleNormalizeSlot(prev, act) {
    const slot = { act };
    const mods = trainableModules();
    if (['class', 'self', 'drill', 'camp'].includes(act)) {
      slot.mod = (prev && mods.includes(prev.mod)) ? prev.mod : mods[0];
    }
    if (act === 'drill') {
      slot.mode = (prev && DRILL_MODES[prev.mode]) ? prev.mode : 'combo';
      const styles = unlockedStyles().map(x => x.id);
      slot.style = (prev && (prev.style === 'auto' || styles.includes(prev.style))) ? prev.style : 'auto';
      if (slot.mode === 'style') slot.mod = (prev && prev.mod === 'auto') ? 'auto' : 'auto';
    }
    if (act === 'moduleExam' || act === 'fullExam') {
      slot.diff = (prev && DIFFS[prev.diff]) ? prev.diff : 'prelim';
      if (act === 'moduleExam') slot.mod = (prev && mods.includes(prev.mod)) ? prev.mod : mods[0];
    }
    return slot;
  }

  function openSchedule() {
    const g = currentGroup();
    if (!g) return;
    uiState.scheduleDraft = groupSchedule(g).map(x => ({ ...x }));
    uiState.scheduleOpen = true;
    setMsg('', '');
    render();
  }
  function closeSchedule() {
    uiState.scheduleOpen = false;
    uiState.scheduleDraft = null;
    render();
  }
  function saveSchedule() {
    const g = currentGroup();
    if (!g) return;
    const r = setGroupSchedule(g.id, scheduleDraftOf());
    if (!r || !r.ok) {
      setMsg((r && r.msg) || '调课失败。', 'bad');
      render();
      return;
    }
    uiState.scheduleOpen = false;
    uiState.scheduleDraft = null;
    setMsg('课表已更新，下次结算生效。', 'ok');
    render();
  }
  function closeAutoSummary() {
    uiState.autoSummaryOpen = false;
    render();
  }
  /** 按课表自动推进到下一个暂停点（事件/比赛/考试/阈值/4 周复盘） */
  function doAutoAdvance() {
    if (state.ended) { render(); return; }
    const r = advanceToNextStop(AUTO_ADVANCE.maxWeeks);
    if (!r) return;
    if (r.weeks > 0) {
      uiState.autoSummaryOpen = true;
      setMsg('', '');
    } else {
      // 返回 0 周时不能假装推进成功：把原因说清楚（事件/招生/高压等）
      uiState.autoSummaryOpen = false;
      const reason = (r.reason && r.reason.text) || '先处理当前弹窗或事件。';
      setMsg('没有推进：' + reason, 'bad');
    }
    render();
  }

  /** 主界面课表卡：槽位 / 调课入口 */
  function renderScheduleCard() {
    const g = currentGroup();
    if (!g) return '';
    const list = groupSchedule(g);
    const cap = groupStaminaMax(g);
    const att = scheduleAttention();
    const weekCost = list.reduce((n, s) => n + scheduleSlotCost(s), 0);
    const examMoney = list.reduce((n, s) => n + scheduleExamCost(s), 0);
    const onlySport = list.length > 0 && list.every(s => s && s.act === 'sport');
    const rows = list.map((slot, i) => {
      const locked = !!(slot && ((slot.act === 'camp' && !state.campUnlocked) || (slot.act === 'experiment' && labLevel() < 1)));
      const detail = scheduleDetail(slot);
      const mc = slot && slot.mod ? modColorOf(slot.mod) : '#c9b494';
      return `
        <div class="schedule-slot" style="border-left:5px solid ${mc}">
          <span class="schedule-idx">${i + 1}</span>
          <span class="schedule-act">${esc(scheduleActLabel(slot && slot.act))}${locked ? ' <span class="schedule-lock">未解锁</span>' : ''}</span>
          <span class="schedule-meta">${esc(detail)}</span>
          <span class="schedule-cost">⚡${scheduleSlotCost(slot)}</span>
        </div>`;
    }).join('');
    return `
      <div class="card schedule-card">
        <div class="card-head">
          <span class="card-title">${esc(g.name)} · 课表</span>
          <span class="card-note">${list.length} 槽位 · 按课表自动执行</span>
        </div>
        <div class="schedule-list">${rows || '<div class="roster-empty">这一组还没有学生，课表暂时不会执行。</div>'}</div>
        <div class="schedule-foot">
          ${autoMode() ? '' : `<button class="btn-primary schedule-run" type="button" data-run-schedule="1" ${list.length && state.stamina > 0 && groupMembers().length ? '' : 'disabled'} title="按当前课表执行本周安排（消耗体力，不推进周）">执行安排</button>`}
          <button class="btn-ghost schedule-edit" type="button" data-schedule-open="1">调课 ⚡${ATTENTION.scheduleCost}</button>
          <span class="schedule-note">${autoMode() ? '自动推进时按课表执行；调课下次结算生效' : '执行安排只跑当前组课表，不推进周；调课下次结算生效'}</span>
        </div>
        <div class="schedule-hint">当前注意力 ⚡ ${att.val}/${att.cap} · 本周预计消耗 ⚡${weekCost}${weekCost > cap ? '（超出体力，后面的槽位会自动跳过）' : ''}${examMoney > 0 ? ` · 考试费约 ¥${examMoney}` : ''}${onlySport ? ' · 全是放松课，学习收益为 0' : ''}</div>
      </div>`;
  }

  /** 课表编辑弹窗：动作 / 模块 / 习题模式 / 风格 chips */
  function renderScheduleModal() {
    if (!uiState.scheduleOpen) return '';
    const g = currentGroup();
    if (!g) return '';
    const draft = scheduleDraftOf();
    const att = scheduleAttention();
    const cost = ATTENTION.scheduleCost;
    const cap = groupStaminaMax(g);
    const totalCost = draft.reduce((n, s) => n + scheduleSlotCost(s), 0);
    const examMoney = draft.reduce((n, s) => n + scheduleExamCost(s), 0);
    const styles = unlockedStyles();
    const schedMods = trainableModules();
    const rows = draft.map((slot, i) => {
      const act = slot && slot.act;
      const expReady = experimentUnlocked() && labLevel() >= 1;
      const actChips = SCHEDULE_UI_ACTS.filter(id => id !== 'experiment' || expReady || act === 'experiment').map(id =>
        `<button class="pick" type="button" data-schedule-act="${id}" data-schedule-slot="${i}" aria-pressed="${act === id}"${id === 'experiment' && !expReady ? ' disabled title="需要实验室 + 第 1 次考纲改革预告"' : ''}>${scheduleActLabel(id)}</button>`).join('');
      let extra = '';
      if (['class', 'self', 'camp'].includes(act)) {
        const modBtns = schedMods.map(m =>
          `<button class="pick" type="button" data-schedule-mod="${esc(m)}" data-schedule-slot="${i}" aria-pressed="${(slot.mod || schedMods[0]) === m}">${esc(m)}</button>`).join('');
        const allBtn = act === 'self'
          ? `<button class="pick" type="button" data-schedule-mod="${CAMP_ALL_MODULE}" data-schedule-slot="${i}" aria-pressed="${slot.mod === CAMP_ALL_MODULE}">全科复习</button>`
          : '';
        extra += `<div class="schedule-field"><span class="schedule-field-label">模块</span><div class="picks">${modBtns}${allBtn}</div></div>`;
      }
      if (act === 'drill') {
        const drillMode = DRILL_MODES[slot.mode] ? slot.mode : 'combo';
        extra += `<div class="schedule-field"><span class="schedule-field-label">模式</span><div class="picks">${Object.keys(DRILL_MODES).map(id =>
          `<button class="pick" type="button" data-schedule-drillmode="${id}" data-schedule-slot="${i}" aria-pressed="${(slot.mode || 'combo') === id}" title="${esc(DRILL_MODES[id].name)}：效率 ×${DRILL_MODES[id].eff.toFixed(2)}，压力约 +${DRILL_MODES[id].stress}">${esc(DRILL_MODES[id].name)}</button>`).join('')}</div></div>`;
        if (drillMode !== 'style' && drillMode !== 'mixed') extra += `<div class="schedule-field"><span class="schedule-field-label">模块</span><div class="picks">${schedMods.map(m =>
          `<button class="pick" type="button" data-schedule-mod="${esc(m)}" data-schedule-slot="${i}" aria-pressed="${(slot.mod || schedMods[0]) === m}">${esc(m)}</button>`).join('')}</div></div>`;
        if (drillMode === 'mixed') extra += `<div class="schedule-field"><span class="schedule-field-label">覆盖范围</span><span class="schedule-hintbad">随机 2~4 科 + 2~3 种风格（结算时抽定，不需要选择）</span></div>`;
        if (drillMode === 'single') extra += `<div class="schedule-field"><span class="schedule-field-label">风格</span><div class="picks">
          <button class="pick" type="button" data-schedule-style="auto" data-schedule-slot="${i}" aria-pressed="${slot.style === 'auto'}">自动遍历 5 种风格</button>
          <button class="pick" type="button" data-schedule-style="manual" data-schedule-slot="${i}" aria-pressed="${slot.style !== 'auto'}">只练模块</button>
        </div></div>`;
        if (drillMode === 'style') extra += `<div class="schedule-field"><span class="schedule-field-label">模块</span><div class="picks">
          <button class="pick" type="button" data-schedule-mod="auto" data-schedule-slot="${i}" aria-pressed="${slot.mod === 'auto'}">自动遍历 5 个模块</button>
          <button class="pick" type="button" data-schedule-mod="manual" data-schedule-slot="${i}" aria-pressed="${slot.mod !== 'auto'}">只练风格</button>
        </div></div>`;
        if (drillMode !== 'single' && drillMode !== 'mixed') extra += `<div class="schedule-field"><span class="schedule-field-label">风格</span><div class="picks">${styles.length
          ? (drillMode === 'combo' ? `<button class="pick" type="button" data-schedule-style="auto" data-schedule-slot="${i}" aria-pressed="${slot.style === 'auto'}" title="按模块自动选亲和最高的已解锁风格">自动</button>` : '') + styles.map(st => `<button class="pick" type="button" data-schedule-style="${st.id}" data-schedule-slot="${i}" aria-pressed="${slot.style === st.id}" title="${esc(st.name)}：对应风格题目得分最高 ±10%">${esc(st.short)}</button>`).join('')
          : '<span class="warn">没有已解锁风格</span>'}</div></div>`;
      }
      if (act === 'experiment') {
        const lv = labLevel();
        const def = labDef(lv);
        extra += `<div class="schedule-field"><span class="schedule-field-label">实验</span><span class="schedule-hintbad">${lv > 0 ? `实验室 Lv.${lv} · 知识上限 ${def.knowledgeCap} / 熟练上限 ${def.profCap}` : '还没有实验室，无法排实验课'}</span></div>`;
      }
      if (act === 'moduleExam' || act === 'fullExam') {
        const diff = DIFFS[slot.diff] ? slot.diff : 'prelim';
        extra += `<div class="schedule-field"><span class="schedule-field-label">难度</span><div class="picks">${Object.keys(DIFFS).map(id =>
          `<button class="pick" type="button" data-schedule-diff="${id}" data-schedule-slot="${i}" aria-pressed="${diff === id}">${DIFFS[id].name}</button>`).join('')}</div></div>`;
        if (act === 'moduleExam') {
          extra += `<div class="schedule-field"><span class="schedule-field-label">模块</span><div class="picks">${MODULES.map(m =>
            `<button class="pick" type="button" data-schedule-mod="${esc(m)}" data-schedule-slot="${i}" aria-pressed="${(slot.mod || MODULES[0]) === m}">${esc(m)}</button>`).join('')}</div></div>`;
        }
        extra += `<div class="schedule-field"><span class="schedule-field-label">费用</span><span class="schedule-hintbad">体力 2 · 考试费 ¥${scheduleExamCost(slot)}（同档连考会涨价；经费不足自动跳过）</span></div>`;
      }
      return `
        <div class="schedule-edit-slot">
          <div class="schedule-edit-head">
            <span class="schedule-idx">${i + 1}</span>
            <b>${esc(scheduleActLabel(act))}</b>
            <span class="schedule-edit-cost">体力 ${scheduleSlotCost(slot)}</span>
          </div>
          <div class="picks schedule-act-picks">${actChips}</div>
          ${extra}
        </div>`;
    }).join('');
    const warns = [];
    if (draft.some(s => s && s.act === 'camp')) {
      if (!state.campUnlocked) warns.push('外培未解锁：这个槽位自动执行时会失败跳过，先到行政楼解锁外培资质。');
      warns.push('外培按人数扣费，排课前先确认经费够。');
    }
    if (draft.some(s => s && s.act === 'experiment') && labLevel() < 1) {
      warns.push('还没有实验室：实验课槽位会执行失败，先在行政楼建实验室。');
    }
    if (draft.some(s => s && s.act === 'experiment') && !experimentUnlocked()) {
      warns.push('实验课要等第 1 次考纲改革预告后才开放。');
    }
    if (examMoney > 0) {
      warns.push(`课表含考试：本周预计考试费 ¥${examMoney}，自动执行时按难度与连考热度扣费。`);
      if (examMoney > state.money) warns.push('当前经费不足：考试槽位可能执行失败，建议先攒经费或降低难度。');
    }
    return `
      <div class="schedule-overlay">
        <div class="schedule-panel">
          <div class="schedule-head">
            <span class="card-title">编辑课表 · ${esc(g.name)}</span>
            <span class="schedule-head-note">调课消耗 ⚡${cost} 注意力</span>
          </div>
          <div class="schedule-body">
            ${rows || '<div class="roster-empty">这一组还没有可安排的槽位。</div>'}
            <div class="schedule-est">预计消耗 <b>⚡${cost}</b> 注意力 · 当前注意力 <b>⚡ ${att.val}/${att.cap}</b> · 课表体力合计 <b>⚡${totalCost}/${cap}</b>${examMoney > 0 ? ` · 考试费约 <b>¥${examMoney}</b>` : ''}</div>
            <div class="schedule-note2">调课下次结算生效，不会改变本周已经执行的安排。保存后注意力 −${cost}。${warns.map(w => `<br><span class="schedule-warn">${esc(w)}</span>`).join('')}</div>
          </div>
          <div class="schedule-actions">
            <button class="btn-ghost" type="button" data-schedule-cancel="1">取消</button>
            <button class="btn-primary schedule-save" type="button" data-schedule-save="1">保存课表</button>
          </div>
        </div>
      </div>`;
  }

  /** 自动推进小结（推进周数 / 暂停原因 / 最近摘要 / 当前周次与注意力） */
  function renderAutoSummaryModal() {
    if (!uiState.autoSummaryOpen) return '';
    const last = state.lastAutoAdvance;
    if (!last) return '';
    const wi = weekInfo(state.week);
    const att = scheduleAttention();
    const reason = (last.reason && last.reason.text) || `已推进 ${last.weeks} 周。`;
    const items = (last.summaries || []).slice(0, 12).map(t => `<li>${logHtml(t)}</li>`).join('');
    return `
      <div class="auto-summary-overlay">
        <div class="auto-summary-panel">
          <div class="auto-summary-head">
            <b>自动推进小结</b>
            <span>本次推进 ${last.weeks} 周</span>
            <button class="btn-ghost" type="button" data-auto-summary-close="1">关闭</button>
          </div>
          <div class="auto-summary-body">
            <div class="auto-summary-line">当前：<b>${wi.label} · ${wi.turnName}</b>（第 ${state.week} 回合）</div>
            <div class="auto-summary-reason">暂停原因：${esc(reason)}</div>
            <div class="auto-summary-stats">注意力 ⚡ ${att.val}/${att.cap} · ${esc(currentGroup().name)}体力 ${state.stamina}/${groupStaminaMax()} · 经费 ¥${state.money}</div>
            ${items ? `<div class="auto-summary-log"><div class="auto-summary-label">最近摘要</div><ul>${items}</ul></div>` : '<div class="auto-summary-label">本次没有产生新日志。</div>'}
          </div>
          <button class="btn-primary auto-summary-close" type="button" data-auto-summary-close="1">继续</button>
        </div>
      </div>`;
  }

  /** 外培 4 类 chips：模块 / 风格 / 实验 / 综合集训（实验需改革预告） */
  function renderCampPanel() {
    const cur = campTypeNow();
    const heads = Math.max(1, groupMembers().length);
    const expOk = experimentUnlocked();
    const chips = Object.keys(CAMP_TYPES).map(id => {
      const t = CAMP_TYPES[id];
      const locked = id === 'exp' && !expOk;
      const price = Math.round((t.moneyPerHead || CAMP_PER_STUDENT) * heads);
      const tip = `${t.name}：¥${price}（本组 ${heads} 人）${id === 'exp' ? ' · 实验知识可练到 S' : id === 'mixed' ? ' · 覆盖五科' : ''}${locked ? ' · 第 1 次考纲改革预告后解锁' : ''}`;
      return `<button class="pick" type="button" data-camp-type="${id}" aria-pressed="${cur === id}"${locked ? ' disabled' : ''} title="${esc(tip)}">${esc(t.name)}</button>`;
    }).join('');
    const hint = !expOk
      ? '<div class="camp-hint bad">实验外培：第 1 次考纲改革预告后解锁</div>'
      : cur === 'mixed'
        ? '<div class="camp-hint">综合集训自动按「全模块」计价与训练</div>'
        : cur === 'exp'
          ? '<div class="camp-hint">实验外培：实验知识可练到 S，实验题固定 80 分</div>'
          : '';
    return `
      <div class="field camp-panel">
        <div class="field-label"><span>外培类型</span><span>本组 ${heads} 人 · 合计 <b>¥${campCostNow()}</b></span></div>
        <div class="picks camp-type-picks">${chips}</div>
        ${hint}
      </div>`;
  }

  /** 风格外培：选择要练的风格（只涨该风格熟练） */
  function renderCampStylePanel() {
    if (campTypeNow() !== 'style') return '';
    const styles = unlockedStyles();
    const cur = campStyleNow();
    return `
      <div class="field">
        <div class="field-label"><span>训练风格</span><span>已解锁 ${styles.length} / ${STYLE_DEFS.length} · 只涨风格熟练</span></div>
        <div class="picks drill-picks">
          ${styles.length
            ? styles.map(st => `<button class="pick" type="button" data-camp-style="${st.id}" aria-pressed="${cur === st.id}" title="${esc(st.name)}：对应风格题目最多 ±10%">${esc(st.short)}</button>`).join('')
            : '<span class="warn">没有已解锁风格</span>'}
        </div>
      </div>`;
  }

  function renderActionCard() {
    const sprint = finalSprintActive();
    const fs = sprint ? state.finalSprint : null;
    if (sprint) {
      const allowed = ['self', 'class', 'drill', 'camp', 'experiment', 'moduleExam', 'fullExam', 'selfExam', 'walk', 'sport', 'meal'];
      if (!allowed.includes(uiState.act)) uiState.act = 'class';
      const fsH = finalSprintHealthy();
      if (fsH.length && !fsH.some(x => x.id === uiState.sid)) uiState.sid = fsH[0].id;
    }
    if (uiState.act === 'selfExam' && !selfExamActionVisible()) uiState.act = 'fullExam';
    const a = ACTS[uiState.act];
    const campKind = a.id === 'camp' ? campTypeNow() : null;
    const drillModeNow = a.kind === 'drill' ? (DRILL_MODES[uiState.drillMode] ? uiState.drillMode : 'combo') : null;
    const showModulePick = (a.kind === 'study' && !(a.id === 'camp' && (campKind === 'exp' || campKind === 'mixed'))) || a.exam === 'module' || (a.kind === 'drill' && drillModeNow !== 'style' && drillModeNow !== 'mixed');
    const sel = findStudent(uiState.sid);
    const needMoney = actMoneyNow(a);
    const staminaNow = sprint ? (fs.energy || 0) : state.stamina;
    const ok = staminaNow >= a.stamina && state.money >= needMoney &&
      (a.id !== 'camp' || state.campUnlocked) &&
      (a.id !== 'camp' || campKind !== 'exp' || experimentUnlocked()) &&
      (a.kind !== 'experiment' || (experimentUnlocked() && labLevel() >= 1)) &&
      (a.id !== 'selfExam' || !!selectedSelfPaper()) &&
      (a.target === 'all' ? healthyStudents().length > 0 : !!sel && !sel.sick);
    const head = sprint ? `
        <div class="card-head">
          <span class="card-title">决赛冲刺 · 第 ${fs.turn}/2 回合</span>
          <span class="card-note">冲刺体力 ${fs.energy} / ${fs.maxEnergy}</span>
        </div>
        <div class="sprint-strip">
          ${finalSprintFinalists().map(s => `<span class="sprint-chip${s.sick || s.leave ? ' off' : ''}">${esc(s.name)}<small>${esc((state.groups.find(g => g.id === s.groupId) || {}).name || '—')} · ${s.sick ? '病假' : s.leave ? '请假' : '压力 ' + Math.round(s.stress || 0)}</small></span>`).join('')}
          <span class="note">仅作用于全国决赛入围者；不消耗原组体力 · ${esc(weekInfo(state.week).label)} ${esc(weekInfo(state.week).turnName)}</span>
        </div>` : `
        <div class="card-head">
          <span class="card-title">${esc(weekInfo(state.week).label)} ${esc(weekInfo(state.week).turnName)} · 本周安排 · ${esc(currentGroup().name)}</span>
          <span class="card-note">体力 ${state.stamina} / ${groupStaminaMax()}</span>
        </div>`;
    const foot = sprint ? `<div class="sprint-actions">
        <button class="btn-ghost" type="button" data-sprint-next="1">${fs.turn < 2 ? (fs.energy > 0 ? '结束本回合 → 第 2 回合' : '进入第 2 冲刺回合') : '结束冲刺 → 进入 11 月'}</button>
        <button class="btn-ghost" type="button" data-sprint-skip="1">放弃剩余冲刺</button>
      </div>` : '';

    return `
      <div class="card sprint-card${sprint ? ' active' : ''}">
        ${head}
        <div class="acts">${renderActs()}</div>
        ${a.kind === 'drill' ? renderDrillModePanel() : ''}
        ${a.id === 'camp' ? renderCampPanel() : ''}
        ${a.id === 'selfExam' ? renderSelfExamPanel() : a.kind === 'experiment' ? `
        <div class="field">
          <div class="field-label"><span>实验操作</span><span>无风格 · 只能外培或实验室训练</span></div>
        </div>` : showModulePick ? `
        <div class="field">
          <div class="field-label"><span>${a.kind === 'drill' ? '习题模块' : a.exam === 'module' ? '考试模块' : (a.id === 'camp' ? '外培模块' : '知识模块')}</span><span>${a.kind === 'drill' && drillModeNow === 'mixed' ? '综合卷会再自动覆盖 2 科' : (a.target === 'all' ? (sprint ? '作用于全体健康决赛入围者' : '作用于全体学生') : '作用于所选学生')}</span></div>
          <div class="picks">
            ${trainableModules().map(m => `<button class="pick" type="button" data-mod="${esc(m)}" aria-pressed="${uiState.mod === m}">${esc(m)}</button>`).join('')}
            ${(a.id === 'camp' || a.id === 'self') ? `<button class="pick" type="button" data-mod="${CAMP_ALL_MODULE}" aria-pressed="${uiState.mod === CAMP_ALL_MODULE}">${a.id === 'self' ? '全科复习' : CAMP_ALL_MODULE}</button>` : ''}
          </div>
        </div>` : `
        <div class="field">
          <div class="field-label"><span>知识模块</span><span>${a.kind === 'exam' ? '综合考试不需要选模块' : a.id === 'camp' ? (campKind === 'mixed' ? '综合集训覆盖五科' : '实验外培固定训练实验操作') : '放松不需要选模块'}</span></div>
        </div>`}
        ${a.kind === 'drill' && drillModeNow === 'style' ? `
        <div class="field">
          <div class="field-label"><span>模块</span><span>单风格练习只练风格熟练，不需要选择模块</span></div>
        </div>` : ''}
        ${a.kind === 'drill' && drillModeNow === 'mixed' ? `
        <div class="field">
          <div class="field-label"><span>覆盖范围</span><span>综合卷随机覆盖 2~4 科 + 2~3 种风格，不需要选择模块/风格</span></div>
        </div>` : ''}
        ${a.id === 'camp' ? renderCampStylePanel() : ''}
        ${a.kind === 'drill' ? renderDrillPanel() : ''}
        ${a.id === 'camp' ? `
        <div class="field">
          <div class="field-label"><span>训练难度</span><span>实际会上下浮动一档</span></div>
          <div class="picks">
            ${TIERS.map(t => `<button class="pick" type="button" data-campdiff="${t}" aria-pressed="${uiState.campDiff === t}">${t}</button>`).join('')}
          </div>
        </div>` : ''}
        ${a.kind === 'exam' && a.exam !== 'self' ? `
        <div class="field">
          <div class="field-label"><span>试卷难度</span><span>${(DIFFS[uiState.diff] || DIFFS.prelim).desc}</span></div>
          <div class="picks">
            ${DIFF_ORDER.map(id => `<button class="pick" type="button" data-diff="${id}" aria-pressed="${uiState.diff === id}">${DIFFS[id].name}</button>`).join('')}
          </div>
        </div>` : ''}
        ${renderPreview()}
        <button class="btn-primary" type="button" data-exec="1" ${ok ? '' : 'disabled'}>${sprint ? '执行冲刺行动' : '执行安排'}</button>
        ${foot}
        <div class="msg ${uiMsg.tone}" aria-live="polite">${uiMsg.text}</div>
      </div>
    `;
  }

  function renderWeekCard() {
    if (finalSprintActive()) {
      const fs = state.finalSprint;
      return `
      <div class="card week-card" id="weekCard">
        <div class="week-line">
          <span class="k">${weekInfo(state.week).label} · 决赛冲刺 ${fs.turn}/2 回合</span>
          <span class="v tabnum">${fs.energy} 点</span>
        </div>
        <div class="week-note">
          冲刺体力仅作用于全国决赛入围者，不消耗原组体力。<br>
          剩余冲刺回合 ${Math.max(0, 3 - fs.turn)}；进入 11 月后未用体力作废。<br>
          本阶段不触发周薪、维护、月度评审或知识衰减。
        </div>
      </div>`;
    }
    const left = state.stamina;
    const critical = state.students.filter(s => !s.sick && s.stress > STRESS_MAX);
    // 月度成长评审：每月最后 1 回合结算
    const nextReview = nextMonthlyReviewWeek(state.week);
    const rwInfo = weekInfo(nextReview);
    const reviewWhen = nextReview === state.week
      ? '本回合结算后进行月度成长评审'
      : `下次月度成长评审：${rwInfo.label} ${rwInfo.turnName}（还有 ${nextReview - state.week} 回合）`;
    const mockHint = `${reviewWhen} · 按全队本月等级提升发关系点`;
    const subLeft = Math.max(0, (typeof SUBSIDY !== 'undefined' ? SUBSIDY.early.weeks : 72) - state.week + 1);
    const subLine = subLeft > 0 ? `<br>教育局补贴期：剩 ${subLeft} 回合 · 本周 +¥${newbieSubsidy(state)}` : '';
    const pendingSprint = state.finalSprint && state.finalSprint.phase === 'pending' && state.finalSprint.qualified && state.finalSprint.qualified.length;
    const sprintPendingLine = pendingSprint ? `<br><b style="color:#9a5b12">决赛冲刺预告：${state.finalSprint.qualified.length} 名全国决赛入围者；完成 10 月最后 1 个正常回合后，将开启 2 个额外冲刺回合（仅入围者）。</b>` : '';
    return `
      <div class="card week-card" id="weekCard">
        <div class="week-line">
          <span class="k">${weekInfo(state.week).label} · ${weekInfo(state.week).turnName} · ${esc(currentGroup().name)}</span>
          <span class="v tabnum">${left} 点</span>
        </div>
        <div class="week-note">
          ${left > 0 ? `推进后剩余 ${left} 点体力将作废。` : '本周体力已用尽。'}<br>
          ${mockHint}${subLine}${sprintPendingLine}
          ${critical.length ? `<br><b style="color:#b42318">${critical.map(s => esc(s.name)).join('、')} 压力已超 100，本周结算会病倒。</b>` : ''}
        </div>
      </div>
    `;
  }

  function renderContestCard() {
    const hist = state.contestHistory || [];
    const viewing = uiState.contestView;
    let e = null;
    if (viewing != null && hist[viewing]) e = hist[viewing];
    else if (state.lastContest && state.lastContest.week === state.week - 1) e = state.lastContest;
    if (!e) return '';
    const year = seasonOf(e.week);
    const rows = (e.results || []).map(r => `
      <tr>
        <td class="exam-name">${esc(r.name)}</td>
        <td class="tabnum">${r.total}</td>
        <td class="tabnum">${r.rank ? `#${r.rank}` : '—'}${r.totalN ? ` / ${r.totalN}` : ''}</td>
        <td>${r.award ? `<span class="award-tag">${r.award}</span>` : '—'}</td>
      </tr>`).join('');
    // 省复赛晋级名单写在 qualifiedIds，全国决赛的晋级（集训队）写在 teamIds
    const advIds = e.id === 'prov' ? e.qualifiedIds : e.teamIds;
    const adv = (advIds || []).length;
    const passSet = new Set(e.passedIds || []);
    const awardOf = (r) => {
      if (e.id === 'city') return passSet.has(r.sid) ? '<span class="award-tag ok">达标</span>' : '<span class="award-tag bad">未达标</span>';
      return r.award ? `<span class="award-tag">${r.award}</span>` : '';
    };
    const counts = {};
    Object.entries(e.awards || {}).forEach(([k, list]) => { counts[k] = list.length; });
    let summary = '';
    if (e.id === 'city') {
      summary = `参赛 <b>${(e.results || []).length}</b> 人 · 达标 <b>${passSet.size}</b> 人`;
    } else if (e.id === 'prov') {
      summary = `省一 <b>${counts['一等'] || 0}</b> · 省二 <b>${counts['二等'] || 0}</b> · 晋级全国决赛 <b>${adv}</b> 人 · 奖金 <b class="up">¥${e.reward || 0}</b>${e.bonus ? `（即发 ¥${e.bonus.immediate} · 月发 ¥${e.bonus.per}×${e.bonus.months}）` : ''} · 全省 ${e.fieldSize || '—'} 人` + (adv > 0 ? `<br><b style="color:#9a5b12">决赛冲刺：${adv} 名入围者将在 10 月正常 2 回合后，额外获得 2 个共享体力的冲刺回合（仅作用于入围者，不消耗原组体力）。</b>` : '');
    } else {
      summary = `金牌 <b>${counts['金牌'] || 0}</b> · 银牌 <b>${counts['银牌'] || 0}</b> · 铜牌 <b>${counts['铜牌'] || 0}</b> · 集训队 <b>${adv}</b> 人 · 奖金 <b class="up">¥${e.reward || 0}</b>${e.bonus ? `（即发 ¥${e.bonus.immediate} · 月发 ¥${e.bonus.per}×${e.bonus.months}）` : ''}`;
    }
    const rankLabel = e.id === 'nation' ? '全国决赛排名' : '省复赛排名';
    const rows2 = (e.results || []).map(r => `
      <div class="contest-item">
        <div class="ci-name">${esc(r.name)}</div>
        <div class="ci-qs">${(r.qs || []).map(q => qChipHtml(q)).join('')}</div>
        <div class="ci-score"><b>${r.total}</b>${e.id === 'city' ? '' : `<span class="ci-rank" title="${rankLabel}">${r.rank ? `#${r.rank}${r.totalN ? ' / ' + r.totalN : ''}` : ''}</span>`}${awardOf(r)}</div>
      </div>`).join('');
    // ---- 发售式抬头：成品 + 评价 + 比较 ----
    const best = (e.results || []).slice().sort((a, b) => b.total - a.total)[0] || null;
    let bestQ = null;
    (best && best.qs ? best.qs : []).forEach(q => {
      if (!q || !q.points) return;
      if (!bestQ || (q.score / q.points) > (bestQ.score / bestQ.points)) bestQ = q;
    });
    const histStand = state.standingHistory || [];
    const after = histStand.find(h => h.w === e.week) || (e.week === state.week - 1 ? state.standing : null);
    const before = histStand.filter(h => h.w < e.week).slice(-1)[0];
    const rankDelta = (after && before && after.rank && before.rank) ? before.rank - after.rank : null;
    const rankTxt = (after && after.rank)
      ? `赛后省内名次（周榜，非本场名次）<b>${before && before.rank ? before.rank : '—'}</b> → <b>${after.rank}</b>` + (rankDelta === null ? '' : rankDelta > 0 ? ` <b class="up">↑${rankDelta}</b>` : rankDelta < 0 ? ` <b class="down">↓${-rankDelta}</b>` : ' <span class="note">持平</span>')
      : '';
    const big = e.id === 'city'
      ? `${passSet.size} 人达标`
      : e.id === 'prov'
        ? `${adv} 人进省队`
        : `${adv} 人进集训队`;
    const styleName = bestQ && bestQ.style ? (styleDefOf(bestQ.style) || {}).name || '' : '';
    const comment = e.empty ? '' : (e.id === 'city'
      ? (passSet.size === (e.results || []).length ? '「全员过线，算是开了个好头。」' : '「有人掉队了，回去得盯一盯。」')
      : e.id === 'prov'
        ? ((counts['一等'] || 0) > 0 ? '「有省一，评委总算记住我们学校了。」' : adv > 0 ? '「进了省队，下一步看决赛。」' : '「没进省队，差在熟练度上。」')
        : ((counts['金牌'] || 0) > 0 ? '「金牌到手，这两年没白熬。」' : adv > 0 ? '「集训队，算是摸到顶了。」' : '「决赛还是差一口气。」'));
    const bestLine = best
      ? `最高分 <b>${esc(best.name)}</b> ${best.total}${best.rank ? `（${e.id === 'nation' ? '全国' : '全省'}第 ${best.rank}）` : ''}${bestQ ? ` · ${esc(bestQ.module)}${styleName ? '·' + esc(styleName) : ''} 答得最好` : ''}`
      : '';
    return `
      <div class="card contest-result">
        <div class="card-head">
          <span class="card-title">赛事成绩 · ${esc(e.name)} <span class="kind-badge official">正式比赛</span>${viewing != null ? '<span class="kind-badge manual">历史</span>' : ''}</span>
          <span class="card-note">第 ${year} 年 · 第 ${e.week} 回合${(!e.empty && (e.results || []).length && Array.isArray(e.paper) && e.paper.length && Engine.api.buildLiveReplay) ? ` <button class="link-btn" data-live-replay="c:${e.week}:${e.id}" type="button">回看直播</button>` : ''}${viewing != null ? ' <button class="link-btn" data-contest-back="1" type="button">返回最近</button>' : ''}</span>
        </div>
        ${e.empty
          ? '<div class="roster-empty">没有学生晋级，本届弃赛。</div>'
          : `<div class="rel">
              <div class="rel-big">${big}</div>
              <div class="rel-line">${bestLine}</div>
              ${rankTxt ? `<div class="rel-line">${rankTxt}</div>` : ''}
              <div class="rel-quote">${comment}</div>
            </div>
            ${(e.aces && e.aces.length) ? `<div class="ace-board">${e.aces.slice().sort((a, b) => a.rank - b.rank).slice(0, 6).map(a => `<div class="ace-row${a.rank <= 3 ? ' top' : ''}"><b>#${a.rank}</b><span>${esc(a.name)}</span><em>${esc(a.school)}</em><strong>${a.score}</strong></div>`).join('')}</div>` : ''}
            ${renderExamDiagnosis(e)}
            <div class="contest-summary">${summary}</div>
            <div class="contest-list">${rows2}</div>`}
      </div>`;
  }


  /* ===== 邀请赛结果：发售式抬头 ===== */
  function renderInviteResult() {
    const e = state.lastInvite;
    if (!e || e.week !== state.week - 1) return '';
    const tierTxt = ['前列', '中段', '参与'][e.tier] || '参与';
    const best = (e.entries || []).slice().sort((a, b) => b.total - a.total)[0] || null;
    let bestQ = null;
    (best && best.qs ? best.qs : []).forEach(q => {
      if (!q || !q.points) return;
      if (!bestQ || (q.score / q.points) > (bestQ.score / bestQ.points)) bestQ = q;
    });
    const styleName = bestQ && bestQ.style ? (styleDefOf(bestQ.style) || {}).name || '' : '';
    const quote = e.tier === 0 ? '「这一场打出了水平，值了。」' : e.tier === 1 ? '「中规中矩，还有空间。」' : '「见世面了，但差距也看清了。」';
    return `<div class="card contest-result">
      <div class="card-head">
        <span class="card-title">${esc(e.name)} <span class="kind-badge mock">邀请赛</span></span>
        <span class="card-note">第 ${seasonOf(e.week)} 年 · 第 ${e.week} 回合</span>
      </div>
      <div class="rel">
        <div class="rel-big">${tierTxt}</div>
        <div class="rel-line">${best ? `最高分 <b>${esc(best.name)}</b> ${best.total}${bestQ ? ` · ${esc(bestQ.module)}${styleName ? '·' + esc(styleName) : ''} 答得最好` : ''}` : ''}</div>
        <div class="rel-line">奖金 <b class="up">+¥${e.money}</b>${e.bonus ? `（即发 ¥${e.bonus.immediate} · 月发 ¥${e.bonus.per}×${e.bonus.months}）` : ''} · 关系点 <b>+${e.rep}</b> · 名声 <b>+${e.fame}</b></div>
        <div class="rel-quote">${quote}</div>
      </div>
    </div>`;
  }


  /* ===== 发售式结果弹窗：比赛 / 邀请赛 ===== */
  function renderResultModal() {
    const c = state.lastContest;
    const i = state.lastInvite;
    const cShow = c && c.week === state.week - 1 && uiState.resultDismissed !== ('c' + c.week);
    const iShow = i && !cShow && i.week === state.week - 1 && uiState.resultDismissed !== ('i' + i.week);
    if (!cShow && !iShow) return '';
    const body = cShow ? renderContestCard() : renderInviteResult();
    if (!body) return '';
    return `<div class="result-overlay" data-result-close="1">
      <div class="result-panel" data-result-stop="1">
        ${body}
        <div class="result-actions"><button class="btn-primary" type="button" data-result-close="1">继续</button></div>
      </div>
    </div>`;
  }

  function renderContestHistory() {
    const hist = state.contestHistory || [];
    if (!hist.length) return '';
    const rows = hist.map((h, idx) => {
      const year = seasonOf(h.week);
      let summary = '弃赛';
      if (!h.empty) {
        if (h.id === 'city') summary = `达标 ${(h.passedIds || []).length} 人`;
        else if (h.id === 'prov') summary = `省一 ${(h.awards && h.awards['一等'] || []).length} · 晋级 ${(h.qualifiedIds || []).length} 人`;
        else summary = `金 ${(h.awards && h.awards['金牌'] || []).length} · 银 ${(h.awards && h.awards['银牌'] || []).length} · 铜 ${(h.awards && h.awards['铜牌'] || []).length} · 集训队 ${(h.teamIds || []).length}`;
      }
      const on = uiState.contestView === idx;
      return `<button class="hist-row${on ? ' on' : ''}" data-contest-view="${idx}" type="button">
        <span class="hist-when">第 ${year} 年 · 第 ${h.week} 回合</span>
        <span class="hist-name">${esc(h.name)}</span>
        <span class="hist-sum">${summary}</span>
      </button>`;
    }).reverse().join('');
    return `
      <div class="card">
        <div class="card-head">
          <span class="card-title"><img class="card-px" src="assets/icons/contest.png" width="16" height="16" alt="" draggable="false">赛事回顾</span>
          <span class="card-note">最近 ${hist.length} 场 · 逐题复盘/回看直播保留最近 3 场</span>
        </div>
        <div class="hist-list">${rows}</div>
      </div>`;
  }

  function renderPresetCard() {
    const slots = state.presets || [];
    const planLen = (state.weekPlan || []).length;
    const rows = slots.map((slot, i) => {
      const chips = slot.actions.map(a => {
        const act = ACTS[a.act];
        const name = act ? act.name : a.act;
        const mod = a.mod === CAMP_ALL_MODULE ? '全模块' : (a.mod || '');
        const who = a.sid ? ((state.students.find(s => s.id === a.sid) || {}).name || '已离队') : '全队';
        const grp = a.gid ? ((state.groups.find(g => g.id === a.gid) || {}).name || '?组') : '';
        return `<span class="plan-chip">${grp ? esc(grp) + ' ' : ''}${esc(name)}${mod ? '·' + esc(mod) : ''}→${esc(who)}</span>`;
      }).join('');
      return `
        <div class="plan-row">
          <div class="plan-head"><b>${slot.name}</b><span class="plan-count">${slot.actions.length} 项</span></div>
          <div class="plan-chips">${chips || '<span class="plan-empty">空</span>'}</div>
          <div class="plan-actions">
            <button class="btn-mini" data-preset-run="${i}" type="button" ${slot.actions.length ? '' : 'disabled'}>套用</button>
            <button class="btn-mini" data-preset-save="${i}" type="button" ${planLen ? '' : 'disabled'}>保存本周</button>
            <button class="btn-mini" data-preset-clear="${i}" type="button" ${slot.actions.length ? '' : 'disabled'}>清空</button>
          </div>
        </div>`;
    }).join('');
    return `
      <div class="card">
        <div class="card-head">
          <span class="card-title">安排方案</span>
          <span class="card-note">本周已记录 ${planLen} 项安排</span>
        </div>
        <div class="plan-list">${rows}</div>
      </div>`;
  }

  function renderArchive() {
    const sid = uiState.archiveSid;
    if (!sid) return '';
    const stu = state.students.find(x => x.id === sid);
    if (!stu) return '';
    const logs = (stu.contestLog || []).slice().reverse();
    const won = logs.filter(x => x.award && ['一等', '金牌', '银牌', '铜牌'].includes(x.award)).length;
    const firsts = logs.filter(x => x.award === '一等').length;
    const medals = logs.filter(x => ['金牌', '银牌', '铜牌'].includes(x.award)).length;
    const rows = logs.map(l => {
      const key = l.week + ':' + l.id;
      const open = uiState.archiveOpen === key;
      const hist = (state.contestHistory || []).find(h => h.week === l.week && h.id === l.id);
      const res = hist && (hist.results || []).find(r => r.sid === sid);
      const detail = open && res && Array.isArray(res.qs)
        ? `<div class="archive-detail"><div class="qchips">${res.qs.map(q => qChipHtml(q)).join('')}</div></div>`
        : '';
      const award = l.award ? `<span class="award-tag">${l.award}</span>` : (l.id === 'city' ? (l.passed ? '<span class="award-tag ok">达标</span>' : '<span class="award-tag bad">未达标</span>') : '');
      return `<div class="archive-row" data-archive-row="${key}">
          <span class="ar-when">第 ${seasonOf(l.week)} 年 · 第 ${l.week} 回合</span>
          <span class="ar-name">${esc(l.name)}</span>
          <span class="ar-score"><b>${l.total}</b>${l.rank ? `<small>#${l.rank}</small>` : ''}</span>
          <span class="ar-award">${award}</span>
        </div>${detail}`;
    }).join('');
    return `
      <div class="archive-mask" data-archive-close="1">
        <div class="archive-card" data-archive-stop="1">
          <div class="archive-head">
            <span class="archive-title">历年成绩 · ${esc(stu.name)}</span>
            <button class="archive-x" type="button" data-archive-close="1">×</button>
          </div>
          <div class="archive-sub">${gradeLabel(stu)} · ${esc((state.groups.find(g => g.id === stu.groupId) || {}).name || '待定')} · 五科总分 ${totalPoints({ students: [stu] })} · 压力 ${Math.round(stu.stress)}</div>
          <div class="archive-nums">参赛 <b>${logs.length}</b> 场 · 省一 <b>${firsts}</b> · 奖牌 <b>${medals}</b></div>
          <div class="archive-list">${rows || '<div class="roster-empty">还没有参加过正式比赛。</div>'}</div>
        </div>
      </div>`;
  }

  function renderLog() {
    const items = state.log.slice(-40).reverse();
    if (items.length === 0) {
      return '<div class="logs"><div class="log-empty">还没有记录。</div></div>';
    }
    return `
      <div class="logs">
        ${items.map(it => `
          <div class="log-item${it.tone ? ' tone-' + it.tone : ''}">
            <span class="log-w" title="第 ${it.w} 周">${weekInfo(it.w).short}</span>
            <span>${logHtml(it.text)}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderAcademic() {
    const ac = state.lastAcademic;
    const nextW = (() => { for (let w = state.week + 1; w <= state.week + 64; w++) if (isAcademicWeek(w)) return w; return null; })();
    const rows = ac ? ac.entries.map(e => {
      const stu = state.students.find(x => x.id === e.sid);
      const trend = stu && Array.isArray(stu.academicLog) ? stu.academicLog.slice(-3).map(l => l.score) : [];
      const delta = e.exempt || e.delta == null ? '' : (e.delta > 0 ? '+' : '') + e.delta;
      return `<div class="acad-row ${e.state === '落后' ? 'bad' : e.state === '偏低' ? 'warn' : e.state === '良好' ? 'good' : ''}">
        <span class="acad-name">${esc(e.name)}</span>
        <span class="acad-grade">${e.grade}</span>
        <span class="acad-score">${e.exempt ? '免考' : e.score}</span>
        <span class="acad-delta">${delta}</span>
        <span class="acad-state">${e.state}</span>
        <span class="acad-trend">${trend.join(' · ')}</span>
      </div>`;
    }).join('') : '';
    const lag = ac ? ac.entries.filter(e => e.state === '落后' || e.state === '偏低').length : 0;
    return `
      <div class="stats">${renderStats()}</div>
      <div class="grid single">
        <div class="col">
          <div class="card">
            <div class="card-head">
              <span class="card-title">课内考试 <button class="help-dot" data-help-section="academic" type="button" title="查看课内帮助">?</button></span>
              <span class="card-note">每学年 4 次 · 下次：${nextW ? weekInfo(nextW).label + ' ' + weekInfo(nextW).turnName + ' · 第 ' + nextW + ' 回合' : '—'}</span>
            </div>
            <div class="acad-tools">
              <span>课内准备度：${Math.round(state.students.reduce((n, s) => n + (s.academicReady || 50), 0) / Math.max(1, state.students.length))}</span>
              <button class="btn-ghost" data-academic-cram="1" type="button" ${state.stamina >= 1 ? '' : 'disabled'}>课内辅导 · 1 体力</button>
            </div>
            ${ac ? `
              <div class="acad-summary">${ac.month} 月 · 全队平均 <b>${ac.avg}</b> 分${lag ? ` · <span class="down">${lag} 人偏低</span>` : ''}${ac.fund ? ` · 拨款 <span class="up">+¥${ac.fund}</span>` : ''}
                ${ac.byGrade ? Object.keys(ac.byGrade).map(g => `<span class="acad-grade">${g} ${ac.byGrade[g].avg}/${ac.byGrade[g].target}${ac.byGrade[g].pass ? ' ·达标' : ''}</span>`).join(' ') : ''}
              </div>
              <div class="acad-list">${rows}</div>` : '<div class="roster-empty">还没有进行过课内考试。9、10 月不考，11 月起每月一次（进入全国决赛的 11 月免考）。</div>'}
          </div>
          <div class="card">
            <div class="card-head"><span class="card-title">说明</span></div>
            <div class="fac-note">
              课内考试每学年 <b>4 次</b>（8、11、2、5 月第 1 回合），750 分制（600 + 150q），按<b>年级目标线</b>评估：高一 660 / 高二 670 / 高三 680。<br>
              年级平均达标：该年级每名学生获得 <b>¥25 拨款</b>；进入全国决赛的学生 11 月免考。<br>
              个人低于目标 20 分：压力 +3、退役倾向 +0.02；低于 40 分：压力 +6、退役倾向 +0.04。<br>
              高于目标 30 分：压力 -3、退役倾向 -0.01。<b>不再影响学习效率。</b>
            </div>
          </div>
        </div>
      </div>`;
  }

  function nextContestInfo() {
    return CONTESTS.map(c => ({ c, w: contestWeek(c) })).filter(x => x.w >= state.week).sort((a, b) => a.w - b.w)[0] || null;
  }

  /* 8bit 像素图标：物竞教室 / 教学楼 / 行政楼 / 赛场（assets/icons/*.png） */
  const PX_CAMPUS = name => '<img class="px-icon" src="assets/icons/' + name + '.png" width="24" height="24" alt="" draggable="false">';
  const CAMPUS_ICONS = {
    coach: PX_CAMPUS('coach'),
    academic: PX_CAMPUS('academic'),
    admin: PX_CAMPUS('admin'),
    contest: PX_CAMPUS('contest')
  };
  function renderCampus() {
    const tab = uiState.tab;
    const next = nextContestInfo();
    const nextTxt = next ? `${next.c.name} · ${next.w - state.week} 回合后` : '本年赛程结束';
    const tile = (id, icon, name, sub) => `
      <button class="campus-tile ${tab === id ? 'on' : ''}" data-tab="${id}" type="button" title="${name} · ${sub}">
        <span class="tile-icon">${icon}</span>
        <span class="tile-text"><b>${name}</b><small>${sub}</small></span>
      </button>`;
    return `<div class="campus">
      <div class="campus-row">
        ${tile('coach', CAMPUS_ICONS.coach, '物竞教室', `${state.students.length} 人 · ${state.groups.length} 组`)}
        ${tile('academic', CAMPUS_ICONS.academic, '教学楼', '课内考试与准备度')}
        ${tile('admin', CAMPUS_ICONS.admin, '行政楼', '招生 · 设施 · 外培')}
        <button class="campus-tile campus-contest" data-scroll-week="1" type="button" title="赛场 · ${nextTxt}">
          <span class="tile-icon">${CAMPUS_ICONS.contest}</span>
          <span class="tile-text"><b>赛场</b><small>${nextTxt}</small></span>
        </button>
      </div>
    </div>`;
  }

  /* ===== 种子 / 挑战链接弹窗 ===== */
  function challengeUrl(seed) {
    let base = '';
    try { base = String(location.href).split('?')[0].split('#')[0]; } catch (e) {}
    return `${base}?seed=${seed}&fresh=1`;
  }
  /* ===== 存档备份弹窗：导出文件/复制 JSON；导入文件/粘贴旧档 ===== */
  function openSaveModal() {
    if (autoRunning()) { try { clockPauseNow({ key: 'manual', text: '管理存档，自动推进已暂停。' }); } catch (e) {} }
    saveModalOpen = true;
    saveImportCandidate = null;
    saveNotice = null;
    savePasteValue = '';
    uiState.seedModalOpen = false;
    uiState.paletteOpen = false;
    uiState.helpOpen = false;
    uiState.clockSettingsOpen = false;
    render();
  }
  function closeSaveModal() {
    saveModalOpen = false;
    saveImportCandidate = null;
    saveNotice = null;
    savePasteValue = '';
    render();
  }
  function doExportDownload() {
    const r = Engine.api.exportSave();
    if (!r || !r.ok) { saveNotice = { text: (r && r.error) || '导出失败。', tone: 'bad' }; render(); return; }
    let ok = false;
    try {
      if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL && document.body && document.createElement) {
        const blob = new Blob([r.json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = r.filename; a.style.display = 'none';
        document.body.appendChild(a); a.click();
        setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (e) {} }, 2000);
        ok = true;
      }
    } catch (e) { ok = false; }
    saveNotice = ok
      ? { text: `已发起下载：${r.filename}（约 ${Math.max(1, Math.round(r.bytes / 1024))} KB）。如果没有弹出保存文件，请检查浏览器下载权限，或改用“复制存档 JSON”。`, tone: 'ok' }
      : { text: '文件下载失败，请改用“复制存档 JSON”。', tone: 'bad' };
    render();
  }
  function copyFallback(txt) {
    try {
      if (typeof document === 'undefined' || !document.createElement || !document.body) return false;
      const ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta); ta.select();
      const ok = !!(document.execCommand && document.execCommand('copy'));
      ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function doCopySaveJson() {
    const r = Engine.api.exportSave();
    if (!r || !r.ok) { saveNotice = { text: (r && r.error) || '导出失败。', tone: 'bad' }; render(); return; }
    const done = ok => {
      saveNotice = ok
        ? { text: `已复制存档 JSON（约 ${Math.max(1, Math.round(r.bytes / 1024))} KB）。可粘贴到记事本或聊天窗口备份。`, tone: 'ok' }
        : { text: '复制失败：请改用“导出存档文件”。', tone: 'bad' };
      render();
    };
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(r.json).then(() => done(true), () => done(copyFallback(r.json)));
        return;
      }
    } catch (e) {}
    done(copyFallback(r.json));
  }
  function previewImportText(text, name) {
    const raw = String(text == null ? '' : text);
    const r = Engine.api.inspectSave(raw);
    saveNotice = null;
    if (!r || !r.ok) saveImportCandidate = { error: (r && r.error) || '读取失败，请检查文件。', name: name || '' };
    else saveImportCandidate = { text: raw, name: name || '粘贴内容', summary: r.summary, warnings: r.warnings || [] };
    render();
  }
  function confirmImportSave() {
    const cand = saveImportCandidate;
    if (!cand || cand.error || !cand.text) return;
    const r = Engine.api.importSave(cand.text);
    if (!r || !r.ok) { saveImportCandidate = { error: (r && r.error) || '导入失败。', name: cand.name }; render(); return; }
    try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('phys-save-notice', '存档已导入并瘦身：' + ((r.summary && r.summary.label) || '已载入') + '。'); } catch (e) {}
    saveModalOpen = false; saveImportCandidate = null; saveNotice = null; savePasteValue = '';
    try { if (typeof location !== 'undefined' && location.reload) { location.reload(); return; } } catch (e) {}
    render();
  }
  function renderSaveModal() {
    if (!saveModalOpen) return '';
    let cur = null, curBytes = 0, exErr = '';
    try { const ex = Engine.api.exportSave(); if (ex && ex.ok) { cur = ex.summary; curBytes = ex.bytes; } else exErr = (ex && ex.error) || '无法读取当前进度'; } catch (e) { exErr = '无法读取当前进度'; }
    let readKB = 0;
    try { const raw = localStorage.getItem('phys-coach-sim-v1'); readKB = raw ? Math.round(raw.length / 1024) : 0; } catch (e) {}
    const cand = saveImportCandidate;
    const fmtTime = iso => { if (!iso) return ''; try { const d = new Date(iso); return isNaN(d.getTime()) ? String(iso) : d.toLocaleString('zh-CN', { hour12: false }); } catch (e) { return String(iso); } };
    const num = n => Number(n || 0).toLocaleString('zh-CN');
    let candHtml = '';
    if (cand && cand.error) {
      candHtml = `<div class="save-preview bad"><div class="save-preview-title">读取失败${cand.name ? ' · ' + esc(cand.name) : ''}</div><div class="save-error">${esc(cand.error)}</div><div class="save-actions save-actions-tight"><button class="btn-ghost" type="button" data-save-cancel="1">取消</button></div></div>`;
    } else if (cand && cand.summary) {
      const s = cand.summary;
      const warns = (cand.warnings || []).map(w => `<div class="save-warn">${esc(w)}</div>`).join('');
      candHtml = `<div class="save-preview good">
        <div class="save-preview-title">已读取：${esc(cand.name || '存档')}</div>
        <div class="save-preview-main">${esc(s.label || ('第 ' + s.week + ' 回合'))}</div>
        <div class="save-preview-row">第 ${s.week} 回合 · 种子 ${s.seed == null ? '—' : s.seed} · ${s.students} 名学生 · 经费 ¥${num(s.money)}</div>
        <div class="save-preview-row">约 ${Math.max(1, Math.round((s.bytes || 0) / 1024))} KB${s.exportedAt ? ' · 导出于 ' + esc(fmtTime(s.exportedAt)) : ''}${s.oldFormat ? ' · 旧版原始存档' : ''}</div>
        ${warns}
        <div class="save-warn">导入会覆盖当前进度（并刷新页面）。建议先导出当前存档；导入前的进度会尽量留作自动备份。</div>
        <div class="save-actions"><button class="btn-primary" type="button" data-save-import="1">确认导入并刷新</button><button class="btn-ghost" type="button" data-save-cancel="1">取消</button></div>
      </div>`;
    }
    const notice = saveNotice ? `<div class="save-notice ${saveNotice.tone === 'bad' ? 'bad' : 'ok'}" role="status">${esc(saveNotice.text)}</div>` : '';
    const meta = cur ? `<div class="save-now-main">${esc(cur.label || ('第 ' + cur.week + ' 回合'))}</div>
        <div class="save-now-row">第 ${cur.week} 回合 · 种子 ${cur.seed == null ? '—' : cur.seed} · ${cur.students} 名学生 · 经费 ¥${num(cur.money)}</div>
        <div class="save-now-row">当前存档约 ${Math.max(1, Math.round(curBytes / 1024))} KB · localStorage 主档${readKB ? '约 ' + readKB + ' KB' : '尚未写入'}</div>` : `<div class="save-error">${esc(exErr)}</div>`;
    return `<div class="save-overlay" role="dialog" aria-modal="true" aria-label="存档备份">
      <div class="save-panel">
        <div class="save-head">
          <div><div class="save-title">存档备份</div><div class="save-sub">进度默认只在这台电脑的浏览器里；换设备、换浏览器或清理站点数据前，先导出一份。</div></div>
          <button class="btn-ghost save-x" type="button" data-save-close="1" aria-label="关闭">×</button>
        </div>
        <div class="save-section">
          <div class="save-section-title">导出当前存档</div>
          <div class="save-now">${meta}</div>
          <div class="save-actions">
            <button class="btn-primary" type="button" data-save-export="1">导出存档文件（.json）</button>
            <button class="btn-ghost" type="button" data-save-copy="1">复制存档 JSON</button>
          </div>
          ${notice}
          <div class="save-note">导出文件包含当前进度与一份摘要；不包含浏览器里的其他站点数据。文件只在你的电脑上生成，不会上传服务器。</div>
        </div>
        <div class="save-section">
          <div class="save-section-title">导入存档 <span class="save-badge">会覆盖当前进度</span></div>
          <div class="save-note" style="margin-top:0;margin-bottom:8px">支持新版导出的 .json、旧版原始存档（例如从旧 http 页面 localStorage 复制的 JSON）；导入后会自动迁移并瘦身。</div>
          <div class="save-file-row">
            <input class="save-file" type="file" accept=".json,application/json" data-save-file="1" aria-label="选择存档文件" />
          </div>
          <div class="save-or">或粘贴存档 JSON</div>
          <textarea class="save-paste" data-save-paste="1" rows="4" spellcheck="false" placeholder="把导出的 JSON 或旧 localStorage 存档粘到这里…">${esc(savePasteValue)}</textarea>
          <div class="save-actions"><button class="btn-ghost" type="button" data-save-parse="1">读取粘贴的存档</button></div>
          ${candHtml}
        </div>
        <div class="save-foot">存档备份 · v13.3 · 导出 / 导入都在本机完成；导入后页面会自动刷新。<br>旧 http 存档的手动提取步骤见 <code>deploy/TLS.md</code>「旧 HTTP 存档」。</div>
      </div>
    </div>`;
  }

  function renderSeedModal() {
    if (!uiState.seedModalOpen) return '';
    const n = Number(state.seed);
    const seed = Number.isFinite(n) ? n : 0;
    const link = challengeUrl(seed);
    const legacy = !!state.seedLegacy;
    return `<div class="seed-modal-overlay">
      <div class="seed-panel card">
        <div class="card-head"><span class="card-title">随机种子 / 挑战链接</span><button class="btn-ghost" type="button" data-seed-close="1">关闭</button></div>
        ${legacy ? '<div class="seed-warn">这是旧存档，没有记录开局种子，无法复现同一开局；可以输入新种子重新开始挑战。</div>' : ''}
        <div class="seed-big">#<b>${seed}</b></div>
        <div class="seed-row"><span>挑战链接</span><code class="seed-link">${esc(link)}</code></div>
        <div class="seed-row"><span>种子</span><input class="seed-input" id="seedInput" type="number" min="0" max="4294967295" step="1" value="${seed}" /></div>
        <div class="seed-actions">
          <button class="btn-primary" type="button" data-seed-copy="1">复制挑战链接</button>
          <button class="btn-ghost" type="button" data-seed-challenge="1">用该种子重开（会覆盖当前存档）</button>
        </div>
        <div class="seed-note">同一开局只固定随机数；观众的操作不同，三年后的成绩也会不同。挑战文案建议：“同一开局，看谁省一多”。</div>
      </div>
    </div>`;
  }

  /* ===== 底部时间条：学年 12 个月，月份宽度按回合数；当前月按第 k/N 回合填充 ===== */
  function renderTimeBar() {
    const bar = document.getElementById('timeBar');
    if (!bar) return;
    const wi = weekInfo(state.week);
    const season = wi.year;
    const turns = calendarTurnsForSeason(season);
    const monthIdx = wi.monthIndex;
    const turnInMonth = wi.turnInMonth;
    const turnsInMonth = wi.turnsInMonth;
    const weekInSeason = wi.weekInSeason;
    const seasonLen = wi.seasonLength || 32;
    const pct = Math.round((weekInSeason / seasonLen) * 100);
    const months = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6];
    const segs = months.map((m, i) => {
      const stateCls = i < monthIdx ? 'done' : (i === monthIdx ? 'cur' : '');
      const fill = i < monthIdx ? 100 : (i === monthIdx ? Math.round((turnInMonth / Math.max(1, turnsInMonth)) * 100) : 0);
      const ttitle = `${m} 月 · ${turns[i]}回合${i === monthIdx ? `（当前第${turnInMonth}/${turnsInMonth}回合）` : ''}`;
      return `<span class="mseg ${stateCls}" style="flex:${turns[i]}" title="${ttitle}"><i style="width:${fill}%"></i><b>${m}</b></span>`;
    }).join('');
    bar.innerHTML = `<div class="timebar-inner">
      <div class="timebar-label"><span id="weekBadge">${wi.short} · ${wi.turnName}</span><span class="timebar-sub">学年 ${weekInSeason}/${seasonLen} 回合 · ${pct}%</span></div>
      <div class="timebar-month" title="学年月份进度：当前第 ${monthIdx + 1} 个月（第 ${turnInMonth}/${turnsInMonth} 回合）">${segs}</div>
    </div>`;
  }

  function renderDock() {
    const g = currentGroup();
    const next = nextContestInfo();
    if (finalSprintActive()) {
      const fs = state.finalSprint;
      const pips = Array.from({ length: fs.maxEnergy }, (_, i) => `<i class="dpip${i < fs.energy ? ' on' : ''}"></i>`).join('');
      return `<div class="dock">
        <div class="dock-inner">
          <span class="dock-group">决赛冲刺</span>
          <span class="dock-pips">${pips}</span>
          <span class="dock-info">${fs.energy}/${fs.maxEnergy} 冲刺体力 · ${finalSprintHealthy().length} 名入围者 · 第 ${fs.turn}/2 回合</span>
          <span class="dock-next">${next ? `下一场 ${esc(next.c.name)} · 冲刺结束后` : '冲刺结束后进入 11 月'}</span>
          <span class="dock-sprint-note">使用上方冲刺面板；原组行动暂停</span>
        </div>
        <div class="timebar" id="timeBar"></div>
      </div>`;
    }
    const cap = groupStaminaMax(g);
    const att = scheduleAttention();
    const pips = Array.from({ length: cap }, (_, i) => `<i class="dpip${i < state.stamina ? ' on' : ''}"></i>`).join('');
    return `<div class="dock">
      <div class="dock-inner">
        <span class="dock-group">${esc(g.name)}</span>
        <span class="dock-pips">${pips}</span>
        <span class="dock-info">${state.stamina}/${cap} 体力 · ${groupMembers().length} 人 · ⚡ ${att.val}/${att.cap}</span>
        <span class="dock-next">${next ? `下一场 ${esc(next.c.name)} · ${next.w - state.week} 回合后` : '本年赛程结束'}</span>
        ${autoMode()
          ? `<button class="btn-primary dock-advance" type="button" data-clock-toggle="1">${autoRunning() ? '暂停' : '继续'}</button>
             <button class="btn-ghost dock-step" type="button" data-advance="1" title="单步推进一周（不启动自动时钟）">走 1 回合</button>`
          : `<button class="btn-ghost dock-auto" type="button" data-auto-advance="1" title="按当前课表自动推进，遇到事件/比赛/考试/4 周复盘会暂停">推进到下一节点 >></button>
             <button class="btn-primary dock-advance" type="button" data-advance="1">推进到下一回合 ></button>`}
      </div>
      <div class="timebar" id="timeBar"></div>
    </div>`;
  }

  function maintenanceOf(key, lv) {
    if (key.startsWith('coach:')) return MAINTENANCE.coach[lv] || 0;
    if (key === 'bank') return MAINTENANCE.bank[lv] || 0;
    if (key === 'room') return (MAINTENANCE.room[lv] || 0) * state.students.length;
    return 0;
  }

  /** 当前一周预测（补贴 + 本周将到账拨款 − 周固定支出） */
  function cashNow() {
    const inc = weeklyIncome(state);
    const fund = (state.week > 1 && state.week % 2 === 1) ? (monthlyFundingQuote ? monthlyFundingQuote().total : 0) : 0;
    const bonus = bonusDueThisWeek ? bonusDueThisWeek() : 0;
    const cost = weeklyCost();
    return { inc, fund, bonus, cost, net: inc + fund + bonus - cost };
  }
  /** 升级/追加周支出后的现金流预检：extraMaint=周支出增量，spend=一次性支出 */
  function cashHint(extraMaint, spend) {
    const cf = cashNow();
    const netAfter = cf.net - (extraMaint || 0);
    const cashAfter = state.money - (spend || 0);
    // 待发奖金（扣除本周将发分期）在开启“赤字自动提前兑现”时可当缓冲；未来每月分期不计入（保守）
    const reserve = (state.bonusAutoCover !== false) ? Math.max(0, (bonusPending ? bonusPending() : 0) - (cf.bonus || 0)) : 0;
    const runway = netAfter < 0 ? Math.max(0, Math.floor((cashAfter + reserve) / -netAfter)) : Infinity;
    return { net: cf.net, netAfter, cashAfter, reserve, runway, gap: Math.max(0, -netAfter), risk: netAfter < 0 && runway < 8 };
  }
  function cashHintText(h, extraMaint, verb) {
    if (!h) return '';
    const v = verb || '升级';
    let t = extraMaint
      ? `${v}后：周维护 +¥${extraMaint}/周 · 周结余 ¥${h.net} → ¥${h.netAfter}`
      : `${v}后：无维护费 · 周结余 ¥${h.net}`;
    if (h.netAfter < 0) t += ` · 现金约 ${h.runway} 周见底`;
    if (h.reserve > 0) t += ` · 待发可垫付 ¥${h.reserve.toLocaleString('zh-CN')}`;
    return t;
  }


  /* ============================== 帮助 / 教程 ============================== */
  function helpSections() {
    return (window.HELP_SECTIONS || []).filter(x => x && x.id);
  }
  function helpActiveSection() {
    const sections = helpSections();
    return sections.find(x => x.id === uiState.helpSection) || sections[0];
  }
  function helpFilteredSections() {
    const term = (uiState.helpSearch || '').trim().toLowerCase();
    if (!term) return helpSections();
    return helpSections().filter(s => {
      const text = [s.title, s.group, ...(s.keywords || [])].join(' ').toLowerCase();
      return text.includes(term);
    });
  }
  function helpNavHtml(active) {
    const sections = helpFilteredSections();
    if (!sections.length) return '<div class="help-empty">没有匹配章节</div>';
    const groups = [];
    sections.forEach(s => {
      let g = groups.find(x => x.name === s.group);
      if (!g) { g = { name: s.group, items: [] }; groups.push(g); }
      g.items.push(s);
    });
    return groups.map(g => `
      <div class="help-nav-group">
        <div class="help-nav-title">${g.name}</div>
        ${g.items.map(x => `<button class="help-nav-item ${active && x.id === active.id ? 'on' : ''}" data-help-section="${x.id}" type="button">${x.title}</button>`).join('')}
      </div>`).join('');
  }
  function helpHashId() {
    const h = (typeof window !== 'undefined' && window.location && window.location.hash) || '';
    const m = h.match(/^#help\/([a-zA-Z0-9_-]+)$/);
    return m ? m[1] : '';
  }
  function setHelpHash(id) {
    if (typeof window === 'undefined' || !window.location || !window.history || !window.history.replaceState) return;
    try { window.history.replaceState(null, '', '#help/' + id); } catch (e) {}
  }
  function clearHelpHash() {
    if (typeof window === 'undefined' || !window.location || !window.history || !window.history.replaceState) return;
    if (String(window.location.hash || '').indexOf('#help/') === 0) {
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
    }
  }
  function openHelp(section) {
    uiState.helpOpen = true;
    uiState.helpSearch = '';
    if (section && helpSections().some(x => x.id === section)) uiState.helpSection = section;
    if (uiState.helpSection === 'quickstart') uiState.tutorialStep = 0;
    setHelpHash(uiState.helpSection);
    save();
    render();
  }
  function closeHelp() {
    uiState.helpOpen = false;
    state.tutorialDone = true;
    clearHelpHash();
    save();
    render();
  }
  function helpNext() {
    if (uiState.tutorialStep < (window.HELP_QUICKSTART || []).length - 1) {
      uiState.tutorialStep += 1;
    } else {
      state.tutorialDone = true;
      uiState.helpOpen = false;
      clearHelpHash();
    }
    save();
    render();
  }
  function helpPrev() {
    uiState.tutorialStep = Math.max(0, (uiState.tutorialStep || 0) - 1);
    save();
    render();
  }
  function helpFinish() {
    state.tutorialDone = true;
    uiState.helpOpen = false;
    clearHelpHash();
    save();
    render();
  }
  function renderQuickstart() {
    const steps = window.HELP_QUICKSTART || [];
    const i = Math.max(0, Math.min(steps.length - 1, uiState.tutorialStep || 0));
    const step = steps[i];
    if (!step) return '<h2>快速开始</h2><p>帮助内容加载失败。</p>';
    return `
      <h2>快速开始</h2>
      <div class="help-progress">第 ${i + 1} / ${steps.length} 步</div>
      <h3>${step.title}</h3>
      <div class="help-quick-body">${step.body}</div>
      <div class="help-quick-actions">
        <button class="btn-ghost" data-help-step="-1" type="button" ${i === 0 ? 'disabled' : ''}>上一步</button>
        ${i === steps.length - 1
          ? '<button class="btn-primary" data-help-finish="1" type="button">开始游戏</button>'
          : '<button class="btn-primary" data-help-step="1" type="button">下一步</button>'}
        <button class="btn-ghost" data-help-skip="1" type="button">跳过</button>
      </div>`;
  }
  /* ============================== 赛事实时直播 + 放榜 ============================== */
  const LIVE_PREF_KEY = 'phys-live';
  let liveSession = null;
  const liveSeen = {};
  function livePrefOn() { try { return localStorage.getItem(LIVE_PREF_KEY) !== 'off'; } catch (e) { return true; } }
  function setLivePref(on) { try { localStorage.setItem(LIVE_PREF_KEY, on ? 'on' : 'off'); } catch (e) {} }
  function canAutoLive() {
    return typeof window !== 'undefined' && typeof window.setInterval === 'function'
      && typeof document !== 'undefined' && !!document.documentElement && typeof window.requestAnimationFrame === 'function';
  }
  function examLiveKey(e) {
    if (e && e.examId) return 'e:' + e.examId;
    const sum = (e && Array.isArray(e.entries) ? e.entries : []).reduce((n, x) => n + (x.total || 0), 0);
    return 'e:' + (e && e.week) + ':' + (e && e.kind) + ':' + sum;
  }
  function markLiveSeen() {
    const c = state.lastContest;
    if (c && !c.empty) liveSeen['c:' + c.week + ':' + c.id] = true;
    (state.weekExams || []).forEach(e => { if (e && e.week === state.week) liveSeen[examLiveKey(e)] = true; });
    const e = state.lastExam;
    if (e && e.week === state.week) liveSeen[examLiveKey(e)] = true;
  }
  function findLiveRecord(key) {
    if (!key) return null;
    if (key.indexOf('c:') === 0) {
      const parts = key.split(':');
      const week = Number(parts[1]), id = parts[2];
      const hist = (state.contestHistory || []).slice().reverse();
      const hit = hist.find(h => h && h.week === week && h.id === id) || (state.lastContest && state.lastContest.week === week && state.lastContest.id === id ? state.lastContest : null);
      return hit ? { kind: 'contest', rec: hit } : null;
    }
    if (key.indexOf('e:') === 0) {
      const list = (state.weekExams || []).slice();
      if (state.lastExam) list.push(state.lastExam);
      const e = list.find(x => x && examLiveKey(x) === key);
      return e ? { kind: 'exam', rec: e } : null;
    }
    return null;
  }
  function liveSessionAt(tick) {
    const rs = liveSession.replay;
    const list = rs.sessions || [{ kind: 'theory', name: '理论考试', durationMin: rs.durationMin, tickMin: rs.tickMin, ticks: rs.ticks, startTick: 0, endTick: rs.ticks }];
    const t = Math.max(0, Math.min(tick, rs.ticks - 1));
    for (let i = 0; i < list.length; i++) if (t >= list[i].startTick && t < list[i].endTick) return { ses: list[i], idx: i, localTick: t - list[i].startTick };
    const last = list[list.length - 1];
    return { ses: last, idx: list.length - 1, localTick: Math.max(0, t - last.startTick) };
  }
  function liveTickMs() {
    if (!liveSession) return 900;
    // 理论 180 分钟（36 轮）+ 有实验时独立实验 60 分钟（12 轮）；轻量回放用更快的轮间隔
    const rs = liveSession.replay;
    const info = liveSessionAt(Math.min(liveSession.tick, rs.ticks - 1));
    const exp = info.ses && info.ses.kind === 'experiment';
    const base = liveSession.kind === 'contest'
      ? (liveSession.rec.id === 'city' ? 360 : (exp ? 420 : 900))
      : (exp ? 200 : 260);
    return Math.max(80, Math.round(base / (liveSession.speed || 1)));
  }
  function stopLiveTimer() { if (liveSession && liveSession.timer) { clearInterval(liveSession.timer); liveSession.timer = null; } }
  function startLiveTimer() {
    stopLiveTimer();
    if (!liveSession || !liveSession.playing || liveSession.stage !== 'live') return;
    if (typeof setInterval !== 'function') return;
    liveSession.timer = setInterval(liveStep, liveTickMs());
  }
  function liveStep() {
    if (!liveSession || liveSession.stage !== 'live') { stopLiveTimer(); return; }
    if (!liveSession.playing) return;
    if (liveSession.tick < liveSession.replay.ticks - 1) {
      const before = liveSessionAt(liveSession.tick).idx;
      liveSession.tick += 1;
      const after = liveSessionAt(liveSession.tick).idx;
      render();
      if (after !== before) startLiveTimer();   // 进入实验考试：切换轮间隔
    } else finishLive();
  }
  function openLive(kind, rec, key) {
    if (!rec || !Engine.api.buildLiveReplay) return false;
    const replay = Engine.api.buildLiveReplay(kind, rec, {});
    if (!replay || !replay.students || !replay.students.length) return false;
    stopLiveTimer();
    if (autoMode() && autoRunning()) {
      state.clock.suspended = true;
      state.clock.lastPause = state.clock.lastPause || { key: 'contest', text: '比赛结束：' + (rec.name || rec.title || '本场考试'), detail: '看完直播/放榜后再继续。' };
      try { if (Engine.api.save) Engine.api.save(); } catch (e) {}
    }
    liveSession = { key: key || '', kind, rec, replay, stage: 'live', tick: 0, speed: 1, playing: true, timer: null, focusSid: null, showAllLog: false, expandedSids: {} };
    liveSeen[liveSession.key] = true;
    startLiveTimer();
    return true;
  }
  function closeLive() { stopLiveTimer(); liveSession = null; }
  function resetLive() { stopLiveTimer(); liveSession = null; Object.keys(liveSeen).forEach(k => { delete liveSeen[k]; }); }
  function revealAvailable() {
    if (!liveSession) return false;
    const rec = liveSession.rec;
    return liveSession.kind === 'contest' && (rec.id === 'prov' || rec.id === 'nation') && Array.isArray(rec.lines) && rec.lines.length > 0 && (rec.results || []).length > 0;
  }
  function finishLive() {
    if (!liveSession) return;
    stopLiveTimer();
    liveSession.playing = false;
    if (revealAvailable()) { liveSession.tick = liveSession.replay.ticks - 1; liveSession.stage = 'reveal'; render(); return; }
    closeLive(); render();
  }
  function skipToReveal() {
    if (!liveSession) return;
    if (revealAvailable()) { stopLiveTimer(); liveSession.playing = false; liveSession.tick = liveSession.replay.ticks - 1; liveSession.stage = 'reveal'; render(); return; }
    closeLive(); render();
  }
  function maybeAutoLive() {
    if (liveSession || !canAutoLive()) return;
    if (uiState.startScreen || uiState.helpOpen || uiState.paletteOpen || uiState.seedModalOpen || uiState.clockSettingsOpen) return;
    const c = state.lastContest;
    const e = state.lastExam;
    const cands = [];
    if (c && !c.empty && c.week === state.week - 1 && uiState.resultDismissed !== ('c' + c.week) && (c.results || []).length && Array.isArray(c.paper) && c.paper.length) {
      cands.push({ kind: 'contest', rec: c, key: 'c:' + c.week + ':' + c.id });
    }
    const examCands = [];
    const seenExam = new Set();
    const addExamCandidate = x => {
      if (!x || seenExam.has(examLiveKey(x))) return;
      if (!(x.week === state.week || x.week === state.week - 1)) return;
      if (!(x.kind === 'module' || x.kind === 'full' || x.kind === 'self')) return;
      if (!Array.isArray(x.entries) || !x.entries.length || !Array.isArray(x.paper) || !x.paper.length) return;
      // 同周先考后赛/退队：自动直播只保留仍在队的学生（高三复赛落选者不再出现在模拟考直播里）
      const alive = x.entries.filter(en => state.students.some(stu => stu.id === en.sid));
      if (!alive.length) return;
      const rec = alive.length === x.entries.length ? x : Object.assign({}, x, { entries: alive });
      seenExam.add(examLiveKey(x));
      examCands.push({ kind: 'exam', rec, key: examLiveKey(x) });
    };
    // 一场比赛之后，可能同周还有多个组的考试；按 doExam 执行顺序全部入列
    (state.weekExams || []).forEach(addExamCandidate);
    // 旧档或外援路径只有 lastExam 的情况
    if (e) addExamCandidate(e);
    cands.push(...examCands);
    if (!cands.length) return;
    if (!livePrefOn()) { cands.forEach(x => { liveSeen[x.key] = true; }); return; }
    for (const x of cands) {
      if (liveSeen[x.key]) continue;
      if (openLive(x.kind, x.rec, x.key)) return;
    }
  }

  /* ---------- 直播渲染 ---------- */
  const LIVE_FLASK = '<img class="lp-inline-icon" src="assets/icons/flask.png" width="12" height="12" alt="" draggable="false">';
  const LIVE_BOOK = '<img class="lp-inline-icon" src="assets/icons/book.png" width="12" height="12" alt="" draggable="false">';
  function liveTimeStr(tick, plain) {
    if (!liveSession) return '00:00';
    const rs = liveSession.replay;
    const info = liveSessionAt(tick || 0);
    const min = Math.round(info.localTick * (rs.tickMin || 5));
    const mmss = String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
    const multi = (rs.sessions || []).length > 1;
    if (plain || !multi) return mmss;
    return (info.ses.kind === 'experiment' ? '实' : '理') + mmss;
  }
  function liveSnapshot() {
    const rs = liveSession.replay;
    const t = Math.min(liveSession.tick, rs.ticks - 1);
    const rows = rs.students.map((st, i) => {
      const fr = st.frames[t] || st.frames[st.frames.length - 1] || { score: 0, qScores: {}, attempted: {}, skipped: {} };
      return { st, i, fr, score: fr.score || 0 };
    });
    rows.sort((a, b) => (b.score - a.score) || (a.i - b.i));
    rows.forEach((r, idx) => { r.rank = idx + 1; });
    return rows;
  }
  function liveTalentTrig(st, id) {
    const T = (typeof TALENTS === 'object' && TALENTS[id]) || null;
    if (!T) return null;
    let tick = null;
    (st.events || []).forEach(e => {
      if (tick !== null) return;
      if ((e.type === 'talent' || e.type === 'bad' || e.type === 'state') && String(e.text).indexOf(T.name) >= 0) tick = e.tick;
    });
    return tick;
  }
  function liveQName(q) {
    const st = q && q.style ? (typeof STYLE_DEFS !== 'undefined' ? STYLE_DEFS.find(x => x.id === q.style) : null) : null;
    return q ? (q.module || '') + (st ? ' · ' + st.short : '') : '';
  }
  function renderLiveOverlay() {
    if (!liveSession) return '';
    if (liveSession.stage === 'reveal') return renderReveal();
    const rs = liveSession.replay, rec = liveSession.rec;
    const t = Math.min(liveSession.tick, rs.ticks - 1);
    const rows = liveSnapshot();
    const sinfo = liveSessionAt(t);
    const ses = sinfo.ses, sessTick = sinfo.localTick;
    const progress = Math.min(100, Math.round((sessTick + 1) / ses.ticks * 100));
    const kindLabel = liveSession.kind === 'contest' ? '赛场直播' : '考试回看';
    const subParts = [weekInfo(rec.week).label];
    if (liveSession.kind === 'contest') subParts.push(rec.id === 'nation' ? '全国决赛' : rec.id === 'prov' ? '省复赛' : rec.id === 'city' ? '市预赛' : '正式比赛');
    else subParts.push(esc(rec.title || '考试'));
    subParts.push((rs.sessions || []).length > 1 ? rs.sessions.map(x => x.name + ' ' + x.durationMin + ' 分钟').join(' + ') : rs.durationMin + ' 分钟');
    const expMod = (typeof EXPERIMENT !== 'undefined' && EXPERIMENT && EXPERIMENT.module) || '实验操作';
    const cell = (q, fr, expIdx) => {
      const got = fr.qScores[q.no] || 0, pts = q.points || 0;
      let cls = '', txt = '—<small>/' + pts + '</small>';
      if (fr.cur === q.no) { cls = 'doing'; txt = got + '<small>/' + pts + '</small>'; }
      else if (got > 0 && got >= pts) { cls = 'done'; txt = got + '<small>/' + pts + '</small>'; }
      else if (got > 0) { cls = 'part'; txt = got + '<small>/' + pts + '</small>'; }
      else if (fr.skipped && fr.skipped[q.no]) { cls = 'skip'; txt = '跳过'; }
      else if (fr.attempted && fr.attempted[q.no]) { cls = 'zero'; txt = '0<small>/' + pts + '</small>'; }
      const isExp = expIdx >= 0;
      const label = isExp ? (LIVE_FLASK + '实验' + ['一', '二', '三', '四'][expIdx]) : ('T' + q.no + ' ' + esc(q.module));
      return '<div class="lp-q ' + cls + (isExp ? ' exp' : ' th') + '"><div class="lp-qn">' + label + '</div><div class="lp-qv">' + txt + '</div></div>';
    };
    // v11.13：展开状态按学生记录（不是绑定某道大题）；换题时小问跟着换
    // 只在学生已经没有正在做的题（进入检查/考试结束/离场）时自动收回
    const expandedSids = (liveSession.expandedSids && typeof liveSession.expandedSids === 'object') ? liveSession.expandedSids : (liveSession.expandedSids = {});
    Object.keys(expandedSids).forEach(sid => {
      const row = rows.find(r => r.st.sid === sid);
      if (!row || !row.fr.cur || row.fr.done) delete expandedSids[sid];
    });
    const rowsHtml = rows.map(({ st, rank, fr }) => {
      const allQs = st.qs || [];
      const cur = fr.cur ? allQs.find(q => q.no === fr.cur) : null;
      const totalPts = allQs.reduce((n, q) => n + (q.points || 0), 0);
      const curOpen = !!(cur && expandedSids[st.sid]);
      const expandBtn = cur
        ? '<button type="button" class="lp-expandbtn' + (curOpen ? ' open' : '') + '" data-live-bigq="' + esc(st.sid) + '" aria-expanded="' + (curOpen ? 'true' : 'false') + '" title="' + (curOpen ? '收起正在做的小题' : '展开正在做的小题') + '">' + (curOpen ? '收起小题' : '展开小题') + '</button>'
        : '';
      const now = fr.done ? '<span class="lp-done">结束</span>'
        : (cur ? '正在做 <b>T' + cur.no + ' ' + esc(liveQName(cur)) + '</b>' : (fr.checking ? '<span class="lp-done">检查中…</span>' : '<span class="lp-wait">审题中…</span>'));
      const think = (!fr.done && cur) ? '<span class="lp-think">已思考 ' + Math.max(rs.tickMin, (t - (fr.curStart || 0) + 1) * rs.tickMin) + ' 分</span>' : '';
      const groups = new Map();
      allQs.forEach(q => { if (!groups.has(q.parentNo)) groups.set(q.parentNo, []); groups.get(q.parentNo).push(q); });
      let expIdx = 0;
      const pills = [], subs = [];
      groups.forEach((g) => {
        const isExp = g[0].section === 'experiment' || g[0].module === expMod;
        const ei = isExp ? expIdx++ : -1;
        const got = g.reduce((n, q) => n + (fr.qScores[q.no] || 0), 0);
        const pts = g.reduce((n, q) => n + (q.points || 0), 0);
        const active = !!(cur && cur.parentNo === g[0].parentNo);
        const open = active && !!expandedSids[st.sid];
        const label = isExp ? ('实验' + ['一', '二', '三', '四'][ei]) : ('T' + g[0].parentNo);
        const tip = active ? (open ? '点击收起当前小问' : '点击查看正在做的小问') : (got >= pts ? '这道大题已完成' : '只能展开正在做的大题');
        pills.push('<button type="button" class="lp-bigbtn ' + (isExp ? 'exp' : 'th') + (active ? ' now' : '') + (open ? ' open' : '') + (got >= pts && !active ? ' done' : '') + '"' + (active ? ' data-live-bigq="' + esc(st.sid) + '"' : '') + ' aria-expanded="' + (open ? 'true' : 'false') + '" aria-disabled="' + (active ? 'false' : 'true') + '" title="' + esc(g[0].module || '') + ' · ' + tip + '"><span class="lp-biglabel">' + label + '</span><span class="lp-bigval"><b>' + got + '</b><small>/' + pts + '</small></span><i>▾</i></button>');
        if (open) subs.push('<div class="lp-bigsubs">' + g.map((q, qi) => cell(q, fr, isExp ? qi : -1)).join('') + '</div>');
      });
      const triggered = (st.talents || []).filter(id => { const tt = liveTalentTrig(st, id); return tt !== null && tt <= t; }).map(id => {
        const T = (typeof TALENTS === 'object' && TALENTS[id]) || null;
        return T ? '<span class="lp-tal on' + (T.good ? '' : ' neg') + '" title="' + esc(T.name) + '：' + esc(T.desc) + '">' + esc(T.short) + '</span>' : '';
      }).join('');
      return '<div class="lp-card lp-sturow' + (rank === 1 ? ' lead' : '') + '" data-sid="' + esc(st.sid) + '">'
        + '<div class="lp-sturow-head"><span class="lp-rank">' + rank + '</span><span class="lp-name">' + esc(st.name) + '</span><span class="lp-now">' + now + think + '</span>' + expandBtn + '<span class="lp-score"><b>' + (fr.score || 0) + '</b><span>/ ' + totalPts + '</span></span></div>'
        + '<div class="lp-pills">' + pills.join('') + '</div>'
        + (triggered ? '<div class="lp-tals">' + triggered + '</div>' : '')
        + subs.join('')
        + '</div>';
    }).join('');
    const allLogs = rs.logs.filter(l => l.tick <= t);
    const keyTypes = new Set(['full', 'good', 'bad', 'talent', 'skip', 'adjust', 'sys']);
    let shownLogs = liveSession.showAllLog ? allLogs.slice(-80) : allLogs.filter(l => keyTypes.has(l.type)).slice(-8);
    if (!shownLogs.length && !liveSession.showAllLog) shownLogs = allLogs.slice(-5);
    const logs = shownLogs.map(l => {
      const cls = ['select','score','full','talent','good','bad','state','skip','adjust'].includes(l.type) ? l.type : 'sys';
      const nm = l.sid ? ((rs.students.find(x => x.sid === l.sid) || {}).name || '') : '';
      return '<div class="lp-li ' + cls + '"><span class="lp-t">' + liveTimeStr(l.tick) + '</span><i></i><span class="lp-x">' + (nm ? '<b>' + esc(nm) + '</b> ' : '') + esc(l.text) + '</span></div>';
    }).join('');
    const canReveal = revealAvailable();
    return '<div class="live-overlay">'
      + '<div class="live-panel live-simple live-all-panel" role="dialog" aria-modal="true" aria-label="' + esc(rs.title) + ' 直播">'
      + '<div class="live-head"><span class="live-badge"><i></i>直播中</span><span class="live-phase' + (ses.kind === 'experiment' ? ' exp' : '') + '">' + esc(ses.name) + '</span>'
      + '<div class="live-titlebox"><div class="live-title">' + esc(rs.title) + ' · ' + kindLabel + '</div><div class="live-sub">' + subParts.join(' · ') + '</div></div>'
      + '<div class="live-head-right"><span class="live-clock">已考 ' + liveTimeStr(t, true) + '</span>'
      + '<button class="btn-ghost live-ctl" type="button" data-live-pause="1">' + (liveSession.playing ? '暂停' : '继续') + '</button>'
      + '<button class="btn-ghost live-ctl" type="button" data-live-speed="' + (liveSession.speed === 1 ? 2 : liveSession.speed === 2 ? 4 : 1) + '" title="切换直播速度">' + liveSession.speed + '×</button>'
      + '<button class="btn-ghost live-ctl" type="button" data-live-skip="1">跳到结束</button></div></div>'
      + '<div class="live-progress"><div class="live-bar' + (ses.kind === 'experiment' ? ' exp' : '') + '"><i style="width:' + progress + '%"></i></div><div class="live-marks"><span>0</span><span>' + Math.round(ses.durationMin / 2) + ' 分</span><span>' + ses.durationMin + ' 分</span></div></div>'
      + '<div class="live-all-wrap"><div class="live-sec">全员考试过程 <span>' + rows.length + ' 人 · 第 ' + (sessTick + 1) + ' / ' + ses.ticks + ' 轮 · 点「展开小题」，换题时小问跟着换</span></div><div class="lp-rowlist">' + (rowsHtml || '<div class="lp-card">暂无考生</div>') + '</div></div>'
      + '<div class="live-log-panel"><div class="live-sec">关键战报 <button class="link-btn" type="button" data-live-log-toggle="1">' + (liveSession.showAllLog ? '收起完整日志' : '展开完整日志') + '</button></div><div class="live-log live-log-v2" id="liveLog">' + logs + '</div></div>'
      + '<div class="live-foot"><span class="live-hint"><b>说明：</b>直播按已算好的分数回放，不改变最终成绩。</span>'
      + '<button class="btn-ghost" type="button" data-live-never="1">以后不再自动播放</button>'
      + '<button class="btn-ghost" type="button" data-live-skipall="1">' + (canReveal ? '跳过直播 → 直接放榜' : '跳过直播') + '</button>'
      + '</div></div></div>';
  }

  /* ---------- 放榜渲染（仅省复赛 / 全国决赛） ---------- */
  function renderReveal() {
    if (!liveSession) return '';
    const rec = liveSession.rec;
    const rs = liveSession.replay;
    const isNation = rec.id === 'nation';
    const lines = (rec.lines || []).slice();
    const results = (rec.results || []).slice().sort((a, b) => (a.rank || 9999) - (b.rank || 9999));
    const teamIds = new Set(isNation ? (rec.teamIds || []) : (rec.qualifiedIds || []));
    const advLabel = isNation ? '集训队' : '省队';
    const gradeOf = sid => { const stu = state.students.find(x => x.id === sid); return stu ? gradeLabel(stu) : ''; };
    const lineCards = lines.map((l, i) => {
      const pctTxt = l.pct ? '前 ' + (l.pct < 0.1 ? (l.pct * 100).toFixed(1) : Math.round(l.pct * 100)) + '%' : '达标线';
      const hot = (isNation ? l.name === '金牌' : l.name === '省一') ? ' hot' : (l.name === '省队' || l.name === '集训队') ? ' team' : '';
      return '<div class="rv-line' + hot + '"><span class="rv-dot"></span><div class="rv-k">' + esc(l.name) + '线<small>' + pctTxt + (l.rank ? ' · 约前 ' + l.rank + ' 名' : '') + '</small></div><div class="rv-v">' + l.score + '<small> 分</small></div></div>';
    }).join('');
    const linesByRank = lines.filter(l => l.rank).slice().sort((a, b) => a.rank - b.rank);
    const diffTxt = r => {
      if (!linesByRank.length || !r.rank) return '';
      const passed = linesByRank.filter(l => r.rank <= l.rank).sort((a, b) => a.rank - b.rank)[0];
      if (passed) return '超' + esc(passed.name) + '线 <b>' + Math.max(0, r.total - passed.score) + '</b> 分';
      const next = linesByRank.slice().sort((a, b) => b.rank - a.rank).find(l => r.rank > l.rank);
      return next ? '距' + esc(next.name) + '线 <b>' + Math.max(0, next.score - r.total) + '</b> 分' : '';
    };
    const stampOf = r => {
      if (isNation) {
        if (r.award === '金牌') return '<span class="rv-stamp gold">金牌<small>全国决赛</small></span>';
        if (r.award === '银牌') return '<span class="rv-stamp silver">银牌<small>全国决赛</small></span>';
        if (r.award === '铜牌') return '<span class="rv-stamp bronze">铜牌<small>全国决赛</small></span>';
        return '<span class="rv-stamp none">未获奖</span>';
      }
      if (r.award === '一等') return '<span class="rv-stamp red">省一<small>一等奖</small></span>';
      if (r.award === '二等') return '<span class="rv-stamp red2">省二<small>二等奖</small></span>';
      return '<span class="rv-stamp none">未获奖</span>';
    };
    const rows = results.map((r, idx) => {
      const team = teamIds.has(r.sid);
      return '<div class="rv-row' + (team ? ' team' : '') + (idx === 0 ? ' top' : '') + '" style="--i:' + idx + '">'
        + '<div class="rv-rk"><b>#' + (r.rank || '—') + '</b><span>/ ' + (r.totalN || rec.fieldSize || '—') + '</span></div>'
        + '<div class="rv-who"><div class="rv-name">' + esc(r.name) + (gradeOf(r.sid) ? ' <span class="rv-grade">' + esc(gradeOf(r.sid)) + '</span>' : '') + '</div><div class="rv-diff">' + diffTxt(r) + '</div></div>'
        + '<div class="rv-sc"><b>' + r.total + '</b></div>'
        + stampOf(r) + (team ? '<span class="rv-stamp team">' + advLabel + '<small>' + (isNation ? '国家集训队' : '全国决赛') + '</small></span>' : '')
        + '</div>';
    }).join('');
    const advNames = results.filter(r => teamIds.has(r.sid)).map(r => '<div class="rv-nm"><span class="rv-av">' + esc(String(r.name).slice(0, 1)) + '</span><b>' + esc(r.name) + '</b><span class="rv-tag">' + advLabel + '</span><span>#' + (r.rank || '—') + '</span></div>').join('');
    const counts = {};
    results.forEach(r => {
      const k = isNation ? r.award : (r.award === '一等' ? '省一' : r.award === '二等' ? '省二' : null);
      if (k) counts[k] = (counts[k] || 0) + 1;
    });
    if (teamIds.size && isNation) counts['集训队'] = teamIds.size;
    const moneyRows = Object.keys(counts).map(k => '<div><span>' + esc(k) + ' × ' + counts[k] + '</span><b>+¥' + (COUNTS_BASE[k] || 0) * counts[k] + '</b></div>').join('');
    const artQueue = Array.isArray(state.artQueue) ? state.artQueue.filter(id => (window.STUDENT_ART || {})[id]) : [];
    const artHtml = artQueue.length ? '<div class="rv-nm"><span class="rv-av">🏅</span><b>' + esc((window.STUDENT_ART[artQueue[0]] || {}).title || '里程碑') + '</b><span>放榜后播放</span></div>' : '';
    return '<div class="live-overlay">'
      + '<div class="live-panel rv-panel" role="dialog" aria-modal="true" aria-label="' + esc(rec.name || '') + ' 放榜">'
      + '<div class="rv-head">'
      + '<span class="live-badge rv-badge">放榜</span>'
      + '<div class="live-titlebox"><div class="live-title">' + esc(rec.name || '') + ' · 放榜</div><div class="live-sub">' + weekInfo(rec.week).label + ' · ' + (isNation ? '全国 ' : '全省 ') + (rec.fieldSize || '—') + ' 人 · 本校 ' + results.length + ' 人参赛</div></div>'
      + '<div class="rv-steps">第 1 步 / 共 3 步<br>分数线 → 名次落位 → 晋级与奖金</div>'
      + '</div>'
      + '<div class="rv-lines">' + lineCards + '</div>'
      + '<div class="rv-body">'
      + '<div class="rv-left"><div class="live-sec">本校成绩 <span>按' + (isNation ? '全国' : '省') + '名次排序 · 逐条揭晓</span></div><div class="rv-rows">' + rows + '</div>'
      + '<div class="rv-note">放榜顺序：① 分数线揭晓 → ② 本校学生按名次逐条落位（盖章）→ ③ 晋级名单 / 奖金 / 里程碑。</div></div>'
      + '<div class="rv-right">'
      + '<div class="live-sec">晋级' + (isNation ? '国家集训队' : '全国决赛') + ' · ' + advLabel + '名单</div>'
      + '<div class="rv-names">' + (advNames || '<div class="rv-none">本届无人晋级</div>') + '</div>'
      + '<div class="live-sec">奖金结算</div>'
      + '<div class="rv-money">' + (moneyRows || '<div><span>本场无奖金</span><b>+¥0</b></div>') + '<div class="rv-sum"><span>本场合计（含 ×1.25 结算）</span><b>+¥' + (rec.reward || 0) + '</b></div></div>'
      + (rec.bonus ? '<div class="rv-bonus-note">奖金发放：即发 40% <b>¥' + (rec.bonus.immediate || 0).toLocaleString('zh-CN') + '</b>；其余 60% <b>¥' + (rec.bonus.pool || 0).toLocaleString('zh-CN') + '</b> 分 ' + (rec.bonus.months || 12) + ' 个月发放（每月约 <b>¥' + (rec.bonus.per || 0).toLocaleString('zh-CN') + '</b>' + (rec.bonus.remainder ? '，末期含尾差 ¥' + rec.bonus.remainder.toLocaleString('zh-CN') : '') + '），每月月初到账；待发金额见顶部「待发奖金」。</div>' : '')
      + (artHtml ? '<div class="live-sec">里程碑</div>' + artHtml : '')
      + '<div class="rv-note">' + (isNation ? '全国决赛放榜：金牌 / 银牌 / 铜牌线 + 集训队名单，并播放对应的里程碑插画。' : '省复赛放榜：省一 / 省二 / 省队线；晋级者进入全国决赛。') + ((rec.paper || []).some(q => q && (q.special === 'experiment' || q.module === '实验操作')) ? '<br>卷面：理论 320 分（3 小时）+ 实验 80 分（独立 1 小时，2 道实验大题），总分 400。' : '') + '</div>'
      + '</div></div>'
      + '<div class="live-foot"><span class="live-hint">放榜结束后可回看直播过程，或进入成绩单继续游戏。</span>'
      + '<button class="btn-ghost" type="button" data-live-again="1">回看直播</button>'
      + '<button class="btn-primary" type="button" data-live-close="1">查看成绩单 →</button>'
      + '</div></div></div>';
  }
  // 奖金基础值（与 CONTEST_REWARD 对齐：按奖项列，合计以 rec.reward 为准）
  const COUNTS_BASE = { 省一: CONTEST_REWARD['一等'] || 4700, 省二: CONTEST_REWARD['二等'] || 2600, 金牌: CONTEST_REWARD['金牌'] || 13000, 银牌: CONTEST_REWARD['银牌'] || 6200, 铜牌: CONTEST_REWARD['铜牌'] || 2900, 集训队: CONTEST_REWARD['集训队'] || 26000 };

  /* ===== 标题页 ===== */
  function renderStartScreen() {
    if (!uiState.startScreen) return '';
    const hasSave = !!(state && state.week > 1);
    const curPal = paletteNow();
    return `<div class="start-overlay" role="dialog" aria-modal="true" aria-label="标题页">
      <div class="start-panel">
        <div class="start-art-wrap">
          <img class="start-art" src="assets/art/title-scene.png" alt="晚自习的物理竞赛教室：教练在黑板前讲课，学生在课桌前做题" draggable="false">
        </div>
        <div class="start-body">
          <div class="start-brand">
            <img class="start-logo" src="assets/logo/logo-256.png" width="64" height="64" alt="" draggable="false">
            <div class="start-brand-text">
              <div class="start-kicker">PHYSICS OLYMPIAD COACH</div>
              <h1 class="start-title">物理竞赛教练模拟器</h1>
            </div>
          </div>
          <p class="start-tagline">从县中起步，用三年带出一支省队。<br>每周 3 点体力，训练、考试、比赛、招生，全由你决定。</p>
          ${uiState.loadFailed ? '<div class="start-load-warn">读取旧存档失败：原始存档已保留，本次没有自动覆盖。请检查浏览器站点数据，或尝试备份/损坏存档文件。</div>' : ''}
          <div class="start-actions">
            <button class="start-btn primary" type="button" data-start-continue="1">${hasSave ? '继续游戏' : '进入游戏'}</button>
            <button class="start-btn" type="button" data-start-new="1">新开一局（20 年）</button>
            <button class="start-btn" type="button" data-start-new10="1">10 年挑战</button>
            <button class="start-btn" type="button" data-seed-open="1">挑战种子</button>
            <button class="start-btn ghost" type="button" data-start-help="1">快速开始</button>
          </div>
          <div class="start-palettes">配色 ${PALETTES.map(p => `<button class="pal-dot${p.id === curPal ? ' on' : ''}" type="button" data-palette-set="${p.id}" title="${p.name} · ${p.desc}" aria-label="配色：${p.name}" style="--dot:${p.sw[2]}"></button>`).join('')}</div>
          <div class="start-foot">进度保存在本机浏览器 · 建议桌面横屏游玩 · 每局约 20~40 分钟<br><button class="link-btn" type="button" data-assistant-toggle="1">教练助手：${state.assistant ? '开' : '关'}</button> · <button class="link-btn" type="button" data-save-open="1">导入/导出存档</button></div>
        </div>
      </div>
    </div>`;
  }

  function renderHelp() {
    const autoTutorial = !state.tutorialDone && state.week === 1 && !uiState.startScreen;
    if (!uiState.helpOpen && !autoTutorial) return '';
    const sections = helpSections();
    if (!sections.length) return '';
    const active = helpActiveSection();
    const nav = helpNavHtml(active);
    const content = active.id === 'quickstart' ? renderQuickstart() : (active.render ? active.render() : '');
    return `
      <div class="help-overlay">
        <div class="help-backdrop" data-help-close="1"></div>
        <div class="help-panel" role="dialog" aria-modal="true" aria-label="游戏帮助">
          <div class="help-head">
            <div>
              <div class="help-title">帮助 · 物理竞赛教练模拟器</div>
              <div class="help-sub">先看「快速开始」，遇到机制问题按左侧目录查。</div>
              <input class="help-search" data-help-search="1" type="search" placeholder="搜索机制，如：外培 / 省队 / 退役" value="${esc(uiState.helpSearch || '')}">
            </div>
            <button class="help-x" data-help-close="1" type="button" aria-label="关闭">×</button>
          </div>
          <div class="help-main">
            <nav class="help-nav">${nav}</nav>
            <div class="help-content">${content}</div>
          </div>
        </div>
      </div>`;
  }


  function renderCoachProfileCard() {
    const c = state.coach || {};
    const lv = c.level || 1;
    const curXp = c.xp || 0;
    const prev = COACH_LEVEL_XP[lv - 1] || 0;
    const next = COACH_LEVEL_XP[lv] || null;
    const pct = next ? Math.max(0, Math.min(100, Math.round((curXp - prev) / Math.max(1, next - prev) * 100))) : 100;
    const eff = id => {
      const p = (c.skills && c.skills[id]) || 0;
      if (id === 'teaching') return `全队学习 +${p * 3 + (p >= COACH_SKILL_MAX ? 5 : 0)}%`;
      if (id === 'psych') return `压力增长 -${p * 5}%${p >= COACH_SKILL_MAX ? ' · 每周减压 +1' : ''}`;
      return `学生成本 -${p * 2}% · 设施维护 -${p * 4}%${p >= COACH_SKILL_MAX ? ' · 每 4 回合 +1 体力' : ''}`;
    };
    const rows = Object.keys(COACH_SKILLS).map(id => {
      const p = (c.skills && c.skills[id]) || 0;
      const can = (c.points || 0) > 0 && p < COACH_SKILL_MAX;
      return `<div class="coach-skill-row">
        <div class="coach-skill-main">
          <b>${COACH_SKILLS[id].name}</b> <span class="fac-lv">${p} / ${COACH_SKILL_MAX}</span>
          <div class="scout-sub">${eff(id)}</div>
        </div>
        <button class="btn-ghost btn-coach" data-coach-skill="${id}" type="button" ${can ? '' : 'disabled'}>+1</button>
      </div>`;
    }).join('');
    const cd = COACH_RESPEC.cd - (state.week - (c.lastRespecWeek || -999));
    const canRespec = lv >= 2 && (c.freeRespec || cd <= 0);
    const respecText = c.freeRespec ? '重新规划（首次免费）' : `重新规划（¥${COACH_RESPEC.money.toLocaleString('zh-CN')} + ${COACH_RESPEC.rep} 关系点）`;
    return `
      <div class="card coach-profile">
        <div class="card-head">
          <span class="card-title">主教练</span>
          <span class="card-note">Lv.${lv} · 已获得 ${c.earned || 0} 点 · 可用 ${c.points || 0} 点</span>
        </div>
        <div class="coach-xp"><div class="coach-xp-fill" style="width:${pct}%"></div></div>
        <div class="scout-sub">${next ? `经验 ${curXp} / ${next}（再升 1 级得 1 点）` : '已满级'}${c.freeRespec ? '' : cd > 0 ? ` · 重置冷却 ${cd} 回合` : ''}</div>
        <div class="coach-skills">${rows}</div>
        <div class="coach-respec">
          <button class="btn-ghost" data-coach-respec="1" type="button" ${canRespec ? '' : 'disabled'}>${respecText}</button>
          <span class="fac-maint">重置会返还全部技能点；冷却 ${COACH_RESPEC.cd} 回合。</span>
        </div>
      </div>`;
  }


  /* ============================== 学生事件 ============================== */
  function renderEventModal() {
    const pending = state.events && state.events.pending;
    if (!pending) return '';
    const def = (window.STUDENT_EVENTS || []).find(e => e.id === pending.id);
    if (!def) return '';
    const targets = eventTargets(pending);
    const text = eventText(pending);
    const eventMoneyNote = base => {
      const eff = eventMoneyCost(base);
      return eff === base ? '' : `（管理减免 -¥${(base - eff).toLocaleString('zh-CN')}）`;
    };
    const eventChoiceLabel = c => {
      const base = c.cost && c.cost.money;
      if (!base) return c.label;
      return c.label.replace(/¥[\d,]+/, '¥' + eventMoneyCost(base).toLocaleString('zh-CN'));
    };
    const costText = c => {
      const cost = c.cost || {};
      const parts = [];
      if (cost.money) parts.push(`¥${eventMoneyCost(cost.money).toLocaleString('zh-CN')}${eventMoneyNote(cost.money)}`);
      if (cost.reputation) parts.push(`关系点 ${cost.reputation}`);
      if (cost.stamina) parts.push(`相关组体力 -${cost.stamina}（至少留 1）`);
      return parts.length ? ` · 代价：${parts.join(' + ')}` : '';
    };
    const choices = (def.choices || []).map(c => {
      const lock = eventChoiceLock(c);
      return `<button class="event-choice" data-event-choice="${c.id}" type="button" ${lock ? 'disabled' : ''}>
        <span class="event-choice-label">${eventChoiceLabel(c)}</span>
        <span class="event-choice-desc">${c.desc}${costText(c)}</span>
        ${lock ? `<span class="event-choice-lock">${lock}</span>` : ''}
      </button>`;
    }).join('');
    return `
      <div class="event-overlay">
        <div class="event-panel" role="dialog" aria-modal="true" aria-label="学生事件">
          <div class="event-head">
            <div>
              <div class="event-kicker">学生事件 · 第 ${state.week} 回合</div>
              <div class="event-title">${def.title}</div>
            </div>
            <div class="event-people">${targets.map(s => `${s.name} · ${gradeLabel(s)}`).join(' / ')}</div>
          </div>
          <div class="event-text">${text}</div>
          <div class="event-choices">${choices}</div>
        </div>
      </div>`;
  }



  /* ===== 学校事件 ===== */
  function relLabelOf(sch) {
    const f = sch ? (sch.friend || 0) : 30;
    return f >= 70 ? '亲密' : f >= 50 ? '友好' : f >= 30 ? '一般' : '冷淡';
  }
  function renderSchoolEventModal() {
    const info = schoolEventInfo ? schoolEventInfo() : null;
    if (!info) return '';
    const { def, ev, text } = info;
    const schoolMoneyNote = base => {
      const eff = eventMoneyCost(base);
      return eff === base ? '' : `（管理减免 -¥${(base - eff).toLocaleString('zh-CN')}）`;
    };
    const schoolChoiceLabel = c => {
      const base = c.cost && c.cost.money;
      if (!base) return c.label;
      return c.label.replace(/¥[\d,]+/, '¥' + eventMoneyCost(base).toLocaleString('zh-CN'));
    };
    const costText = c => {
      const cost = c.cost || {};
      const parts = [];
      if (cost.money) parts.push(`¥${eventMoneyCost(cost.money).toLocaleString('zh-CN')}${schoolMoneyNote(cost.money)}`);
      if (cost.stamina) parts.push(`全队体力 -${cost.stamina}`);
      return parts.length ? ` · 代价：${parts.join(' + ')}` : '';
    };
    const choices = (def.choices || []).map(c => `<button class="event-choice" type="button" data-school-event-choice="${c.id}">
      <span class="event-choice-label">${schoolChoiceLabel(c)}</span>
      <span class="event-choice-desc">${c.desc}${costText(c)}</span>
    </button>`).join('');
    return `<div class="event-overlay">
      <div class="event-panel" role="dialog" aria-modal="true" aria-label="学校事件">
        <div class="event-head">
          <div>
            <div class="event-kicker">学校事件 · 第 ${state.week} 回合 · 与该校关系：${relLabelOf(state.schools.list.find(x => x.id === ev.schoolId))}</div>
            <div class="event-title">${esc(def.title)}</div>
          </div>
          <div class="event-people">${esc(ev.schoolName)}</div>
        </div>
        <div class="event-text">${esc(text)}</div>
        ${def.kind === 'zero' ? `<div class="event-line">双方实力：你 <b>${Math.round(state.playerStrength || 0)}</b> · ${esc(ev.schoolName)} <b>${Math.round((((state.schools || {}).list || []).find(x => x.id === ev.schoolId) || {}).strength || 0)}</b></div>` : ''}
        <div class="event-choices">${choices}</div>
      </div>
    </div>`;
  }

  function renderArtModal() {
    const queue = state.artQueue || [];
    if (!queue.length) return '';
    const art = (window.STUDENT_ART || {})[queue[0]];
    if (!art) return '';
    return `
      <div class="art-overlay">
        <div class="art-panel" role="dialog" aria-modal="true" aria-label="${art.title}">
          <div class="art-image-wrap">
            <img class="art-image" src="${art.src}" alt="${art.alt}" loading="lazy" onerror="if(this.parentNode)this.parentNode.style.display='none'">
          </div>
          <div class="art-body">
            <div class="art-kicker">里程碑</div>
            <div class="art-title">${art.title}</div>
            <div class="art-text">${art.text}</div>
            <button class="btn-primary art-continue" data-art-close="1" type="button">继续</button>
          </div>
        </div>
      </div>`;
  }


  function openHistory() {
    const rows = state.yearly || [];
    uiState.historyOpen = true;
    uiState.alumniOpen = false;
    uiState.historyYear = rows.length ? rows[rows.length - 1].season : null;
    save(); render();
  }
  function closeHistory() { uiState.historyOpen = false; save(); render(); }
  function trendChart(series, title) {
    const reports = state.yearly || [];
    if (reports.length < 2) return '';
    const w = 560, h = 150, padL = 34, padR = 12, padT = 16, padB = 24;
    const val = (r, key) => key.split('.').reduce((o, k) => (o == null ? 0 : o[k]), r) || 0;
    const max = Math.max(1, ...series.flatMap(s => reports.map(r => val(r, s.key))));
    const x = i => padL + (reports.length <= 1 ? 0 : i * (w - padL - padR) / (reports.length - 1));
    const y = v => padT + (h - padT - padB) * (1 - v / max);
    const grid = [0, .25, .5, .75, 1].map(t => {
      const gy = padT + (h - padT - padB) * t;
      return `<line x1="${padL}" y1="${gy}" x2="${w - padR}" y2="${gy}" stroke="#eef2f7" stroke-width="1"/><text x="${padL - 6}" y="${gy + 3}" text-anchor="end" font-size="9" fill="#94a3b8">${Math.round(max * (1 - t))}</text>`;
    }).join('');
    const lines = series.map(s => {
      const pts = reports.map((r, i) => `${x(i)},${y(val(r, s.key))}`).join(' ');
      const dots = reports.map((r, i) => `<circle cx="${x(i)}" cy="${y(val(r, s.key))}" r="3" fill="${s.color}"><title>第 ${r.season} 学年：${val(r, s.key)}</title></circle>`).join('');
      return `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round"/>${dots}`;
    }).join('');
    const labels = reports.map((r, i) => `<text x="${x(i)}" y="${h - 6}" text-anchor="middle" font-size="9" fill="#94a3b8">${r.season}</text>`).join('');
    const legend = series.map(s => `<span class="trend-leg"><i style="background:${s.color}"></i>${s.label}</span>`).join('');
    return `<div class="trend"><div class="trend-head">${title}<span>${legend}</span></div>
      <svg viewBox="0 0 ${w} ${h}" class="trend-svg">${grid}${lines}${labels}</svg></div>`;
  }

  function openAlumni() {
    uiState.alumniOpen = true;
    uiState.historyOpen = false;
    save(); render();
  }
  function closeAlumni() { uiState.alumniOpen = false; save(); render(); }
  function alumniCategory(a) {
    const u = a.university || '';
    if (u === 'top2') return 'top2';
    if (u === 'C9') return 'c9';
    if (u === '顶尖 985' || u === '普通 985') return '985';
    return '211';
  }
  function renderAlumniModal() {
    if (!uiState.alumniOpen) return '';
    const all = (state.alumni || []).slice().sort((a, b) => (b.season || 0) - (a.season || 0));
    const counts = { all: all.length, top2: 0, c9: 0, '985': 0, '211': 0 };
    all.forEach(a => { counts[alumniCategory(a)] += 1; });
    const filter = uiState.alumniFilter || 'all';
    const list = all.filter(a => filter === 'all' || alumniCategory(a) === filter);
    const filters = [['all','全部'],['top2','top2'],['c9','C9'],['985','985'],['211','211']].map(([id,label]) =>
      `<button class="alumni-filter ${filter === id ? 'on' : ''}" data-alumni-filter="${id}" type="button">${label} ${counts[id] || 0}</button>`).join('');
    const rows = list.map(a => {
      const cat = alumniCategory(a);
      return `<div class="alumni-row">
        <div class="alumni-name"><b>${esc(a.name)}</b><span>第 ${a.season} 学年 · ${a.award || '无奖'}</span></div>
        <div class="alumni-score">课内 ${a.academicAvg} · 冲刺 +${Math.round(a.sprint || 0)} · 折算 ${a.finalAcademic}</div>
        <div class="alumni-dest"><span class="uni-badge ${cat === '985' ? 'nine85' : cat}">${a.university}</span>${a.selfAdmit ? '<span class="uni-note">自招</span>' : ''}</div>
      </div>`;
    }).join('');
    return `
      <div class="alumni-overlay">
        <div class="alumni-backdrop" data-alumni-close="1"></div>
        <div class="alumni-panel" role="dialog" aria-modal="true" aria-label="校友">
          <div class="history-head"><div><div class="history-title">校友</div><div class="history-sub">毕业去向统计 · 共 ${all.length} 人</div></div><button class="help-x" data-alumni-close="1" type="button">×</button></div>
          <div class="alumni-kpis">
            <div><span>top2</span><b>${counts.top2}</b></div>
            <div><span>C9</span><b>${counts.c9}</b></div>
            <div><span>985</span><b>${counts['985']}</b></div>
            <div><span>211</span><b>${counts['211']}</b></div>
          </div>
          <div class="alumni-filters">${filters}</div>
          <div class="alumni-list">${rows || '<div class="roster-empty">还没有毕业生记录。高三学生离队后会自动记录去向。</div>'}</div>
        </div>
      </div>`;
  }

  /** 公开对手实力榜：只显示同辖区且与我校实力差 ≤ RIVAL_PUBLIC_BAND 的学校 */
  function renderRivalBoard() {
    const peers = publicPeers();
    const me = Math.round(state.playerStrength || 0);
    const band = typeof RIVAL_PUBLIC_BAND === 'number' ? RIVAL_PUBLIC_BAND : 8;
    const styleName = { crush: '冲刺型', genius: '天才型', steady: '稳健型', balanced: '均衡型' };
    const rule = typeof rivalRuleText === 'function' ? rivalRuleText() : '';
    let rows = '';
    if (!peers.length) {
      rows = `<div class="roster-empty">目前没有实力接近（差 ≤ ${band}）的同辖区学校；不公布其他学校。</div>`;
    } else {
      rows = `<table class="help-table history-table"><tr><th>#</th><th>学校</th><th>校风</th><th>实力</th><th>较上年</th><th>王牌 / 年级 / 实力</th><th>近5年</th></tr>` +
        peers.map((x, i) => {
          const g = x.lastGrowth || {};
          const hist = (x.growthLog || []).slice(-5);
          const spark = hist.length ? hist.map(h => `${h.delta >= 0 ? '+' : ''}${h.delta}`).join(' → ') : '—';
          const breakdown = g.delta != null
            ? `风格${g.base >= 0 ? '+' : ''}${g.base} · 王牌${g.aceBonus >= 0 ? '+' : ''}${g.aceBonus} · 环境${g.env >= 0 ? '+' : ''}${g.env} · 波动${g.noise >= 0 ? '+' : ''}${g.noise}`
            : '尚未结算成长';
          return `<tr><td>${i + 1}</td><td>${esc(x.name)}${x.id === state.schools.rivalId ? ' <span class="note">最接近</span>' : ''}</td><td>${esc(styleName[x.style] || x.style)}</td><td>${Number(x.strength).toFixed(1)}</td><td>${g.delta != null ? `${g.delta >= 0 ? '+' : ''}${g.delta}` : '—'}</td><td>${esc(x.ace.name)} / ${esc(x.ace.grade)} / ${x.ace.power}</td><td>${spark}</td></tr><tr><td></td><td colspan="6" class="note">${breakdown}</td></tr>`;
        }).join('') + '</table>';
    }
    return `<div class="history-sub">同辖区实力榜 · 仅公布实力差 ≤ ${band} 的学校（我校实力 ${me}）</div>${rows}<div class="note">规则：${esc(rule)}只有榜单内学校有人进入省队时，赛后才具名；其他学校选手不公布。</div>`;
  }

  /** 1. 10/20 年生涯结算（只读；不强制结束） */
  function renderCareerSummary() {
    const cs = state.careerSummary;
    if (!cs || cs.dismissed) return '';
    const reports = (state.yearly || []).filter(r => r.season <= (cs.year || 20));
    const total = { 省一: 0, 省二: 0, 省队: 0, 金牌: 0, 银牌: 0, 铜牌: 0, 集训队: 0 };
    reports.forEach(r => { Object.keys(total).forEach(k => { total[k] += ((r.awards || {})[k] || 0); }); });
    const alumni = state.alumni || [];
    const ac = { top2: 0, c9: 0, '985': 0, '211': 0 };
    alumni.forEach(a => { const c = alumniCategory(a); if (ac[c] != null) ac[c]++; });
    const scoreOf = a => ({ '集训队': 9, '金牌': 7, '银牌': 5, '铜牌': 3, '省队': 3, '省一': 2, '省二': 1 }[a.award] || 0);
    const bestAlumni = alumni.slice().sort((a, b) => scoreOf(b) - scoreOf(a) || (b.season || 0) - (a.season || 0)).slice(0, 5);
    const firstTeam = reports.find(r => ((r.awards || {}).省队 || 0) > 0);
    const firstGold = reports.find(r => ((r.awards || {}).金牌 || 0) > 0);
    const firstCamp = reports.find(r => ((r.awards || {}).集训队 || 0) > 0);
    const items = [
      ['首支省队', firstTeam ? `第 ${firstTeam.season} 学年` : '未达成'],
      ['首枚国金', firstGold ? `第 ${firstGold.season} 学年` : '未达成'],
      ['首位集训队', firstCamp ? `第 ${firstCamp.season} 学年` : '未达成']
    ];
    return `<div class="history-overlay" style="z-index:1200">
      <div class="history-backdrop"></div>
      <div class="history-panel" role="dialog" aria-modal="true" aria-label="生涯结算" style="max-width:820px">
        <div class="history-head"><div><div class="history-title">${cs.year || 20} 年教练生涯结算</div><div class="history-sub">第 ${cs.year || 20} 学年结束 · 可以继续第 ${(cs.year || 20) + 1} 学年</div></div><button class="help-x" data-career-continue="1" type="button">×</button></div>
        <div style="padding:0 20px 18px;overflow:auto;max-height:72vh">
          <div class="history-kpis">
            <div><span>省一</span><b>${total.省一}</b></div><div><span>省队</span><b>${total.省队}</b></div><div><span>国金</span><b>${total.金牌}</b></div><div><span>集训队</span><b>${total.集训队}</b></div>
            <div><span>省示范</span><b>${state.schoolRating >= 4 ? '达成' : '未达'}</b></div><div><span>期末经费</span><b>¥${Math.round((state.money || 0) / 1000)}k</b></div>
          </div>
          <table class="help-table history-table">
            <tr><th>项目</th><th>结果</th><th>项目</th><th>结果</th></tr>
            <tr><td>省二</td><td>${total.省二}</td><td>国银 / 国铜</td><td>${total.银牌} / ${total.铜牌}</td></tr>
            <tr><td>校友</td><td>${alumni.length} 人</td><td>top2 / C9 / 985 / 211</td><td>${ac.top2} / ${ac.c9} / ${ac['985']} / ${ac['211']}</td></tr>
            ${items.map((it, i) => i % 2 === 0 ? `<tr><td>${it[0]}</td><td>${it[1]}</td>${items[i + 1] ? `<td>${items[i + 1][0]}</td><td>${items[i + 1][1]}</td>` : '<td></td><td></td>'}</tr>` : '').join('')}
          </table>
          ${trendChart([{ key: 'awards.省一', label: '省一', color: '#3b82f6' }, { key: 'awards.省队', label: '省队', color: '#5ac8a0' }, { key: 'awards.集训队', label: '集训队', color: '#f4c95d' }], '生涯成绩曲线')}
          <div class="history-sub">代表学生</div>
          ${bestAlumni.length ? bestAlumni.map(a => `<div class="alumni-row"><div class="alumni-name"><b>${esc(a.name)}</b><span>第 ${a.season} 学年 · ${esc(a.award || '无奖')}</span></div><div class="alumni-dest"><span class="uni-badge">${esc(a.university)}</span></div></div>`).join('') : '<div class="roster-empty">还没有校友记录。</div>'}
          <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn-primary" type="button" data-career-continue="1">继续下一届</button>
            <button class="btn-ghost" type="button" data-restart="1">重新开始</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  /** 5. 赛后个人诊断卡：只读本场卷面/切线；无可诊断数据时不显示 */
  function renderExamDiagnosis(e) {
    const rs = ((e && e.results) || []).filter(r => r && Array.isArray(r.qs) && r.qs.length);
    if (!rs.length) return '';
    const cards = rs.map(r => {
      const d = examDiagnosis(e, r.sid);
      if (!d) return '';
      const next = d.nextLine ? `离${esc(d.nextLine.name)}还差 <b>${d.nextLine.gap}</b> 分` : (d.passedLine ? `已过${esc(d.passedLine.name)} <b>+${d.passedLine.margin}</b> 分` : '');
      const mods = d.topModules.length ? '失分：' + d.topModules.map(x => `${esc(x.name)} −${x.loss}`).join('、') : '';
      const styles = d.topStyles.length ? '风格：' + d.topStyles.map(x => `${esc(x.name)} −${x.loss}`).join('、') : '';
      const exp = d.experiment.points > 0 ? `实验 ${d.experiment.score}/${d.experiment.points}` : '';
      return `<div class="alumni-row" style="align-items:flex-start;flex-direction:column;gap:4px">
        <div><b>${esc(d.name)}</b> · ${d.total}${e.max ? '/' + e.max : ''} 分 ${next ? `· ${next}` : ''}</div>
        <div class="note">${[exp, mods, styles].filter(Boolean).join(' · ')}</div>
        ${d.suggestions.length ? `<div class="note">建议：${d.suggestions.map(esc).join('；')}</div>` : ''}
      </div>`;
    }).join('');
    if (!cards) return '';
    return `<details class="help" style="margin-top:10px"><summary>赛后个人诊断（${rs.length} 人）</summary><div class="help-body">${cards}</div></details>`;
  }

  /** 7. 批量退役谈话弹层 */
  function renderRetireBatch() {
    if (!uiState.retireBatchOpen) return '';
    const items = ((state.retire && state.retire.list) || []).map(it => ({ it, s: findStudent(it.sid) })).filter(x => x.s && canRetire(x.s));
    if (items.length < 2) return '';
    const rows = items.map(({ it, s }) => {
      const pct = Math.round((it.chance || 0) * 100);
      const after = Math.max(0, Math.min(1, (it.chance || 0) * (1 - 0.35 * (1 - resolveOf(s)))));
      return `<div class="alumni-row" style="align-items:center;gap:8px">
        <div class="alumni-name"><b>${esc(s.name)}</b><span>${gradeLabel(s)} · 当前退役概率 ${pct}% → 谈一次预计 ${Math.round(after * 100)}%</span></div>
        <button class="btn-ghost" type="button" data-retire-batch-talk="${s.id}" ${it.visited ? 'disabled' : ''}>谈一次</button>
      </div>`;
    }).join('');
    return `<div class="history-overlay" style="z-index:1250"><div class="history-backdrop" data-retire-batch-close="1"></div>
      <div class="history-panel" role="dialog" aria-modal="true" aria-label="批量退役谈话" style="max-width:680px">
        <div class="history-head"><div><div class="history-title">批量退役谈话</div><div class="history-sub">每名学生可单独谈一次；也可按当前组体力批量进行（谈心为免费谈话）</div></div><button class="help-x" data-retire-batch-close="1" type="button">×</button></div>
        <div style="padding:0 20px 18px;overflow:auto;max-height:68vh">
          ${rows}
          <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn-primary" type="button" data-retire-batch-talk="all" ${state.stamina > 0 ? '' : 'disabled'}>尽量逐个谈一次（每次 1 点当前组体力）</button>
            <button class="btn-ghost" type="button" data-retire-batch-close="1">稍后处理</button>
          </div>
          <div class="note" style="margin-top:8px">只改变退役概率，不替玩家决定是否保留；结束后按原规则到期判定。</div>
        </div>
      </div></div>`;
  }

  function renderHistoryModal() {
    if (!uiState.historyOpen) return '';
    const reports = state.yearly || [];
    const selected = reports.find(r => r.season === uiState.historyYear) || reports[reports.length - 1];
    const list = reports.map(r => `<button class="history-year ${selected && r.season === selected.season ? 'on' : ''}" data-history-year="${r.season}" type="button"><b>第 ${r.season} 学年</b><span>${r.awards.省一} 省一 · ${r.awards.省队} 省队 · ${r.awards.集训队} 集训队</span></button>`).join('');
    let detail = '<div class="roster-empty">还没有学年记录。完成第一学年后自动生成。</div>';
    if (selected) {
      const a = selected.awards;
      detail = `
        <div class="history-sub">第 ${selected.season} 学年 · ${selected.summary}</div>
        <div class="history-kpis">
          <div><span>省一</span><b>${a.省一}</b></div><div><span>省队</span><b>${a.省队}</b></div><div><span>集训队</span><b>${a.集训队}</b></div>
          <div><span>全 S</span><b>${selected.allS}</b></div><div><span>期末经费</span><b>¥${Math.round(selected.moneyEnd / 1000)}k</b></div><div><span>退役</span><b>${selected.retired}</b></div>
        </div>
        <table class="help-table history-table">
          <tr><th>项目</th><th>数值</th><th>项目</th><th>数值</th></tr>
          <tr><td>学生</td><td>${selected.students} 人</td><td>新招</td><td>${selected.newRecruits} 人</td></tr>
          <tr><td>平均等级</td><td>${selected.avgPoints} 分</td><td>平均压力</td><td>${selected.avgStress}</td></tr>
          <tr><td>课内均分</td><td>${selected.academicAvg == null ? '—' : selected.academicAvg}</td><td>机构</td><td>${selected.contractor}</td></tr>
          <tr><td>经费变化</td><td>¥${Math.round(selected.moneyStart / 1000)}k → ¥${Math.round(selected.moneyEnd / 1000)}k</td><td>最佳学生</td><td>${selected.bestStudent ? `${selected.bestStudent.name}（${selected.bestStudent.grade}）` : '—'}</td></tr>
        </table>
        ${trendChart([{ key: 'awards.省一', label: '省一', color: '#3b82f6' }, { key: 'awards.省队', label: '省队', color: '#5ac8a0' }, { key: 'awards.集训队', label: '集训队', color: '#f4c95d' }], '成绩趋势')}
        ${trendChart([{ key: 'moneyEnd', label: '期末经费', color: '#6366f1' }], '经费趋势')}
        ${trendChart([{ key: 'allS', label: '全 S 人数', color: '#f08a7a' }], '全 S 趋势')}`;
    }
    return `
      <div class="history-overlay">
        <div class="history-backdrop" data-history-close="1"></div>
        <div class="history-panel" role="dialog" aria-modal="true" aria-label="校史馆">
          <div class="history-head"><div><div class="history-title">校史馆</div><div class="history-sub">每学年自动记录；只保留最近 20 年。</div></div><div>${state.careerSummary ? `<button class="btn-ghost" data-career-open="1" type="button">生涯结算</button>` : ''}<button class="help-x" data-history-close="1" type="button">×</button></div></div>
          <div class="history-main">
            <nav class="history-list">${list || '<div class="roster-empty">暂无记录</div>'}</nav>
            <div class="history-detail">${detail}${renderRivalBoard()}</div>
          </div>
        </div>
      </div>`;
  }

  /* ============================== v8 切片 D：考纲改革状态条 ============================== */

  /** 改革训练门槛文案（0 无门槛 / 1 需外校教练 / 2 需 Lv2 教练） */
  function reformGateText(gen) {
    const gate = (REFORM.coachGate && REFORM.coachGate[gen]) || 0;
    if (!gate) return '无额外门槛';
    return gate === 1 ? '需聘请至少 1 名外校教练' : '需外校教练 Lv.2';
  }

  /** 主界面顶部常驻的改革状态条：已生效代 / 倒计时 / 新增内容 / 门槛 / 权重 */
  function renderReformBanner() {
    const ri = reformInfo();
    const gen = ri.gen || 1;
    const announced = ri.announced || 1;
    const nextGen = gen + 1;
    const hasNext = nextGen <= 4;
    const preview = hasNext && announced >= nextGen;
    const effWeek = hasNext ? effectiveWeekOfGen(nextGen) : 0;
    const announceWeek = hasNext ? announceWeekOfGen(nextGen) : 0;
    const yearOf = w => seasonOf(w);
    const left = w => Math.max(0, w - state.week);

    let status = '<span class="reform-tag on">已生效</span>';
    let countdown = '';
    if (preview) {
      status = '<span class="reform-tag preview">预告期 · 现在可以提前训练</span>';
      countdown = `第 ${nextGen} 代还有 <b>${left(effWeek)}</b> 回合生效（第 ${yearOf(effWeek)} 学年）`;
    } else if (hasNext) {
      countdown = `第 ${nextGen} 代预告还有 <b>${left(announceWeek)}</b> 回合 · 生效还有 <b>${left(effWeek)}</b> 回合（第 ${yearOf(effWeek)} 学年）`;
    } else {
      countdown = '4 代考纲已全部生效';
    }

    const curStyles = gen > 1 ? STYLE_DEFS.filter(x => (x.gen || 1) === gen).map(x => x.name) : [];
    const curMods = EXTRA_MODULES.filter(x => x.gen === gen).map(x => x.id);
    const curParts = [];
    if (gen >= 2) curParts.push(`实验操作固定 <b>${EXPERIMENT.points}</b> 分（复赛/决赛，无风格）`);
    if (curStyles.length) curParts.push('新增风格 ' + curStyles.map(n => `「${n}」`).join(''));
    if (curMods.length) curParts.push('决赛专属模块 ' + curMods.join('、'));
    const curLine = gen <= 1 ? '第 1 代：基础 5 科 + 4 个初始风格' : curParts.join(' · ');

    let nextLine = '';
    if (hasNext) {
      const nx = [];
      if (nextGen === EXPERIMENT.gen) nx.push(`新增 <b>实验操作</b>（固定 ${EXPERIMENT.points} 分，需外培或实验室）`);
      const ns = STYLE_DEFS.filter(x => (x.gen || 1) === nextGen).map(x => x.name);
      if (ns.length) nx.push('新增风格 ' + ns.map(n => `「${n}」`).join(''));
      const nm = EXTRA_MODULES.filter(x => x.gen === nextGen).map(x => x.id);
      if (nm.length) nx.push('新增决赛模块 ' + nm.join('、'));
      nextLine = `第 ${nextGen} 代：${nx.join(' · ')}`;
    }

    const gainGen = preview || gen < 4 ? Math.max(2, nextGen) : gen;
    const gainText = (REFORM.gainMul && REFORM.gainMul[gainGen]) || 1;
    const expNote = experimentUnlocked()
      ? (labLevel() > 0 ? '实验课/实验外培已开放' : '实验外培已开放（实验室未建，只能外培练实验）')
      : '实验外培/实验课等第 1 次改革预告（第 4 学年）后开放';
    const ageMul = gen >= 2 ? contentAgeMul(gen) : 1;
    const ageNote = gen >= 2
      ? (ageMul < 1 ? `当前第 ${gen} 代内容生效未满 2 学年：考察权重 ×${ageMul}` : `第 ${gen} 代内容权重已恢复 ×1`)
      : '';

    const open = !!uiState.reformOpen;
    return `
      <div class="card reform-banner${preview ? ' is-preview' : ''}${open ? ' open' : ''}">
        <div class="card-head">
          <span class="card-title">考纲改革 · 第 ${gen} 代</span>
          <span class="card-note">${countdown}<button class="link-btn reform-toggle" type="button" data-reform-toggle="1">${open ? '收起 ▴' : '详情 ▾'}</button></span>
        </div>
        ${open ? `<div class="reform-body">
          <div class="reform-line">${status}${curLine}</div>
          ${nextLine ? `<div class="reform-line next">${nextLine}</div>` : ''}
          <div class="reform-line">训练门槛：${esc(reformGateText(preview ? nextGen : gen))} · 新内容成长更慢（新代知识/熟练收益 ×${gainText}，越早加入越快） · 生效后前 2 学年考察权重 ×${REFORM.contentExamMul}${ageNote ? ' · ' + esc(ageNote) : ''}</div>
          <div class="reform-note">${esc(expNote)}。新增模块只在<b>全国决赛</b>出现；预告期即可提前训练，但新内容成长更慢。</div>
        </div>` : `<div class="reform-brief">${nextLine ? esc(nextLine.replace(/<[^>]+>/g, '')) : esc(curLine.replace(/<[^>]+>/g, ''))}</div>`}
      </div>`;
  }

  function showMilestoneToasts() {
    if (uiState.startScreen) return;
    if (typeof document === 'undefined' || !document.body || !document.createElement) return;
    takeMilestoneToasts().forEach((m, i) => {
      const el = document.createElement('div');
      el.className = 'ms-toast';
      el.innerHTML = `<b>${m.title}</b><span>${m.quote}</span>`;
      el.style.bottom = (78 + i * 64) + 'px';
      document.body.appendChild(el);
      if (el.remove) setTimeout(() => el.remove(), 4200 + i * 500);
    });
  }


  /* ===== 模块色 / 过场 ===== */
  function modColorOf(m) { return (typeof MOD_COLORS === 'object' && MOD_COLORS[m]) || '#5a5248'; }

  function render() {
    const app = document.getElementById('app');
    if (!app) return;
    maybeAutoLive();
    // v11.3：直播每轮只更新直播面板，不替换整个 #app（避免背景闪动/遮罩重绘）
    if (liveSession && liveSession.stage === 'live' && app.querySelector && typeof document.createElement === 'function') {
      const existing = app.querySelector('.live-overlay');
      const panel = existing && existing.querySelector('.live-panel');
      if (existing && panel) {
        const tmp = document.createElement('div');
        tmp.innerHTML = renderLiveOverlay();
        const fresh = tmp.firstElementChild && tmp.firstElementChild.querySelector && tmp.firstElementChild.querySelector('.live-panel');
        if (fresh) {
          const oldRows = existing.querySelector('.lp-rowlist');
          const rowScroll = oldRows ? oldRows.scrollTop : 0;
          panel.innerHTML = fresh.innerHTML;
          if (existing.className !== tmp.firstElementChild.className) existing.className = tmp.firstElementChild.className;
          const newRows = panel.querySelector('.lp-rowlist');
          if (newRows) newRows.scrollTop = rowScroll;
          const logEl = document.getElementById('liveLog');
          if (logEl) logEl.scrollTop = logEl.scrollHeight;
          return;
        }
      }
    }
    let liveOldRects = null;
    if (liveSession && liveSession.stage === 'live' && app.querySelectorAll && typeof app.querySelectorAll === 'function') {
      liveOldRects = {};
      Array.prototype.forEach.call(app.querySelectorAll('.lp-card'), el => {
        if (el.dataset && el.dataset.sid && el.getBoundingClientRect) liveOldRects[el.dataset.sid] = el.getBoundingClientRect();
      });
    }

    app.innerHTML = `
      ${renderAutoBanner()}
      ${state.recruitPending ? renderRecruitPanel() : ''}
      ${renderArchive()}
      <div class="tip-layer" id="tipLayer" aria-hidden="true"></div>
      ${STORAGE_OK ? '' : '<div class="notice">当前浏览器不允许写入本地存储，这一局刷新后会丢失进度。用 Chrome / Edge 打开，或改用本地 HTTP 服务访问即可正常存档。</div>'}
      ${renderCampus()}
      ${uiState.tab === 'admin' ? renderAdmin() : uiState.tab === 'academic' ? renderAcademic() : `
      ${renderReformBanner()}
      ${renderInfoStrip()}
      <div class="grid">
        <div class="col">
          <div class="card">
            <div class="card-head">
              <span class="card-title">学生与知识模块</span>
              <span class="card-note note-roster">点学生选对象 · 档位带 <b>?</b> = 印象（±1 档） · 斜纹条 = 粗估（无可靠进度）</span>
            </div>
            ${renderGroupBar()}
            ${renderRosterToolbar()}
            ${renderRoster()}
          </div>
          ${renderExamCard()}
          ${renderResultModal()}
          <div class="card">
            <div class="card-head">
              <span class="card-title">本周记录</span>
              <span class="card-note">最新在上</span>
            </div>
            ${renderLog()}
          </div>
          ${renderContestHistory()}
        </div>
        <div class="col">
          ${renderActionCard()}
          ${finalSprintActive() ? '' : renderScheduleCard()}
          ${finalSprintActive() ? '' : renderIdeaCard()}
          ${finalSprintActive() ? '' : renderInviteCard()}
          ${finalSprintActive() ? '' : renderPresetCard()}
          ${renderWeekCard()}
        </div>
      </div>
      ${renderSchools()}`}
      ${renderDock()}
      ${renderRouteModal()}
      ${renderAchievementsModal()}
      ${renderEvalModal()}
      ${renderEnding()}
      ${renderAlumniModal()}
      ${renderHistoryModal()}
      ${renderCareerSummary()}
      ${renderRetireBatch()}
      ${renderArtModal()}
      ${renderScheduleModal()}
      ${renderAutoSummaryModal()}
      ${renderSeedModal()}
      ${renderPaletteModal()}
      ${renderLiveOverlay()}
      ${renderClockSettings()}
      ${renderEventModal()}
      ${renderSchoolEventModal()}
      ${renderProfileModal()}
      ${renderStartScreen()}
      ${renderHelp()}
      ${renderSaveModal()}
    `;

    showAchievementToasts();
    showMilestoneToasts();
    renderTimeBar();
    // 直播：日志滚到底 + 学生卡换位 FLIP
    if (liveSession && liveSession.stage === 'live') {
      const logEl = document.getElementById('liveLog');
      if (logEl) logEl.scrollTop = logEl.scrollHeight;
      if (liveOldRects && typeof document.querySelectorAll === 'function') {
        Array.prototype.forEach.call(document.querySelectorAll('.lp-card'), el => {
          const old = liveOldRects[el.dataset && el.dataset.sid];
          if (!old || !el.getBoundingClientRect) return;
          const now = el.getBoundingClientRect();
          const dy = old.top - now.top;
          if (Math.abs(dy) > 4) {
            el.style.transition = 'none';
            el.style.transform = 'translateY(' + dy + 'px)';
            if (typeof requestAnimationFrame === 'function') {
              // 轮间隔很短时（实验 200ms / 周内考试 260ms）FLIP 也要跟着变短，避免卡片还没落位就进入下一轮
              const dur = Math.max(80, Math.min(240, Math.round(liveTickMs() * 0.55)));
              requestAnimationFrame(() => { el.style.transition = 'transform ' + dur + 'ms ease'; el.style.transform = ''; });
            }
          }
        });
      }
    }
    const attBadge = document.getElementById('attentionBadge');
    if (attBadge) {
      const att = scheduleAttention();
      attBadge.textContent = `${att.val}/${att.cap}`;
      if (attBadge.dataset) attBadge.dataset.attention = String(att.val);
    }
    const nextBadge = document.getElementById('nextBadge');
    if (nextBadge) {
      const nx = nextContestInfo();
      nextBadge.textContent = nx ? `下一场 ${nx.c.name} · ${nx.w - state.week} 周后` : '本学年赛程结束';
    }
    const eduBadge = document.getElementById('eduBadge');
    if (eduBadge) {
      const r = eduRating();
      eduBadge.textContent = `教育局 · ${r.name} · 实力 ${Math.round(state.playerStrength || 0)}`;
      if (eduBadge.dataset) eduBadge.dataset.rating = String(r.id);
    }
    const seedBadge = document.getElementById('seedBadge');
    if (seedBadge) {
      const n = Number(state.seed);
      if (state.seedLegacy) {
        seedBadge.textContent = '种子 —（旧档）';
        seedBadge.title = '旧存档没有记录随机种子；新开局可使用种子分享';
      } else {
        seedBadge.textContent = `种子 ${Number.isFinite(n) ? n : '—'}`;
        seedBadge.title = `当前种子 ${n} · 点击查看/复制挑战链接`;
      }
    }
    renderClockBar();
    if (document.body && document.body.classList) document.body.classList.toggle('auto-running', autoRunning());
    ensureClockTimer();
  }

  /* ============================== 事件 ============================== */

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden || !autoRunning() || !CLOCK.pauseOnHidden) return;
      clockPauseNow({ key: 'hidden', text: '切到后台，自动推进已暂停。' });
    });
  }

  document.addEventListener('change', function (e) {
    const saveFile = e.target && e.target.closest ? e.target.closest('[data-save-file]') : null;
    if (saveFile) {
      const f = saveFile.files && saveFile.files[0];
      if (!f) return;
      if (f.size > 12 * 1024 * 1024) { saveImportCandidate = { error: '文件过大（超过 12MB），已拒绝读取。', name: f.name }; render(); return; }
      savePasteValue = '';
      const reader = new FileReader();
      reader.onload = function () { previewImportText(String(reader.result || ''), f.name); };
      reader.onerror = function () { saveImportCandidate = { error: '读取文件失败，请重试。', name: f.name }; render(); };
      reader.readAsText(f);
      return;
    }
    const tbf = e.target && e.target.closest ? e.target.closest('[data-tb-field]') : null;
    if (tbf) {
      const d = uiState.textbookDraft;
      if (d) {
        const field = tbf.dataset.tbField, v = tbf.value;
        if (field === 'module') {
          d.module = v; d.style = v === EXPERIMENT.module ? null : (unlockedStyles()[0] ? unlockedStyles()[0].id : 'est');
          const first = state.students.find(s => textbookAuthorEligible(s, v, d.difficulty || 'first'));
          d.studentIds = first ? [first.id] : [];
        } else if (field === 'difficulty') {
          d.difficulty = v;
          const first = state.students.find(s => textbookAuthorEligible(s, d.module, v));
          d.studentIds = first ? [first.id] : [];
        } else if (field === 'style') d.style = v;
        else if (field === 'lead') d.leadId = v;
        render();
      }
      return;
    }
    const tbas = e.target && e.target.closest ? e.target.closest('[data-tb-assign-module]') : null;
    if (tbas) {
      const r = assignTextbook(tbas.dataset.tbAssignGroup, tbas.dataset.tbAssignModule, tbas.value);
      if (!r.ok) setMsg(r.msg || '配发失败。', 'bad');
      render(); return;
    }
    const mrange = e.target && e.target.closest ? e.target.closest('[data-method-range]') : null;
    if (mrange) {
      const pick = document.querySelector('[data-method-pick="' + mrange.dataset.methodRange + '"]');
      if (pick) pick.textContent = mrange.value;
      return;
    }
    const csel = e.target && e.target.closest ? e.target.closest('[data-coachgroup]') : null;
    if (csel) { assignCoach(csel.dataset.coachgroup, csel.value); return; }
    const sel = e.target && e.target.closest ? e.target.closest('[data-move]') : null;
    if (sel) moveStudent(sel.dataset.move, sel.value);
  });

  document.addEventListener('input', function (e) {
    const sp = e.target && e.target.closest ? e.target.closest('[data-save-paste]') : null;
    if (sp) { savePasteValue = sp.value; return; }
    const input = e.target && e.target.closest ? e.target.closest('[data-help-search]') : null;
    if (!input) return;
    uiState.helpSearch = input.value;
    const nav = document.querySelector ? document.querySelector('.help-nav') : null;
    if (nav) nav.innerHTML = helpNavHtml(helpActiveSection());
  });

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('hashchange', function () {
      const id = helpHashId();
      if (id && helpSections().some(x => x.id === id)) {
        uiState.helpOpen = true;
        uiState.helpSection = id;
        uiState.helpSearch = '';
        state.tutorialDone = true;
        save();
        render();
      } else if (!id && uiState.helpOpen) {
        uiState.helpOpen = false;
        save();
        render();
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && saveModalOpen) { closeSaveModal(); return; }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const row = e.target && e.target.closest ? e.target.closest('.row[data-sid]') : null;
    if (!row) return;
    e.preventDefault();
    uiState.sid = row.dataset.sid;
    uiMsg = { text: '', tone: '' };
    save();
    render();
  });

  /* ===== 自绘 tooltip：hover [data-tip] 立即显示，避免原生 title 延迟/不显示 ===== */
  (function bindTipLayer() {
    if (typeof document === 'undefined' || !document.addEventListener) return;
    let layer = null;
    const getLayer = () => {
      layer = document.getElementById('tipLayer') || layer;
      return layer;
    };
    const hide = () => { const l = getLayer(); if (l) l.style.display = 'none'; };
    document.addEventListener('mouseover', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!t) return;
      const l = getLayer();
      if (!l) return;
      l.textContent = t.getAttribute('data-tip') || '';
      l.style.display = 'block';
      const r = t.getBoundingClientRect();
      const lw = Math.min(300, l.offsetWidth || 220);
      const lh = l.offsetHeight || 40;
      const left = Math.max(8, Math.min(window.innerWidth - lw - 12, r.left));
      let top = r.bottom + 8;
      if (top + lh > window.innerHeight - 8) top = r.top - lh - 8;
      top = Math.max(8, Math.min(window.innerHeight - lh - 8, top));
      l.style.left = left + 'px';
      l.style.top = top + 'px';
    });
    document.addEventListener('mouseout', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
      if (t) hide();
    });
    document.addEventListener('scroll', hide, true);
  })();

  // v11.14：直播每 tick 会更新面板；按住面板按钮时先停表，避免按钮节点在 mousedown→click 之间被替换导致“第一下没反应”
  let livePointerHold = false;
  function releaseLivePointerHold() {
    if (!livePointerHold) return;
    livePointerHold = false;
    if (liveSession && liveSession.stage === 'live' && liveSession.playing && !liveSession.timer) startLiveTimer();
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('pointerdown', function (e) {
      if (!liveSession || liveSession.stage !== 'live' || !liveSession.playing) return;
      const t = e.target;
      if (!t || !t.closest || !t.closest('.live-panel button')) return;
      livePointerHold = true;
      stopLiveTimer();
    }, true);
    document.addEventListener('pointerup', releaseLivePointerHold, true);
    document.addEventListener('pointercancel', releaseLivePointerHold, true);
    document.addEventListener('blur', releaseLivePointerHold);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('blur', releaseLivePointerHold);
  }

  document.addEventListener('click', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('gsel')) return;
    // 点遮罩关闭弹窗（弹窗本体不是遮罩，点击子元素不会命中这里）
    const mask = e.target && e.target.classList ? e.target.classList : null;
    if (mask && mask.contains('schedule-overlay')) { closeSchedule(); return; }
    if (mask && mask.contains('auto-summary-overlay')) { closeAutoSummary(); return; }
    if (mask && mask.contains('clock-settings-overlay')) { uiState.clockSettingsOpen = false; render(); return; }
    if (mask && mask.contains('seed-modal-overlay')) { uiState.seedModalOpen = false; render(); return; }
    if (mask && mask.contains('save-overlay')) { closeSaveModal(); return; }
    const el = e.target && e.target.closest
      ? e.target.closest('[data-act],[data-mod],[data-sid],[data-diff],[data-campdiff],[data-drillmode],[data-drillstyle],[data-drill-single-auto],[data-drill-auto-module],[data-exec],[data-advance],[data-auto-advance],[data-auto-summary-close],[data-auto-summary-open],[data-run-schedule],[data-clock-toggle],[data-clock-speed-cycle],[data-clock-speed],[data-clock-auto],[data-clock-settings],[data-clock-settings-close],[data-clock-setting],[data-bonus-cover],[data-seed-open],[data-seed-close],[data-seed-copy],[data-seed-challenge],[data-save-open],[data-save-close],[data-save-export],[data-save-copy],[data-save-parse],[data-save-import],[data-save-cancel],[data-schedule-open],[data-schedule-cancel],[data-schedule-save],[data-schedule-act],[data-schedule-mod],[data-schedule-drillmode],[data-schedule-style],[data-schedule-diff],[data-group],[data-recruit],[data-tab],[data-facility],[data-facility-down],[data-lab-down],[data-classroom],[data-method],[data-cq],[data-archive],[data-archive-close],[data-archive-row],[data-preset-run],[data-preset-save],[data-preset-clear],[data-contest-view],[data-contest-back],[data-scout],[data-scroll-week],[data-recauto],[data-recskip],[data-recconfirm],[data-recdec],[data-recpick],[data-recassess],[data-hire-coach],[data-train-coach],[data-fire-coach],[data-train-go],[data-contract],[data-contract-terminate],[data-camp-unlock],[data-camp-type],[data-camp-style],[data-lab-upgrade],[data-admin-tab],[data-coach-skill],[data-coach-respec],[data-school-class],[data-academic-cram],[data-event-choice],[data-art-close],[data-alumni-open],[data-alumni-close],[data-alumni-filter],[data-history-open],[data-history-close],[data-history-year],[data-start-open],[data-start-continue],[data-start-new],[data-start-help],[data-help-open],[data-help-close],[data-reform-toggle],[data-act-tab],[data-palette-open],[data-palette-close],[data-palette-set],[data-live-pause],[data-live-speed],[data-live-skip],[data-live-skipall],[data-live-never],[data-live-close],[data-live-again],[data-live-replay],[data-live-auto],[data-live-focus],[data-live-log-toggle],[data-live-bigq],[data-help-section],[data-help-step],[data-help-finish],[data-help-skip],[data-restart],[data-eval-close],[data-ach-open],[data-ach-close],[data-route-open],[data-route-close],[data-route-set],[data-route-group],[data-invite],[data-idea],[data-assess],[data-profile],[data-profile-close],[data-heart],[data-profile-train],[data-profile-train-mod],[data-profile-train-cancel],[data-recpick],[data-recassess],[data-reclock],[data-result-close],[data-result-open],[data-upgrade-apply],[data-school-event-choice],[data-career-continue],[data-career-open],[data-start-new10],[data-assistant-toggle],[data-assistant-recommend],[data-retire-batch-open],[data-retire-batch-close],[data-retire-batch-talk],[data-tb-open-new],[data-tb-close],[data-tb-submit],[data-tb-author],[data-tb-fuse-idea],[data-tb-revise],[data-tb-study-open],[data-tb-study-close],[data-tb-study],[data-tb-use-library],[data-self-author],[data-self-scope],[data-self-module],[data-self-diff],[data-self-style],[data-self-start],[data-self-arrange],[data-self-pick-paper],[data-self-goto-admin],[data-sprint-next],[data-sprint-skip]')
      : null;

    if (el) {
      // 点菜单项后收起顶栏菜单
      if (el.closest && el.closest('.top-menu-list')) { const d = el.closest('details'); if (d) d.open = false; }
      // 自动推进运行中：只允许暂停/速度/设置/导航类操作，避免边跑边改
      const AUTO_SAFE = '[data-clock-toggle],[data-clock-speed-cycle],[data-clock-speed],[data-clock-auto],[data-clock-settings],[data-clock-settings-close],[data-clock-setting],[data-bonus-cover],[data-auto-summary-open],[data-auto-summary-close],[data-tab],[data-help-open],[data-help-close],[data-ach-open],[data-ach-close],[data-alumni-open],[data-alumni-close],[data-history-open],[data-history-close],[data-eval-close],[data-save-open]';
      if (autoRunning() && !el.closest(AUTO_SAFE)) {
        setMsg('自动推进中：先暂停（或点顶部暂停）再操作。', 'bad');
        render();
        return;
      }
      if (el.dataset.seedOpen) { uiState.seedModalOpen = true; render(); return; }
      if (el.dataset.seedClose) { uiState.seedModalOpen = false; render(); return; }
      if (el.dataset.saveOpen) { openSaveModal(); return; }
      if (el.dataset.saveClose) { closeSaveModal(); return; }
      if (el.dataset.saveExport) { doExportDownload(); return; }
      if (el.dataset.saveCopy) { doCopySaveJson(); return; }
      if (el.dataset.saveParse) { previewImportText(savePasteValue, '粘贴内容'); return; }
      if (el.dataset.saveImport) { confirmImportSave(); return; }
      if (el.dataset.saveCancel) { saveImportCandidate = null; saveNotice = null; render(); return; }
      if (el.dataset.seedCopy) {
        const input = document.getElementById('seedInput');
        const n = Number(input && input.value);
        if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) { setMsg('种子必须是 0~4294967295 的整数。', 'bad'); render(); return; }
        const link = challengeUrl(n);
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).then(() => setMsg('挑战链接已复制：' + link, 'ok'), () => setMsg('复制失败，请手动复制：' + link, 'bad'));
        } else {
          setMsg('挑战链接：' + link, 'ok');
        }
        render();
        return;
      }
      if (el.dataset.seedChallenge) {
        const input = document.getElementById('seedInput');
        const n = Number(input && input.value);
        if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) { setMsg('种子必须是 0~4294967295 的整数。', 'bad'); render(); return; }
        const yes = typeof confirm === 'function' ? confirm(`用种子 ${n} 重新开始？当前存档会被覆盖。`) : true;
        if (yes) { uiState.seedModalOpen = false; resetGame({ seed: n }); resetLive(); setMsg(`已用种子 ${n} 开始新挑战。`, 'ok'); }
        return;
      }
      if (el.dataset.clockToggle) {
        if (!autoMode()) { setMsg('当前是回合制模式。', 'bad'); render(); return; }
        if (autoRunning()) clockPauseNow({ key: 'manual', text: '手动暂停' });
        else { state.clock.suspended = false; state.clock.lastPause = null; save(); render(); }
        return;
      }
      if (el.dataset.clockSpeedCycle) {
        const idx = CLOCK.speeds.indexOf(state.clock.speed || 1);
        state.clock.speed = CLOCK.speeds[(idx + 1) % CLOCK.speeds.length] || 1;
        stopClockTimer();
        save();
        render();
        return;
      }
      if (el.dataset.clockSpeed) {
        const sp = Number(el.dataset.clockSpeed);
        if (CLOCK.speeds.includes(sp)) {
          state.clock.speed = sp;
          stopClockTimer();
          save();
          render();
        }
        return;
      }
      if (el.dataset.clockAuto) {
        state.clock.auto = el.dataset.clockAuto === '1';
        state.clock.suspended = true;
        state.clock.lastPause = state.clock.auto ? { key: 'ready', text: '自动推进已就绪：点击开始' } : { key: 'legacy', text: '回合制模式' };
        stopClockTimer();
        save();
        render();
        return;
      }
      if (el.dataset.clockSettings) { uiState.clockSettingsOpen = true; render(); return; }
      if (el.dataset.clockSettingsClose) { uiState.clockSettingsOpen = false; render(); return; }
      if (el.dataset.clockSetting) {
        const k = el.dataset.clockSetting;
        if (k in CLOCK.pauseDefaults) {
          state.clock.pauseSettings[k] = !state.clock.pauseSettings[k];
          save();
          render();
        }
        return;
      }
      if (el.dataset.autoSummaryOpen) { uiState.autoSummaryOpen = true; render(); return; }
      if (el.dataset.paletteOpen) { uiState.paletteOpen = true; render(); return; }
      if (el.dataset.paletteClose) { uiState.paletteOpen = false; render(); return; }
      if (el.dataset.paletteSet) { setPalette(el.dataset.paletteSet); render(); return; }
      if (el.dataset.livePause) {
        if (liveSession) { liveSession.playing = !liveSession.playing; if (liveSession.playing) startLiveTimer(); else stopLiveTimer(); render(); }
        return;
      }
      if (el.dataset.liveSpeed) {
        if (liveSession) { liveSession.speed = Number(el.dataset.liveSpeed) || 1; startLiveTimer(); render(); }
        return;
      }
      if (el.dataset.liveSkip) { if (liveSession) { liveSession.tick = liveSession.replay.ticks - 1; finishLive(); } return; }
      if (el.dataset.liveSkipall) { skipToReveal(); return; }
      if (el.dataset.liveFocus) { if (liveSession) { liveSession.focusSid = el.dataset.liveFocus; render(); } return; }
      if (el.dataset.liveLogToggle) { if (liveSession) { liveSession.showAllLog = !liveSession.showAllLog; render(); } return; }
      if (el.dataset.liveBigq) { if (liveSession) { const sid = String(el.dataset.liveBigq).split('|')[0]; liveSession.expandedSids = liveSession.expandedSids || {}; if (liveSession.expandedSids[sid]) delete liveSession.expandedSids[sid]; else liveSession.expandedSids[sid] = true; render(); } return; }
      if (el.dataset.liveNever) { setLivePref(false); skipToReveal(); return; }
      if (el.dataset.liveClose) { closeLive(); render(); return; }
      if (el.dataset.liveAgain) { if (liveSession) { const cur = liveSession; openLive(cur.kind, cur.rec, cur.key); render(); } return; }
      if (el.dataset.liveReplay) {
        const found = findLiveRecord(el.dataset.liveReplay);
        if (found && openLive(found.kind, found.rec, el.dataset.liveReplay)) render();
        return;
      }
      if (el.dataset.liveAuto) { setLivePref(el.dataset.liveAuto === '1'); render(); return; }
      if (el.dataset.bonusCover !== undefined) {
        state.bonusAutoCover = el.dataset.bonusCover === '1';
        setMsg(state.bonusAutoCover ? '已开启：出现赤字时自动提前兑现待发奖金补齐（不记赤字周）。' : '已关闭：出现赤字将照常记入本学年。', state.bonusAutoCover ? 'ok' : '');
        save(); render(); return;
      }
      if (el.dataset.reformToggle) { uiState.reformOpen = !uiState.reformOpen; save(); render(); return; }
      if (el.dataset.actTab) {
        const tab = ACT_TABS.find(t => t.id === el.dataset.actTab);
        if (tab) {
          const ids = tab.groups.reduce((acc, g) => acc.concat((ACT_GROUPS.find(x => x.title === g) || { ids: [] }).ids), []);
          if (!ids.includes(uiState.act)) uiState.act = (tab.defaultAct && ids.includes(tab.defaultAct)) ? tab.defaultAct : ids[0];
        }
        save(); render(); return;
      }
      if (el.dataset.restart) { resetGame(); resetLive(); return; }
      if (el.dataset.startOpen) {
        const m = document.querySelector && document.querySelector('.top-menu');
        if (m) m.open = false;
        uiState.startScreen = true; uiState.helpOpen = false; render(); return;
      }
      if (el.dataset.startContinue) { uiState.startScreen = false; uiState.helpOpen = false; uiState.loadFailed = false; render(); return; }
      if (el.dataset.startNew) {
        const yes = typeof confirm === 'function' ? confirm('新开一局会覆盖当前存档，继续？') : true;
        if (yes) { resetGame(); resetLive(); uiState.startScreen = false; uiState.loadFailed = false; render(); }
        return;
      }
      if (el.dataset.startNew10) {
        const yes = typeof confirm === 'function' ? confirm('开始 10 年挑战会覆盖当前存档，继续？') : true;
        if (yes) { resetGame({ runLength: 10 }); resetLive(); uiState.startScreen = false; render(); }
        return;
      }
      if (el.dataset.careerContinue) { if (state.careerSummary) state.careerSummary.dismissed = true; save(); render(); return; }
      if (el.dataset.careerOpen) { if (state.careerSummary) state.careerSummary.dismissed = false; save(); render(); return; }
      if (el.dataset.assistantToggle) { state.assistant = !state.assistant; setMsg(state.assistant ? '教练助手已开启：可推荐本组课表，所有决定仍需你确认。' : '教练助手已关闭。', 'ok'); save(); render(); return; }
      if (el.dataset.assistantRecommend) {
        const r = assistantRecommendSchedule(currentGroup().id);
        setMsg(r.ok ? '教练助手已为当前组推荐课表（自动按压力/最弱科安排）。' : (r.msg || '推荐失败。'), r.ok ? 'ok' : 'bad');
        render(); return;
      }
      if (el.dataset.retireBatchOpen) { uiState.retireBatchOpen = true; render(); return; }
      if (el.dataset.retireBatchClose) { uiState.retireBatchOpen = false; render(); return; }
      if (el.dataset.retireBatchTalk) {
        const v = el.dataset.retireBatchTalk;
        if (v === 'all') {
          let done = 0;
          const items = ((state.retire && state.retire.list) || []).slice();
          for (const it of items) {
            if (state.stamina <= 0) break;
            const s = findStudent(it.sid);
            if (!s || !canRetire(s) || it.visited) continue;
            if (applyAction('talk', MODULES[0], it.sid)) done++;
          }
          uiState.retireBatchOpen = false;
          setMsg(`批量退役谈话完成 ${done} 人（消耗当前组体力 ${done} 点）。`, done ? 'ok' : 'bad');
          render(); return;
        }
        uiState.retireBatchOpen = false;
        applyAction('talk', MODULES[0], v);
        return;
      }
      if (el.dataset.startHelp) { openHelp('quickstart'); return; }
      if (el.dataset.helpOpen) { openHelp('quickstart'); return; }
      if (el.dataset.helpClose) { closeHelp(); return; }
      if (el.dataset.helpSection) { openHelp(el.dataset.helpSection); return; }
      if (el.dataset.helpStep) { Number(el.dataset.helpStep) > 0 ? helpNext() : helpPrev(); return; }
      if (el.dataset.helpFinish || el.dataset.helpSkip) { helpFinish(); return; }
      if (el.dataset.alumniOpen) { openAlumni(); return; }
      if (el.dataset.alumniClose) { closeAlumni(); return; }
      if (el.dataset.alumniFilter) { uiState.alumniFilter = el.dataset.alumniFilter; save(); render(); return; }
      if (el.dataset.historyOpen) { openHistory(); return; }
      if (el.dataset.historyClose) { closeHistory(); return; }
      if (el.dataset.historyYear) { uiState.historyYear = Number(el.dataset.historyYear); save(); render(); return; }
      if (el.dataset.artClose) { closeArt(); return; }
      if (el.dataset.eventChoice) { resolveEvent(el.dataset.eventChoice); return; }
      if (el.dataset.academicCram) { if (!academicCram()) { setMsg('体力不足或没有学生。', 'bad'); render(); } return; }
      if (el.dataset.schoolClass) { if (!upgradeSchoolClass()) { setMsg('升级条件不足。', 'bad'); render(); } return; }
      if (el.dataset.coachSkill) { allocateCoachSkill(el.dataset.coachSkill); return; }
      if (el.dataset.coachRespec) { if (!respecCoach()) { setMsg('现在不能重置：检查等级、关系点/经费或冷却。', 'bad'); render(); } return; }
      if (el.dataset.adminTab) { if (el.dataset.tab) uiState.tab = el.dataset.tab; uiState.adminTab = el.dataset.adminTab; save(); render(); return; }
      if (el.dataset.selfAuthor) {
        const c = selfCoaches().find(x => x.id === el.dataset.selfAuthor);
        if (c) {
          uiState.selfAuthorId = c.id;
          const need = SELF_EXAM.diffLevel[uiState.selfDifficulty] || 1;
          if (c.setting.level < need) uiState.selfDifficulty = c.setting.level >= 3 ? 'final' : (c.setting.level >= 2 ? 'semi' : 'prelim');
        }
        save(); render(); return;
      }
      if (el.dataset.selfScope) { uiState.selfScope = el.dataset.selfScope === 'module' ? 'module' : 'full'; save(); render(); return; }
      if (el.dataset.selfModule) { if (MODULES.includes(el.dataset.selfModule)) uiState.selfModule = el.dataset.selfModule; save(); render(); return; }
      if (el.dataset.selfDiff) {
        const d = el.dataset.selfDiff;
        const author = selfCoaches().find(x => x.id === uiState.selfAuthorId) || selfCoaches()[0];
        const need = SELF_EXAM.diffLevel[d] || 1;
        if (!author || author.setting.level < need) setMsg(`命题等级不足：${DIFFS[d] ? DIFFS[d].name : d}卷需要命题 Lv.${need}。`, 'bad');
        else uiState.selfDifficulty = DIFFS[d] ? d : 'prelim';
        render(); return;
      }
      if (el.dataset.selfStyle) {
        const st = el.dataset.selfStyle;
        uiState.selfStyleFocus = st === 'balanced' || unlockedStyles().some(x => x.id === st) ? st : 'balanced';
        save(); render(); return;
      }
      if (el.dataset.selfStart) {
        const r = startSelfPaperProject({
          authorCoachId: uiState.selfAuthorId, scope: uiState.selfScope, module: uiState.selfModule,
          styleFocus: uiState.selfStyleFocus, difficulty: uiState.selfDifficulty
        });
        if (!r.ok) setMsg(r.msg || '开始命题失败。', 'bad');
        render(); return;
      }
      if (el.dataset.selfArrange) {
        const p = (state.authoredPapers || []).find(x => x.id === el.dataset.selfArrange);
        if (p) { uiState.selfPaperId = p.id; uiState.act = 'selfExam'; uiState.tab = 'coach'; save(); }
        render(); return;
      }
      if (el.dataset.selfPickPaper) { uiState.selfPaperId = el.dataset.selfPickPaper; render(); return; }
      if (el.dataset.selfGotoAdmin) { uiState.tab = 'admin'; uiState.adminTab = 'exam'; save(); render(); return; }
      if (el.dataset.tbOpenNew) { if (!state.textbookProject) textbookDraftOpen('new'); return; }
      if (el.dataset.tbRevise) { if (!state.textbookProject) textbookDraftOpen('revise', el.dataset.tbRevise); return; }
      if (el.dataset.tbClose) { uiState.textbookCreateOpen = false; uiState.textbookDraft = null; render(); return; }
      if (el.dataset.tbAuthor) {
        const d = uiState.textbookDraft;
        if (d) {
          const id = el.dataset.tbAuthor;
          const cur = d.studentIds || [];
          if (cur.includes(id)) d.studentIds = cur.filter(x => x !== id);
          else if (cur.length < 2) d.studentIds = cur.concat(id);
          else setMsg('最多选择 2 名学生助编。', 'bad');
          render();
        }
        return;
      }
      if (el.dataset.tbSubmit) {
        const d = uiState.textbookDraft;
        if (d) {
          const r = startTextbookProject({ mode: d.mode, bookId: d.bookId, module: d.module, style: d.style, difficulty: d.difficulty, leadId: d.leadId, studentIds: d.studentIds || [] });
          if (!r.ok) setMsg(r.msg || '开始编研失败。', 'bad'); else uiState.textbookCreateOpen = false; uiState.textbookDraft = null;
          render();
        }
        return;
      }
      if (el.dataset.tbUseLibrary) {
        const r = useLibraryIdea(el.dataset.tbUseLibrary);
        setMsg(r.ok ? `成熟灵感已用于教辅，质量 +${r.bonus}。` : (r.msg || '无法使用该灵感。'), r.ok ? 'ok' : 'bad');
        render(); return;
      }
      if (el.dataset.tbFuseIdea) {
        const r = useIdeaForTextbook();
        setMsg(r.ok ? `灵感已融入教辅，质量 +${r.bonus}。` : (r.msg || '无法融合灵感。'), r.ok ? 'ok' : 'bad');
        render(); return;
      }
      if (el.dataset.tbStudyOpen) { uiState.textbookStudyOpen = true; uiState.textbookStudyBook = el.dataset.tbStudyOpen; render(); return; }
      if (el.dataset.tbStudyClose) { uiState.textbookStudyOpen = false; uiState.textbookStudyBook = null; render(); return; }
      if (el.dataset.tbStudy) {
        const r = textbookWeeklyStudy(el.dataset.tbStudy, el.dataset.tbSid);
        if (r.ok) { uiState.textbookStudyOpen = false; uiState.textbookStudyBook = null; setMsg('本周普通研习完成，感悟已累计。', 'ok'); }
        else setMsg(r.msg || '安排普通研习失败。', 'bad');
        render(); return;
      }
      if (el.dataset.achOpen) { uiState.achOpen = true; save(); render(); return; }
      if (el.dataset.achClose) { uiState.achOpen = false; save(); render(); return; }
      if (el.dataset.evalClose) { state.evalPopup = null; save(); render(); return; }
      if (el.dataset.tab) { uiState.tab = el.dataset.tab; save(); render(); return; }
      if (el.dataset.scrollWeek) {
        uiState.tab = 'coach'; save(); render();
        const card = document.getElementById('weekCard');
        if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (el.dataset.facility) { upgradeFacility(el.dataset.facility); return; }
      if (el.dataset.facilityDown) { downgradeFacility(el.dataset.facilityDown); return; }
      if (el.dataset.classroom) { upgradeClassroom(); return; }
      if (el.dataset.contestView !== undefined) {
        uiState.contestView = Number(el.dataset.contestView);
        render();
        return;
      }
      if (el.dataset.contestBack) {
        uiState.contestView = null;
        render();
        return;
      }
      if (el.dataset.presetRun !== undefined) { runPreset(Number(el.dataset.presetRun)); return; }
      if (el.dataset.presetSave !== undefined) { savePreset(Number(el.dataset.presetSave)); render(); return; }
      if (el.dataset.presetClear !== undefined) { clearPreset(Number(el.dataset.presetClear)); render(); return; }
      if (el.dataset.archive) {
        uiState.archiveSid = el.dataset.archive;
        uiState.archiveOpen = null;
        render();
        return;
      }
      if (el.dataset.archiveClose) {
        uiState.archiveSid = null;
        uiState.archiveOpen = null;
        render();
        return;
      }
      if (el.dataset.archiveRow) {
        uiState.archiveOpen = uiState.archiveOpen === el.dataset.archiveRow ? null : el.dataset.archiveRow;
        render();
        return;
      }
      if (el.dataset.cq !== undefined) {
        uiState.contestOpen = uiState.contestOpen === el.dataset.cq ? null : el.dataset.cq;
        render();
        return;
      }
      if (el.dataset.method) { investMethod(el.dataset.method); return; }
      if (el.dataset.scout !== undefined) { upgradeScout(Number(el.dataset.scout)); return; }
      if (el.dataset.recauto) { autoRecruit(); return; }
      if (el.dataset.recskip) { skipRecruit(); return; }
      if (el.dataset.recconfirm) {
        const picks = uiState.recruitPicks || {};
        const ids = Object.keys(picks).filter(id => picks[id]);
        recruitSelected(ids);
        uiState.recruitPicks = {};
        return;
      }
      if (el.dataset.recdec !== undefined) {
        const i = Number(el.dataset.recdec);
        const d = Number(el.dataset.delta);
        const sel = uiState.recruitSel || (uiState.recruitSel = {});
        const q = scoutQuota(i);
        const space = state.groups.reduce((n, g) => n + groupSpace(g.id), 0);
        const total = Object.values(sel).reduce((n, v) => n + v, 0);
        const cur = sel[i] || 0;
        let next = cur + d;
        if (next < 0) next = 0;
        if (next > q) next = q;
        if (d > 0 && total >= space) next = cur;
        sel[i] = next;
        render();
        return;
      }
      if (el.dataset.trainGo) {
        const sid = el.dataset.trainGo;
        const pick = document.querySelector('[data-train-mod="' + sid + '"]');
        const mod = (pick && pick.value) || MODULES[0];
        startTraining(sid, mod);
        return;
      }
      if (el.dataset.campUnlock) { unlockCamp(); return; }
      if (el.dataset.campType) {
        uiState.campType = CAMP_TYPES[el.dataset.campType] ? el.dataset.campType : 'module';
        uiMsg = { text: '', tone: '' };
        save();
        render();
        return;
      }
      if (el.dataset.campStyle) {
        uiState.campStyle = el.dataset.campStyle;
        uiMsg = { text: '', tone: '' };
        save();
        render();
        return;
      }
      if (el.dataset.labUpgrade) {
        const lv = labLevel();
        const next = LAB_FACILITY.levels[lv + 1];
        if (next && typeof confirm === 'function') {
          const h = cashHint((LAB_FACILITY.maintenance[lv + 1] || 0) - (LAB_FACILITY.maintenance[lv] || 0), next.cost);
          if (h.risk) {
            const yes = confirm(`升级后每周预计缺口 ¥${h.gap}，现金约 ${h.runway} 周后见底（一学年赤字 8 周会黄牌/撤并）；升级后仍可「临时降级」止损。确定升级？`);
            if (!yes) return;
          }
        }
        const r = upgradeLab();
        setMsg(r.ok ? '实验室已升级。' : r.msg, r.ok ? 'ok' : 'bad');
        render();
        return;
      }
      if (el.dataset.labDown) { downgradeLabUI(); return; }
      if (el.dataset.contract) { signContractor(el.dataset.contract); return; }
      if (el.dataset.contractTerminate) {
        const ct = currentContractor();
        const yes = typeof confirm === 'function' ? confirm(`确定与 ${ct ? ct.name : '机构'} 解约吗？赠教练会离队，已聘教练保留。`) : true;
        if (yes) terminateContract('主动解约');
        return;
      }
      if (el.dataset.hireCoach) { hireCoach(); return; }
      if (el.dataset.trainCoach) { trainCoach(el.dataset.trainCoach); return; }
      if (el.dataset.fireCoach) { dismissCoach(el.dataset.fireCoach); return; }
      if (el.dataset.group) { switchGroup(el.dataset.group); return; }
      if (el.dataset.recruit) { recruitCoach(); return; }
      if (el.dataset.runSchedule) {
        const r = runGroupSchedule(currentGroup().id);
        setMsg(r.ok ? `已按课表执行 ${r.executed} 项${r.failed ? `（${r.failed} 项未执行）` : ''}，还剩 ${r.stamina} 点体力。` : (r.msg || '执行失败。'), r.ok ? 'ok' : 'bad');
        render();
        return;
      }
      if (el.dataset.scheduleOpen) { openSchedule(); return; }
      if (el.dataset.scheduleCancel) { closeSchedule(); return; }
      if (el.dataset.scheduleSave) { saveSchedule(); return; }
      if (el.dataset.scheduleAct) {
        const i = Number(el.dataset.scheduleSlot);
        const draft = scheduleDraftOf();
        if (draft[i]) draft[i] = scheduleNormalizeSlot(draft[i], el.dataset.scheduleAct);
        render();
        return;
      }
      if (el.dataset.scheduleMod) {
        const i = Number(el.dataset.scheduleSlot);
        const draft = scheduleDraftOf();
        if (draft[i]) {
          if (el.dataset.scheduleMod === 'manual') { const n = Object.assign({}, draft[i]); delete n.mod; draft[i] = n; }
          else draft[i] = Object.assign({}, draft[i], { mod: el.dataset.scheduleMod });
        }
        render();
        return;
      }
      if (el.dataset.scheduleDiff) {
        const i = Number(el.dataset.scheduleSlot);
        const draft = scheduleDraftOf();
        if (draft[i] && DIFFS[el.dataset.scheduleDiff]) draft[i] = Object.assign({}, draft[i], { diff: el.dataset.scheduleDiff });
        render();
        return;
      }
      if (el.dataset.scheduleDrillmode) {
        const i = Number(el.dataset.scheduleSlot);
        const draft = scheduleDraftOf();
        if (draft[i]) draft[i] = Object.assign({}, draft[i], { mode: el.dataset.scheduleDrillmode });
        render();
        return;
      }
      if (el.dataset.scheduleStyle) {
        const i = Number(el.dataset.scheduleSlot);
        const draft = scheduleDraftOf();
        if (draft[i]) draft[i] = Object.assign({}, draft[i], { style: el.dataset.scheduleStyle });
        render();
        return;
      }
      if (el.dataset.autoAdvance) { doAutoAdvance(); return; }
      if (el.dataset.autoSummaryClose) { closeAutoSummary(); return; }
      if (el.dataset.profile) {
        uiState.profileSid = el.dataset.profile;
        render();
        return;
      }
      if (el.dataset.profileTrain) {
        uiState.trainPick = uiState.trainPick === el.dataset.profileTrain ? null : el.dataset.profileTrain;
        render();
        return;
      }
      if (el.dataset.profileTrainMod) {
        const sid = uiState.trainPick;
        uiState.trainPick = null;
        if (sid) startTraining(sid, el.dataset.profileTrainMod);
        render();
        return;
      }
      if (el.dataset.profileTrainCancel) {
        uiState.trainPick = null;
        render();
        return;
      }
      if (el.dataset.profileClose) {
        uiState.profileSid = null;
        uiState.trainPick = null;
        uiState.profileSid = null;
        render();
        return;
      }
      if (el.dataset.heart) {
        applyAction('heartTalk', MODULES[0], el.dataset.heart);
        return;
      }
      if (el.dataset.resultClose) {
        const c = state.lastContest, i = state.lastInvite;
        if (c && c.week === state.week - 1) uiState.resultDismissed = 'c' + c.week;
        else if (i && i.week === state.week - 1) uiState.resultDismissed = 'i' + i.week;
        render();
        return;
      }
      if (el.dataset.resultOpen) {
        uiState.resultDismissed = null;
        render();
        return;
      }
      if (el.dataset.recpick) {
        const id = el.dataset.recpick;
        uiState.recruitPicks = uiState.recruitPicks || {};
        uiState.recruitPicks[id] = !uiState.recruitPicks[id];
        render();
        return;
      }
      if (el.dataset.upgradeApply) {
        applyForUpgrade();
        return;
      }
      if (el.dataset.schoolEventChoice) {
        resolveSchoolEvent(el.dataset.schoolEventChoice);
        return;
      }
      if (el.dataset.drillSingleAuto !== undefined) {
        uiState.drillSingleAuto = el.dataset.drillSingleAuto === '1';
        save();
        render();
        return;
      }
      if (el.dataset.drillAutoModule !== undefined) {
        uiState.drillStyleAutoModule = el.dataset.drillAutoModule === '1';
        save();
        render();
        return;
      }
      if (el.dataset.reclock) {
        lockCandidate(el.dataset.reclock);
        return;
      }
      if (el.dataset.recassess) {
        assessCandidate(el.dataset.recassess);
        return;
      }
      if (el.dataset.assess) {
        assessStudent(el.dataset.assess);
        return;
      }
      if (el.dataset.idea) {
        resolveIdea(el.dataset.idea);
        return;
      }
      if (el.dataset.invite) {
        runInvitational(el.dataset.invite);
        return;
      }
      if (el.dataset.sprintNext) {
        const fs = state.finalSprint;
        if (fs && fs.phase === 'active' && fs.turn < 2) finalSprintNextTurn();
        else finishFinalSprintAndAdvance(false);
        render(); return;
      }
      if (el.dataset.sprintSkip) { finishFinalSprintAndAdvance(true); render(); return; }
      if (el.dataset.act) {
        uiState.act = el.dataset.act;
        if (!['camp', 'self'].includes(uiState.act) && uiState.mod === CAMP_ALL_MODULE) uiState.mod = '力学';
        uiMsg = { text: '', tone: '' };
        save();
        render();
        return;
      }
      if (el.dataset.mod) {
        uiState.mod = el.dataset.mod;
        uiMsg = { text: '', tone: '' };
        save();
        render();
        return;
      }
      if (el.dataset.campdiff) {
        uiState.campDiff = el.dataset.campdiff;
        uiMsg = { text: '', tone: '' };
        save();
        render();
        return;
      }
      if (el.dataset.drillmode) {
        uiState.drillMode = el.dataset.drillmode;
        uiMsg = { text: '', tone: '' };
        save();
        render();
        return;
      }
      if (el.dataset.drillstyle) {
        uiState.drillStyle = el.dataset.drillstyle;
        uiMsg = { text: '', tone: '' };
        save();
        render();
        return;
      }
      if (el.dataset.diff) {
        uiState.diff = el.dataset.diff;
        uiMsg = { text: '', tone: '' };
        save();
        render();
        return;
      }
      if (el.dataset.routeOpen) { uiState.routeSid = el.dataset.routeOpen; render(); return; }
      if (el.dataset.routeClose) { uiState.routeSid = null; render(); return; }
      if (el.dataset.routeSet) {
        const r = setStudentRoute(uiState.routeSid, el.dataset.routeSet);
        setMsg(r.ok ? '路线已调整。' : r.msg, r.ok ? 'ok' : 'bad');
        if (r.ok) uiState.routeSid = null;
        render();
        return;
      }
      if (el.dataset.routeGroup) {
        const r = setGroupRoute(uiState.groupId, el.dataset.routeGroup);
        setMsg(r.ok ? `全组已调整（${r.count} 人）。` : r.msg, r.ok ? 'ok' : 'bad');
        render();
        return;
      }
      if (el.dataset.sid) {
        uiState.sid = el.dataset.sid;
        uiMsg = { text: '', tone: '' };
        save();
        render();
        return;
      }
      if (el.dataset.exec) {
        let execMod = uiState.mod;
        let opts;
        if (uiState.act === 'drill') {
          const dm = uiState.drillMode;
          opts = dm === 'single'
            ? { mode: 'single', style: uiState.drillSingleAuto ? 'auto' : undefined }
            : dm === 'style'
              ? { mode: 'style', style: uiState.drillStyle, autoModule: !!uiState.drillStyleAutoModule }
              : { mode: dm, style: uiState.drillStyle };
        } else if (uiState.act === 'camp') {
          const campKind = campTypeNow();
          opts = { campType: campKind, style: campStyleNow() };
          if (campKind === 'mixed') execMod = CAMP_ALL_MODULE;
          else if (campKind === 'exp') execMod = EXPERIMENT.module;
        }
        applyAction(uiState.act, execMod, uiState.sid, opts);
        return;
      }

      if (el.dataset.advance) {
        if (state.events && state.events.pending) {
          setMsg('先处理学生事件，才能进入下一周。', 'bad');
          render();
          return;
        }
        if (state.recruitPending) {
          setMsg('先完成今年的招生，才能进入 8 月。', 'bad');
          uiState.tab = 'admin';
          render();
          return;
        }
        advanceWeek();
        return;
      }
    }

    const reset = e.target && e.target.closest ? e.target.closest('#resetBtn') : null;
    if (reset) {
      const yes = typeof confirm === 'function'
        ? confirm('确定要清空进度、重新开始吗？')
        : true;
      if (yes) { resetGame(); resetLive(); }
    }
  });

  /* ============================== 底部规则 ============================== */

  function renderFoot() {
    const el = document.getElementById('foot');
    if (!el) return;
    el.innerHTML =
      `<details class="help"><summary>玩法说明</summary><div class="help-body">` +
      `每个分组每周 3 点体力（教练时间，组内共用）。默认只有 1 组；每招募 1 名助理教练可多开 1 组（一次性 ¥${ASSIST_COSTS[1]} / ¥${ASSIST_COSTS[2]} / ¥${ASSIST_COSTS[3]}，每周 ¥${ASSIST_SALARIES[1]} / ¥${ASSIST_SALARIES[2]} / ¥${ASSIST_SALARIES[3]}）。` +
      `名单右侧的「组」下拉可以把学生调到别的组；不同组的体力、安排互不影响。复习是<b>全队同修</b>（可选单模块或全模块），效果随等级上升后趋稳。` +
      `知识课前期最划算，学生等级越高收益越低（D 100% → S 72%）；习题课全队练熟练度与风格（4 种模式，风格初始解锁 4 个），只上课不做题熟练度会掉；外培要选难度（标称会上下浮动一档），<b>难度略高于学生水平时最有效</b>，还可以选“全模块”。` +
      `单人行动时其余人会顺带自习（收益低、不额外耗体力）。周结算时压力 <b>超过 ${STRESS_MAX}</b> 会病倒；压力 >=${STRESS_HIGH} 时学习收益打八折。` +
      `考试是<b>全队同考一张卷</b>（理论 5~8 道综合大题、满分 320；实验解锁后综合卷再加实验 80、总分 400），可选预赛 / 复赛 / 决赛；` +
      `收益看“难度与水平的匹配度”，考得太顺或考崩了都不长进，考崩还会额外加压。<b>同一档同一模块连续买卷会涨价</b>：预赛会逐渐稳定、复赛近线性、决赛越涨越快，停手后按档位缓慢回落。` +
      `每 2 回合（一个月）结算一次<b>月度成长评审</b>：按本月全队等级提升总数折算关系点；旧版自动模拟考已停用，想检测水平可手动安排综合考/模块考或参加邀请赛。` +
      `进度保存在浏览器 <code>localStorage</code>，刷新不丢。` + '</div></details>';
  }

  /* ============================== 启动 ============================== */

  function paperSummaryLine(paper) {
    if (!Array.isArray(paper) || !paper.length) return '';
    const mx = paperMax(paper);
    const th = paper.filter(q => q.section !== 'experiment');
    const ex = paper.filter(q => q.section === 'experiment');
    const groupCount = arr => new Set(arr.map(q => (q.parentNo != null ? q.parentNo : q.no))).size;
    const bits = [];
    if (th.length) bits.push(`理论 ${groupCount(th)} 道大题 · ${th.length} 小问 · ${paperTheoryMax(paper)} 分`);
    if (ex.length) bits.push(`实验 ${groupCount(ex)} 道大题 · ${ex.length} 小问 · ${paperExperimentMax(paper)} 分`);
    return `本卷 <b>${bits.join(' + ')}</b>（总分 ${mx}）`;
  }

  function renderExamCard() {
    const latest = state.lastExam;
    if (!latest) return '';
    // v11.8：同周可能存在多场独立考试（多个组的综合/模块考，或模拟考+手动考试）
    const week = latest.week;
    const list = [];
    const seen = new Set();
    const addExam = x => {
      if (!x) return;
      const k = x.examId || (x.kind + ':' + x.week + ':' + (x.title || '') + ':' + ((x.entries || []).length));
      if (seen.has(k)) return;
      seen.add(k);
      list.push(x);
    };
    (state.weekExams || []).forEach(x => { if (x && x.week === week) addExam(x); });
    if (latest.kind === 'mock' || !list.length || !list.some(x => x.examId && x.examId === latest.examId)) addExam(latest);

    const qp = (en, paperArr) => {
      const styleByNo = {};
      (Array.isArray(paperArr) ? paperArr : []).forEach(q => { if (q && q.style) styleByNo[q.no] = q.style; });
      const qs = Array.isArray(en.qs) ? en.qs : [];
      if (qs.length) return qs.map(q => qChipHtml(q, styleByNo[q.no])).join('');
      return (en.parts || []).map(p => `<span class="qchip">${p.module} ${p.score}/${p.points}</span>`).join('');
    };
    const chipsHtml = paper => paper.length
      ? `<div class="qchips">${paper.map(q => `<span class="qchip${q.special === 'experiment' ? ' exp' : ''}">${q.no}. ${q.module}${qStyleTag(q)} ${q.tier || ''} ${q.points}</span>`).join('')}</div>`
      : '';
    const paperLineOf = paper => paperSummaryLine(paper);
    // 一行一个学生的“大题摘要”：每个大题默认只显示该生大题得分，点击才展开小问
    const bigChips = (en, paperArr) => {
      const qs = Array.isArray(en.qs) ? en.qs : [];
      if (!qs.length) return '';
      const groups = new Map();
      qs.forEach(q => { if (!groups.has(q.parentNo)) groups.set(q.parentNo, []); groups.get(q.parentNo).push(q); });
      const expModule = (typeof EXPERIMENT !== 'undefined' && EXPERIMENT && EXPERIMENT.module) || '实验操作';
      return '<div class="exam-bigs">' + [...groups.entries()].map(([pn, g]) => {
        const isExp = g[0].module === expModule || g[0].special === 'experiment';
        const got = g.reduce((n, q) => n + (q.score || 0), 0);
        const pts = g.reduce((n, q) => n + (q.points || 0), 0);
        const full = got >= pts;
        return '<details class="exam-big" data-kind="' + (isExp ? 'exp' : 'th') + '"><summary class="exam-bigchip' + (full ? ' done' : '') + '" title="' + esc(g[0].module || '') + ' · 点击查看小问"><span class="exam-biglabel">' + (isExp ? '实验' : 'T' + pn) + '</span><span class="exam-bigval"><b>' + got + '</b><small>/' + pts + '</small></span><i>▾</i></summary><div class="exam-bigsubs">' + g.map(q => qChipHtml(q)).join('') + '</div></details>';
      }).join('') + '</div>';
    };

    const detailList = (entries, paper, withGain) => (entries || []).map(en => `
      <div class="contest-item">
        <div class="ci-name">${esc(en.name)}</div>
        <div class="ci-qs">${qp(en, paper)}${withGain ? `<span class="ci-xp">折算 <b class="up">+${en.gain} XP</b>${en.profGain ? ` · 熟练 <b class="up">+${en.profGain}</b>` : ''}${en.styleGain ? ` · 风格 <b class="up">+${en.styleGain}</b>` : ''}</span>` : ''}</div>
        <div class="ci-score"><b>${en.total}</b></div>
      </div>`).join('');

    const blockOf = e => {
      if (e.kind === 'mock') {
        const groups = Array.isArray(e.groups) ? e.groups : [];
        const mockBody = groups.map(g => {
          const paper = Array.isArray(g.paper) ? g.paper : [];
          const line = typeof g.line === 'number' ? g.line : Math.round((MOCK_LINES[schoolTier()] || MOCK_LINES[0]) * (paperMax(paper) / EXAM_MAX));
          const excellentLine = typeof g.excellentLine === 'number' ? g.excellentLine : line + Math.round(60 * (paperMax(paper) / EXAM_MAX));
          const rankDeltaTxt = (typeof g.rank === 'number')
            ? (g.rankDelta === null || g.rankDelta === undefined ? ' <span class="note">首次</span>'
              : g.rankDelta > 0 ? ` <b class="up">↑${g.rankDelta}</b>` : g.rankDelta < 0 ? ` <b class="down">↓${-g.rankDelta}</b>` : ' <span class="note">持平</span>')
            : '';
          const compact = (g.entries || []).map(en => `
            <div class="exam-c-row">
              <span class="exam-c-name">${esc(en.name)}</span>
              ${typeof en.rank === 'number' ? `<span class="exam-c-rank">全省第 ${en.rank}</span>` : ''}
              ${bigChips(en, paper)}
              <span class="exam-c-score"><b>${en.total}</b><small>/${paperMax(paper)}</small></span>
            </div>`).join('');
          return `<div class="mock-group">
            <div class="exam-block-subhead"><b>${g.grade} · ${DIFFS[g.diff].name}</b>
              ${typeof g.rank === 'number' ? `<span class="exam-c-meta">最好 ${esc(g.rankName || '—')} · 全省第 ${g.rank} / ${g.rankTotal}${rankDeltaTxt}</span>` : ''}
            </div>
            <div class="exam-c-note">平均 <b>${g.avg}</b>/${paperMax(paper)} · 达标线 ${line} · 优秀线 ${excellentLine} · ${g.excellent ? `优秀 <b class="up">+¥${MOCK_BONUS_EXCELLENT}</b>` : g.pass ? `达标 <b class="up">+¥${MOCK_BONUS}</b>` : '未达标，不扣经费'}</div>
            <div class="exam-compact-list">${compact || '<span class="muted">无成绩</span>'}</div>
            <details class="exam-detail"><summary>查看本场试卷题目</summary>
              <div class="paper-line">${paperLineOf(paper)}</div>${chipsHtml(paper)}
            </details>
          </div>`;
        }).join('');
        return `<div class="exam-block"><div class="exam-block-head"><span class="exam-block-title">${esc(e.title || '模拟考')}</span><span class="exam-block-meta">${weekInfo(e.week).label} · ${groups.length} 个年级</span></div>${mockBody}</div>`;
      }
      const paper = Array.isArray(e.paper) ? e.paper : [];
      const compact = (e.entries || []).map(en => `
        <div class="exam-c-row">
          <span class="exam-c-name">${esc(en.name)}</span>
          ${bigChips(en, paper)}
          <span class="exam-c-score"><b>${en.total}</b><small>/${paperMax(paper)}</small></span>
        </div>`).join('');
      const replay = (Array.isArray(e.entries) && e.entries.length && paper.length && Engine.api.buildLiveReplay)
        ? ` <button class="link-btn" type="button" data-live-replay="${examLiveKey(e)}">回看直播过程</button>` : '';
      const groupTag = e.groupName ? ` <span class="exam-block-group">${esc(e.groupName)}</span>` : '';
      const sm = e.selfMeta;
      const selfLine = sm ? `<div class="exam-c-note self-exam-note">自命题 · 作者 <b>${esc(sm.authorName)}</b> · 质量 <b>${sm.quality}</b>/100 · 第 ${sm.useNo} 次使用（复用 ×${sm.useFactor}）${sm.gainXp > 0 ? ` · 作者命题经验 <b class="up">+${sm.gainXp}</b>${sm.levelUp ? `（升至 Lv.${sm.afterLevel}）` : ''}` : ' · 作者已不在岗，本场无命题经验'}</div>` : '';
      return `<div class="exam-block">
        <div class="exam-block-head"><span class="exam-block-title">${esc(e.title || (e.kind === 'module' ? '模块考试' : '综合考试'))}${groupTag}</span>
          <span class="exam-block-meta">${DIFFS[e.diff] ? DIFFS[e.diff].name + ' · ' : ''}${(e.entries || []).length} 人${replay}</span></div>
        ${selfLine}
        <div class="exam-compact-list">${compact || '<span class="muted">无成绩</span>'}</div>
        <details class="exam-detail"><summary>查看本场试卷题目</summary>
          <div class="paper-line">${paperLineOf(paper)}</div>${chipsHtml(paper)}
        </details>
      </div>`;
    };

    return `
      <div class="card">
        <div class="card-head">
          <span class="card-title"><img class="card-px" src="assets/icons/medal.png" width="16" height="16" alt="" draggable="false">考试成绩 <span class="kind-badge ${list.length > 1 ? 'manual' : (latest.kind === 'mock' ? 'mock' : 'manual')}">${list.length > 1 ? `本周 ${list.length} 场` : (latest.kind === 'mock' ? '模拟考' : (latest.kind === 'self' ? '自命题' : '手动考试'))}</span></span>
          <span class="card-note">一行一个学生；只显示大题得分，点击大题看小问</span>
        </div>
        <div class="exam-body">${list.map(blockOf).join('')}</div>
      </div>
    `;
  }

  window.GameUI = {
    esc, logHtml, shortfallText, avgStress, renderGroupBar, renderStanding,
    switchGroup, upgradeClassroom, recruitCoach, moveStudent, renderStats,
    renderStress, renderModCell, renderRetireRisk, recruitBatch, autoRecruit,
    skipRecruit, renderSourceCard, renderRecruitPanel, renderMethodCard, investMethod,
    renderContractCard, renderCoachCard, hireCoach, trainCoach, assignCoach,
    dismissCoach, renderTrainingCard, renderSchoolClassCard, renderFacilityCards, renderAdmin,
    upgradeFacility, nextContestHint, renderTalents, renderRoster, renderActs,
    rangeText, renderPreview, renderActionCard, renderWeekCard, renderContestCard, renderInviteResult,
    renderContestHistory, renderPresetCard, renderArchive, renderLog, renderAcademic,
    renderCampus, renderDock, nextContestInfo, maintenanceOf, helpSections, helpActiveSection, helpFilteredSections,
    helpNavHtml, helpHashId, setHelpHash, clearHelpHash, openHelp,
    closeHelp, helpNext, helpPrev, helpFinish, renderQuickstart,
    renderHelp, renderCoachProfileCard, renderEventModal, renderArtModal, openHistory,
    closeHistory, trendChart, openAlumni, closeAlumni, alumniCategory,
    renderAlumniModal, renderHistoryModal, renderEvalModal, renderEnding, render, renderFoot, renderExamCard,
    markLiveSeen, resetLive
  };
})(window.GameEngine);
