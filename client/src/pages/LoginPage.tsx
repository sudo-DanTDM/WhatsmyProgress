import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle, BookOpen, Building2, ExternalLink, Eye, EyeOff, GraduationCap, Loader2,
  LockKeyhole, Shield, UserRound,
} from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, publicApi } from '../services/api';
import type { PublicSchoolSummary } from '../types/contract';

const demoAccounts = [
  { label: 'Platform admin', email: 'ultra@platform.com', Icon: Shield },
  { label: 'School admin', email: 'admin@greenvalley.edu', Icon: Building2 },
  { label: 'Teacher 6A', email: 'teacher6a@greenvalley.edu', Icon: BookOpen },
  { label: 'Teacher 6B', email: 'teacher6b@greenvalley.edu', Icon: BookOpen },
  { label: 'Parent', email: 'parent@example.com', Icon: UserRound },
];

type AuthTab = 'signin' | 'signup';

export function LoginPage() {
  const { user, loading, authError, login, registerParent } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<AuthTab>('signin');
  const [signIn, setSignIn] = useState({ email: '', password: '' });
  const [parent, setParent] = useState({ name: '', email: '', password: '', schoolId: '' });
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSessionError, setShowSessionError] = useState(true);
  const [schools, setSchools] = useState<PublicSchoolSummary[]>([]);
  const [schoolsError, setSchoolsError] = useState<string | null>(null);
  const [loadingSchools, setLoadingSchools] = useState(true);
  const [schoolsAttempt, setSchoolsAttempt] = useState(0);

  useEffect(() => {
    if (tab !== 'signup') return;
    let active = true;
    setLoadingSchools(true);
    setSchoolsError(null);
    publicApi.getSchools()
      .then(({ schools: available }) => {
        if (active) {
          setSchools(available);
          setParent((previous) => available.some((school) => school.id === previous.schoolId)
            ? previous
            : { ...previous, schoolId: '' });
        }
      })
      .catch((err: unknown) => {
        if (active) setSchoolsError(getErrorMessage(err, 'Could not load the school directory.'));
      })
      .finally(() => {
        if (active) setLoadingSchools(false);
      });
    return () => { active = false; };
  }, [tab, schoolsAttempt]);

  if (!loading && user) return <Navigate to={getDashboardRoute(user.role)} replace />;

  const signingIn = tab === 'signin';
  const credentials = signingIn ? signIn : parent;
  const formError = error || (signingIn && showSessionError ? authError : null);

  function changeTab(next: AuthTab) {
    setTab(next);
    setVisible(false);
    setError(null);
    setShowSessionError(false);
  }

  function fillDemo(email: string) {
    changeTab('signin');
    setSignIn({ email, password: 'Password123!' });
    showToast('Demo credentials filled. Select Sign in to continue.', 'info');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setShowSessionError(false);
    setBusy(true);
    try {
      const profile = signingIn ? await login(signIn.email, signIn.password) : await registerParent(parent);
      showToast(signingIn ? `Welcome back, ${profile.name}.` : 'Your parent account is ready.', 'success');
    } catch (err) {
      const message = getErrorMessage(err, signingIn ? 'Could not sign in.' : 'Could not create your account.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gateway">
      <header className="gateway-top">
        <Link to="/" aria-label="EduCore home"><Brand subtitle="Unified School Portal" /></Link>
        <Link to="/external-attendance" className="button button-secondary gateway-external">
          <ExternalLink size={16} aria-hidden="true" /><span>External attendance</span>
        </Link>
      </header>

      <main className="gateway-main">
        <div className="campus-panel">
          <div className="campus-copy">
            <div className="campus-label"><span /> School operations</div>
            <h2>One place for<br />school records.</h2>
            <p>A shared workspace for school teams and families.</p>
          </div>
          <div className="campus-features">
            <span><GraduationCap size={17} aria-hidden="true" /> Enrolment</span>
            <span><BookOpen size={16} aria-hidden="true" /> Student records</span>
            <span><UserRound size={16} aria-hidden="true" /> Attendance</span>
          </div>
        </div>

        <section className="auth-content" aria-labelledby="auth-title">
          <div className="auth-intro">
            <h1 id="auth-title">{signingIn ? 'Welcome back' : 'Create a parent account'}</h1>
            <p>{signingIn ? 'Sign in to your school workspace.' : 'Choose your school to start an enrolment application.'}</p>
          </div>

          <div className="auth-tabs" role="group" aria-label="Account access">
            <button type="button" aria-pressed={signingIn} disabled={busy} onClick={() => changeTab('signin')}>Sign in</button>
            <button type="button" aria-pressed={!signingIn} disabled={busy} onClick={() => changeTab('signup')}>Parent registration</button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {formError && <p className="inline-error" role="alert"><AlertCircle size={17} />{formError}</p>}

            {!signingIn && (
              <div>
                <label className="field-label" htmlFor="parent-name">Full name</label>
                <input className="field" id="parent-name" required autoComplete="name" value={parent.name}
                  onChange={(event) => setParent({ ...parent, name: event.target.value })} />
              </div>
            )}

            <div>
              <label className="field-label" htmlFor="auth-email">Email address</label>
              <input className="field" id="auth-email" type="email" required autoComplete={signingIn ? 'username' : 'email'}
                placeholder="you@example.com" value={credentials.email}
                onChange={(event) => {
                  const email = event.target.value;
                  if (signingIn) setSignIn({ ...signIn, email });
                  else setParent({ ...parent, email });
                }} />
            </div>

            <div>
              <label className="field-label" htmlFor="auth-password">Password</label>
              <div className="relative">
                <input className="field password-field" id="auth-password" type={visible ? 'text' : 'password'} required
                  minLength={signingIn ? undefined : 6} autoComplete={signingIn ? 'current-password' : 'new-password'}
                  placeholder={signingIn ? 'Enter your password' : 'At least 6 characters'} value={credentials.password}
                  onChange={(event) => {
                    const password = event.target.value;
                    if (signingIn) setSignIn({ ...signIn, password });
                    else setParent({ ...parent, password });
                  }} />
                <button className="password-toggle" type="button" aria-label={visible ? 'Hide password' : 'Show password'}
                  onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {!signingIn && (
              <div>
                <label className="field-label" htmlFor="parent-school">Select school</label>
                <select className="field" id="parent-school" required disabled={loadingSchools || !!schoolsError || schools.length === 0}
                  value={parent.schoolId} onChange={(event) => setParent({ ...parent, schoolId: event.target.value })}>
                  <option value="">{loadingSchools ? 'Loading schools…' : schoolsError ? 'School list unavailable' : schools.length ? 'Choose your school' : 'No schools available'}</option>
                  {schools.map((school) => <option key={school.id} value={school.id}>{school.name} ({school.code})</option>)}
                </select>
                {schoolsError && (
                  <div className="school-error">
                    <p role="alert">{schoolsError}</p>
                    <button type="button" className="text-link" onClick={() => setSchoolsAttempt((attempt) => attempt + 1)}>Try again</button>
                  </div>
                )}
              </div>
            )}

            <button className="button button-primary auth-submit" type="submit"
              disabled={busy || loading || (!signingIn && (loadingSchools || !!schoolsError || !parent.schoolId))}>
              {busy || loading ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <LockKeyhole size={17} aria-hidden="true" />}
              {busy ? (signingIn ? 'Signing in…' : 'Creating account…') : loading ? 'Checking session…' : signingIn ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <section className="demo-accounts" aria-labelledby="demo-accounts-title">
            <div className="demo-heading">
              <h2 id="demo-accounts-title">Demo accounts</h2>
              <p>Select an account to fill the sign-in form.</p>
            </div>
            <div className="demo-options">
              {demoAccounts.map(({ label, email, Icon }) => (
                <button key={email} className="demo-button" type="button" disabled={busy}
                  aria-pressed={signingIn && signIn.email === email && signIn.password === 'Password123!'}
                  onClick={() => fillDemo(email)}>
                  <Icon size={15} aria-hidden="true" />{label}
                </button>
              ))}
            </div>
          </section>
        </section>
      </main>

      <footer className="gateway-footer">
        <span>© {new Date().getFullYear()} EduCore</span>
      </footer>
    </div>
  );
}
