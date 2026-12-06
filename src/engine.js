// Game engine: pure functions. Each one takes the whole app state and returns a NEW state
// (or the same object when the action does not apply). No React in here, so it can be
// tested with plain Node (npm test).
import { SAMPLE_QUESTIONS } from './sampleData.js';

export const ROUND_KEYS = ['passive', 'visual', 'rapid', 'buzzer'];
export const SUBJECTS = [
  { id: 'telugu', label: 'Telugu' }, { id: 'hindi', label: 'Hindi' },
  { id: 'english', label: 'English' }, { id: 'maths', label: 'Maths' },
  { id: 'science', label: 'Science' }, { id: 'social', label: 'Social' },
];
export const subjectLabel = (id) => SUBJECTS.find((subject) => subject.id === id)?.label || 'Other';
export const subjectKey = (value) => {
  const raw = String(value || '').trim().toLowerCase();
  const aliases = { telugu: 'telugu', hindi: 'hindi', hindhi: 'hindi', english: 'english', maths: 'maths', math: 'maths', science: 'science', social: 'social', 'social studies': 'social' };
  return aliases[raw] || SUBJECTS[0].id;
};
export const ROUND_INFO = {
  passive: { title: 'Round 1', name: 'Pass Round', blurb: 'Choose a question number. Answer correctly for full marks, or pass it on for a second chance.' },
  visual: { title: 'Round 2', name: 'Visual Round', blurb: 'Study the picture, choose a question number, and answer before the clock runs out.' },
  rapid: { title: 'Round 3', name: 'Rapid Round', blurb: 'Pick a theme · answer as many as you can' },
  buzzer: { title: 'Round 4', name: 'Buzzer Round', blurb: 'Fastest team answers · wrong answer costs marks' },
};
export const MAX_TEAMS = 8;
export const MAX_MEMBERS = 5;
export const TEAM_IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const DEFAULT_SETTINGS = {
  adminPin: '1234',
  turnSeconds: 15, // legacy setting retained for older backups
  choiceSeconds: { passive: 15, visual: 15 },
  passSeconds: { passive: 10, visual: 10 },
  maxTeams: 5,
  rapidQuestionsPerTeam: 15,
  questionCounts: {
    passive: { telugu: 10, hindi: 10, english: 10, maths: 10, science: 10, social: 10 },
    visual: { telugu: 10, hindi: 10, english: 10, maths: 10, science: 10, social: 10 },
    rapid: { telugu: 15, hindi: 15, english: 15, maths: 15, science: 15, social: 15 },
    buzzer: { telugu: 2, hindi: 2, english: 2, maths: 2, science: 2, social: 2 },
  },
  buzzerSeconds: 15, // buzzer: time for somebody to buzz
  rapidTotalSeconds: 60, // rapid: total time for one team
  rapidQuestionSeconds: 15, // rapid: wait on one question before moving on
  wrongPassesToNext: true, // passive/visual: a wrong answer passes the question to the next team
  marks: {
    passive: 5,
    passiveChoice: 10,
    passivePass: 5,
    visual: 10,
    visualChoice: 10,
    visualPass: 5,
    rapid: 5,
    buzzerCorrect: 10,
    buzzerWrong: -1,
  },
};

export function initialGame() {
  return {
    round: null,
    view: 'game', // intro | pick | game | roundScores | scoreboard | winner
    progress: {
      passive: { used: [], next: 0, started: 0, subjectTurns: {} },
      visual: { used: [], next: 0, started: 0, subjectTurns: {} },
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
    questions: Object.fromEntries(ROUND_KEYS.map((round) => [round, SAMPLE_QUESTIONS[round].map((q, i) => ({ ...q, subject: q.subject || SUBJECTS[i % SUBJECTS.length].id, type: q.type || (q.image ? 'image' : 'text') }))])),
    log: [], // every score change: {id, round, teamId, delta, kind, qid}
    game: initialGame(),
  };
}

export function getRoundPool(s, round) {
  const questions = s.questions[round] || [];
  if (!['passive', 'visual', 'buzzer'].includes(round)) return questions;
  const perSubject = s.settings.questionCounts?.[round] || {};
  return SUBJECTS.flatMap(({ id }) => questions.filter((q) => subjectKey(q.subject) === id).slice(0, Math.max(0, Number(perSubject[id] ?? 0))));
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
  return setGame(s, { round, view: 'intro', q: null, rapid, selectedSubject: null, selectionTeamId: s.teams[0]?.id ?? null });
}

export const setView = (s, view) => setGame(s, { view });

export function beginRound(s) {
  if (!s.game.round) return s;
  return setGame(s, { view: ['passive', 'visual'].includes(s.game.round) ? 'pick' : 'game', selectedSubject: null });
}

export function selectSubject(s, subject) {
  const round = s.game.round;
  if (!['passive', 'visual'].includes(round) || s.game.view !== 'pick') return s;
  if (!subject || !SUBJECTS.some((item) => item.id === subject)) return setGame(s, { selectedSubject: null, selectionTeamId: null });
  const questions = getRoundPool(s, round).filter((q) => subjectKey(q.subject) === subject);
  const used = s.game.progress[round].used;
  if (!questions.some((q) => !used.includes(q.id))) return s;
  const turns = s.game.progress[round].subjectTurns?.[subject] || 0;
  const teamId = s.teams.length ? s.teams[turns % s.teams.length].id : null;
  return setGame(s, { selectedSubject: subject, selectionTeamId: teamId });
}

export function finishRound(s) {
  if (!['passive', 'visual'].includes(s.game.round) || s.game.q?.phase === 'asking') return s;
  return setGame(s, { view: 'roundScores' });
}

const firstUnplayed = (s) => s.teams.find((t) => !s.game.progress.rapid.played.includes(t.id));

/* ---------- Rounds 1, 2 and 4: one question at a time ---------- */

export function startQuestion(s, now) {
  const g = s.game;
  const round = g.round;
  if (!['passive', 'visual', 'buzzer'].includes(round) || !s.teams.length) return s;
  if (g.q && g.q.phase === 'asking') return s;
  const list = getRoundPool(s, round);
  const p = g.progress[round];
  if (p.next >= list.length) return setGame(s, { q: { phase: 'finished' }, view: 'roundScores' });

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

export function chooseQuestion(s, questionId, now) {
  const round = s.game.round;
  if (!['passive', 'visual'].includes(round) || s.game.view !== 'pick' || !s.teams.length) return s;
  const p = s.game.progress[round];
  const list = getRoundPool(s, round);
  const index = list.findIndex((item) => item.id === questionId);
  if (index < 0 || p.used.includes(questionId)) return s;
  const subject = subjectKey(list[index].subject);
  if (s.game.selectedSubject && subject !== s.game.selectedSubject) return s;
  const turns = p.subjectTurns?.[subject] || 0;
  const teamId = s.game.selectionTeamId || s.teams[turns % s.teams.length].id;
  const timerSeconds = s.settings.choiceSeconds?.[round] || s.settings.turnSeconds;
  const q = {
    index, qid: questionId, phase: 'asking', startIdx: s.teams.findIndex((t) => t.id === teamId),
    teamId, chooserTeamId: teamId, passed: false, events: [], result: null, resultTeamId: null,
    revealed: false, buzzTeamId: null, lockedOut: [], timer: fresh(timerSeconds, now),
  };
  return setGame(s, {
    q,
    view: 'game',
    progress: { ...s.game.progress, [round]: { ...p, used: [...p.used, questionId], next: p.used.length + 1, started: p.started + 1, subjectTurns: { ...(p.subjectTurns || {}), [subject]: turns + 1 } } },
  });
}

function resolve(s, now, result, resultTeamId = null) {
  const q = s.game.q;
  const round = s.game.round;
  const done = ['passive', 'visual'].includes(round)
    && getRoundPool(s, round).every((question) => s.game.progress[round].used.includes(question.id));
  const sequentialDone = round === 'buzzer'
    && s.game.progress.buzzer.next >= getRoundPool(s, 'buzzer').length;
  return setGame(s, {
    q: { ...q, phase: 'resolved', result, resultTeamId, timer: freeze(q.timer, now) },
    view: ['passive', 'visual'].includes(round) ? (done ? 'roundScores' : 'pick') : (sequentialDone ? 'roundScores' : s.game.view),
    selectedSubject: ['passive', 'visual'].includes(round) ? null : s.game.selectedSubject,
    selectionTeamId: null,
  });
}

// A team did not answer in time, or answered wrong: the question moves to the next team.
function passOn(s, now, kind) {
  const q = s.game.q;
  const events = [...q.events, { teamId: q.teamId, kind }];
  const start = ['passive', 'visual'].includes(s.game.round)
    ? (s.teams.findIndex((t) => t.id === q.teamId) + 1) % s.teams.length
    : q.startIdx;
  const next = nextTeamId(s.teams, start, events.map((e) => e.teamId));
  if (!next) return resolve(setQ(s, { ...q, events }), now, 'none');
  const round = s.game.round;
  const passRound = ['passive', 'visual'].includes(round);
  const timerSeconds = passRound ? (s.settings.passSeconds?.[round] || 10) : s.settings.turnSeconds;
  return setQ(s, { ...q, events, teamId: next, passed: passRound || q.passed, timer: fresh(timerSeconds, now) });
}

const asking = (s) => (s.game.q && s.game.q.phase === 'asking' ? s.game.q : null);

export function markCorrect(s, now) {
  const q = asking(s);
  const round = s.game.round;
  if (!q || round === 'rapid') return s;
  const teamId = round === 'buzzer' ? q.buzzTeamId : q.teamId;
  if (!teamId) return s;
  const delta = round === 'buzzer' ? s.settings.marks.buzzerCorrect
    : ['passive', 'visual'].includes(round) && q.chooserTeamId
      ? (s.settings.marks[round + (q.passed ? 'Pass' : 'Choice')] ?? s.settings.marks[round])
      : s.settings.marks[round];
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

  if (!['passive', 'visual'].includes(round) && !s.settings.wrongPassesToNext) {
    const q2 = { ...q, events: [...q.events, { teamId: q.teamId, kind: 'wrong' }] };
    return resolve(setQ(s, q2), now, 'wrong', q.teamId);
  }
  return passOn(s, now, 'wrong');
}

export function passQuestion(s, now) {
  const q = asking(s);
  if (!q || !['passive', 'visual'].includes(s.game.round)) return s;
  return passOn(s, now, 'pass');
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

const themeOf = (q) => subjectLabel(subjectKey(q.subject || q.theme));
const themeQs = (s, theme) => s.questions.rapid.filter((q) => themeOf(q) === theme);
export const rapidThemes = () => SUBJECTS.map((subject) => subject.label);
const rapidCursor = (s, theme) => {
  const cursor = s.game.progress.rapid.cursor;
  if (typeof cursor[theme] === 'number') return cursor[theme];
  // Upgrade the earlier per-team cursor format without rewinding any question.
  return Math.max(0, ...Object.values(cursor).filter((entry) => entry && typeof entry === 'object').map((entry) => Number(entry[theme] || 0)));
};
export const rapidRemaining = (s, theme, teamId = s.game.rapid?.teamId) => {
  if (teamId && s.game.progress.rapid.played.includes(teamId)) return 0;
  return Math.max(0, Math.min(themeQs(s, theme).length - rapidCursor(s, theme), s.settings.questionCounts.rapid?.[subjectKey(theme)] ?? s.settings.rapidQuestionsPerTeam ?? 15));
};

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
  const cur = rapidCursor(s, theme);
  if (rapidRemaining(s, theme, teamId) <= 0) return s;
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
  const roundDone = s.teams.every((t) => played.includes(t.id));
  return setGame(s, {
    rapid: { ...r, phase: 'done', total: freeze(r.total, now), qt: freeze(r.qt, now) },
    ...(roundDone ? { view: 'roundScores' } : {}),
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
  const cur = rapidCursor(s, r.theme);
  if (cur >= list.length || r.shown >= (s.settings.questionCounts.rapid?.[subjectKey(r.theme)] ?? s.settings.rapidQuestionsPerTeam ?? 15)) return finishRapid(setGame(s2, { rapid: upd }), now); // theme pool/cap reached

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
  if (s.teams.length >= Math.min(MAX_TEAMS, s.settings.maxTeams || MAX_TEAMS)) return s;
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
  const questionCounts = { ...s.settings.questionCounts };
  for (const round of ['passive', 'visual', 'rapid', 'buzzer']) questionCounts[round] = { ...s.settings.questionCounts[round], ...(patch.questionCounts || {})[round] };
  const next = {
    ...s.settings, ...patch,
    choiceSeconds: { ...s.settings.choiceSeconds, ...(patch.choiceSeconds || {}) },
    passSeconds: { ...s.settings.passSeconds, ...(patch.passSeconds || {}) },
    questionCounts,
    marks: { ...s.settings.marks, ...(patch.marks || {}) },
  };
  return { ...s, settings: next };
}

/* ---------- questions ---------- */

const clean = (round, q) => ({
  text: String(q.text || '').trim(),
  answer: String(q.answer || '').trim(),
  image: String(q.image || '').trim(),
  subject: subjectKey(q.subject || q.theme),
  type: q.type === 'image' || q.image ? 'image' : 'text',
  ...(round === 'rapid' ? { theme: subjectLabel(subjectKey(q.subject || q.theme)) } : {}),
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
    const round = (r.round || defaultRound) === 'pass' ? 'passive' : (r.round || defaultRound);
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
