/* 学生事件 V1：每个事件的较优选项都必须有代价；技能选项消耗教练时间/经费 */
window.STUDENT_EVENTS = [
  {
    id: 'family_issue', title: '家里出事', weight: 10, target: 'student', cooldown: 10,
    when: (s, st) => true,
    text: '{name} 家里最近出了点状况，家长希望他回去几天，或者需要一笔钱。',
    choices: [
      { id: 'aid', label: '资助 ¥1,500', desc: '压力 -10，退役倾向 -0.15', cost: { money: 1500 }, effects: { stress: -10, disposition: -0.15, bond: 5 } },
      { id: 'leave', label: '批假一周', desc: '压力 -8，该生请假 1 周', effects: { stress: -8, disposition: -0.05, leave: 1, bond: 3 } },
      { id: 'ignore', label: '让他自己扛', desc: '压力 +8，退役倾向 +0.15', effects: { stress: 8, disposition: 0.15, bond: -3 } },
      { id: 'psych', label: '长期跟进', desc: '压力 -15，退役倾向 -0.2；教练经验 +10', cost: { stamina: 1 }, require: { skill: 'psych', level: 2 }, effects: { stress: -15, disposition: -0.2, coachXp: 10, bond: 8 } }
    ]
  },
  {
    id: 'insomnia', title: '失眠', weight: 9, target: 'student', cooldown: 8,
    when: (s, st) => (s.stress || 0) >= 65,
    text: '连续几天睡不着，{name} 训练时注意力明显下降。',
    choices: [
      { id: 'rest', label: '休息一周', desc: '压力 -25，该生请假 1 周', effects: { stress: -25, leave: 1, bond: 2 } },
      { id: 'doctor', label: '请心理老师 ¥600', desc: '压力 -20，退役倾向 -0.05', cost: { money: 600 }, effects: { stress: -20, disposition: -0.05, bond: 3 } },
      { id: 'push', label: '硬撑', desc: '压力 +5，退役倾向 +0.05', effects: { stress: 5, disposition: 0.05, bond: -2 } },
      { id: 'psych', label: '亲自疏导', desc: '压力 -25；教练经验 +10', cost: { stamina: 1 }, require: { skill: 'psych', level: 2 }, effects: { stress: -25, coachXp: 10, bond: 7 } }
    ]
  },
  {
    id: 'team_conflict', title: '队内冲突', weight: 8, target: 'pair', cooldown: 8,
    when: (s, st) => (s.stress || 0) > 50 && st.students.filter(x => (x.stress || 0) > 50).length >= 2,
    text: '{name} 和 {name2} 在训练时吵起来了，队友都在看。',
    choices: [
      { id: 'split', label: '分开安排', desc: '两人压力 -8', effects: { stress: -8, bond: 2 } },
      { id: 'talk', label: '分别谈话', desc: '70% 两人压力 -12；30% 两人压力 +5', chance: { p: 0.7, ok: { stress: -12, disposition: -0.05, bond: 4 }, fail: { stress: 5 } } },
      { id: 'harsh', label: '各打五十大板', desc: '两人压力 +5，退役倾向 +0.05', effects: { stress: 5, disposition: 0.05, bond: -4 } },
      { id: 'manage', label: '调整训练分组', desc: '两人压力 -12；教练经验 +10', cost: { money: 300, stamina: 1 }, require: { skill: 'manage', level: 2 }, effects: { stress: -12, disposition: -0.05, coachXp: 10, bond: 6 } }
    ]
  },
  {
    id: 'contest_loss', title: '比赛失利', weight: 8, target: 'student', cooldown: 8,
    when: (s, st) => {
      const lc = st.lastContest;
      if (!lc || st.week - lc.week > 1) return false;
      const r = (lc.results || []).find(x => x.sid === s.id);
      return !!r && !r.award && !(lc.qualifiedIds || []).includes(s.id) && (s.stress || 0) > 50;
    },
    text: '刚比完赛，{name} 一个人坐在走廊里，不太想说话。',
    choices: [
      { id: 'review', label: '复盘', desc: '压力 -8，最弱一科 XP +60', cost: { stamina: 1 }, effects: { stress: -8, xpWeak: 60, bond: 4 } },
      { id: 'rest', label: '放假一天', desc: '压力 -15', effects: { stress: -15, bond: 2 } },
      { id: 'grind', label: '加练', desc: '压力 +8，最弱一科 XP +120', cost: { stamina: 1 }, effects: { stress: 8, xpWeak: 120, bond: -2 } },
      { id: 'teach', label: '带着复盘', desc: '压力 -8，最弱一科 XP +100；教练经验 +10', cost: { stamina: 1 }, require: { skill: 'teaching', level: 2 }, effects: { stress: -8, xpWeak: 100, coachXp: 10, bond: 6 } }
    ]
  },
  {
    id: 'academic_fail', title: '课内挂科', weight: 8, target: 'student', cooldown: 8,
    when: (s, st) => {
      const ac = st.lastAcademic;
      if (!ac || st.week - ac.week > 2) return false;
      const e = (ac.entries || []).find(x => x.sid === s.id);
      return !!e && (e.state === '偏低' || e.state === '落后');
    },
    text: '班主任打电话来，说 {name} 课内最近掉得厉害。',
    choices: [
      { id: 'tutor', label: '安排补课 ¥500', desc: '压力 +3，退役倾向 -0.05，关系点 +1', cost: { money: 500 }, effects: { stress: 3, disposition: -0.05, reputation: 1, bond: 4 } },
      { id: 'parent', label: '找家长沟通', desc: '压力 +2，退役倾向 +0.1', effects: { stress: 2, disposition: 0.1, bond: 1 } },
      { id: 'giveup', label: '放弃课内', desc: '关系点 -1，压力 -3，退役倾向 +0.05', effects: { reputation: -1, stress: -3, disposition: 0.05, bond: -6 } },
      { id: 'manage', label: '协调补课', desc: '压力 +1，退役倾向 -0.05，关系点 +1；教练经验 +10', cost: { money: 300, stamina: 1 }, require: { skill: 'manage', level: 2 }, effects: { stress: 1, disposition: -0.05, reputation: 1, coachXp: 10, bond: 5 } }
    ]
  },
  {
    id: 'birthday', title: '生日聚会', weight: 6, target: 'team', cooldown: 24, onceSeason: true,
    when: (s, st) => st.students.filter(x => !x.sick).length >= 4,
    text: '今天是 {name} 的生日，队友们想一起庆祝一下。',
    choices: [
      { id: 'party', label: '出钱办一场 ¥500', desc: '全队压力 -8，退役倾向 -0.05', cost: { money: 500 }, effects: { teamStress: -8, disposition: -0.05, bond: 3 } },
      { id: 'simple', label: '简单庆祝 ¥200', desc: '全队压力 -4', cost: { money: 200 }, effects: { teamStress: -4, bond: 1 } },
      { id: 'skip', label: '不办', desc: '全队压力 +2', effects: { teamStress: 2, bond: -2 } }
    ]
  }
,
  {
    id: 'late_night_game', title: '深夜开黑', weight: 6, target: 'student', cooldown: 10,
    when: (s, st) => (s.stress || 0) < 80,
    text: '{name} 最近晚上偷偷和同学联机，白天训练有点没精神。',
    choices: [
      { id: 'talk', label: '聊一聊', desc: '压力 -3，关系 +3', effects: { stress: -3, bond: 3 } },
      { id: 'ban', label: '禁手机一周', desc: '压力 +5，退役倾向 +0.03', effects: { stress: 5, disposition: 0.03, bond: -2 } },
      { id: 'balance', label: '约定周末玩', desc: '压力 -2，关系 +2', effects: { stress: -2, bond: 2 } }
    ]
  },
  {
    id: 'study_buddy', title: '同桌互助', weight: 6, target: 'student', cooldown: 10,
    when: (s, st) => (s.stress || 0) < 60,
    text: '{name} 说同桌最近在帮他梳理错题。',
    choices: [
      { id: 'encourage', label: '鼓励互助', desc: '最弱一科 XP +25，关系 +2', effects: { xpWeak: 25, bond: 2 } },
      { id: 'solo', label: '让他专攻竞赛', desc: '最弱一科 XP +15，压力 +3', effects: { xpWeak: 15, stress: 3 } }
    ]
  },
  {
    id: 'teacher_praise', title: '班主任表扬', weight: 5, target: 'student', cooldown: 12,
    when: (s, st) => true,
    text: '班主任在班会上表扬了 {name}，说他最近状态不错。',
    choices: [
      { id: 'public', label: '公开肯定', desc: '压力 -6，关系 +3', effects: { stress: -6, bond: 3 } },
      { id: 'keep', label: '私下提醒别骄傲', desc: '压力 +1，关系 +1', effects: { stress: 1, bond: 1 } }
    ]
  },
  {
    id: 'small_fever', title: '有点感冒', weight: 6, target: 'student', cooldown: 10,
    when: (s, st) => (s.stress || 0) > 35,
    text: '{name} 早上有点咳嗽，说还能坚持训练。',
    choices: [
      { id: 'rest', label: '准他休息', desc: '压力 -8，请假 1 周，退役倾向 -0.03', effects: { stress: -8, leave: 1, disposition: -0.03 } },
      { id: 'clinic', label: '去校医院 ¥300', desc: '压力 -4，关系 +3', cost: { money: 300 }, effects: { stress: -4, bond: 3 } },
      { id: 'push', label: '带病坚持', desc: '压力 +6，最弱一科 XP +20', effects: { stress: 6, xpWeak: 20 } }
    ]
  },
  {
    id: 'parent_meeting', title: '家长来访', weight: 5, target: 'student', cooldown: 14,
    when: (s, st) => true,
    text: '{name} 的家长来学校，想了解孩子的竞赛前景。',
    choices: [
      { id: 'honest', label: '如实沟通', desc: '关系 +4，压力 +2', effects: { bond: 4, stress: 2 } },
      { id: 'promise', label: '多鼓励', desc: '关系 +2，压力 -3', effects: { bond: 2, stress: -3 } },
      { id: 'short', label: '简短接待', desc: '关系 -2', effects: { bond: -2 } }
    ]
  },
  {
    id: 'exam_pressure', title: '模考焦虑', weight: 6, target: 'student', cooldown: 10,
    when: (s, st) => (s.stress || 0) >= 55,
    text: '{name} 说最近一想到考试就睡不好。',
    choices: [
      { id: 'relax', label: '带他散步', desc: '压力 -10，关系 +3', effects: { stress: -10, bond: 3 } },
      { id: 'drill', label: '加练稳住手感', desc: '压力 +4，最弱一科 XP +35', effects: { stress: 4, xpWeak: 35 } },
      { id: 'coach', label: '亲自疏导', desc: '压力 -14，教练经验 +8', cost: { stamina: 1 }, require: { skill: 'psych', level: 1 }, effects: { stress: -14, coachXp: 8, bond: 5 } }
    ]
  }
]
