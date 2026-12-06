import { useEffect, useRef } from 'react';
import { useNow } from '../store.js';
import {
  ROUND_KEYS, ROUND_INFO, SUBJECTS, subjectLabel, subjectKey, getRoundPool, msLeft, isRunning, scores,
  selectRound, setView, beginRound, selectSubject, chooseQuestion, finishRound, startQuestion, markCorrect, markWrong, markNone, passQuestion, buzz, toggleReveal,
  togglePause, rapidThemes, rapidRemaining, rapidSelect, startRapid, rapidAnswer, rapidEnd, rapidNextTeam,
} from '../engine.js';
import { teamColor, imgSrc } from '../util.js';

const secs = (ms) => Math.ceil(ms / 1000);

function QuestionCard({ item, showAnswerLabel = true }) {
  return (
    <div className="qcard">
      {item.text && <div className="qcard-text">{item.text}</div>}
      {item.image && <img src={imgSrc(item.image)} alt="" />}
      {showAnswerLabel && <div className="qcard-answer"><b>Answer (only you can see this):</b> {item.answer || 'â€”'}</div>}
    </div>
  );
}

/* ---------- Rounds 1, 2 and 4 ---------- */

function TurnControls({ state, act, now }) {
  const { game, teams, questions } = state;
  const round = game.round;
  const info = ROUND_INFO[round];
  const q = game.q;
  const list = getRoundPool(state, round);
  const p = game.progress[round];
  const item = q ? list.find((question) => question.id === q.qid) : null;
  const isAsking = q && q.phase === 'asking';
  const nextStarter = teams.length ? teams[p.started % teams.length] : null;
  const team = q && teams.find((t) => t.id === q.teamId);
  const buzzed = q && teams.find((t) => t.id === q.buzzTeamId);

  return (
    <div>
      <div className="run-head">
        <h2>{info.title}: {info.name}</h2>
        <span className="muted">{p.next} of {list.length} questions used</span>
      </div>

      {(!q || q.phase === 'resolved' || q.phase === 'finished') && (
        <div className="panel">
          {q && q.phase === 'finished' && <p className="muted">All questions of this round are finished. Add more in the Questions tab or reset the round in Settings.</p>}
          {round !== 'buzzer' && nextStarter && p.next < list.length && (
            <p className="muted">Next question starts with <b style={{ color: teamColor(nextStarter.id) }}>{nextStarter.name}</b></p>
          )}
          <button className="btn primary big" disabled={p.next >= list.length || !teams.length} onClick={() => act(startQuestion)}>
            {p.next >= list.length ? 'No more questions' : 'Next question â–¶  (Enter)'}
          </button>
        </div>
      )}

      {item && q.phase !== 'finished' && (
        <div className="panel">
          <div className="run-head">
            <b>Question {q.index + 1}</b>
            {isAsking && round !== 'buzzer' && team && (
              <span className="turn-pill" style={{ background: teamColor(team.id) }}>{team.name}â€™s turn</span>
            )}
            {isAsking && buzzed && <span className="turn-pill" style={{ background: teamColor(buzzed.id) }}>ðŸ”” {buzzed.name} buzzed</span>}
            <span className={'time-pill' + (secs(msLeft(q.timer, now)) <= 5 ? ' low' : '')}>
              â± {secs(msLeft(q.timer, now))}s{isAsking && !isRunning(q.timer) && !q.buzzTeamId ? ' (paused)' : ''}
            </span>
          </div>
          <QuestionCard item={item} />
          <label className="check">
            <input type="checkbox" checked={!!q.revealed} onChange={() => act(toggleReveal)} />
            Show the answer on the projector (R)
          </label>

          {q.phase === 'resolved' && (
            <div className={'result-line ' + q.result}>
              {q.result === 'correct' && `âœ“ Correct â€” ${(teams.find((t) => t.id === q.resultTeamId) || {}).name}`}
              {q.result === 'wrong' && 'âœ— Wrong'}
              {q.result === 'none' && 'â—‹ Not Answered'}
            </div>
          )}

          {isAsking && round === 'buzzer' && (
            <div className="buzz-grid">
              {teams.map((t, i) => (
                <button
                  key={t.id}
                  className="buzz-btn"
                  style={{ background: teamColor(t.id) }}
                  disabled={q.lockedOut.includes(t.id) || !!q.buzzTeamId || !isRunning(q.timer)}
                  onClick={() => act((s, n) => buzz(s, n, t.id))}
                >
                  <small>{i + 1}</small>{t.name}{q.lockedOut.includes(t.id) ? ' âœ—' : ''}
                </button>
              ))}
            </div>
          )}

          {isAsking && (
            <div className="btn-row">
              <button className="btn good" disabled={round === 'buzzer' && !q.buzzTeamId} onClick={() => act(markCorrect)}>âœ“ Correct (C)</button>
              <button className="btn bad" disabled={round === 'buzzer' && !q.buzzTeamId} onClick={() => act(markWrong)}>
                âœ— Wrong (W){round === 'buzzer' ? ` ${state.settings.marks.buzzerWrong}` : ''}
              </button>
              <button className="btn" onClick={() => act(markNone)}>â—‹ Not answered (N)</button>
              {!q.buzzTeamId && (
                <button className="btn" onClick={() => act(togglePause)}>{isRunning(q.timer) ? 'â¸ Pause (Space)' : 'â–¶ Resume (Space)'}</button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ChoiceRoundControls({ state, act, now }) {
  const { game, teams, questions, settings } = state;
  const round = game.round;
  const info = ROUND_INFO[round];
  const list = getRoundPool(state, round);
  const progress = game.progress[round];
  const q = game.q;
  const item = q && list.find((question) => question.id === q.qid);
  const team = q && teams.find((t) => t.id === q.teamId);
  const subject = game.selectedSubject;
  const subjectList = subject ? list.filter((question) => subjectKey(question.subject) === subject) : [];
  const subjectUsed = subjectList.filter((question) => progress.used.includes(question.id)).length;
  const nextTeam = teams.find((t) => t.id === game.selectionTeamId);
  const chooserMark = settings.marks[round + 'Choice'] ?? settings.marks[round];
  const passMark = settings.marks[round + 'Pass'] ?? 5;

  if (game.view === 'intro') return (
    <div className="panel round-intro-admin">
      <div className="eyebrow">{info.title} Â· GET READY</div>
      <h2>{info.name}</h2><p className="muted">{info.blurb}</p>
      <p>Team choice: <b>{chooserMark} points Â· {settings.choiceSeconds[round]} seconds</b><br />Passed question: <b>{passMark} points Â· {settings.passSeconds[round]} seconds</b></p>
      <button className="btn primary big" onClick={() => act(beginRound)}>Show question numbers â–¶</button>
    </div>
  );

  if (game.view === 'roundScores') return (
    <div className="panel round-intro-admin">
      <div className="eyebrow">ROUND COMPLETE</div><h2>{info.name} scores</h2>
      <RoundScoreTable state={state} round={round} />
      <button className="btn primary" onClick={() => act((s) => setView(s, 'pick'), { undoable: false })}>Back to question board</button>
    </div>
  );

  if (q && q.phase === 'asking') return (
    <div className="panel">
      <div className="run-head"><h2>Question {q.index + 1}</h2><span className="turn-pill" style={{ background: teamColor(team?.id) }}>{team?.name}{q.passed ? ' Â· passed chance' : ' Â· team choice'}</span><span className={'time-pill' + (secs(msLeft(q.timer, now)) <= 5 ? ' low' : '')}>â± {secs(msLeft(q.timer, now))}s</span></div>
      <QuestionCard item={item} />
      <label className="check"><input type="checkbox" checked={!!q.revealed} onChange={() => act(toggleReveal)} /> Show the answer on the projector (R)</label>
      <div className="btn-row">
        <button className="btn good" onClick={() => act(markCorrect)}>âœ“ Correct +{q.passed ? passMark : chooserMark} (C)</button>
        {!q.passed && <button className="btn" onClick={() => act((s, n) => passQuestion(s, n))}>Pass question â†’ {passMark} points for next team</button>}
        <button className="btn bad" onClick={() => act(markWrong)}>âœ• Wrong (W)</button>
        <button className="btn" onClick={() => act(markNone)}>â—‹ End without points (N)</button>
        {!q.buzzTeamId && <button className="btn" onClick={() => act(togglePause)}>{isRunning(q.timer) ? 'â¸ Pause (Space)' : 'â–¶ Resume (Space)'}</button>}
      </div>
    </div>
  );

  if (!subject) return (
    <div className="panel">
      <div className="run-head"><div><h2>{info.name}: choose a subject</h2><p className="muted">Let the next team select a subject, then show its numbered questions.</p></div></div>
      <div className="subject-pick-grid">
        {SUBJECTS.map((item) => {
          const pool = list.filter((question) => subjectKey(question.subject) === item.id);
          const remaining = pool.filter((question) => !progress.used.includes(question.id)).length;
          const turns = progress.subjectTurns?.[item.id] || 0;
          const teamForSubject = teams[turns % teams.length];
          return <button key={item.id} className="subject-choice-card" disabled={!remaining} onClick={() => act((s) => selectSubject(s, item.id), { undoable: false })}>
            <b>{item.label}</b><span>{remaining} question{remaining === 1 ? '' : 's'} left</span><small>{teamForSubject ? `${teamForSubject.name} chooses next` : 'No teams'}</small>
          </button>;
        })}
      </div>
      <div className="btn-row"><button className="btn primary" disabled={!teams.length} onClick={() => act((s) => finishRound(s))}>Finish round &amp; show scores</button></div>
    </div>
  );

  return (
    <div className="panel">
      <div className="run-head"><div><h2>{info.name}: {subjectLabel(subject)}</h2><p className="muted">{subjectUsed} of {subjectList.length} questions used. Let the highlighted team choose a number.</p></div><span className="turn-pill" style={{ background: teamColor(nextTeam?.id) }}>{nextTeam?.name}'s choice</span></div>
      <button className="btn ghost small" onClick={() => act((s) => selectSubject(s, null), { undoable: false })}>← Change subject</button>
      <div className="question-number-grid">
        {subjectList.map((question, index) => {
          const used = progress.used.includes(question.id);
          return <button key={question.id} className="question-number" disabled={used} onClick={() => act((s, n) => chooseQuestion(s, question.id, n))}>{index + 1}{used && <small>✓</small>}</button>;
        })}
        {!list.length && <p className="muted">Add questions to this round first.</p>}
      </div>
      <div className="btn-row"><button className="btn primary" disabled={!teams.length} onClick={() => act((s) => finishRound(s))}>Finish round &amp; show scores</button></div>
    </div>
  );
}

function RoundScoreTable({ state, round }) {
  const sc = scores(state);
  return <div className="round-score-grid">{state.teams.map((t) => <div className="round-score-card" key={t.id}><span style={{ color: teamColor(t.id) }}>{t.name}</span><b>{sc[t.id][round]} pts</b></div>)}</div>;
}

function RoundIntroControls({ state, act }) {
  const { round } = state.game;
  const info = ROUND_INFO[round];
  return <div className="panel round-intro-admin"><div className="eyebrow">{info.title} Â· GET READY</div><h2>{info.name}</h2><p className="muted">{info.blurb}</p><button className="btn primary big" onClick={() => act(beginRound)}>Start {info.name} â–¶</button></div>;
}

function CompletedRoundControls({ state, act }) {
  const round = state.game.round;
  return <div className="panel round-intro-admin"><div className="eyebrow">ROUND COMPLETE</div><h2>{ROUND_INFO[round].name} scores</h2><RoundScoreTable state={state} round={round} /><p className="muted">The projector is showing the round scoreboard. Select the next round when you are ready.</p></div>;
}

/* ---------- Round 3 ---------- */

function RapidControls({ state, act, now }) {
  const { game, teams } = state;
  const r = game.rapid;
  const themes = rapidThemes(state);
  const played = game.progress.rapid.played;

  if (!r || r.phase === 'select') {
          const ready = r && r.teamId && r.theme && rapidRemaining(state, r.theme, r.teamId) > 0;
    return (
      <div className="panel">
        <div className="run-head"><h2>{ROUND_INFO.rapid.title}: {ROUND_INFO.rapid.name}</h2></div>
        <p className="muted">Pick the team and the theme it chose, then press Start.</p>
        <div className="field-row">
          <label className="field">
            <span>Team</span>
            <select value={(r && r.teamId) || ''} onChange={(e) => act((s) => rapidSelect(s, { teamId: e.target.value || null }), { undoable: false })}>
              <option value="">Select teamâ€¦</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}{played.includes(t.id) ? ' (played)' : ''}</option>)}
            </select>
          </label>
        </div>
        <div className="theme-pick">
          {themes.map((t) => (
            <button
              key={t}
              className={'theme-btn' + (r && r.theme === t ? ' on' : '')}
              disabled={rapidRemaining(state, t, r && r.teamId) <= 0}
              onClick={() => act((s) => rapidSelect(s, { theme: t }), { undoable: false })}
            >
              {t}<small>{rapidRemaining(state, t, r && r.teamId)} left for this team</small>
            </button>
          ))}
          {!themes.length && <p className="muted">No rapid-round questions yet. Add some in the Questions tab.</p>}
        </div>
        <button className="btn primary big" disabled={!ready} onClick={() => act(startRapid)}>Start 1 minute â–¶  (Enter)</button>
      </div>
    );
  }

  const item = state.questions.rapid.find((x) => x.id === r.qid) || {};
  const team = teams.find((t) => t.id === r.teamId);
  const running = r.phase === 'running';
  return (
    <div className="panel">
      <div className="run-head">
        <h2>{ROUND_INFO.rapid.title}: {r.theme}</h2>
        {team && <span className="turn-pill" style={{ background: teamColor(team.id) }}>{team.name}</span>}
        <span className={'time-pill' + (secs(msLeft(r.total, now)) <= 10 ? ' low' : '')}>
          â± {secs(msLeft(r.total, now))}s total{running && !isRunning(r.total) ? ' (paused)' : ''}
        </span>
        {running && <span className="time-pill">next in {secs(msLeft(r.qt, now))}s</span>}
      </div>
      <p className="muted">The projector shows no right/wrong or marks in this round.</p>
      {running && <QuestionCard item={item} />}
      {running && (
        <div className="btn-row">
          <button className="btn good" onClick={() => act((s, n) => rapidAnswer(s, n, 'correct'))}>âœ“ Correct +{state.settings.marks.rapid} (C)</button>
          <button className="btn bad" onClick={() => act((s, n) => rapidAnswer(s, n, 'wrong'))}>âœ— Wrong (W)</button>
          <button className="btn" onClick={() => act((s, n) => rapidAnswer(s, n, 'pass'))}>â†’ Pass (P)</button>
          <button className="btn" onClick={() => act(togglePause)}>{isRunning(r.total) ? 'â¸ Pause (Space)' : 'â–¶ Resume (Space)'}</button>
          <button className="btn ghost" onClick={() => act(rapidEnd)}>End turn now</button>
        </div>
      )}
      {r.phase === 'done' && (
        <>
          <div className="result-line none">Timeâ€™s up â€” {r.correct} correct Â· {r.wrong} wrong Â· {r.passed} passed/skipped (marks: {r.correct * state.settings.marks.rapid})</div>
          <button className="btn primary big" onClick={() => act(rapidNextTeam, { undoable: false })}>Next team â–¶  (Enter)</button>
        </>
      )}
    </div>
  );
}

/* ---------- page ---------- */

export default function RunPanel({ state, act, undo, goTeams }) {
  const { game, teams } = state;
  const round = game.round;
  const now = useNow(200);
  const sc = scores(state);
  const latest = useRef(state);
  latest.current = state; // the key handler always reads the newest state

  // keyboard shortcuts for the quiz master
  useEffect(() => {
    const onKey = (e) => {
      const { game: g, teams: tm } = latest.current;
      const round = g.round;
      if (['intro', 'roundScores', 'scoreboard', 'winner'].includes(g.view)) return;
      const tag = e.target && e.target.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.altKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey) {
        if (k === 'z') { e.preventDefault(); undo(); }
        return;
      }
      let handled = true;
      if (round === 'rapid') {
        if (k === 'enter' && g.view === 'game') {
          const r = g.rapid;
          if (r && r.phase === 'done') act(rapidNextTeam, { undoable: false });
          else act(startRapid);
        } else if (k === 'c') act((s, n) => rapidAnswer(s, n, 'correct'));
        else if (k === 'w') act((s, n) => rapidAnswer(s, n, 'wrong'));
        else if (k === 'p') act((s, n) => rapidAnswer(s, n, 'pass'));
        else if (k === ' ') act(togglePause);
        else handled = false;
      } else if (round) {
        if ((k === 'enter' || k === 'arrowright') && !['passive', 'visual'].includes(round)) act(startQuestion);
        else if (k === 'c') act(markCorrect);
        else if (k === 'w') act(markWrong);
        else if (k === 'n') act(markNone);
        else if (k === 'p' && ['passive', 'visual'].includes(round)) act(passQuestion);
        else if (k === 'r') act(toggleReveal);
        else if (k === ' ') act(togglePause);
        else if (round === 'buzzer' && /^[1-8]$/.test(k) && tm[Number(k) - 1]) {
          const id = tm[Number(k) - 1].id;
          act((s, n) => buzz(s, n, id));
        } else handled = false;
      } else handled = false;
      if (handled) {
        e.preventDefault();
        if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, undo]);

  const choose = (r) => {
    const busy = (game.q && game.q.phase === 'asking') || (game.rapid && game.rapid.phase === 'running');
    if (busy && !window.confirm('A question is still in progress. Switch round anyway?')) return;
    act((s) => selectRound(s, r));
  };

  if (!teams.length) {
    return (
      <div className="panel">
        <h2>Register the teams first</h2>
        <p className="muted">Add 1 to 8 teams (up to 5 members each) before starting.</p>
        <button className="btn primary" onClick={goTeams}>Go to Teams</button>
      </div>
    );
  }

  return (
    <div className="run">
      <aside className="run-side">
        <h3>Rounds</h3>
        {ROUND_KEYS.map((r) => (
          <button key={r} className={'round-btn' + (round === r && !['scoreboard', 'winner', 'roundScores'].includes(game.view) ? ' on' : '')} onClick={() => choose(r)}>
            <b>{ROUND_INFO[r].title}</b>
            <span>{ROUND_INFO[r].name}</span>
          </button>
        ))}
        <h3>Projector shows</h3>
        <div className="seg">
          <button className={['game', 'intro', 'pick'].includes(game.view) ? 'on' : ''} onClick={() => act((s) => setView(s, 'game'), { undoable: false })}>Quiz</button>
          <button className={game.view === 'scoreboard' ? 'on' : ''} onClick={() => act((s) => setView(s, 'scoreboard'), { undoable: false })}>Scores</button>
          <button className={game.view === 'winner' ? 'on' : ''} onClick={() => act((s) => setView(s, 'winner'), { undoable: false })}>Winner</button>
        </div>
        <h3>Scores</h3>
        <table className="mini-scores">
          <thead><tr><th>Team</th><th>R1</th><th>R2</th><th>R3</th><th>R4</th><th>Total</th></tr></thead>
          <tbody>
            {teams.map((t) => (
              <tr key={t.id}>
                <td><i style={{ background: teamColor(t.id) }} />{t.name}</td>
                <td>{sc[t.id].passive}</td><td>{sc[t.id].visual}</td><td>{sc[t.id].rapid}</td><td>{sc[t.id].buzzer}</td>
                <td><b>{sc[t.id].total}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </aside>
      <section className="run-main">
        {!round && (
          <div className="panel">
            <h2>Choose a round to begin</h2>
            <p className="muted">Pick a round on the left. Keyboard keys are shown on the buttons.</p>
          </div>
        )}
        {round && ['intro', 'pick', 'game', 'roundScores'].includes(game.view) && ['passive', 'visual'].includes(round) && <ChoiceRoundControls state={state} act={act} now={now} />}
        {round && game.view === 'intro' && !['passive', 'visual'].includes(round) && <RoundIntroControls state={state} act={act} />}
        {round && game.view === 'roundScores' && <CompletedRoundControls state={state} act={act} />}
        {round && round !== 'rapid' && !['passive', 'visual'].includes(round) && game.view === 'game' && <TurnControls state={state} act={act} now={now} />}
        {round === 'rapid' && game.view === 'game' && <RapidControls state={state} act={act} now={now} />}
      </section>
    </div>
  );
}
