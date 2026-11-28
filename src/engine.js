// Game engine: pure functions. Each one takes the whole app state and returns a NEW state
// (or the same object when the action does not apply). No React in here, so it can be
// tested with plain Node (npm test).
import { SAMPLE_QUESTIONS } from './sampleData.js';

export const ROUND_KEYS = ['passive', 'visual', 'rapid', 'buzzer'];
export const ROUND_INFO = {
  passive: { title: 'Round 1', name: 'Passive Round', blurb: 'Text questions · teams take turns' },
  visual: { title: 'Round 2', name: 'Visual Round', blurb: 'Picture questions · teams take turns' },
  rapid: { title: 'Round 3', name: 'Rapid Round', blurb: 'Pick a theme · answer as many as you can' },
  buzzer: { title: 'Round 4', name: 'Buzzer Round', blurb: 'Fastest team answers · wrong answer costs marks' },
};
export const MAX_TEAMS = 8;
export const MAX_MEMBERS = 5;
export const TEAM_IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const DEFAULT_SETTINGS = {
  adminPin: '1234',
  turnSeconds: 15, // passive + visual: time for one team to answer
  buzzerSeconds: 15, // buzzer: time for somebody to buzz
  rapidTotalSeconds: 60, // rapid: total time for one team
  rapidQuestionSeconds: 15, // rapid: wait on one question before moving on
  wrongPassesToNext: true, // passive/visual: a wrong answer passes the question to the next team
  marks: {
    passive: 5,
    visual: 10,
    rapid: 5,
    buzzerCorrect: 10,
    buzzerWrong: -1,
  },
};

export function initialGame() {
  return {
    round: null,
    view: 'game', // 'game' | 'scoreboard' | 'winner'
    progress: {
      passive: { next: 0, started: 0 },
      visual: { next: 0, started: 0 },
      buzzer: { next: 0, started: 0 },
      rapid: { cursor: {}, played: [] },
    },
    q: null,
    rapid: null,
  };
}

export function initialState() {
  return {
    settings: structuredClone(DEFAULT_SETTINGS),
    teams: [],
    questions: structuredClone(SAMPLE_QUESTIONS),
    log: [], // every score change: {id, round, teamId, delta, kind, qid}
    game: initialGame(),
  };
}

/* ---------- small helpers ---------- */

export const msLeft = (t, now) => (!t ? 0 : t.endsAt != null ? Math.max(0, t.endsAt - now) : t.pausedLeft ?? 0);
export const isRunning = (t) => !!t && t.endsAt != null;
const fresh = (sec, now) => ({ endsAt: now + sec * 1000, pausedLeft: null, total: sec });
const freeze = (t, now) => ({ ...t, pausedLeft: msLeft(t, now), endsAt: null });
const unfreeze = (t, now) => ({ ...t, endsAt: now + (t.pausedLeft ?? 0), pausedLeft: null });

const setGame = (s, patch) => ({ ...s, game: { ...s.game, ...patch } });
const setQ = (s, q) => setGame(s, { q });
const addLog = (s, e) => ({
  ...s,
  log: [...s.log, { id: (s.log.length ? s.log[s.log.length - 1].id : 0) + 1, ...e }],
});
const uid = () => Math.random().toString(36).slice(2, 9);

function nextTeamId(teams, startIdx, triedIds) {
  for (let i = 0; i < teams.length; i++) {
    const t = teams[(startIdx + i) % teams.length];
    if (!triedIds.includes(t.id)) return t.id;
  }
  return null;
}

/* ---------- rounds & views ---------- */

export function selectRound(s, round) {
  if (!ROUND_KEYS.includes(round)) return s;
  const rapid = round === 'rapid' ? { phase: 'select', teamId: firstUnplayed(s)?.id ?? null, theme: null } : null;
  return setGame(s, { round, view: 'game', q: null, rapid });
}

export const setView = (s, view) => setGame(s, { view });

const firstUnplayed = (s) => s.teams.find((t) => !s.game.progress.rapid.played.includes(t.id));

/* ---------- Rounds 1, 2 and 4: one question at a time ---------- */

export function startQuestion(s, now) {
  const g = s.game;
  const round = g.round;
  if (!['passive', 'visual', 'buzzer'].includes(round) || !s.teams.length) return s;
  if (g.q && g.q.phase === 'asking') return s;
  const list = s.questions[round];
  const p = g.progress[round];
  if (p.next >= list.length) return setQ(s, { phase: 'finished' });

  const startIdx = p.started % s.teams.length; // A, then B, then C… whoever answered last time
  const secs = round === 'buzzer' ? s.settings.buzzerSeconds : s.settings.turnSeconds;
  const q = {
    index: p.next,
    qid: list[p.next].id,
    phase: 'asking',
    startIdx,
    teamId: round === 'buzzer' ? null : s.teams[startIdx].id,
    events: [], // {teamId, kind: 'wrong' | 'timeout'}
    result: null, // 'correct' | 'wrong' | 'none'
    resultTeamId: null,
    revealed: false,
    buzzTeamId: null,
    lockedOut: [],
    timer: fresh(secs, now),
  };
  return {
    ...setGame(s, {
      q,
      progress: { ...g.progress, [round]: { next: p.next + 1, started: p.started + 1 } },
    }),
  };
}

function resolve(s, now, result, resultTeamId = null) {
  const q = s.game.q;
  return setQ(s, { ...q, phase: 'resolved', result, resultTeamId, timer: freeze(q.timer, now) });
}

// A team did not answer in time, or answered wrong: the question moves to the next team.
function passOn(s, now, kind) {
  const q = s.game.q;
  const events = [...q.events, { teamId: q.teamId, kind }];
  const next = nextTeamId(s.teams, q.startIdx, events.map((e) => e.teamId));
  if (!next) return resolve(setQ(s, { ...q, events }), now, 'none');
  return setQ(s, { ...q, events, teamId: next, timer: fresh(s.settings.turnSeconds, now) });
}

const asking = (s) => (s.game.q && s.game.q.phase === 'asking' ? s.game.q : null);

export function markCorrect(s, now) {
  const q = asking(s);
  const round = s.game.round;
  if (!q || round === 'rapid') return s;
  const teamId = round === 'buzzer' ? q.buzzTeamId : q.teamId;
  if (!teamId) return s;
  const delta = round === 'buzzer' ? s.settings.marks.buzzerCorrect : s.settings.marks[round];
  const s2 = addLog(s, { round, teamId, delta, kind: 'correct', qid: q.qid });
  return resolve(s2, now, 'correct', teamId);
}

export function markWrong(s, now) {
  const q = asking(s);
  const round = s.game.round;
  if (!q || round === 'rapid') return s;

  if (round === 'buzzer') {
    const teamId = q.buzzTeamId;
    if (!teamId) return s;
    const s2 = addLog(s, { round, teamId, delta: s.settings.marks.buzzerWrong, kind: 'wrong', qid: q.qid });
    const lockedOut = [...q.lockedOut, teamId];
    const q2 = { ...q, lockedOut, events: [...q.events, { teamId, kind: 'wrong' }], buzzTeamId: null };
    if (lockedOut.length >= s.teams.length) return resolve(setQ(s2, q2), now, 'none');
    return setQ(s2, { ...q2, timer: fresh(s.settings.buzzerSeconds, now) });
  }

  if (!s.settings.wrongPassesToNext) {
    const q2 = { ...q, events: [...q.events, { teamId: q.teamId, kind: 'wrong' }] };
    return resolve(setQ(s, q2), now, 'wrong', q.teamId);
  }
  return passOn(s, now, 'wrong');
}

export function markNone(s, now) {
  const q = asking(s);
  if (!q || s.game.round === 'rapid') return s;
  return resolve(s, now, 'none');
}

export function buzz(s, now, teamId) {
  const q = asking(s);
  if (!q || s.game.round !== 'buzzer' || q.buzzTeamId) return s;
  if (!s.teams.some((t) => t.id === teamId) || q.lockedOut.includes(teamId)) return s;
  if (!isRunning(q.timer)) return s; // paused or finished
  return setQ(s, { ...q, buzzTeamId: teamId, timer: freeze(q.timer, now) });
}

export function toggleReveal(s) {
  const q = s.game.q;
  if (!q || q.phase === 'finished' || s.game.round === 'rapid') return s;
  return setQ(s, { ...q, revealed: !q.revealed });
}

export function togglePause(s, now) {
  const g = s.game;
  if (g.round === 'rapid') {
    const r = g.rapid;
    if (!r || r.phase !== 'running') return s;
    const running = isRunning(r.total);
    return setGame(s, {
      rapid: running
        ? { ...r, total: freeze(r.total, now), qt: freeze(r.qt, now) }
        : { ...r, total: unfreeze(r.total, now), qt: unfreeze(r.qt, now) },
    });
  }
  const q = asking(s);
  if (!q || q.buzzTeamId) return s;
  return setQ(s, { ...q, timer: isRunning(q.timer) ? freeze(q.timer, now) : unfreeze(q.timer, now) });
}

/* ---------- Round 3: rapid ---------- */

const themeOf = (q) => q.theme || 'General';
const themeQs = (s, theme) => s.questions.rapid.filter((q) => themeOf(q) === theme);
export const rapidThemes = (s) => [...new Set(s.questions.rapid.map(themeOf))];
export const rapidRemaining = (s, theme) =>
  themeQs(s, theme).length - (s.game.progress.rapid.cursor[theme] || 0);

export function rapidSelect(s, sel) {
  const r = s.game.rapid;
  if (s.game.round !== 'rapid' || (r && r.phase === 'running')) return s;
  const base = r && r.phase === 'select' ? r : { teamId: firstUnplayed(s)?.id ?? null, theme: null };
  return setGame(s, { rapid: { phase: 'select', teamId: base.teamId, theme: base.theme, ...sel } });
}

export function startRapid(s, now) {
  const g = s.game;
  const r = g.rapid;
  if (g.round !== 'rapid' || !r || r.phase !== 'select') return s;
  const { teamId, theme } = r;
  if (!teamId || !theme || !s.teams.some((t) => t.id === teamId)) return s;
  const list = themeQs(s, theme);
  const cur = g.progress.rapid.cursor[theme] || 0;
  if (cur >= list.length) return s;
  return setGame(s, {
    rapid: {
      phase: 'running',
      teamId,
      theme,
      qid: list[cur].id,
      total: fresh(s.settings.rapidTotalSeconds, now),
      qt: fresh(s.settings.rapidQuestionSeconds, now),
      correct: 0,
      wrong: 0,
      passed: 0,
      shown: 1,
    },
    progress: {
      ...g.progress,
      rapid: { ...g.progress.rapid, cursor: { ...g.progress.rapid.cursor, [theme]: cur + 1 } },
    },
  });
}

function finishRapid(s, now) {
  const g = s.game;
  const r = g.rapid;
  const played = g.progress.rapid.played.includes(r.teamId)
    ? g.progress.rapid.played
    : [...g.progress.rapid.played, r.teamId];
  return setGame(s, {
    rapid: { ...r, phase: 'done', total: freeze(r.total, now), qt: freeze(r.qt, now) },
    progress: { ...g.progress, rapid: { ...g.progress.rapid, played } },
  });
}

// kind: 'correct' | 'wrong' | 'pass' | 'timeout'. Every kind moves on to the next question.
export function rapidAnswer(s, now, kind) {
  const g = s.game;
  const r = g.rapid;
  if (g.round !== 'rapid' || !r || r.phase !== 'running' || !isRunning(r.total)) return s;

  let s2 = s;
  if (kind === 'correct') {
    s2 = addLog(s, { round: 'rapid', teamId: r.teamId, delta: s.settings.marks.rapid, kind: 'correct', qid: r.qid });
  }
  const stat = kind === 'correct' ? 'correct' : kind === 'wrong' ? 'wrong' : 'passed';
  const upd = { ...r, [stat]: r[stat] + 1 };

  const list = themeQs(s, r.theme);
  const cur = g.progress.rapid.cursor[r.theme] || 0;
  if (cur >= list.length) return finishRapid(setGame(s2, { rapid: upd }), now); // theme ran out

  return setGame(s2, {
    rapid: { ...upd, qid: list[cur].id, qt: fresh(s.settings.rapidQuestionSeconds, now), shown: r.shown + 1 },
    progress: {
      ...g.progress,
      rapid: { ...g.progress.rapid, cursor: { ...g.progress.rapid.cursor, [r.theme]: cur + 1 } },
    },
  });
}

export function rapidEnd(s, now) {
  const r = s.game.rapid;
  if (s.game.round !== 'rapid' || !r || r.phase !== 'running') return s;
  return finishRapid(s, now);
}

export function rapidNextTeam(s) {
  if (s.game.round !== 'rapid') return s;
  return setGame(s, { rapid: { phase: 'select', teamId: firstUnplayed(s)?.id ?? null, theme: null } });
}

/* ---------- timers (called a few times per second by the admin window) ---------- */

export function tick(s, now) {
  const g = s.game;
  if (g.round === 'rapid') {
    const r = g.rapid;
    if (!r || r.phase !== 'running' || !isRunning(r.total)) return s;
    if (msLeft(r.total, now) <= 0) return finishRapid(s, now);
    if (msLeft(r.qt, now) <= 0) return rapidAnswer(s, now, 'timeout');
    return s;
  }
  const q = asking(s);
  if (!q || !isRunning(q.timer) || msLeft(q.timer, now) > 0) return s;
  if (g.round === 'buzzer') return resolve(s, now, 'none');
  return passOn(s, now, 'timeout');
}

/* ---------- scores ---------- */

export function scores(s) {
  const out = {};
  for (const t of s.teams) out[t.id] = { passive: 0, visual: 0, rapid: 0, buzzer: 0, total: 0 };
  for (const e of s.log) {
    if (!out[e.teamId]) continue;
    out[e.teamId][e.round] += e.delta;
    out[e.teamId].total += e.delta;
  }
  return out;
}

export function ranking(s) {
  const sc = scores(s);
  return s.teams
    .map((t) => ({ team: t, ...sc[t.id] }))
    .sort((a, b) => b.total - a.total);
}

/* ---------- teams ---------- */

export function addTeam(s) {
  if (s.teams.length >= MAX_TEAMS) return s;
  const used = new Set(s.teams.map((t) => t.id));
  const id = TEAM_IDS.find((x) => !used.has(x));
  const teams = [...s.teams, { id, name: `Team ${id}`, members: Array(MAX_MEMBERS).fill('') }];
  teams.sort((a, b) => a.id.localeCompare(b.id));
  return { ...s, teams };
}

export const updateTeam = (s, id, patch) => ({
  ...s,
  teams: s.teams.map((t) => (t.id === id ? { ...t, ...patch } : t)),
});

export const removeTeam = (s, id) => ({
  ...s,
  teams: s.teams.filter((t) => t.id !== id),
  log: s.log.filter((e) => e.teamId !== id),
});

/* ---------- settings ---------- */

export function setSettings(s, patch) {
  const next = { ...s.settings, ...patch, marks: { ...s.settings.marks, ...(patch.marks || {}) } };
  return { ...s, settings: next };
}

/* ---------- questions ---------- */

const clean = (round, q) => ({
  text: String(q.text || '').trim(),
  answer: String(q.answer || '').trim(),
  image: String(q.image || '').trim(),
  ...(round === 'rapid' ? { theme: String(q.theme || '').trim() || 'General' } : {}),
});

export function addQuestion(s, round, q) {
  return { ...s, questions: { ...s.questions, [round]: [...s.questions[round], { id: uid(), ...clean(round, q) }] } };
}
export function updateQuestion(s, round, id, q) {
  return {
    ...s,
    questions: { ...s.questions, [round]: s.questions[round].map((x) => (x.id === id ? { id, ...clean(round, q) } : x)) },
  };
}
export function deleteQuestion(s, round, id) {
  return { ...s, questions: { ...s.questions, [round]: s.questions[round].filter((x) => x.id !== id) } };
}
export function clearQuestions(s, round) {
  return { ...s, questions: { ...s.questions, [round]: [] } };
}
export function importQuestions(s, rows, defaultRound) {
  const questions = { ...s.questions };
  let added = 0;
  for (const r of rows) {
    const round = r.round || defaultRound;
    if (!ROUND_KEYS.includes(round) || !String(r.text || '').trim()) continue;
    questions[round] = [...questions[round], { id: uid(), ...clean(round, r) }];
    added++;
  }
  return { state: { ...s, questions }, added };
}
export const loadSampleQuestions = (s) => ({ ...s, questions: structuredClone(SAMPLE_QUESTIONS) });

/* ---------- resets ---------- */

export function resetRound(s, round) {
  const fresh0 = initialGame();
  return {
    ...s,
    log: s.log.filter((e) => e.round !== round),
    game: {
      ...s.game,
      q: s.game.round === round ? null : s.game.q,
      rapid: s.game.round === round && round === 'rapid' ? { phase: 'select', teamId: s.teams[0]?.id ?? null, theme: null } : s.game.rapid,
      progress: { ...s.game.progress, [round]: fresh0.progress[round] },
    },
  };
}

export const resetAllScores = (s) => ({ ...s, log: [], game: initialGame() });
