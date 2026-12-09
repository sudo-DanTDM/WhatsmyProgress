import { BookOpen, Check, GraduationCap, UserRound } from 'lucide-react';

export function SchoolDayArtwork() {
  return (
    <div className="story-artboard" aria-hidden="true">
      <div className="art-grid" />
      <div className="art-sun" />
      <div className="art-orbit art-orbit-one" />
      <div className="art-orbit art-orbit-two" />
      <div className="art-sculpture">
        <span className="sculpture-top" />
        <span className="sculpture-face" />
        <span className="sculpture-side" />
      </div>
      <div className="art-note art-note-attendance">
        <span className="art-note-label">SAMPLE ATTENDANCE</span>
        <strong>92.8<span>%</span></strong>
        <span className="art-note-caption"><i /> Looking good today</span>
        <div className="art-bars"><i /><i /><i /><i /><i /><i /><i /></div>
      </div>
      <div className="art-note art-note-schedule">
        <span className="schedule-icon"><GraduationCap size={17} /></span>
        <span><strong>School day</strong><small>Everything in sync</small></span>
        <Check size={16} className="schedule-check" />
      </div>
      <span className="art-stamp">EDU<br />CORE</span>
      <div className="artboard-features">
        <span><BookOpen size={15} /> Student records</span>
        <span><UserRound size={15} /> Family updates</span>
      </div>
    </div>
  );
}
