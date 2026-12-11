import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ErrorBox, Field } from '../components/ui.jsx';

export default function Login() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [needsSetup, setNeedsSetup] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/auth/setup-status')
      .then((d) => setNeedsSetup(d.needsSetup))
      .catch(() => {
        setNeedsSetup(false);
        setError('Cannot reach the server. Is the API running?');
      });
  }, []);

  if (user) return <Navigate to="/" replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (needsSetup) await register(form.name, form.email, form.password);
      else await login(form.email, form.password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="center-screen">
      <form className="card login" onSubmit={submit}>
        <div className="brand dark">
          <span className="brand-mark">◆</span> Store Assistant
        </div>
        <h1>{needsSetup ? 'Create your admin account' : 'Log in'}</h1>
        <p className="muted">
          {needsSetup
            ? 'This is the first run. The account you create here becomes the store admin.'
            : 'Manage products, stock and AI suggestions for your store.'}
        </p>
        <ErrorBox error={error} />
        {needsSetup && (
          <Field label="Your name">
            <input value={form.name} onChange={set('name')} required autoFocus />
          </Field>
        )}
        <Field label="Email">
          <input type="email" value={form.email} onChange={set('email')} required autoFocus={!needsSetup} autoComplete="username" />
        </Field>
        <Field label="Password" hint={needsSetup ? 'at least 8 characters' : undefined}>
          <input
            type="password"
            value={form.password}
            onChange={set('password')}
            required
            minLength={needsSetup ? 8 : undefined}
            autoComplete={needsSetup ? 'new-password' : 'current-password'}
          />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy || needsSetup === null}>
          {busy ? 'Please wait…' : needsSetup ? 'Create account' : 'Log in'}
        </button>
      </form>
    </div>
  );
}
