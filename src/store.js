// Local-first state with optional Firebase sync for shared teacher and projector access.
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, ROUND_KEYS, initialState, tick } from './engine.js';
import { firebaseConfigured } from './firebase.js';
import { saveLiveState, saveQuestionChanges, subscribeLive, subscribeQuestions } from './cloud.js';

const KEY = 'zphs-quiz-state-v1';
const CHANNEL = 'zphs-quiz-channel';

function mergeSettings(settings = {}) {
  return {
    ...DEFAULT_SETTINGS, ...settings,
    choiceSeconds: { ...DEFAULT_SETTINGS.choiceSeconds, ...(settings.choiceSeconds || {}) },
    passSeconds: { ...DEFAULT_SETTINGS.passSeconds, ...(settings.passSeconds || {}) },
    questionCounts: Object.fromEntries(['passive', 'visual', 'rapid', 'buzzer'].map((round) => [round, { ...DEFAULT_SETTINGS.questionCounts[round], ...(settings.questionCounts || {})[round] }])),
    marks: { ...DEFAULT_SETTINGS.marks, ...(settings.marks || {}) },
  };
}

function normalizeProgress(progress = {}, questions = {}) {
  const base = initialState().game.progress;
  return {
    ...base, ...progress,
    passive: { ...base.passive, ...progress.passive, used: progress.passive?.used || (questions.passive || []).slice(0, progress.passive?.next || 0).map((q) => q.id), subjectTurns: progress.passive?.subjectTurns || {} },
    visual: { ...base.visual, ...progress.visual, used: progress.visual?.used || (questions.visual || []).slice(0, progress.visual?.next || 0).map((q) => q.id), subjectTurns: progress.visual?.subjectTurns || {} },
  };
}

function normalizeState(value = {}) {
  const base = initialState();
  const next = { ...base, ...value };
  next.settings = mergeSettings(value.settings);
  next.game = { ...base.game, ...(value.game || {}) };
  next.game.progress = normalizeProgress(value.game?.progress, value.questions || base.questions);
  next.questions = { ...base.questions, ...(value.questions || {}) };
  next.history = [];
  return next;
}

function questionsByRound(records) {
  const result = Object.fromEntries(ROUND_KEYS.map((round) => [round, []]));
  for (const question of records) {
    const round = question.round === 'pass' ? 'passive' : question.round;
    if (result[round]) result[round].push({ ...question, round: undefined });
  }
  return result;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalizeState(JSON.parse(raw));
  } catch (e) { /* use a fresh state if browser storage is unavailable */ }
  return normalizeState();
}

const strip = ({ history, ...rest }) => rest;
function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(strip(state))); } catch (e) { /* browser storage full or blocked */ }
}

function stateFromLive(live, previous) {
  const base = initialState();
  if (!live) return { ...base, questions: previous.questions, history: [] };
  return normalizeState({ ...base, ...live, questions: previous.questions, settings: mergeSettings(live.settings), history: [] });
}

export function replaceEverything(newState) { save(normalizeState(newState)); }

export function useAdminStore(role = 'admin', uid = 'local') {
  const [state, setState] = useState(loadState);
  const [cloudStatus, setCloudStatus] = useState(firebaseConfigured ? 'connecting' : 'local');
  const stateRef = useRef(state);
  const chRef = useRef(null);
  const remoteStateRef = useRef(null);
  const writeQueue = useRef(Promise.resolve());
  stateRef.current = state;

  useEffect(() => {
    if (!firebaseConfigured) return undefined;
    let liveReady = false;
    let questionsReady = false;
    const reportReady = () => { if (liveReady && questionsReady) setCloudStatus('ready'); };
    const failed = (error) => { console.error('Firebase sync error:', error); setCloudStatus('error'); };
    const unLive = subscribeLive((live) => {
      const next = stateFromLive(live, stateRef.current);
      remoteStateRef.current = next;
      stateRef.current = next;
      setState(next);
      liveReady = true;
      reportReady();
    }, failed);
    const unQuestions = subscribeQuestions({ includeDrafts: true, includeAnswers: true }, (records) => {
      const next = { ...stateRef.current, questions: questionsByRound(records) };
      remoteStateRef.current = next;
      stateRef.current = next;
      setState(next);
      questionsReady = true;
      reportReady();
    }, failed);
    return () => { unLive(); unQuestions(); };
  }, []);

  useEffect(() => {
    if (firebaseConfigured || !('BroadcastChannel' in window)) return undefined;
    const ch = new BroadcastChannel(CHANNEL);
    chRef.current = ch;
    ch.onmessage = (e) => {
      if (e.data && e.data.type === 'hello') ch.postMessage({ type: 'state', state: strip(stateRef.current) });
    };
    return () => { ch.close(); chRef.current = null; };
  }, []);

  useEffect(() => {
    save(state);
    if (!firebaseConfigured && chRef.current) chRef.current.postMessage({ type: 'state', state: strip(state) });
  }, [state]);

  const persist = useCallback((previous, next) => {
    if (!firebaseConfigured) return;
    const questionsChanged = JSON.stringify(previous.questions) !== JSON.stringify(next.questions);
    writeQueue.current = writeQueue.current.then(async () => {
      if (questionsChanged) await saveQuestionChanges(previous.questions, next.questions, uid);
      if (role === 'admin') await saveLiveState(next);
      setCloudStatus('ready');
    }).catch((error) => { console.error('Firebase write failed:', error); setCloudStatus('error'); });
  }, [role, uid]);

  const act = useCallback((fn, { undoable = true } = {}) => {
    const previous = stateRef.current;
    const result = fn(previous, Date.now());
    if (result === previous) return previous;
    const next = !undoable ? { ...result, history: previous.history } : { ...result, history: [...previous.history.slice(-29), { game: previous.game, log: previous.log }] };
    stateRef.current = next;
    setState(next);
    persist(previous, next);
    return next;
  }, [persist]);

  const undo = useCallback(() => {
    const previous = stateRef.current;
    if (!previous.history.length) return previous;
    const last = previous.history[previous.history.length - 1];
    const next = { ...previous, game: last.game, log: last.log, history: previous.history.slice(0, -1) };
    stateRef.current = next;
    setState(next);
    persist(previous, next);
    return next;
  }, [persist]);

  const replace = useCallback((newState) => {
    const previous = stateRef.current;
    const next = normalizeState(newState);
    stateRef.current = next;
    setState(next);
    persist(previous, next);
  }, [persist]);

  useEffect(() => {
    const timer = setInterval(() => act(tick, { undoable: false }), 200);
    return () => clearInterval(timer);
  }, [act]);

  return { state, act, undo, canUndo: state.history.length > 0, replace, cloudStatus };
}

export function useGuestState() {
  const [state, setState] = useState(loadState);
  useEffect(() => {
    if (firebaseConfigured) {
      const fail = (error) => { console.error('Firebase guest sync error:', error); };
      const unLive = subscribeLive((live) => {
        if (live) setState((previous) => stateFromLive(live, previous));
      }, fail);
      const unQuestions = subscribeQuestions({ includeDrafts: false, includeAnswers: false }, (records) => {
        setState((previous) => ({ ...previous, questions: questionsByRound(records) }));
      }, fail);
      return () => { unLive(); unQuestions(); };
    }
    let ch = null;
    if ('BroadcastChannel' in window) {
      ch = new BroadcastChannel(CHANNEL);
      ch.onmessage = (e) => { if (e.data?.type === 'state') setState(e.data.state); };
      ch.postMessage({ type: 'hello' });
    }
    const onStorage = (e) => {
      if (e.key === KEY && e.newValue) { try { setState(JSON.parse(e.newValue)); } catch (err) { /* ignore invalid data */ } }
    };
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener('storage', onStorage); if (ch) ch.close(); };
  }, []);
  return state;
}

export function useNow(ms = 100) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(timer); }, [ms]);
  return now;
}
