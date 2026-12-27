import { Check, ClipboardList, DoorOpen, FileSearch, PencilLine } from 'lucide-react';
import type { ApplicationStatus } from '../types/contract';
import { Solid, Stage, vars } from './Stage';

const stops = [
  { label: 'Sent', Icon: ClipboardList },
  { label: 'In review', Icon: FileSearch },
  { label: 'Decision', Icon: Check },
  { label: 'In class', Icon: DoorOpen },
];
const place: Record<ApplicationStatus, number> = { SUBMITTED: 1, CORRECTION_REQUESTED: 1, RESUBMITTED: 1, APPROVED: 3, REJECTED: 2 };

/** The walk from the gate to the classroom, stopped where the application is now. */
export function SchoolPath({ status, name }: { status: ApplicationStatus; name: string }) {
  const here = place[status];
  const waiting = status === 'CORRECTION_REQUESTED';
  return (
    <Stage className="path" label={`Application progress: ${waiting ? 'correction needed from you' : stops[here].label}`}>
      <ol className="path-row">
        {stops.map(({ label, Icon }, i) => (
          <li key={label} className={`${i < here ? 'is-done' : i === here ? 'is-here' : ''} ${waiting && i === here ? 'is-waiting' : ''}`}
            style={vars({ '--i': i })} aria-current={i === here ? 'step' : undefined}>
            <span className="path-block solid"><Solid />{waiting && i === here ? <PencilLine size={20} aria-hidden="true" /> : <Icon size={20} aria-hidden="true" />}
              {i === here && <span className="path-child" aria-hidden="true"><b>{name[0]}</b></span>}
            </span>
            <span className="path-label">{waiting && i === here ? 'Needs you' : label}</span>
          </li>
        ))}
      </ol>
    </Stage>
  );
}
