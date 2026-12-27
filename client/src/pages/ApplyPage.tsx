import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { AlertCircle, Check, Copy, Loader2, Printer, Search, Send } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { StatusBadge } from '../components/StatusBadge';
import { applyApi, getErrorMessage, type GuestApplication, type GuestFormData } from '../services/api';
import { SchoolPath } from '../spaces/SchoolPath';
import type { StudentApplicationData } from '../types/contract';
import { Field, genderLabel, Loading, longDate } from '../ui';
import { APPLICATION_FIELDS, ChildStep, CorrectionField, EMPTY_FORM, GuardianStep, StepList } from '../ui/application';

const STEPS = ['School', 'Child', 'Guardian', 'Check'];
type Change = ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>;

function Frame({ title, intro, action, children }: { title: string; intro: ReactNode; action: ReactNode; children: ReactNode }) {
  return (
    <div className="apply">
      <header className="rollcall-top">
        <Link to="/" aria-label="EduCore home"><Brand /></Link>
        {action}
      </header>
      <main className="apply-main">
        <div className="page-head no-print"><div><h1>{title}</h1><p>{intro}</p></div></div>
        {children}
      </main>
    </div>
  );
}

const Problem = ({ children }: { children: ReactNode }) => <p className="notice notice-error" role="alert"><AlertCircle size={18} aria-hidden="true" />{children}</p>;

function Details({ data }: { data: GuestFormData }) {
  return (
    <dl className="pairs">
      {APPLICATION_FIELDS.filter(({ key }) => key !== 'documentUrl').map(({ key, label }) => (
        <div key={key}><dt>{label}</dt><dd>{key === 'gender' ? genderLabel[data.gender] : key === 'dob' ? longDate(data.dob) : data[key as keyof GuestFormData] || 'Not given'}</dd></div>
      ))}
    </dl>
  );
}

export function ApplyPage() {
  const [schools, setSchools] = useState<Array<{ id: string; name: string }> | null>(null);
  const [schoolsFailed, setSchoolsFailed] = useState(false);
  const [schoolId, setSchoolId] = useState('');
  const [data, setData] = useState<StudentApplicationData>(EMPTY_FORM);
  const [trap, setTrap] = useState('');
  const [step, setStep] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ code: string; application: GuestApplication } | null>(null);
  const [copied, setCopied] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  function loadSchools() {
    setSchoolsFailed(false);
    applyApi.getSchools().then(({ schools: list }) => {
      setSchools(list);
      if (list.length === 1) setSchoolId(list[0].id);
    }).catch(() => setSchoolsFailed(true));
  }
  useEffect(loadSchools, []);

  // Bring the new step into view, and tell screen readers about it.
  useEffect(() => {
    if (moved.current) { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }, [step, sent]);

  // The code is shown once, so check before the page is closed.
  useEffect(() => {
    if (!sent || copied) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [sent, copied]);

  const set = (key: keyof StudentApplicationData) => (event: Change) => setData((prev) => ({ ...prev, [key]: event.target.value }));
  const go = (next: number) => { moved.current = true; setError(null); setStep(next); };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (step < STEPS.length - 1) { go(step + 1); return; }
    // Filled only by automated form fillers.
    if (trap) return;
    setSending(true);
    setError(null);
    try {
      const { documentUrl: _document, previousSchool, ...rest } = data;
      const clean = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v.trim()])) as unknown as GuestFormData;
      const result = await applyApi.send(schoolId, { ...clean, ...(previousSchool?.trim() ? { previousSchool: previousSchool.trim() } : {}) });
      moved.current = true;
      setSent(result);
    } catch (err) {
      setError(getErrorMessage(err, 'Your application could not be sent. Please try again.'));
    } finally {
      setSending(false);
    }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(sent!.code); setCopied(true); } catch { setError('Copying is blocked in this browser. Please write the code down.'); }
  }

  const track = <Link to="/apply/track" className="button button-quiet">Track an application</Link>;

  if (sent) {
    return (
      <Frame title="Application sent" intro={`${sent.application.schoolName} has it and will review it.`} action={track}>
        <section className="panel panel-pad">
          <h2 ref={heading} tabIndex={-1}>Save your private code</h2>
          <p className="panel-intro">You need this code to follow {sent.application.studentData.studentFirstName}’s application and to fix anything the school asks about. It is shown only once, and nobody can look it up for you.</p>
          <div className="apply-code">
            <output aria-label="Your private code">{sent.code}</output>
            <div className="page-actions no-print">
              <button type="button" className="button button-primary" onClick={() => void copy()}>{copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}{copied ? 'Copied' : 'Copy code'}</button>
              <button type="button" className="button button-quiet" onClick={() => { window.print(); setCopied(true); }}><Printer size={18} aria-hidden="true" />Print</button>
            </div>
          </div>
          {error && <Problem>{error}</Problem>}
          <p>Reference for phone calls: <strong>{sent.application.referenceCode}</strong></p>
          <p className="sub" style={{ marginTop: '.6rem' }}>EduCore doesn’t send emails or texts, so check back here in a few days. Keep the code private: anyone who has it can see this application.</p>
          <div className="modal-actions no-print"><Link className="button button-quiet" to="/apply/track" state={{ code: sent.code }}>See its progress</Link></div>
        </section>
      </Frame>
    );
  }

  return (
    <Frame title="Apply for a place" intro="No account needed. It takes a few minutes." action={track}>
      {schoolsFailed ? (
        <div className="stack"><Problem>The list of schools could not be loaded.</Problem><div><button type="button" className="button button-quiet" onClick={loadSchools}>Try again</button></div></div>
      ) : !schools ? <Loading>Loading schools…</Loading>
        : schools.length === 0 ? <p className="notice notice-info">No schools are taking applications right now. Please check back later.</p>
        : (
          <form className="panel panel-pad" onSubmit={submit}>
            <StepList steps={STEPS} step={step} />
            <h2 ref={heading} tabIndex={-1} style={{ marginBottom: '1.1rem' }}>{['Which school?', 'About the child', 'Parent or guardian', 'Check your answers'][step]}</h2>
            {step === 0 && (
              <Field label="School" htmlFor="apply-school">
                <select id="apply-school" className="field" required value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
                  <option value="">Choose a school</option>
                  {schools.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </Field>
            )}
            {step === 1 && <ChildStep data={data} set={set} />}
            {step === 2 && <GuardianStep data={data} set={set} />}
            {step === 3 && (
              <>
                <p className="panel-intro">Applying to <strong>{schools.find((s) => s.id === schoolId)?.name}</strong></p>
                <Details data={data} />
                <p className="sub" style={{ marginTop: '1.2rem' }}>These details go to the school so it can decide on a place. If it needs a birth certificate or transcript, it will contact you.</p>
              </>
            )}
            <div className="trap" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label></div>
            {error && <div style={{ marginTop: '1.2rem' }}><Problem>{error}</Problem></div>}
            <div className="modal-actions">
              {step > 0 && <button type="button" className="button button-quiet" disabled={sending} onClick={() => go(step - 1)}>Back</button>}
              <button type="submit" className="button button-primary" disabled={sending}>
                {sending ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : step === 3 && <Send size={18} aria-hidden="true" />}
                {step < 3 ? 'Continue' : sending ? 'Sending…' : 'Send application'}
              </button>
            </div>
          </form>
        )}
    </Frame>
  );
}

export function TrackPage() {
  const navigate = useNavigate();
  const given = (useLocation().state as { code?: string } | null)?.code ?? '';
  const [code, setCode] = useState(given);
  const [application, setApplication] = useState<GuestApplication | null>(null);
  const [fix, setFix] = useState<StudentApplicationData>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function open(value: string) {
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      const { application: found } = await applyApi.find(value);
      setApplication(found);
      setFix({ ...EMPTY_FORM, ...found.studentData });
    } catch (err) {
      setApplication(null);
      setError(getErrorMessage(err, 'The application could not be opened.'));
    } finally {
      setBusy(false);
    }
  }

  // Arriving from the confirmation page: open it, then drop the code from the browser's history.
  useEffect(() => {
    if (!given) return;
    void open(given);
    navigate('.', { replace: true, state: null });
    // Runs once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flagged = application ? APPLICATION_FIELDS.filter(({ key }) => key !== 'documentUrl' && application.flaggedFields.includes(key)) : [];
  const set = (key: keyof StudentApplicationData) => (event: Change) => setFix((prev) => ({ ...prev, [key]: event.target.value }));

  async function sendFix(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const changes = Object.fromEntries(flagged.map(({ key }) => [key, String(fix[key] ?? '').trim()])) as Partial<GuestFormData>;
      const { application: updated } = await applyApi.correct(code, changes);
      setApplication(updated);
      setDone(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Your correction could not be sent. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  const news = application && ({
    SUBMITTED: 'The school has the application and will review it.',
    RESUBMITTED: 'The school has your correction and will review it.',
    CORRECTION_REQUESTED: 'The school needs you to fix something before it can decide.',
    APPROVED: `${application.studentData.studentFirstName} has a place. The school will be in touch about starting.`,
    REJECTED: 'The school could not offer a place this time. Contact the school if you have questions.',
  } as const)[application.status];

  return (
    <Frame title="Track an application" intro="Enter the private code you were given when you applied." action={<Link to="/apply" className="button button-quiet">Apply for a place</Link>}>
      <div className="stack">
        <form className="panel panel-pad" onSubmit={(event) => { event.preventDefault(); void open(code); }}>
          <div className="bar" style={{ margin: 0 }}>
            <div className="grow">
              <Field label="Private code" htmlFor="track-code">
                <input id="track-code" className="field" required maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value)} />
              </Field>
            </div>
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy && !application ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}Open application
            </button>
          </div>
          {error && !application && <div style={{ marginTop: '1rem' }}><Problem>{error}</Problem></div>}
        </form>

        {application && (
          <article className="panel panel-pad stack" aria-live="polite">
            <div>
              <h2 style={{ fontSize: '1.6rem' }}>{application.studentData.studentFirstName} {application.studentData.studentLastName}</h2>
              <div className="app-meta"><StatusBadge status={application.status} /><span className="sub">{application.referenceCode}, {application.schoolName}. Updated {longDate(application.updatedAt)}.</span></div>
              <p style={{ marginTop: '.8rem' }}>{news}</p>
            </div>
            <SchoolPath status={application.status} name={application.studentData.studentFirstName} />
            {done && <p className="notice notice-info" role="status"><Check size={18} aria-hidden="true" />Correction sent.</p>}
            {application.status === 'CORRECTION_REQUESTED' && (
              <form className="note form-grid" onSubmit={sendFix}>
                <div><strong>From the school</strong><p>{application.adminNotes || 'Please check and update the details below.'}</p></div>
                {flagged.map((field) => <CorrectionField key={field.key} field={field} data={fix} set={set} />)}
                {error && <Problem>{error}</Problem>}
                {flagged.length > 0 && <div><button type="submit" className="button button-primary" style={{ margin: 0 }} disabled={busy}>{busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}{busy ? 'Sending…' : 'Send correction'}</button></div>}
              </form>
            )}
            <details><summary className="text-link">See the details you sent</summary><div style={{ marginTop: '1rem' }}><Details data={application.studentData} /></div></details>
          </article>
        )}
      </div>
    </Frame>
  );
}
