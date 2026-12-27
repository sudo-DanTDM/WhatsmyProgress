import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BookOpen, Building2, Check, Clock, GraduationCap, HeartHandshake, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { MotionToggle, useMotion } from '../components/MotionToggle';
import { useCampus } from '../scene/useCampus';

const BellRun = lazy(() => import('../game/BellRun'));

type Mark = 'PRESENT' | 'ABSENT' | 'LATE';
const nextMark: Record<Mark, Mark> = { PRESENT: 'ABSENT', ABSENT: 'LATE', LATE: 'PRESENT' };
const markLabel: Record<Mark, string> = { PRESENT: 'present', ABSENT: 'absent', LATE: 'late' };
const markIcon = { PRESENT: Check, ABSENT: X, LATE: Clock };
const pupils = ['Ana', 'Ben', 'Chloe', 'Dev', 'Ella', 'Finn', 'Grace', 'Hana', 'Ivo', 'Jada', 'Kai', 'Lena', 'Milo', 'Nia', 'Omar'];
const startMarks = pupils.map((_, i): Mark => (i === 6 ? 'LATE' : i === 11 ? 'ABSENT' : 'PRESENT'));

const chapters = [
  { id: 'arrival', side: 'left', name: 'Arrival' },
  { id: 'admissions', side: 'right', name: 'Admissions' },
  { id: 'classes', side: 'left', name: 'Classes' },
  { id: 'register', side: 'right', name: 'Register' },
  { id: 'connected', side: 'left', name: 'Connected' },
  { id: 'home', side: 'center', name: 'Way in' },
];

const roles = [
  { name: 'Families', text: 'Apply without an account, or sign in to see your child’s record.', Icon: HeartHandshake },
  { name: 'Teachers', text: 'Open today’s register for the classes you teach.', Icon: BookOpen },
  { name: 'School admins', text: 'Review applications, place students, manage classes and staff.', Icon: GraduationCap },
  { name: 'Platform admins', text: 'Register schools and look after their administrators.', Icon: Building2 },
];

/** Headline lines are separate so each can stretch without rewrapping. */
function Headline({ as: Tag = 'h2', lines }: { as?: 'h1' | 'h2'; lines: string[] }) {
  return <Tag>{lines.map((line, i) => <span key={line}>{line}{i < lines.length - 1 ? ' ' : ''}</span>)}</Tag>;
}

export function LandingPage() {
  const { reduced } = useMotion();
  const [marks, setMarks] = useState(startMarks);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const cycle = useCallback((i: number) => setMarks((all) => all.map((m, n) => (n === i ? nextMark[m] : m))), []);
  const { canvas, canvasKey, campus, state } = useCampus('day', cycle);
  const page = useRef<HTMLDivElement>(null);

  useEffect(() => { campus.current?.setMarks(marks); }, [marks, campus, state, canvasKey]);

  useEffect(() => { campus.current?.setPaused(playing); }, [playing, campus, state, canvasKey]);

  useEffect(() => {
    const root = page.current!;
    const sections = Array.from(root.querySelectorAll<HTMLElement>('.chapter'));
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const view = window.innerHeight;
      let index = 0;
      sections.forEach((section, i) => {
        if (section.offsetTop <= y + view * 0.45) index = i;
        // 0 as the chapter arrives, 1 once it is settled.
        const arrived = Math.min(1, Math.max(0, 1 - (section.offsetTop - y) / (view * 0.9)));
        section.style.setProperty('--arrive', arrived.toFixed(3));
      });
      let t = 0;
      sections.forEach((section, i) => {
        if (y >= section.offsetTop) t = i + Math.min(0.999, (y - section.offsetTop) / section.offsetHeight);
      });
      root.style.setProperty('--day', Math.min(1, t / 5).toFixed(4));
      setActive(index);
      campus.current?.setTime(t);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', schedule);
    };
  }, [campus, state, canvasKey]);

  function goTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }

  const count = (mark: Mark) => marks.filter((m) => m === mark).length;

  return (
    <div className="day" ref={page} data-scene={state} data-side={chapters[active].side}>
      <canvas key={canvasKey} ref={canvas} className="day-canvas" aria-hidden="true" />

      <header className="day-top">
        <Link to="/" aria-label="EduCore home" onClick={() => window.scrollTo(0, 0)}><Brand /></Link>
        <div>
          <MotionToggle />
          {/* The hidden game. It should pass for a stray blossom petal. */}
          <button type="button" className="stray-petal" aria-label="A stray petal" onClick={() => setPlaying(true)}><i aria-hidden="true" /></button>
          <Link to="/login" className="button button-quiet">Sign in</Link>
        </div>
      </header>
      {playing && <Suspense fallback={null}><BellRun onClose={() => setPlaying(false)} /></Suspense>}

      <main>
        <Chapter id="arrival" side="left">
          <Headline as="h1" lines={['The whole', 'school day,', 'in one place']} />
          <p>Admissions, classes, attendance and family records, together. Scroll to look inside.</p>
          <div className="chapter-actions">
            <Link to="/login" className="button button-primary button-big">Sign in</Link>
            <Link to="/apply" className="button button-quiet button-big">Apply for a place</Link>
            <button type="button" className="text-link" onClick={() => goTo('admissions')}>Look inside</button>
          </div>
        </Chapter>

        <Chapter id="admissions" side="right">
          <Headline lines={['Admissions,', 'start to finish']} />
          <p>Families apply online, with or without an account. If something needs fixing, staff flag that field and the family corrects just that.</p>
          <ol className="stages">
            <li>Application submitted</li>
            <li>Correction requested</li>
            <li>Corrected and resubmitted</li>
            <li>Approved and enrolled</li>
          </ol>
          <div className="chapter-actions">
            <Link to="/apply" className="button button-primary">Apply for a place</Link>
            <Link to="/apply/track" className="text-link">Track an application</Link>
          </div>
        </Chapter>

        <Chapter id="classes" side="left">
          <Headline lines={['Everyone', 'has a place']} />
          <p>Approving an application creates the student’s record and places them in a class. If they change class later, the record moves with them.</p>
        </Chapter>

        <Chapter id="register" side="right">
          <Headline lines={['Take the', 'register']} />
          <p>Try it. Select a desk in the classroom, or a name here, to change it.</p>
          <div className="mini-register">
            {pupils.map((name, i) => {
              const Icon = markIcon[marks[i]];
              return (
                <button key={name} type="button" className={`mini-desk is-${marks[i].toLowerCase()}`} aria-label={`${name}, ${markLabel[marks[i]]}`} onClick={() => cycle(i)}>
                  <Icon size={14} aria-hidden="true" /><span>{name}</span>
                </button>
              );
            })}
          </div>
          <p className="mini-total" aria-live="polite">{count('PRESENT')} present, {count('LATE')} late, {count('ABSENT')} absent <span>(example class)</span></p>
        </Chapter>

        <Chapter id="connected" side="left">
          <Headline lines={['One roster,', 'shared safely']} />
          <p>Give an attendance app its own read-only key and it receives the current class roster. Rollcall shows how that works.</p>
          <div className="chapter-actions"><Link to="/external-attendance" className="button button-quiet">Open Rollcall</Link></div>
        </Chapter>

        <Chapter id="home" side="center">
          <div className="ways-head">
            <Headline lines={['Your way in']} />
            <Link to="/login" className="button button-primary button-big">Sign in</Link>
          </div>
          <ul className="ways">
            {roles.map(({ name, text, Icon }) => (
              <li key={name}><Icon size={22} aria-hidden="true" /><strong>{name}</strong><span>{text}</span></li>
            ))}
          </ul>
        </Chapter>
      </main>

      <nav className="daybar" aria-label="Tour of the school">
        <span className="daybar-line" aria-hidden="true"><i /></span>
        {chapters.map(({ id, name }, i) => (
          <button key={id} type="button" aria-current={active === i ? 'step' : undefined} onClick={() => goTo(id)}>
            <span>{name}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function Chapter({ id, side, children }: { id: string; side: 'left' | 'right' | 'center'; children: ReactNode }) {
  return (
    <section className={`chapter chapter-${side}`} id={id}>
      <div className="chapter-stick"><div className="chapter-card">{children}</div></div>
    </section>
  );
}
