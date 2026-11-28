// Guest / projector screen. View only: it shows what the admin window sends.
import { useEffect, useState } from 'react';
import { useGuestState, useNow } from './store.js';
import { ROUND_INFO, isRunning, msLeft, ranking, rapidThemes } from './engine.js';
import { teamColor, imgSrc } from './util.js';
import { enableSound, tickBeep, endBeep, buzzBeep, goodBeep, badBeep } from './sound.js';

function Timer({ ms, total, running = true, small = false }) {
  const secs = Math.ceil(ms / 1000);
  const pct = total ? Math.max(0, Math.min(100, (ms / (total * 1000)) * 100)) : 0;
  const cls = 'timer' + (small ? ' small' : '') + (secs <= 5 && secs > 0 ? ' low' : '') + (running ? '' : ' paused');
  return (
    <div className={cls}>
      <div className="timer-num">{secs}</div>
      <div className="timer-bar"><i style={{ width: pct + '%' }} /></div>
    </div>
  );
}

function Waiting({ title, sub }) {
  return (
    <div className="proj-center">
      <div className="proj-title">{title}</div>
      {sub && <div className="proj-sub">{sub}</div>}
    </div>
  );
}

function QuestionBlock({ item }) {
  return (
    <div className="qbox">
      {item.text && <div className="qtext">{item.text}</div>}
      {item.image && <img className="qimg" src={imgSrc(item.image)} alt="" />}
    </div>
  );
}

/* ---------- Rounds 1, 2 and 4 ---------- */

function Status({ state, q }) {
  const { teams, log, game } = state;
  const name = (id) => (teams.find((t) => t.id === id) || {}).name || id;
  if (q.phase === 'resolved') {
    if (q.result === 'correct') {
      const e = [...log].reverse().find((x) => x.round === game.round && x.qid === q.qid && x.kind === 'correct');
      return <div className="status good">✓ Correct · {name(q.resultTeamId)}{e ? ` +${e.delta}` : ''}</div>;
    }
    if (q.result === 'wrong') return <div className="status bad">✗ Wrong · {name(q.resultTeamId)}</div>;
    return <div className="status none">○ Not Answered</div>;
  }
  const last = q.events[q.events.length - 1];
  if (!last) return <div className="status idle">&nbsp;</div>;
  if (game.round === 'buzzer') {
    return (
      <div className="status bad">
        {q.events.map((e, i) => <span key={i} className="chip" style={{ borderColor: teamColor(e.teamId) }}>✗ {name(e.teamId)}</span>)}
      </div>
    );
  }
  return (
    <div className={'status ' + (last.kind === 'wrong' ? 'bad' : 'none')}>
      {last.kind === 'wrong' ? '✗ Wrong' : '⏱ Time up'} · {name(last.teamId)} → {name(q.teamId)}’s turn
    </div>
  );
}

function ActiveQuestion({ state, now }) {
  const { game, teams, questions } = state;
  const round = game.round;
  const info = ROUND_INFO[round];
  const q = game.q;
  const item = questions[round][q.index] || {};
  const ms = msLeft(q.timer, now);
  const secs = Math.ceil(ms / 1000);
  const live = q.phase === 'asking' && isRunning(q.timer);
  const team = teams.find((t) => t.id === q.teamId);
  const buzzed = teams.find((t) => t.id === q.buzzTeamId);

  useEffect(() => {
    if (live && secs > 0 && secs <= 5) tickBeep();
    if (live && secs === 0) endBeep();
  }, [secs, live]);
  useEffect(() => { if (q.buzzTeamId) buzzBeep(); }, [q.buzzTeamId]);
  useEffect(() => {
    if (q.phase === 'resolved') (q.result === 'correct' ? goodBeep : badBeep)();
  }, [q.phase, q.result, q.index]);

  let banner;
  if (round === 'buzzer') {
    banner = buzzed
      ? <div className="turn" style={{ background: teamColor(buzzed.id) }}>🔔 {buzzed.name} buzzed!</div>
      : <div className="turn neutral">{q.phase === 'asking' ? 'Buzz in now!' : 'Buzzer round'}</div>;
  } else {
    banner = team
      ? <div className="turn" style={{ background: teamColor(team.id) }}>{team.name}{q.phase === 'asking' ? '’s turn' : ''}</div>
      : null;
  }

  return (
    <div className="proj-screen">
      <header className="proj-top">
        <span>{info.title} · {info.name}</span>
        <span>Question {q.index + 1} / {questions[round].length}</span>
      </header>
      <div className="proj-row">
        {banner}
        {q.phase === 'asking' && <Timer ms={ms} total={q.timer.total} running={live} />}
      </div>
      <QuestionBlock item={item} />
      {q.revealed && item.answer && <div className="answer-reveal">Answer: {item.answer}</div>}
      <Status state={state} q={q} />
    </div>
  );
}

/* ---------- Round 3 ---------- */

function RapidScreen({ state, now }) {
  const { game, teams, questions } = state;
  const r = game.rapid;
  const info = ROUND_INFO.rapid;
  const team = r && teams.find((t) => t.id === r.teamId);
  const themes = rapidThemes(state);

  if (!r || r.phase === 'select') {
    return (
      <div className="proj-screen">
        <header className="proj-top"><span>{info.title} · {info.name}</span><span>1 minute</span></header>
        <div className="proj-center">
          {team
            ? <div className="turn big" style={{ background: teamColor(team.id) }}>{team.name}</div>
            : <div className="proj-title">Get ready</div>}
          <div className="proj-sub">{r && r.theme ? `Theme: ${r.theme}` : 'Choose your theme'}</div>
          <div className="theme-row">
            {themes.map((t) => <span key={t} className={'theme-chip' + (r && r.theme === t ? ' on' : '')}>{t}</span>)}
          </div>
        </div>
      </div>
    );
  }

  const item = questions.rapid.find((x) => x.id === r.qid) || {};
  const live = r.phase === 'running' && isRunning(r.total);
  return (
    <div className="proj-screen">
      <header className="proj-top">
        <span>{info.title} · {info.name} · {r.theme}</span>
        <span>{team ? team.name : ''}</span>
      </header>
      <div className="proj-row">
        {team && <div className="turn" style={{ background: teamColor(team.id) }}>{team.name}</div>}
        <Timer ms={msLeft(r.total, now)} total={state.settings.rapidTotalSeconds} running={live || r.phase === 'done'} />
      </div>
      {r.phase === 'done'
        ? <div className="proj-center"><div className="proj-title">Time’s up!</div></div>
        : (
          <>
            <QuestionBlock item={item} />
            <div className="qwait"><i style={{ width: Math.max(0, Math.min(100, (msLeft(r.qt, now) / (state.settings.rapidQuestionSeconds * 1000)) * 100)) + '%' }} /></div>
          </>
        )}
    </div>
  );
}

/* ---------- Scoreboard + winner ---------- */

function Scoreboard({ state }) {
  const rows = ranking(state);
  return (
    <div className="proj-screen">
      <header className="proj-top"><span>Scoreboard</span><span /></header>
      {rows.length === 0 && <Waiting title="No teams yet" />}
      <div className="score-grid">
        {rows.map((r, i) => (
          <div key={r.team.id} className="score-card" style={{ borderColor: teamColor(r.team.id) }}>
            <div className="rank">{i + 1}</div>
            <div className="score-name" style={{ color: teamColor(r.team.id) }}>{r.team.name}</div>
            <div className="score-total">{r.total}</div>
            <div className="score-break">
              <span>R1 {r.passive}</span><span>R2 {r.visual}</span><span>R3 {r.rapid}</span><span>R4 {r.buzzer}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Winner({ state }) {
  const rows = ranking(state);
  if (!rows.length) return <Waiting title="No teams yet" />;
  const top = rows[0].total;
  const winners = rows.filter((r) => r.total === top);
  return (
    <div className="proj-center winner">
      <div className="trophy">🏆</div>
      <div className="proj-sub">{winners.length > 1 ? 'It’s a tie!' : 'Winner'}</div>
      {winners.map((w) => (
        <div key={w.team.id} className="winner-name" style={{ color: teamColor(w.team.id) }}>{w.team.name}</div>
      ))}
      <div className="winner-score">{top} points</div>
      <div className="winner-members">
        {winners.map((w) => w.team.members.filter(Boolean).join(' · ')).filter(Boolean).join('   |   ')}
      </div>
    </div>
  );
}

/* ---------- page ---------- */

export default function Projector() {
  const state = useGuestState();
  const now = useNow(100);
  const [sound, setSound] = useState(false);
  const { game } = state;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() === 'f') {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  let body;
  if (game.view === 'scoreboard') body = <Scoreboard state={state} />;
  else if (game.view === 'winner') body = <Winner state={state} />;
  else if (!game.round) {
    body = <Waiting title="Quiz Competition" sub={state.teams.length ? state.teams.map((t) => t.name).join('  ·  ') : 'Waiting for the quiz master…'} />;
  } else if (game.round === 'rapid') body = <RapidScreen state={state} now={now} />;
  else if (!game.q) {
    const info = ROUND_INFO[game.round];
    body = <Waiting title={`${info.title} · ${info.name}`} sub={info.blurb} />;
  } else if (game.q.phase === 'finished') body = <Waiting title="That was the last question" sub="Thank you!" />;
  else body = <ActiveQuestion state={state} now={now} />;

  return (
    <div className="proj">
      {body}
      {!sound && (
        <button className="sound-btn" onClick={() => { enableSound(); setSound(true); }}>
          🔈 Sound off · click to enable (F = fullscreen)
        </button>
      )}
    </div>
  );
}
