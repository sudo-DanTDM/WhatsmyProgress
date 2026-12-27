import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCampus } from '../scene/useCampus';
import { getErrorMessage } from '../services/api';
import { showDemo } from '../ui';

const demoAccounts = showDemo ? [
  { label: 'Platform admin', email: 'ultra@platform.com' },
  { label: 'School admin', email: 'admin@greenvalley.edu' },
  { label: 'Teacher 6A', email: 'teacher6a@greenvalley.edu' },
  { label: 'Teacher 6B', email: 'teacher6b@greenvalley.edu' },
  { label: 'Parent', email: 'parent@example.com' },
].map((account) => ({ ...account, password: 'Password123!' })) : [];

export function LoginPage() {
  const { user, loading, authError, login } = useAuth();
  const { showToast } = useToast();
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSessionError, setShowSessionError] = useState(true);
  const { canvas, canvasKey, campus, state } = useCampus('door');

  // The doors swing open while the account is checked, and close again if it fails.
  useEffect(() => { campus.current?.setDoor(busy); }, [busy, campus, state, canvasKey]);

  if (!loading && user) return <Navigate to={getDashboardRoute(user.role)} replace />;

  function change(next: Partial<typeof credentials>) {
    setCredentials({ ...credentials, ...next });
    setError(null);
    setShowSessionError(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setShowSessionError(false);
    setBusy(true);
    try {
      const profile = await login(credentials.email, credentials.password);
      showToast(`Welcome back, ${profile.name}.`, 'success');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not sign in.'));
    } finally {
      setBusy(false);
    }
  }

  const formError = error || (showSessionError ? authError : null);

  return (
    <div className="entrance" data-scene={state}>
      <canvas key={canvasKey} ref={canvas} className="day-canvas" aria-hidden="true" />
      <header className="day-top">
        <Link to="/" aria-label="EduCore home"><Brand /></Link>
        <Link to="/" className="button button-quiet"><ArrowLeft size={17} aria-hidden="true" />Home</Link>
      </header>

      <main className="entrance-main">
        <section className="entrance-door" aria-labelledby="auth-title">
          <h1 id="auth-title">Come on in</h1>
          <p>Sign in with your school account.</p>

          <form className="form-grid" onSubmit={handleSubmit}>
            {formError && <p className="notice notice-error" role="alert"><AlertCircle size={18} aria-hidden="true" />{formError}</p>}
            <div>
              <label className="field-label" htmlFor="auth-email">Email address</label>
              <input className="field" id="auth-email" type="email" required autoComplete="username" placeholder="you@school.edu"
                value={credentials.email} onChange={(event) => change({ email: event.target.value })} />
            </div>
            <div>
              <label className="field-label" htmlFor="auth-password">Password</label>
              <div className="password">
                <input className="field" id="auth-password" type={visible ? 'text' : 'password'} required autoComplete="current-password"
                  value={credentials.password} onChange={(event) => change({ password: event.target.value })} />
                <button className="icon-button" type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>
            <button className="button button-primary button-big" type="submit" disabled={busy || loading}>
              {(busy || loading) && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
              {busy ? 'Signing in…' : loading ? 'Checking session…' : 'Sign in'}
            </button>
          </form>

          <p className="entrance-apply">New to the school? <Link className="text-link" to="/apply">Apply without an account</Link></p>

          {demoAccounts.length > 0 && (
            <details className="demo">
              <summary>Use a demo account</summary>
              <div>
                {demoAccounts.map(({ label, email, password }) => (
                  <button key={email} type="button" className="button button-quiet button-small" disabled={busy}
                    aria-pressed={credentials.email === email} onClick={() => change({ email, password })}>{label}</button>
                ))}
              </div>
            </details>
          )}
        </section>
      </main>
    </div>
  );
}
