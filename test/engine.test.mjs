import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initialState, addTeam, selectRound, startQuestion, markCorrect, markWrong, markNone, buzz,
  tick, scores, msLeft, rapidSelect, startRapid, rapidAnswer, rapidThemes, setSettings,
  resetRound, rapidNextTeam,
} from '../src/engine.js';

const T0 = 1_000_000;
const withTeams = (n = 4) => {
  let s = initialState();
  for (let i = 0; i < n; i++) s = addTeam(s);
  return s;
};

test('first question starts with A, the next with B, whoever answered before', () => {
  let s = selectRound(withTeams(), 'passive');
  s = startQuestion(s, T0);
  assert.equal(s.game.q.teamId, 'A');
  // A is wrong, B is wrong, C answers correctly
  s = markWrong(s, T0 + 1000);
  assert.equal(s.game.q.teamId, 'B');
  s = markWrong(s, T0 + 2000);
  s = markCorrect(s, T0 + 3000);
  assert.equal(s.game.q.result, 'correct');
  assert.equal(scores(s).C.passive, 5);
  s = startQuestion(s, T0 + 4000);
  assert.equal(s.game.q.teamId, 'B'); // rotation ignores who answered last
  s = markCorrect(s, T0 + 5000);
  s = startQuestion(s, T0 + 6000);
  assert.equal(s.game.q.teamId, 'C');
});

test('timeout passes to next team with a fresh 15 s timer; all teams time out -> Not Answered, no marks', () => {
  let s = selectRound(withTeams(3), 'passive');
  s = startQuestion(s, T0);
  assert.equal(msLeft(s.game.q.timer, T0), 15000);
  s = tick(s, T0 + 14000);
  assert.equal(s.game.q.teamId, 'A'); // not yet
  s = tick(s, T0 + 15000);
  assert.equal(s.game.q.teamId, 'B');
  assert.equal(msLeft(s.game.q.timer, T0 + 15000), 15000); // timer restarted
  s = tick(s, T0 + 30000);
  s = tick(s, T0 + 45000);
  assert.equal(s.game.q.phase, 'resolved');
  assert.equal(s.game.q.result, 'none');
  assert.equal(s.log.length, 0);
});

test('visual round uses the same engine and its own marks', () => {
  let s = selectRound(withTeams(2), 'visual');
  s = startQuestion(s, T0);
  s = markCorrect(s, T0 + 100);
  assert.equal(scores(s).A.visual, 10);
});

test('Not Answered button ends the question with no marks', () => {
  let s = selectRound(withTeams(2), 'passive');
  s = startQuestion(s, T0);
  s = markNone(s, T0 + 100);
  assert.equal(s.game.q.result, 'none');
  assert.equal(s.log.length, 0);
});

test('buzzer: wrong = -1 and lock-out, another team can still win; nobody buzzes -> none', () => {
  let s = selectRound(withTeams(3), 'buzzer');
  s = startQuestion(s, T0);
  s = markCorrect(s, T0 + 10); // nobody buzzed yet -> ignored
  assert.equal(s.game.q.phase, 'asking');
  s = buzz(s, T0 + 500, 'B');
  assert.equal(s.game.q.buzzTeamId, 'B');
  s = buzz(s, T0 + 600, 'C'); // too late, B already buzzed
  assert.equal(s.game.q.buzzTeamId, 'B');
  s = markWrong(s, T0 + 900);
  assert.equal(scores(s).B.buzzer, -1);
  s = buzz(s, T0 + 1000, 'B'); // locked out
  assert.equal(s.game.q.buzzTeamId, null);
  s = buzz(s, T0 + 1100, 'C');
  s = markCorrect(s, T0 + 1500);
  assert.equal(scores(s).C.buzzer, 10);
  assert.equal(scores(s).B.total, -1);

  s = startQuestion(s, T0 + 2000);
  s = tick(s, T0 + 2000 + 15000);
  assert.equal(s.game.q.result, 'none');
});

test('rapid: total 60 s, correct moves on at once, silence waits 15 s, no repeats across teams', () => {
  let s = selectRound(withTeams(2), 'rapid');
  assert.ok(rapidThemes(s).includes('Telugu'));
  s = rapidSelect(s, { teamId: 'A', theme: 'Maths' });
  s = startRapid(s, T0);
  assert.equal(s.game.rapid.phase, 'running');
  const first = s.game.rapid.qid;

  s = rapidAnswer(s, T0 + 3000, 'correct'); // answered quickly -> next question immediately
  assert.equal(scores(s).A.rapid, 5);
  assert.notEqual(s.game.rapid.qid, first);
  assert.equal(msLeft(s.game.rapid.qt, T0 + 3000), 15000);

  s = rapidAnswer(s, T0 + 5000, 'pass'); // "pass" -> next, no marks, no penalty
  s = rapidAnswer(s, T0 + 6000, 'wrong'); // wrong -> next, no negative marks
  assert.equal(scores(s).A.rapid, 5);

  const q = s.game.rapid.qid;
  s = tick(s, T0 + 6000 + 14999);
  assert.equal(s.game.rapid.qid, q);
  s = tick(s, T0 + 6000 + 15000); // 15 s of silence -> next question
  assert.notEqual(s.game.rapid.qid, q);

  s = tick(s, T0 + 60000); // the minute is over
  assert.equal(s.game.rapid.phase, 'done');
  assert.equal(s.game.rapid.correct, 1);
  assert.deepEqual(s.game.progress.rapid.played, ['A']);

  s = rapidNextTeam(s);
  assert.equal(s.game.rapid.teamId, 'B'); // suggests the team that has not played
  s = rapidSelect(s, { theme: 'Maths' });
  s = startRapid(s, T0 + 70000);
  assert.equal(s.game.rapid.qid, s.questions.rapid.filter((x) => x.theme === 'Maths')[s.game.progress.rapid.cursor.Maths - 1].id);
  assert.equal(s.game.progress.rapid.cursor.Maths > 5, true); // continued where team A stopped
});

test('edited marks apply to the next awards', () => {
  let s = selectRound(withTeams(2), 'passive');
  s = setSettings(s, { marks: { passive: 20 } });
  s = startQuestion(s, T0);
  s = markCorrect(s, T0 + 1);
  assert.equal(scores(s).A.passive, 20);
});

test('reset round removes only that round’s marks', () => {
  let s = selectRound(withTeams(2), 'passive');
  s = startQuestion(s, T0);
  s = markCorrect(s, T0 + 1);
  s = selectRound(s, 'visual');
  s = startQuestion(s, T0 + 2);
  s = markCorrect(s, T0 + 3);
  s = resetRound(s, 'passive');
  assert.equal(scores(s).A.passive, 0);
  assert.equal(scores(s).A.visual, 10);
});
