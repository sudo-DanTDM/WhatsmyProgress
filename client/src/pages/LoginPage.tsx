import { useState, type FormEvent } from 'react';
import {
  AlertCircle, ArrowLeft, ArrowUpRight, BookOpen, Building2, ExternalLink, Eye, EyeOff,
  Loader2, LockKeyhole, Shield, UserRound,
} from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { SchoolDayArtwork } from '../components/SchoolDayArtwork';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';

const demoAccounts = [
  { label: 'Platform admin', email: 'ultra@platform.com', Icon: Shield },
  { label: 'School admin', email: 'admin@greenvalley.edu', Icon: Building2 },
  { label: 'Teacher 6A', email: 'teacher6a@greenvalley.edu', Icon: BookOpen },
  { label: 'Teacher 6B', email: 'teacher6b@greenvalley.edu', Icon: BookOpen },
  { label: 'Parent', email: 'parent@example.com', Icon: UserRound },
];

export function LoginPage() {
  const { user, loading, authError, login } = useAuth();
  const { showToast } = useToast();
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSessionError, setShowSessionError] = useState(true);

  if (!loading && user) return <Navigate to={getDashboardRoute(user.role)} replace />;

  function fillDemo(email: string) {
    setCredentials({ email, password: 'Password123!' });
    setError(null);
    setShowSessionError(false);
    showToast('Demo credentials filled. Select Sign in to continue.', 'info');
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
      const message = getErrorMessage(err, 'Could not sign in.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const formError = error || (showSessionError ? authError : null);

  return (
    <div className="login-page">
      <header className="login-topbar">
        <Link to="/" className="login-brand" aria-label="EduCore home">
          <Brand subtitle="THE SCHOOL WORKSPACE" />
        </Link>
        <Link to="/external-attendance" className="login-utility">
          <ExternalLink size={16} aria-hidden="true" />
          <span>External attendance</span>
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </header>

      <main className="login-layout">
        <section className="login-story" aria-labelledby="login-story-title">
          <Link to="/" className="back-home"><ArrowLeft size={14} aria-hidden="true" /> Back to home</Link>
          <p className="story-eyebrow"><span /> YOUR SCHOOL, IN ONE PLACE</p>
          <h1 id="login-story-title">Good to have <em>you back.</em></h1>
          <p className="story-description">
            Pick up where your school day left off. Your classes, records and people are right here.
          </p>
          <SchoolDayArtwork />
        </section>

        <section className="auth-card" aria-labelledby="auth-title">
          <div className="auth-card-top">
            <span className="auth-icon"><LockKeyhole size={17} aria-hidden="true" /></span>
            <span className="auth-top-note">SECURE SCHOOL ACCESS</span>
          </div>
          <div className="auth-intro">
            <h2 id="auth-title">Sign in</h2>
            <p>Use your school account to continue.</p>
          </div>

          <form className="auth-form login-form" onSubmit={handleSubmit}>
            {formError && <p className="inline-error" role="alert"><AlertCircle size={17} />{formError}</p>}

            <div>
              <label className="field-label" htmlFor="auth-email">Email address</label>
              <input
                className="field"
                id="auth-email"
                type="email"
                required
                autoComplete="username"
                placeholder="you@school.edu"
                value={credentials.email}
                onChange={(event) => {
                  setCredentials({ ...credentials, email: event.target.value });
                  setError(null);
                  setShowSessionError(false);
                }}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="auth-password">Password</label>
              <div className="password-control">
                <input
                  className="field password-field"
                  id="auth-password"
                  type={visible ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={credentials.password}
                  onChange={(event) => {
                    setCredentials({ ...credentials, password: event.target.value });
                    setError(null);
                    setShowSessionError(false);
                  }}
                />
                <button
                  className="password-toggle"
                  type="button"
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button className="button button-primary auth-submit" type="submit" disabled={busy || loading}>
              {busy || loading
                ? <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                : <LockKeyhole size={17} aria-hidden="true" />}
              {busy ? 'Signing in…' : loading ? 'Checking session…' : 'Sign in'}
            </button>
          </form>

          <details className="demo-accounts">
            <summary>Explore demo accounts</summary>
            <div className="demo-heading"><p>Select an account to fill the sign-in form.</p></div>
            <div className="demo-options">
              {demoAccounts.map(({ label, email, Icon }) => (
                <button
                  key={email}
                  className="demo-button"
                  type="button"
                  disabled={busy}
                  aria-pressed={credentials.email === email && credentials.password === 'Password123!'}
                  onClick={() => fillDemo(email)}
                >
                  <Icon size={15} aria-hidden="true" />{label}
                </button>
              ))}
            </div>
          </details>
          <p className="auth-card-foot"><Shield size={14} aria-hidden="true" /> Your school data stays protected</p>
        </section>
      </main>
      <footer className="login-footer">© {new Date().getFullYear()} EduCore <span>MADE FOR THE SCHOOL DAY</span></footer>
    </div>
  );
}
