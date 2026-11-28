// State storage. The admin window owns the game state. It saves to localStorage (so a page
// refresh does not lose anything) and sends every change to the projector window, using
// BroadcastChannel and the "storage" event (two routes, so it works on any browser).
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, initialState, tick } from './engine.js';

const KEY = 'zphs-quiz-state-v1';
const CHANNEL = 'zphs-quiz-channel';

export function loadState() {
  const base = initialState();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        ...base,
        ...p,
        settings: { ...DEFAULT_SETTINGS, ...p.settings, marks: { ...DEFAULT_SETTINGS.marks, ...(p.settings || {}).marks } },
        history: [],
      };
    }
  } catch (e) { /* fall through to a fresh state */ }
  return { ...base, history: [] };
}

const strip = ({ history, ...rest }) => rest;

function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(strip(state))); } catch (e) { /* storage full or blocked */ }
}

export function replaceEverything(newState) {
  // used by "Import backup"
  save({ ...initialState(), ...newState });
}

export function useAdminStore() {
  const [state, setState] = useState(loadState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const chRef = useRef(null);

  useEffect(() => {
    if (!('BroadcastChannel' in window)) return undefined;
    const ch = new BroadcastChannel(CHANNEL);
    chRef.current = ch;
    ch.onmessage = (e) => {
      // a projector window just opened and asks for the current state
      if (e.data && e.data.type === 'hello') ch.postMessage({ type: 'state', state: strip(stateRef.current) });
    };
    return () => { ch.close(); chRef.current = null; };
  }, []);

  useEffect(() => {
    save(state);
    if (chRef.current) chRef.current.postMessage({ type: 'state', state: strip(state) });
  }, [state]);

  // act(fn): fn(state, now) -> new state. Undoable actions remember the previous game + scores.
  const act = useCallback((fn, { undoable = true } = {}) => {
    setState((prev) => {
      const next = fn(prev, Date.now());
      if (next === prev) return prev;
      if (!undoable) return { ...next, history: prev.history };
      return { ...next, history: [...prev.history.slice(-29), { game: prev.game, log: prev.log }] };
    });
  }, []);

  const undo = useCallback(() => {
    setState((prev) => {
      if (!prev.history.length) return prev;
      const last = prev.history[prev.history.length - 1];
      return { ...prev, game: last.game, log: last.log, history: prev.history.slice(0, -1) };
    });
  }, []);

  const replace = useCallback((newState) => setState({ ...newState, history: [] }), []);

  // timers: the admin window moves the game on when a countdown reaches zero
  useEffect(() => {
    const i = setInterval(() => act(tick, { undoable: false }), 200);
    return () => clearInterval(i);
  }, [act]);

  return { state, act, undo, canUndo: state.history.length > 0, replace };
}

export function useGuestState() {
  const [state, setState] = useState(loadState);
  useEffect(() => {
    let ch = null;
    if ('BroadcastChannel' in window) {
      ch = new BroadcastChannel(CHANNEL);
      ch.onmessage = (e) => {
        if (e.data && e.data.type === 'state') setState(e.data.state);
      };
      ch.postMessage({ type: 'hello' });
    }
    const onStorage = (e) => {
      if (e.key === KEY && e.newValue) {
        try { setState(JSON.parse(e.newValue)); } catch (err) { /* ignore */ }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      if (ch) ch.close();
    };
  }, []);
  return state;
}

export function useNow(ms = 100) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(i);
  }, [ms]);
  return now;
}
