import { useState, type FormEvent } from 'react';
import { AlertCircle, ClipboardList, KeyRound, Loader2, RefreshCw, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { externalApi, getErrorMessage } from '../services/api';
import type { ExternalRosterResponse } from '../types/contract';

const demoKey = 'sk_live_demo_greenvalley_2026';
const demoClasses = ['class-6a', 'class-6b'];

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
    <div className="external-workspace">
      <header className="external-top">
        <div className="external-top-inner">
          <span className="brand">
            <span className="brand-mark"><ClipboardList size={21} aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="brand-name">Rollcall</span>
              <span className="brand-subtitle">External attendance simulator</span>
            </span>
          </span>
          <Link to="/" className="button button-secondary">EduCore portal</Link>
        </div>
      </header>

      <main className="workspace-main">
        <header className="workspace-heading">
          <h1>Class roster sync</h1>
          <p>Pull the latest student roster from EduCore using a school-issued API key.</p>
        </header>

        <div className="external-grid">
          <section className="panel external-card" aria-labelledby="connection-title">
            <div className="external-section-title">
              <span className="icon-tile"><KeyRound size={19} aria-hidden="true" /></span>
              <h2 id="connection-title">Connection settings</h2>
            </div>
            <form className="auth-form mt-5" onSubmit={refreshRoster}>
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <label className="field-label" htmlFor="roster-key">X-API-Key</label>
                  <button className="text-link" type="button" disabled={loading} onClick={() => setApiKey(demoKey)}>Use demo key</button>
                </div>
                <input className="field" id="roster-key" type="password" required autoComplete="off"
                  placeholder="Enter your API key" disabled={loading} value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
              </div>

              <div>
                <label className="field-label" htmlFor="roster-class">Class ID</label>
                <input className="field" id="roster-class" required spellCheck={false}
                  placeholder="e.g. class-6a" disabled={loading} value={classId} onChange={(event) => setClassId(event.target.value)} />
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {demoClasses.map((id) => (
                    <button key={id} className="demo-button font-mono" type="button" aria-pressed={classId === id}
                      disabled={loading} onClick={() => setClassId(id)}>{id}</button>
                  ))}
                </div>
              </div>

              {error && <p className="inline-error" role="alert"><AlertCircle size={17} />{error}</p>}

              <button className="button button-primary w-full" type="submit" disabled={loading}>
                <RefreshCw size={17} className={loading ? 'animate-spin' : undefined} aria-hidden="true" />
                {loading ? 'Refreshing roster…' : 'Refresh roster'}
              </button>
            </form>
          </section>

          <section className="panel roster-panel" aria-labelledby="roster-title" aria-busy={loading}>
            <div className="roster-heading">
              <div className="external-section-title">
                <span className="icon-tile"><UsersRound size={19} aria-hidden="true" /></span>
                <div>
                  <h2 id="roster-title">{data?.className ?? 'Student roster'}</h2>
                  {data && <p>{data.roster.length} {data.roster.length === 1 ? 'student' : 'students'}</p>}
                </div>
              </div>
              {data && <time dateTime={data.syncedAt}>Synced {new Date(data.syncedAt).toLocaleString()}</time>}
            </div>
            {loading ? (
              <div className="roster-empty" role="status"><Loader2 size={24} className="animate-spin" /><p>Fetching student roster…</p></div>
            ) : data?.roster.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead><tr><th scope="col">Student</th><th scope="col">Admission number</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.roster.map((student) => (
                      <tr key={student.studentId}>
                        <td className="font-semibold">{student.firstName} {student.lastName}</td>
                        <td className="font-mono font-medium text-muted">{student.admissionNumber}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="roster-empty">
                <UsersRound size={25} aria-hidden="true" />
                <h3>{data ? 'No students in this class' : 'No roster loaded'}</h3>
                <p>{data ? 'Refresh again after students are enrolled or transferred into this class.' : 'Enter your connection details to load a class roster.'}</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
