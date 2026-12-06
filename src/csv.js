// Minimal CSV reader/writer (handles quotes, commas and new lines inside quotes, UTF-8 BOM).
export function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', inQ = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false;
      } else cell += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

// Turns CSV text into [{round, theme, text, answer, image}] using the header row.
export function csvToQuestionRows(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names) => head.findIndex((h) => names.includes(h));
  const iRound = col('round');
  const iTheme = col('theme', 'subject');
  const iQ = col('question', 'text');
  const iA = col('answer');
  const iImg = col('image', 'img');
  const iSubject = col('subject', 'category');
  const iType = col('type', 'question_type');
  return rows.slice(1).map((r) => ({
    round: iRound >= 0 ? (r[iRound] || '').trim().toLowerCase() : '',
    theme: iTheme >= 0 ? (r[iTheme] || '').trim() : '',
    text: iQ >= 0 ? (r[iQ] || '').trim() : '',
    answer: iA >= 0 ? (r[iA] || '').trim() : '',
    image: iImg >= 0 ? (r[iImg] || '').trim() : '',
    subject: iSubject >= 0 ? (r[iSubject] || '').trim().toLowerCase() : '',
    type: iType >= 0 ? (r[iType] || '').trim().toLowerCase() : '',
  }));
}

const esc = (v) => {
  v = v == null ? '' : String(v);
  return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
};

export function questionsToCSV(questions) {
  const lines = ['round,subject,type,theme,question,answer,image'];
  for (const round of ['passive', 'visual', 'rapid', 'buzzer']) {
    for (const q of questions[round] || []) {
      lines.push([round === 'passive' ? 'pass' : round, q.subject || '', q.type || '', q.theme || '', q.text || '', q.answer || '', q.image || ''].map(esc).join(','));
    }
  }
  return lines.join('\r\n');
}
