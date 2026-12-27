import { useState, type FormEvent } from 'react';
import { AlertCircle, RefreshCw, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { useToast } from '../context/ToastContext';
import { externalApi, getErrorMessage } from '../services/api';
import { vars } from '../spaces/Stage';
import type { ExternalRosterResponse } from '../types/contract';
import { Empty, Field, Loading, showDemo } from '../ui';

const demoKey = showDemo ? 'sk_live_demo_greenvalley_2026' : '';
const demoClasses = showDemo ? ['class-6a', 'class-6b'] : [];

export function ExternalAppPage() {
  const { showToast } = useToast();
  const [apiKey, setApiKey] = useState('');
  const [classId, setClassId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ExternalRosterResponse | null>(null);

  async function refreshRoster(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!apiKey.trim() || !classId.trim()) {
      setError('Enter an API key and class ID.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const roster = await externalApi.getRoster(classId.trim(), apiKey.trim());
      setData(roster);
      showToast(`Roster refreshed for ${roster.className}.`, 'success');
    } catch (err) {
      const message = getErrorMessage(err, 'Could not refresh the roster.');
      setError(message);
      setData(null);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rollcall">
      <header className="rollcall-top">
        <Brand name="Rollcall" subtitle="External attendance simulator" />
        <Link to="/" className="button button-quiet">EduCore</Link>
      </header>

      <main className="rollcall-main">
        <div className="page-head"><div><h1>Class roster</h1><p>This is how another app reads a roster from EduCore, using a key issued by the school.</p></div></div>

        <div className="split split-side">
          <section className="panel panel-pad" aria-labelledby="connection-title">
            <h2 id="connection-title">Connection</h2>
            <form className="form-grid" style={{ marginTop: '1.2rem' }} onSubmit={refreshRoster}>
              <Field label="API key" htmlFor="roster-key">
                <input className="field" id="roster-key" type="password" required autoComplete="off" disabled={loading} value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
                {demoKey && <button className="text-link" type="button" style={{ marginTop: '.5rem' }} disabled={loading} onClick={() => setApiKey(demoKey)}>Use the demo key</button>}
              </Field>
              <Field label="Class ID" htmlFor="roster-class" hint="Shown in the school’s class list.">
                <input className="field" id="roster-class" required spellCheck={false} disabled={loading} value={classId} onChange={(event) => setClassId(event.target.value)} />
                {demoClasses.length > 0 && <div className="page-actions" style={{ marginTop: '.6rem' }}>{demoClasses.map((id) => (
                  <button key={id} className="button button-quiet button-small" type="button" aria-pressed={classId === id} disabled={loading} onClick={() => setClassId(id)}>{id}</button>
                ))}</div>}
              </Field>
              {error && <p className="notice notice-error" role="alert"><AlertCircle size={18} aria-hidden="true" />{error}</p>}
              <button className="button button-primary" type="submit" disabled={loading}>
                <RefreshCw size={18} className={loading ? 'animate-spin' : undefined} aria-hidden="true" />{loading ? 'Getting roster…' : 'Get roster'}
              </button>
            </form>
          </section>

          <section aria-labelledby="roster-title" aria-busy={loading}>
            {data && !loading && (
              <div className="list-row" style={{ marginBottom: '1rem' }}>
                <h2 id="roster-title" style={{ fontSize: '1.6rem' }}>{data.className}</h2>
                <span className="sub">{data.roster.length} {data.roster.length === 1 ? 'student' : 'students'}, synced {new Date(data.syncedAt).toLocaleString()}</span>
              </div>
            )}
            {loading ? <Loading>Getting the roster…</Loading>
              : data?.roster.length ? (
                <ul className="roster" key={data.syncedAt}>{data.roster.map((student, i) => (
                  <li key={student.studentId} style={vars({ '--i': Math.min(i, 24) })}>
                    <span className="avatar" aria-hidden="true">{student.firstName[0]}{student.lastName[0]}</span>
                    <span><strong>{student.firstName} {student.lastName}</strong><br /><span className="sub">{student.admissionNumber}</span></span>
                  </li>
                ))}</ul>
              ) : data ? <Empty Icon={UsersRound} title="No students in this class">Get the roster again after students are placed in it.</Empty>
              : <Empty Icon={UsersRound} title="No roster yet">Enter the key and class ID to get one.</Empty>}
          </section>
        </div>
      </main>
    </div>
  );
}
