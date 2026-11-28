import { useEffect, useRef, useState } from 'react';
import {
  ROUND_KEYS, ROUND_INFO, setSettings, resetRound, resetAllScores, loadSampleQuestions, initialState,
} from '../engine.js';
import { downloadFile } from '../util.js';

// Number box that lets you clear and retype, and only saves valid numbers.
function NumberField({ label, value, onCommit, min, hint }) {
  const [txt, setTxt] = useState(String(value));
  useEffect(() => setTxt(String(value)), [value]);
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        value={txt}
        onChange={(e) => {
          setTxt(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== '' && Number.isFinite(n) && (min === undefined || n >= min)) onCommit(n);
        }}
      />
      {hint && <small className="hint">{hint}</small>}
    </label>
  );
}

export default function SettingsPanel({ state, act, replace }) {
  const { settings } = state;
  const m = settings.marks;
  const [pin, setPin] = useState(settings.adminPin);
  const fileRef = useRef(null);
  const set = (patch) => act((s) => setSettings(s, patch), { undoable: false });
  const setMarks = (patch) => set({ marks: patch });
  const sure = (text, fn) => { if (window.confirm(text)) fn(); };

  const importBackup = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.teams || !data.questions || !data.settings) throw new Error('This is not a quiz backup file.');
      if (window.confirm('Replace everything (teams, questions, scores, settings) with this backup?')) {
        replace({ ...initialState(), ...data });
      }
    } catch (err) {
      window.alert('Could not import: ' + err.message);
    }
  };

  const { history, ...exportable } = state;

  return (
    <div className="settings">
      <div className="panel">
        <h3>Marks per correct answer</h3>
        <p className="muted">Changes apply to the next answers. Marks already given stay as they were.</p>
        <div className="field-row">
          <NumberField label="Round 1 · Passive" value={m.passive} onCommit={(n) => setMarks({ passive: n })} />
          <NumberField label="Round 2 · Visual" value={m.visual} onCommit={(n) => setMarks({ visual: n })} />
          <NumberField label="Round 3 · Rapid (each)" value={m.rapid} onCommit={(n) => setMarks({ rapid: n })} />
          <NumberField label="Round 4 · Buzzer correct" value={m.buzzerCorrect} onCommit={(n) => setMarks({ buzzerCorrect: n })} />
          <NumberField label="Round 4 · Buzzer wrong" value={m.buzzerWrong} onCommit={(n) => setMarks({ buzzerWrong: n })} hint="Use a negative number, e.g. -1" />
        </div>
      </div>

      <div className="panel">
        <h3>Timers (seconds)</h3>
        <div className="field-row">
          <NumberField label="Rounds 1–2: time per team" min={1} value={settings.turnSeconds} onCommit={(n) => set({ turnSeconds: n })} />
          <NumberField label="Round 3: total time per team" min={5} value={settings.rapidTotalSeconds} onCommit={(n) => set({ rapidTotalSeconds: n })} />
          <NumberField label="Round 3: wait before next question" min={1} value={settings.rapidQuestionSeconds} onCommit={(n) => set({ rapidQuestionSeconds: n })} />
          <NumberField label="Round 4: time to buzz" min={1} value={settings.buzzerSeconds} onCommit={(n) => set({ buzzerSeconds: n })} />
        </div>
        <label className="check">
          <input type="checkbox" checked={settings.wrongPassesToNext} onChange={(e) => set({ wrongPassesToNext: e.target.checked })} />
          Rounds 1–2: a wrong answer passes the question to the next team (otherwise the question ends)
        </label>
      </div>

      <div className="panel">
        <h3>Admin PIN</h3>
        <div className="field-row">
          <label className="field">
            <span>PIN (numbers or letters, at least 4)</span>
            <input value={pin} onChange={(e) => setPin(e.target.value)} />
          </label>
          <button className="btn" disabled={pin.length < 4 || pin === settings.adminPin} onClick={() => set({ adminPin: pin })}>Save PIN</button>
        </div>
        <p className="hint">This keeps students out of the admin screen, but it is not strong security because everything runs inside the browser.</p>
      </div>

      <div className="panel">
        <h3>Backup</h3>
        <p className="muted">Everything is stored in this browser. Download a backup before the event and keep it on a pen drive.</p>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={importBackup} />
        <div className="btn-row">
          <button className="btn" onClick={() => downloadFile('quiz-backup.json', JSON.stringify(exportable, null, 2), 'application/json')}>⬇ Download backup</button>
          <button className="btn" onClick={() => fileRef.current.click()}>⬆ Restore backup</button>
        </div>
      </div>

      <div className="panel">
        <h3>Reset</h3>
        <div className="btn-row">
          {ROUND_KEYS.map((r) => (
            <button key={r} className="btn" onClick={() => sure(`Reset ${ROUND_INFO[r].name}? Its marks are removed and its questions can be used again.`, () => act((s) => resetRound(s, r)))}>
              Reset {ROUND_INFO[r].title}
            </button>
          ))}
        </div>
        <div className="btn-row">
          <button className="btn bad" onClick={() => sure('Reset ALL marks and progress? Teams and questions are kept.', () => act(resetAllScores))}>Reset all marks &amp; progress</button>
          <button className="btn ghost" onClick={() => sure('Replace all questions with the built-in sample questions?', () => act(loadSampleQuestions))}>Load sample questions</button>
        </div>
      </div>
    </div>
  );
}
