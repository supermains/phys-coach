// 跑两轮 10 年（240 回合）自动对局，记录事件时间线与关键存档快照。
// 前置：http://127.0.0.1:8899 静态服务 + Edge CDP 9333。
// 用法：node video/sim-run.mjs
import fs from 'node:fs/promises';

const BASE = 'http://127.0.0.1:9333';
const PAGE = 'http://127.0.0.1:8899/index.html';
const OUT = new URL('../assets/sim/', import.meta.url).pathname;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const target = await (await fetch(`${BASE}/json/new?url=about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
let seq = 0; const pending = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); p(m); } });
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++seq;
  pending.set(id, m => (m.error ? rej(new Error(`${method}: ${JSON.stringify(m.error)}`)) : res(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600));
  return r.result.value;
};

await fs.mkdir(OUT, { recursive: true });
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: PAGE });
await sleep(1500);
for (let i = 0; i < 30; i++) { if (await evaluate('typeof PhysCoach === "object"')) break; await sleep(200); }

const AUTO = String.raw`
(function () {
  const strip = t => String(t).replace(/<[^>]+>/g, '');
  window.__autoRun = function (years, tag) {
    const P = window.PhysCoach;
    const C = P.constants;
    const TIER_XP = C.TIER_XP;
    const lv = xp => { let i = 0; for (const t of TIER_XP) if (xp >= t) i++; return i - 1; };
    P.reset({ neutral: false });

    const weeks = [], contests = [], logs = [], people = {};
    const snaps = {};
    let lastContestId = null;
    const seen = new Set();
    const total = years * 24;
    const t0 = performance.now();

    const snapshot = (key) => { snaps[key] = JSON.stringify(P.getState()); };

    // 记录初始学生
    P.getState().students.forEach(x => {
      people[x.id] = { name: x.name, joinWeek: x.joinWeek, peakLv: 0, peakStress: 0, left: null };
      seen.add(x.id);
    });

    for (let i = 0; i < total; i++) {
      let s = P.getState();
      if (s.recruitPending) P.autoRecruit();

      let guard = 0;
      while (s.stamina > 0 && guard++ < 10) {
        const members = s.students.filter(x => !x.sick);
        if (!members.length) break;
        const worst = members.reduce((a, b) => (!a || b.stress > a.stress) ? b : a, null);
        const avgStress = members.reduce((n, x) => n + x.stress, 0) / members.length;
        const avgLv = members.reduce((n, x) => n + C.MODULES.reduce((m, mod) => m + lv(x.xp[mod]), 0) / C.MODULES.length, 0) / members.length;
        const money = s.money;
        let ok;
        if (worst && worst.stress >= 82) ok = P.act('walk', null, worst.id);
        else if (avgStress >= 54) ok = P.act('sport', null, null);
        else if (money >= 3200 && s.stamina >= 2 && avgLv >= 2) ok = P.act('camp', 'all', null);
        else if (avgLv <= 1.2) ok = P.act('class', C.MODULES[0], null);
        else ok = P.act('self', C.MODULES[0], null);
        if (!ok) break;
        s = P.getState();
      }

      P.advance();
      s = P.getState();

      // 每周快照
      weeks.push({
        w: s.week, money: s.money, fame: s.fame, rep: s.reputation,
        n: s.students.length,
        avgStress: Math.round(s.students.reduce((n, x) => n + x.stress, 0) / Math.max(1, s.students.length)),
        students: s.students.map(x => ({
          id: x.id, name: x.name, join: x.joinWeek,
          stress: Math.round(x.stress), sick: !!x.sick,
          lv: C.MODULES.map(m => lv(x.xp[m])),
        })),
      });

      // 学生个体统计 + 离队检测
      s.students.forEach(x => {
        const p = people[x.id];
        if (p) {
          const mx = Math.max(...C.MODULES.map(m => lv(x.xp[m])));
          p.peakLv = Math.max(p.peakLv, mx);
          p.peakStress = Math.max(p.peakStress, Math.round(x.stress));
        }
      });
      const nowIds = new Set(s.students.map(x => x.id));
      for (const id of [...seen]) {
        if (!nowIds.has(id)) {
          if (people[id] && !people[id].left) people[id].left = s.week;
          seen.delete(id);
        }
      }
      s.students.forEach(x => { if (!seen.has(x.id)) { seen.add(x.id); people[x.id] = { name: x.name, joinWeek: x.joinWeek, peakLv: 0, peakStress: 0, left: null }; } });

      // 比赛
      const lc = s.lastContest;
      if (lc && lc.week !== lastContestId && lc.week === s.week - 1) {
        lastContestId = lc.week;
        contests.push({
          week: lc.week, name: lc.name, fieldSize: lc.fieldSize || 0, reward: lc.reward || 0, empty: !!lc.empty,
          results: (lc.results || []).map(r => ({ sid: r.sid, name: r.name, total: r.total, rank: r.rank || null, award: r.award || null })),
          passed: (lc.passedIds || []).length,
          qualified: (lc.qualifiedIds || []).length,
          teamIds: (lc.teamIds || []).length,
        });
        snapshot('c' + lc.week + '-' + tag);
      }

      // 本年日志
      (s.log || []).filter(l => l.w === s.week).forEach(l => logs.push({ w: s.week, text: strip(l.text) }));

      // 每年 7 月招生季 + 每年 11 月决赛后
      if (s.week % 24 === 1 || s.week % 24 === 10) snapshot('y' + Math.ceil(s.week / 24) + '-' + s.week + '-' + tag);
    }

    const end = P.getState();
    snapshot('final-' + tag);
    window.__SNAPS = window.__SNAPS || {};
    window.__SNAPS[tag] = snaps;

    return {
      tag, weeks, contests, logs,
      people: Object.entries(people).map(([id, p]) => ({ id, ...p })),
      final: { week: end.week, money: end.money, fame: end.fame, reputation: end.reputation, retired: end.retired },
      ms: Math.round(performance.now() - t0),
      snapKeys: Object.keys(snaps),
    };
  };
  return 'ready';
})()
`;
await evaluate(AUTO);

for (const [idx, tag] of [[1, 'run1'], [2, 'run2']]) {
  const t0 = Date.now();
  const res = await evaluate(`JSON.stringify(window.__autoRun(10, '${tag}'))`);
  const data = JSON.parse(res);
  await fs.writeFile(`${OUT}${tag}.json`, JSON.stringify(data));
  const awards = {};
  data.contests.forEach(c => c.results.forEach(r => { if (r.award) awards[r.award] = (awards[r.award] || 0) + 1; }));
  const teamCount = data.contests.reduce((n, c) => n + (c.teamIds || 0), 0);
  console.log(`${tag}: ${((Date.now() - t0) / 1000).toFixed(1)}s contested=${data.contests.length} people=${data.people.length} awards=${JSON.stringify(awards)} team=${teamCount} fame=${data.final.fame} money=${data.final.money} snaps=${data.snapKeys.length}`);
}
ws.close();
