import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Loader2, X } from 'lucide-react';
import { useMotion } from '../components/MotionToggle';
import type { Room } from '../scene/room';
import type { AttendanceStatus, StudentRecord } from '../types/contract';

const next: Record<AttendanceStatus, AttendanceStatus> = { PRESENT: 'ABSENT', ABSENT: 'LATE', LATE: 'PRESENT' };
const words: Record<AttendanceStatus, string> = { PRESENT: 'present', ABSENT: 'absent', LATE: 'late' };
const icons = { PRESENT: Check, ABSENT: X, LATE: Clock };

/**
 * A live 3D classroom with one desk per student. Select a student or their name to
 * change the mark; an empty chair is an absent student. The names are real buttons,
 * so the room works with a keyboard and a screen reader.
 */
export function Classroom({ students, records, disabled, onMark, onUnavailable, title }: {
  students: StudentRecord[]; records: Record<string, AttendanceStatus>; disabled: boolean; title: string;
  onMark: (id: string, status: AttendanceStatus) => void;
  /** Called when this browser cannot draw the room. */
  onUnavailable: () => void;
}) {
  const { reduced } = useMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<Array<HTMLButtonElement | null>>([]);
  const room = useRef<Room | null>(null);
  const [ready, setReady] = useState(false);
  const mark = (i: number) => { const s = students[i]; if (s && !disabled) onMark(s.id, next[records[s.id] ?? 'PRESENT']); };
  const live = useRef({ mark, onUnavailable });
  live.current = { mark, onUnavailable };
  const count = students.length;

  useEffect(() => {
    let cancelled = false;
    void import('../scene/room').then(({ createRoom }) => {
      if (cancelled || !canvas.current) return;
      room.current = createRoom({
        canvas: canvas.current, reduced, count, title,
        onSeat: (i) => live.current.mark(i),
        onPlace: (points) => points.forEach(({ x, y }, i) => {
          const el = labels.current[i];
          if (el) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        }),
      });
      setReady(true);
    }).catch(() => { if (!cancelled) live.current.onUnavailable(); });
    return () => { cancelled = true; room.current?.dispose(); room.current = null; setReady(false); };
  }, [reduced, count, title]);

  useEffect(() => { room.current?.setMarks(students.map((s) => records[s.id] ?? 'PRESENT')); }, [students, records, ready]);

  return (
    <div className={`classroom ${ready ? 'is-ready' : ''}`} role="group" aria-label="Classroom view">
      <canvas key={`${reduced}-${count}-${title}`} ref={canvas} aria-hidden="true" />
      {!ready && <p className="loading" role="status"><Loader2 size={24} className="animate-spin" aria-hidden="true" />Opening the classroom…</p>}
      <div hidden={!ready}>
        {students.map((student, i) => {
          const status = records[student.id] ?? 'PRESENT';
          const Icon = icons[status];
          return (
            <button key={student.id} ref={(el) => { labels.current[i] = el; }} type="button" disabled={disabled} className={`seat seat-${status.toLowerCase()}`}
              aria-label={`${student.firstName} ${student.lastName}, ${words[status]}`} title={`${student.firstName} ${student.lastName}`} onClick={() => mark(i)}>
              <Icon size={15} strokeWidth={3} aria-hidden="true" /><span>{student.firstName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
