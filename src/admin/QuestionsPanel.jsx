import { useRef, useState } from 'react';
import {
  ROUND_KEYS, ROUND_INFO, addQuestion, updateQuestion, deleteQuestion, clearQuestions, importQuestions, rapidThemes,
} from '../engine.js';
import { csvToQuestionRows, questionsToCSV } from '../csv.js';
import { downloadFile, imgSrc } from '../util.js';

const EMPTY = { text: '', answer: '', image: '', theme: '' };

export default function QuestionsPanel({ state, act }) {
  const [round, setRound] = useState('passive');
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [msg, setMsg] = useState('');
  const fileRef = useRef(null);
  const list = state.questions[round];
  const themes = rapidThemes(state);

  const reset = () => { setForm(EMPTY); setEditId(null); };
  const save = (e) => {
    e.preventDefault();
    if (!form.text.trim() && !form.image.trim()) return;
    if (editId) act((s) => updateQuestion(s, round, editId, form));
    else act((s) => addQuestion(s, round, form));
    reset();
  };
  const edit = (q) => { setEditId(q.id); setForm({ text: q.text || '', answer: q.answer || '', image: q.image || '', theme: q.theme || '' }); };

  const onFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      let rows;
      if (file.name.toLowerCase().endsWith('.json')) {
        const data = JSON.parse(text);
        rows = Array.isArray(data)
          ? data
          : ROUND_KEYS.flatMap((r) => (data[r] || []).map((q) => ({ ...q, round: r })));
      } else rows = csvToQuestionRows(text);
      let added = 0;
      act((s) => {
        const res = importQuestions(s, rows, round);
        added = res.added;
        return res.state;
      });
      setTimeout(() => setMsg(`Imported ${added} question(s).`), 0);
    } catch (err) {
      setMsg('Could not read that file: ' + err.message);
    }
  };

  const template = () => {
    const rows = [
      'round,theme,question,answer,image',
      'passive,,Which is the largest planet?,Jupiter,',
      'visual,,What shape is this?,Hexagon,hexagon.svg',
      'rapid,Maths,12 x 12 = ?,144,',
      'rapid,Telugu,భారతదేశ జాతీయ పక్షి ఏది?,నెమలి,',
      'buzzer,,Smallest prime number?,2,',
    ];
    downloadFile('questions-template.csv', '﻿' + rows.join('\r\n'), 'text/csv');
  };

  return (
    <div>
      <div className="seg wide">
        {ROUND_KEYS.map((r) => (
          <button key={r} className={round === r ? 'on' : ''} onClick={() => { setRound(r); reset(); setMsg(''); }}>
            {ROUND_INFO[r].title}<small>{ROUND_INFO[r].name} · {state.questions[r].length}</small>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" hidden onChange={onFile} />
        <button className="btn" onClick={() => fileRef.current.click()}>⬆ Import CSV / JSON</button>
        <button className="btn" onClick={() => downloadFile('questions.csv', '﻿' + questionsToCSV(state.questions), 'text/csv')}>⬇ Export all (CSV)</button>
        <button className="btn ghost" onClick={template}>CSV template</button>
        <div className="grow" />
        <button
          className="btn ghost"
          disabled={!list.length}
          onClick={() => { if (window.confirm(`Delete all ${list.length} questions in ${ROUND_INFO[round].name}?`)) act((s) => clearQuestions(s, round)); }}
        >Clear this round</button>
      </div>
      {msg && <div className="note">{msg}</div>}
      <p className="hint">
        Save Excel files as “CSV UTF-8” so Telugu letters stay correct. Picture questions: put the picture files in the <code>images</code> folder and type the file name (for example <code>hexagon.svg</code>).
      </p>

      <form className="panel qform" onSubmit={save}>
        <h3>{editId ? 'Edit question' : 'Add a question'}</h3>
        {round === 'rapid' && (
          <label className="field">
            <span>Theme (Maths, Social, Science, Telugu…)</span>
            <input list="themes" value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })} placeholder="Maths" />
            <datalist id="themes">{themes.map((t) => <option key={t} value={t} />)}</datalist>
          </label>
        )}
        <label className="field">
          <span>Question</span>
          <textarea rows={2} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
        </label>
        <div className="field-row">
          <label className="field grow">
            <span>Answer (shown to the quiz master only)</span>
            <input value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} />
          </label>
          {(
            <label className="field grow">
              <span>Picture file name (optional)</span>
              <input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="hexagon.svg" />
            </label>
          )}
        </div>
        <div className="btn-row">
          <button className="btn primary" type="submit">{editId ? 'Save changes' : 'Add question'}</button>
          {editId && <button className="btn ghost" type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <table className="qtable">
        <thead>
          <tr><th>#</th>{round === 'rapid' && <th>Theme</th>}<th>Question</th><th>Answer</th><th>Picture</th><th /></tr>
        </thead>
        <tbody>
          {list.map((q, i) => (
            <tr key={q.id}>
              <td>{i + 1}</td>
              {round === 'rapid' && <td>{q.theme}</td>}
              <td>{q.text}</td>
              <td>{q.answer}</td>
              <td>{q.image && <img className="thumb" src={imgSrc(q.image)} alt={q.image} title={q.image} />}</td>
              <td className="nowrap">
                <button className="btn small" onClick={() => edit(q)}>Edit</button>{' '}
                <button className="btn small ghost" onClick={() => act((s) => deleteQuestion(s, round, q.id))}>Delete</button>
              </td>
            </tr>
          ))}
          {!list.length && <tr><td colSpan={6} className="muted">No questions in this round yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
