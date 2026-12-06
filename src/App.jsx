import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import Admin from './admin/Admin.jsx';
import Projector from './Projector.jsx';
import { getUserRole } from './cloud.js';
import { auth, firebaseConfigured } from './firebase.js';
import { loadState } from './store.js';

const routeFromHash = () => {
  const h = window.location.hash.replace(/^#\/?/, '');
  return h === 'admin' || h === 'guest' ? h : 'login';
};
const isAdmin = () => {
  try { return sessionStorage.getItem('zphs-quiz-admin') === '1'; } catch (e) { return false; }
};
const go = (r) => { window.location.hash = r === 'login' ? '#/' : '#/' + r; };

function Login({ onLogin, cloudMode = false, error = '' }) {
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const showError = error || err;

  const submit = async (e) => {
    e.preventDefault();
    if (cloudMode) {
      try { await onLogin(email.trim(), password); }
      catch (ex) { setErr('Could not sign in. Check your email/password or ask the quiz administrator to enable your account.'); }
      return;
    }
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
      <p className="muted">{cloudMode ? 'Teacher and quiz-master sign in' : 'Choose how you want to enter'}</p>
      <div className="login-cards">
        <form className="card" onSubmit={submit}>
          <h2>{cloudMode ? 'Teacher / Admin' : 'Admin'}</h2>
          <p className="muted">{cloudMode ? 'Sign in to manage the shared question bank or run the competition.' : 'Quiz master: set up teams, run the rounds, give marks.'}</p>
          {cloudMode ? <>
            <label className="field"><span>Email</span><input type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setErr(''); }} required /></label>
            <label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setErr(''); }} required /></label>
          </> : <input type="password" inputMode="numeric" placeholder="Enter PIN" value={pin} onChange={(e) => { setPin(e.target.value); setErr(''); }} autoFocus />}
          {showError && <div className="err">{showError}</div>}
          <button className="btn primary" type="submit">Sign in</button>
          {cloudMode && <p className="hint">Accounts are enabled by the quiz administrator. Ask them if you need access.</p>}
          {!cloudMode && <p className="hint">Default PIN is 1234. Change it in Admin → Settings.</p>}
        </form>
        <div className="card">
          <h2>Guest</h2>
          <p className="muted">View-only screen for the projector: question, timer and scoreboard. No controls.</p>
          <button className="btn" onClick={() => go('guest')}>Open Guest screen</button>
          <p className="hint">{cloudMode ? 'Guests can view the live competition without signing in.' : 'Tip: the Admin screen can open the Guest screen in its own window for the projector.'}</p>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState(routeFromHash());
  const [session, setSession] = useState({ ready: !firebaseConfigured, user: null, role: null, error: '' });
  useEffect(() => {
    const h = () => setRoute(routeFromHash());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) return undefined;
    return onAuthStateChanged(auth, async (user) => {
      if (!user) { setSession({ ready: true, user: null, role: null, error: '' }); return; }
      try {
        const role = await getUserRole(user.uid);
        if (!['admin', 'teacher'].includes(role)) {
          await signOut(auth);
          setSession({ ready: true, user: null, role: null, error: 'This account does not have quiz access yet. Ask the administrator to assign your role.' });
          return;
        }
        setSession({ ready: true, user, role, error: '' });
      } catch (error) {
        setSession({ ready: true, user: null, role: null, error: 'Could not verify your account role. Check your connection or ask the administrator.' });
      }
    });
  }, []);

  if (route === 'guest') return <Projector />;
  if (firebaseConfigured) {
    if (!session.ready) return <div className="login"><h1>Quiz Competition</h1><p className="muted">Connecting securely…</p></div>;
    if (!session.user || !session.role) return <Login cloudMode onLogin={(email, password) => signInWithEmailAndPassword(auth, email, password)} error={session.error} />;
    return <Admin role={session.role} user={session.user} onLogout={() => signOut(auth)} />;
  }
  if (route === 'admin') {
    if (!isAdmin()) return <Login />;
    return <Admin role="admin" onLogout={() => { try { sessionStorage.removeItem('zphs-quiz-admin'); } catch (e) { /* ignore */ } go('login'); }} />;
  }
  return <Login />;
}
