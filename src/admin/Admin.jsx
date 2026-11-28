import { useState } from 'react';
import { useAdminStore } from '../store.js';
import RunPanel from './RunPanel.jsx';
import TeamsPanel from './TeamsPanel.jsx';
import QuestionsPanel from './QuestionsPanel.jsx';
import SettingsPanel from './SettingsPanel.jsx';

const TABS = [
  ['run', 'Run the quiz'],
  ['teams', 'Teams'],
  ['questions', 'Questions'],
  ['settings', 'Settings'],
];

export default function Admin({ onLogout }) {
  const { state, act, undo, canUndo, replace } = useAdminStore();
  const [tab, setTab] = useState(state.teams.length ? 'run' : 'teams');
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
        <h1>Quiz Admin</h1>
        <div className="grow" />
        <button className="btn" onClick={toggleTheme} aria-label={'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode'}>☼ {theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
        <button className="btn" onClick={openProjector}>🖥 Open projector screen</button>
        <button className="btn" onClick={undo} disabled={!canUndo} title="Ctrl+Z">↶ Undo</button>
        <button className="btn ghost" onClick={onLogout}>Logout</button>
      </header>
      <nav className="tabs">
        {TABS.map(([k, label]) => (
          <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{label}</button>
        ))}
      </nav>
      <main className="admin-body">
        {tab === 'run' && <RunPanel state={state} act={act} undo={undo} goTeams={() => setTab('teams')} />}
        {tab === 'teams' && <TeamsPanel state={state} act={act} />}
        {tab === 'questions' && <QuestionsPanel state={state} act={act} />}
        {tab === 'settings' && <SettingsPanel state={state} act={act} replace={replace} />}
      </main>
    </div>
  );
}
