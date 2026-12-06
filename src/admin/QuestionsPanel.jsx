import { useRef, useState } from 'react';
import {
  ROUND_KEYS, ROUND_INFO, SUBJECTS, subjectLabel, subjectKey,
  addQuestion, updateQuestion, deleteQuestion, clearQuestions, importQuestions,
} from '../engine.js';
import { csvToQuestionRows, questionsToCSV } from '../csv.js';
import { uploadQuestionImage } from '../cloud.js';
import { firebaseConfigured } from '../firebase.js';
import { downloadFile, imgSrc } from '../util.js';

const EMPTY = { text: '', answer: '', image: '', imageFile: null, subject: 'telugu', type: 'text' };
const fileToDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

export default function QuestionsPanel({ state, act, uid = 'local', role = 'admin' }) {
  const [round, setRound] = useState('passive');
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const imageRef = useRef(null);
  const list = state.questions[round] || [];
  const quota = state.settings.questionCounts?.[round];
  const coverage = SUBJECTS.map((subject) => ({
    ...subject,
    available: list.filter((q) => subjectKey(q.subject || q.theme) === subject.id).length,
    target: round === 'rapid' ? state.settings.questionCounts.rapid[subject.id] * state.settings.maxTeams : (quota?.[subject.id] || 0),
  }));
  const rapidNeeded = Object.values(state.settings.questionCounts.rapid).reduce((sum, count) => sum + Number(count || 0), 0) * state.settings.maxTeams;

  const reset = () => { setForm(EMPTY); setEditId(null); if (imageRef.current) imageRef.current.value = ''; };
  const save = async (e) => {
    e.preventDefault();
    if (!form.text.trim() && !form.imageFile && !form.image) { setMsg('Add question text or select an image.'); return; }
    if (!form.answer.trim()) { setMsg('Please add the correct answer.'); return; }
    if (form.type === 'image' && !form.imageFile && !form.image) { setMsg('Choose an image from your device first.'); return; }
    setSaving(true); setMsg('');
    try {
      const image = form.imageFile
        ? (firebaseConfigured ? await uploadQuestionImage(form.imageFile, uid) : await fileToDataUrl(form.imageFile))
        : form.image;
      const question = { ...form, image, subject: form.subject, theme: subjectLabel(form.subject), type: form.type };
      delete question.imageFile;
      if (editId) act((s) => updateQuestion(s, round, editId, question));
      else act((s) => addQuestion(s, round, question));
      setMsg(firebaseConfigured ? 'Question saved to the shared question bank.' : 'Question saved in this browser.');
      reset();
    } catch (error) {
      setMsg('Could not upload the image. Check your connection and Firebase Storage permissions, then try again.');
    } finally { setSaving(false); }
  };

  const edit = (q) => {
    setEditId(q.id);
    setForm({ text: q.text || '', answer: q.answer || '', image: q.image || '', imageFile: null, subject: subjectKey(q.subject || q.theme), type: q.type || (q.image ? 'image' : 'text') });
  };

  const onFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const data = file.name.toLowerCase().endsWith('.json') ? JSON.parse(text) : null;
      const rows = data
        ? (Array.isArray(data) ? data : ROUND_KEYS.flatMap((r) => (data[r] || []).map((q) => ({ ...q, round: r }))))
        : csvToQuestionRows(text);
      let added = 0;
      act((s) => { const result = importQuestions(s, rows, round); added = result.added; return result.state; });
      setMsg(`Imported ${added} question(s).`);
    } catch (error) { setMsg('Could not read that file: ' + error.message); }
  };

  const template = () => {
    const rows = [
      'round,subject,type,theme,question,answer,image',
      'pass,telugu,text,,What is the Telugu word for water?,Neeru,',
      'visual,maths,image,,What shape is shown?,Hexagon,hexagon.svg',
      'rapid,maths,text,,12 x 12 = ?,144,',
      'buzzer,science,text,,Smallest prime number?,2,',
    ];
    downloadFile('questions-template.csv', '\uFEFF' + rows.join('\r\n'), 'text/csv');
  };

  return (
    <div>
      <div className="seg wide">
        {ROUND_KEYS.map((r) => <button key={r} className={round === r ? 'on' : ''} onClick={() => { setRound(r); reset(); setMsg(''); }}>
          {ROUND_INFO[r].title}<small>{ROUND_INFO[r].name} · {state.questions[r].length}</small>
        </button>)}
      </div>
      <div className="toolbar">
        <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" hidden onChange={onFile} />
        <button className="btn" onClick={() => fileRef.current.click()}>Import CSV / JSON</button>
        <button className="btn" onClick={() => downloadFile('questions.csv', '\uFEFF' + questionsToCSV(state.questions), 'text/csv')}>Export all (CSV)</button>
        <button className="btn ghost" onClick={template}>CSV template</button>
        <div className="grow" />
        {role === 'admin' && <button className="btn ghost" disabled={!list.length} onClick={() => { if (window.confirm(`Delete all ${list.length} questions in ${ROUND_INFO[round].name}?`)) act((s) => clearQuestions(s, round)); }}>Clear this round</button>}
      </div>
      {msg && <div className="note">{msg}</div>}
      <p className="hint">Questions are categorized by subject and format. Image questions upload directly to Firebase Storage when cloud mode is configured.</p>
      <div className="coverage-panel panel">
        <div className="question-bank-heading"><h3>Subject coverage</h3><span className="muted">{round === 'rapid' ? `Full-capacity target: ${rapidNeeded} rapid questions` : `${list.length} banked · ${coverage.reduce((sum, item) => sum + item.target, 0)} target`}</span></div>
        <div className="coverage-grid">{coverage.map((item) => <div className="coverage-item" key={item.id}><b>{item.label}</b><span>{item.available} / {item.target}</span><small className={item.available >= item.target ? 'coverage-ok' : 'coverage-low'}>{item.available >= item.target ? 'Ready' : `${item.target - item.available} more recommended`}</small></div>)}</div>
      </div>

      <form className="panel qform" onSubmit={save}>
        <h3>{editId ? 'Edit question' : 'Add a question'}</h3>
        <div className="field-row">
          <label className="field"><span>Question format</span><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, image: e.target.value === 'text' ? '' : form.image })}><option value="text">Text based</option><option value="image">Image based</option></select></label>
          <label className="field"><span>Subject</span><select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>{SUBJECTS.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}</select></label>
        </div>
        <label className="field">
          <span>Question text {form.type === 'image' ? '(optional clue)' : ''}</span>
          <textarea rows={2} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder={form.type === 'image' ? 'Optional prompt to go with the image' : 'Type the question'} />
        </label>
        {form.type === 'image' && <div className="image-upload-box">
          <input ref={imageRef} type="file" accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; if (file) setForm({ ...form, imageFile: file, image: URL.createObjectURL(file) }); }} />
          {form.image && <img src={imgSrc(form.image)} alt="Question preview" />}
        </div>}
        <label className="field"><span>Correct answer (teacher only)</span><input value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} required /></label>
        <div className="btn-row">
          <button className="btn primary" type="submit" disabled={saving}>{saving ? 'Saving…' : (editId ? 'Save changes' : 'Add question')}</button>
          {editId && <button className="btn ghost" type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div className="question-bank-heading"><h3>{ROUND_INFO[round].name} question bank</h3><span className="muted">{list.length} question(s)</span></div>
      <div className="table-wrap"><table className="qtable"><thead><tr><th>#</th><th>Subject</th><th>Type</th><th>Question</th><th>Answer</th><th>Image</th><th /></tr></thead>
        <tbody>{list.map((q, i) => {
          const canEdit = role === 'admin' || !q.authorUid || q.authorUid === uid;
          return <tr key={q.id}><td>{i + 1}</td><td>{subjectLabel(subjectKey(q.subject || q.theme))}</td><td>{q.type || (q.image ? 'image' : 'text')}</td><td>{q.text}</td><td>{q.answer}</td><td>{q.image && <img className="thumb" src={imgSrc(q.image)} alt="Question" />}</td><td className="nowrap">{canEdit && <><button className="btn small" onClick={() => edit(q)}>Edit</button>{' '}<button className="btn small ghost" onClick={() => act((s) => deleteQuestion(s, round, q.id))}>Delete</button></>}</td></tr>;
        })}
          {!list.length && <tr><td colSpan={7} className="muted">No questions in this round yet.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
