import { useState } from 'react';
import { useAdminStore } from '../store.js';
import RunPanel from './RunPanel.jsx';
import TeamsPanel from './TeamsPanel.jsx';
import QuestionsPanel from './QuestionsPanel.jsx';
import SettingsPanel from './SettingsPanel.jsx';

const ADMIN_TABS = [
  ['run', 'Run the quiz'],
  ['teams', 'Teams'],
  ['questions', 'Questions'],
  ['settings', 'Settings'],
];

export default function Admin({ onLogout, role = 'admin', user = null }) {
  const isTeacher = role === 'teacher';
  const tabs = isTeacher ? [['questions', 'Question bank']] : ADMIN_TABS;
  const { state, act, undo, canUndo, replace, cloudStatus } = useAdminStore(role, user?.uid);
  const [tab, setTab] = useState(isTeacher ? 'questions' : (state.teams.length ? 'run' : 'teams'));
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('zphs-quiz-theme') === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; }
  });

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('zphs-quiz-theme', next); } catch (e) { /* ignore */ }
  };

  const openProjector = () => {
    const url = window.location.href.split('#')[0] + '#/guest';
    window.open(url, 'zphs-quiz-projector');
  };

  return (
    <div className={'admin' + (theme === 'dark' ? ' theme-dark' : '')}>
      <header className="admin-bar">
        <h1>{isTeacher ? 'Teacher · Question Bank' : 'Quiz Admin'}</h1>
        {user?.email && <span className="muted">{user.email}</span>}
        <div className="grow" />
        <button className="btn" onClick={toggleTheme} aria-label={'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode'}>☼ {theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
        {!isTeacher && <button className="btn" onClick={openProjector}>🖥 Open projector screen</button>}
        {!isTeacher && <button className="btn" onClick={undo} disabled={!canUndo} title="Ctrl+Z">↶ Undo</button>}
        <button className="btn ghost" onClick={onLogout}>Logout</button>
      </header>
      <nav className="tabs">
        {tabs.map(([k, label]) => (
          <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{label}</button>
        ))}
      </nav>
      <main className="admin-body">
        {cloudStatus === 'error' && <div className="note">Cloud sync is having trouble. Changes may not be saved yet. Check the internet connection and Firebase permissions.</div>}
        {cloudStatus === 'connecting' && <div className="note">Connecting to the shared quiz database…</div>}
        {tab === 'run' && <RunPanel state={state} act={act} undo={undo} goTeams={() => setTab('teams')} />}
        {tab === 'teams' && <TeamsPanel state={state} act={act} />}
        {tab === 'questions' && <QuestionsPanel state={state} act={act} uid={user?.uid || 'local'} role={role} />}
        {tab === 'settings' && <SettingsPanel state={state} act={act} replace={replace} />}
      </main>
    </div>
  );
}
