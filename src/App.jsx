import { useEffect, useState } from 'react';
import Admin from './admin/Admin.jsx';
import Projector from './Projector.jsx';
import { loadState } from './store.js';

const routeFromHash = () => {
  const h = window.location.hash.replace(/^#\/?/, '');
  return h === 'admin' || h === 'guest' ? h : 'login';
};
const isAdmin = () => {
  try { return sessionStorage.getItem('zphs-quiz-admin') === '1'; } catch (e) { return false; }
};
const go = (r) => { window.location.hash = r === 'login' ? '#/' : '#/' + r; };

function Login() {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  const loginAdmin = (e) => {
    e.preventDefault();
    if (pin === loadState().settings.adminPin) {
      try { sessionStorage.setItem('zphs-quiz-admin', '1'); } catch (er) { /* ignore */ }
      go('admin');
    } else {
      setErr('Wrong PIN. Try again.');
      setPin('');
    }
  };

  return (
    <div className="login">
      <h1>Quiz Competition</h1>
      <p className="muted">Choose how you want to enter</p>
      <div className="login-cards">
        <form className="card" onSubmit={loginAdmin}>
          <h2>Admin</h2>
          <p className="muted">Quiz master: set up teams, run the rounds, give marks.</p>
          <input
            type="password"
            inputMode="numeric"
            placeholder="Enter PIN"
            value={pin}
            onChange={(e) => { setPin(e.target.value); setErr(''); }}
            autoFocus
          />
          {err && <div className="err">{err}</div>}
          <button className="btn primary" type="submit">Enter as Admin</button>
          <p className="hint">Default PIN is 1234. Change it in Admin → Settings.</p>
        </form>
        <div className="card">
          <h2>Guest</h2>
          <p className="muted">View-only screen for the projector: question, timer and scoreboard. No controls.</p>
          <button className="btn" onClick={() => go('guest')}>Open Guest screen</button>
          <p className="hint">Tip: the Admin screen can open the Guest screen in its own window for the projector.</p>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState(routeFromHash());
  useEffect(() => {
    const h = () => setRoute(routeFromHash());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);

  if (route === 'guest') return <Projector />;
  if (route === 'admin') {
    if (!isAdmin()) return <Login />;
    return (
      <Admin
        onLogout={() => {
          try { sessionStorage.removeItem('zphs-quiz-admin'); } catch (e) { /* ignore */ }
          go('login');
        }}
      />
    );
  }
  return <Login />;
}
