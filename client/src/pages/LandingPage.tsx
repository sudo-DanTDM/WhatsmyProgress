import { useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  CalendarCheck2,
  Check,
  Clock3,
  GraduationCap,
  MessageCircle,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AmbientWaveCanvas } from '../components/AmbientWaveCanvas';
import { Brand } from '../components/Brand';
import { MotionToggle, type MotionPreference } from '../components/MotionToggle';

const workflows = [
  {
    number: '01',
    name: 'Admissions',
    description: 'Applications, reviews and next steps, all in one clear flow.',
    Icon: GraduationCap,
  },
  {
    number: '02',
    name: 'Attendance',
    description: 'A straightforward picture of every class and every day.',
    Icon: Check,
  },
  {
    number: '03',
    name: 'Student records',
    description: 'Important details organized around the people they support.',
    Icon: BookOpen,
  },
  {
    number: '04',
    name: 'Family updates',
    description: 'Keep school teams and families moving in the same direction.',
    Icon: UsersRound,
  },
];

const dashboardViews = {
  today: {
    label: 'THURSDAY · 07:25',
    score: '93',
    metric: 'ATTENDANCE',
    headline: 'Off to a good start.',
    details: [
      { text: '28 of 30 students in', Icon: Check },
      { text: '6 classes on today', Icon: CalendarCheck2 },
      { text: '2 family updates', Icon: MessageCircle },
    ],
    footer: 'One calmer school day, taking shape',
  },
  week: {
    label: 'THIS WEEK · WEEK 12',
    score: '05',
    metric: 'DAYS IN SYNC',
    headline: 'The week is in rhythm.',
    details: [
      { text: '5 weekdays in view', Icon: CalendarCheck2 },
      { text: '18 class moments', Icon: BookOpen },
      { text: '4 team check-ins', Icon: UsersRound },
    ],
    footer: 'A clearer view from Monday to Friday',
  },
  community: {
    label: 'SCHOOL COMMUNITY',
    score: '12',
    metric: 'NEW UPDATES',
    headline: 'Good things getting shared.',
    details: [
      { text: '8 family messages', Icon: MessageCircle },
      { text: '3 classroom moments', Icon: BookOpen },
      { text: '1 school notice', Icon: Sparkles },
    ],
    footer: 'Everyone in the loop, at the right time',
  },
};
const dashboardViewOrder: Array<keyof typeof dashboardViews> = ['today', 'week', 'community'];

export function LandingPage({ motion }: { motion: MotionPreference }) {
  const { reduced } = motion;
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [activeDashboardView, setActiveDashboardView] = useState<keyof typeof dashboardViews>('today');

  useEffect(() => {
    const revealElements = document.querySelectorAll<HTMLElement>('.landing-v3-reveal');
    let observer: IntersectionObserver | undefined;

    if ('IntersectionObserver' in window && !reduced) {
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer?.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });
      revealElements.forEach((element) => observer?.observe(element));
    } else {
      revealElements.forEach((element) => element.classList.add('is-visible'));
    }

    let animationFrame = 0;
    const updateScrollState = () => {
      animationFrame = 0;
      if (!reduced) {
        const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
        setScrollProgress(scrollableHeight > 0 ? Math.min(window.scrollY / scrollableHeight, 1) : 0);
      }
      setShowBackToTop(window.scrollY > 560);
    };
    const scheduleScrollUpdate = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(updateScrollState);
    };

    updateScrollState();
    window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
    window.addEventListener('resize', scheduleScrollUpdate);

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', scheduleScrollUpdate);
      window.removeEventListener('resize', scheduleScrollUpdate);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, [reduced]);

  const handleGlowMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * 100;
    const y = ((event.clientY - bounds.top) / bounds.height) * 100;
    event.currentTarget.style.setProperty('--glow-x', `${x}%`);
    event.currentTarget.style.setProperty('--glow-y', `${y}%`);
  };

  const resetGlow = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.setProperty('--glow-x', '50%');
    event.currentTarget.style.setProperty('--glow-y', '39%');
  };

  return (
    <div className="landing-page landing-v3">
      {!reduced && (
        <div className="landing-v3-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${scrollProgress})` }} />
        </div>
      )}

      <main className="landing-v3-main">
        <div
          className="landing-v3-stage"
          onPointerMove={reduced ? undefined : handleGlowMove}
          onPointerLeave={reduced ? undefined : resetGlow}
        >
          {!reduced && <AmbientWaveCanvas />}
          <header className="landing-v3-header">
            <Link to="/" className="landing-v3-brand" aria-label="EduCore home">
              <Brand subtitle="THE SCHOOL WORKSPACE" />
            </Link>
            <nav className="landing-v3-nav" aria-label="Main navigation">
              <a href="#platform">The workspace</a>
              <a href="#workflows">What it brings together</a>
            </nav>
            <div className="landing-v3-controls">
              <MotionToggle {...motion} />
              <Link to="/login" className="landing-v3-signin">
                Sign in <span><ArrowUpRight size={15} aria-hidden="true" /></span>
              </Link>
            </div>
          </header>

          <section className="landing-v3-hero" id="platform" aria-labelledby="landing-title">
            <div className="landing-v3-copy landing-v3-reveal">
              <p className="landing-v3-eyebrow"><span /> ONE CALM HOME FOR YOUR SCHOOL</p>
              <h1 id="landing-title">
                <span>Your school,</span>
                <em>in sync.</em>
              </h1>
              <p className="landing-v3-intro">
                Bring attendance, student records, admissions and family updates into one clear
                workspace—so the school day runs smoothly for everyone.
              </p>
              <div className="landing-v3-actions">
                <Link to="/login" className="landing-v3-primary">
                  Sign in to your school <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <a className="landing-v3-secondary" href="#workflows">
                  Explore the platform <ArrowDown size={15} aria-hidden="true" />
                </a>
              </div>
              <div className="landing-v3-made-for">
                <span className="landing-v3-avatar-stack" aria-hidden="true">
                  <i><GraduationCap size={13} /></i>
                  <i><BookOpen size={13} /></i>
                  <i><UsersRound size={13} /></i>
                </span>
                <span>Made for school teams, teachers & families</span>
              </div>
            </div>

            <div
              className="landing-v3-preview landing-v3-reveal"
              role="region"
              aria-label="Interactive sample school dashboard"
            >
              <div className="landing-v3-glow-orb" />
              <div className="landing-v3-orbit landing-v3-orbit-one" />
              <div className="landing-v3-orbit landing-v3-orbit-two" />

              <article className="landing-v3-float-card landing-v3-attendance-card">
                <p className="landing-v3-panel-label"><span /> TODAY, SO FAR</p>
                <h2>Attendance</h2>
                <div className="landing-v3-class-row">
                  <span className="landing-v3-class-avatar">6A</span>
                  <span><strong>Class 6A</strong><small>All checked in</small></span>
                  <b>14/14</b>
                </div>
                <div className="landing-v3-class-row">
                  <span className="landing-v3-class-avatar lavender">6B</span>
                  <span><strong>Class 6B</strong><small>One more on the way</small></span>
                  <b>14/16</b>
                </div>
                <div className="landing-v3-mini-progress"><i /></div>
                <p className="landing-v3-tiny-note">28 of 30 students checked in</p>
              </article>

              <article className="landing-v3-dashboard">
                <div className="landing-v3-dashboard-head">
                  <span className="landing-v3-dashboard-brand">
                    <span className="landing-v3-mini-mark"><i /><i /><i /><i /></span>
                    <span><small>EDUCORE / DAILY VIEW</small><strong>Your school, in sync</strong></span>
                  </span>
                  <span className="landing-v3-live"><i /> SAMPLE</span>
                </div>
                <div className="landing-v3-dashboard-tabs" role="group" aria-label="Preview dashboard by time period">
                  {dashboardViewOrder.map((view) => (
                    <button
                      type="button"
                      key={view}
                      aria-pressed={activeDashboardView === view}
                      onClick={() => setActiveDashboardView(view)}
                    >
                      {view === 'today' ? 'Today' : view === 'week' ? 'This week' : 'Community'}
                    </button>
                  ))}
                </div>
                <div className="landing-v3-dashboard-main">
                  <div className={`landing-v3-gauge is-${activeDashboardView}`}>
                    <div className="landing-v3-gauge-center">
                      <strong>{dashboardViews[activeDashboardView].score}<small>{activeDashboardView === 'today' ? '%' : ''}</small></strong>
                      <span>{dashboardViews[activeDashboardView].metric}</span>
                    </div>
                  </div>
                  <div className="landing-v3-dashboard-stats">
                    <p className="landing-v3-panel-label">{dashboardViews[activeDashboardView].label}</p>
                    <strong>{dashboardViews[activeDashboardView].headline}</strong>
                    {dashboardViews[activeDashboardView].details.map(({ text, Icon }) => (
                      <span key={text}><Icon size={13} aria-hidden="true" /> {text}</span>
                    ))}
                  </div>
                </div>
                <div className="landing-v3-dashboard-foot">
                  <span><Sparkles size={14} aria-hidden="true" /> {dashboardViews[activeDashboardView].footer}</span>
                  <span className="landing-v3-audio-wave"><i /><i /><i /><i /><i /><i /><i /></span>
                </div>
              </article>

              <article className="landing-v3-float-card landing-v3-next-card">
                <p className="landing-v3-panel-label"><span /> UP NEXT</p>
                <div className="landing-v3-next-line">
                  <span className="landing-v3-next-icon"><Clock3 size={16} aria-hidden="true" /></span>
                  <span><strong>Class 6B</strong><small>English · Room 204</small></span>
                </div>
                <div className="landing-v3-next-time">09:30 <ArrowUpRight size={14} aria-hidden="true" /></div>
              </article>
            </div>
            <a className="landing-v3-scroll-cue" href="#workflows">
              <span>SCROLL TO EXPLORE</span><ArrowDown size={14} aria-hidden="true" />
            </a>
            <span className="landing-v3-index" aria-hidden="true">EDUCORE / 01—04</span>
          </section>

          <section className="landing-v3-feature-rail" aria-label="School workspace highlights">
            <div className="landing-v3-feature-inner">
              <p className="landing-v3-rail-label">ONE SHARED SPACE</p>
              {workflows.map(({ number, name, Icon }) => (
                <div className="landing-v3-feature" key={number}>
                  <span><Icon size={16} aria-hidden="true" /></span>
                  <span><small>{number} / 04</small><strong>{name}</strong></span>
                </div>
              ))}
            </div>
          </section>
        </div>

          <section className="landing-v3-workflows" id="workflows" aria-labelledby="workflows-title">
            <div className="landing-v3-section-heading landing-v3-reveal">
              <p className="landing-v3-section-label"><span>01</span> EVERYTHING HAS ITS PLACE</p>
              <h2 id="workflows-title">More room for<br /><em>the good stuff.</em></h2>
              <p>Simple, connected tools for the moments that make a school day work—from the first application to the last bell.</p>
            </div>
            <div className="landing-v3-tool-grid">
              {workflows.map(({ number, name, description, Icon }) => (
                <article className="landing-v3-tool-card landing-v3-reveal" key={number}>
                  <div className="landing-v3-tool-top">
                    <span className="landing-v3-tool-icon"><Icon size={19} aria-hidden="true" /></span>
                    <span>{number}</span>
                  </div>
                  <h3>{name}</h3>
                  <p>{description}</p>
                  <span className="landing-v3-tool-arrow" aria-hidden="true"><ArrowUpRight size={17} /></span>
                </article>
              ))}
            </div>
          </section>

          <section className="landing-v3-cta landing-v3-reveal" aria-labelledby="landing-v3-cta-title">
            <div className="landing-v3-cta-orbit" aria-hidden="true"><span /><span /><span /></div>
            <div className="landing-v3-cta-copy">
              <p className="landing-v3-section-label"><span>02</span> A FRESH START FOR YOUR SCHOOL DAY</p>
              <h2 id="landing-v3-cta-title">Good things grow<br />when we grow together.</h2>
            </div>
            <Link to="/login" className="landing-v3-primary">
              Sign in to your school <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
      </main>

      <footer className="landing-v3-footer">
        <Link to="/" className="landing-v3-brand" aria-label="EduCore home"><Brand /></Link>
        <p>Made for the people behind every school day.</p>
        <Link to="/login">Sign in <ArrowRight size={14} aria-hidden="true" /></Link>
      </footer>

      {showBackToTop && (
        <button
          className="landing-v3-back-top"
          type="button"
          aria-label="Back to top"
          onClick={() => window.scrollTo({
            top: 0,
            behavior: reduced ? 'auto' : 'smooth',
          })}
        >
          <ArrowUp size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
