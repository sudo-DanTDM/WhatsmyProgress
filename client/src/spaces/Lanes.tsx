import { STATUS } from '../components/StatusBadge';
import type { ApplicationStatus, EnrolmentApplication } from '../types/contract';
import { longDate } from '../ui';
import { Solid, Stage, vars } from './Stage';

const lanes: ApplicationStatus[] = ['SUBMITTED', 'CORRECTION_REQUESTED', 'RESUBMITTED', 'APPROVED', 'REJECTED'];

/** Applications stand as sheets in the lane for their status. */
export function Lanes({ applications, onOpen }: { applications: EnrolmentApplication[]; onOpen: (app: EnrolmentApplication) => void }) {
  const shown = lanes.filter((status) => status !== 'REJECTED' || applications.some((a) => a.status === status));
  return (
    <Stage className="lanes" label="Applications by status">
      <div className="lanes-row" style={vars({ '--n': shown.length })}>
        {shown.map((status) => {
          const { label, tone, Icon } = STATUS[status];
          const items = applications.filter((a) => a.status === status);
          return (
            <section key={status} className={`lane lane-${tone}`} aria-label={`${label}, ${items.length}`}>
              <h3><Icon size={17} aria-hidden="true" />{label}<b>{items.length}</b></h3>
              <div className="lane-track">
                {items.map((app, i) => (
                  <button key={app.id} type="button" className="sheet solid" style={vars({ '--i': i })} onClick={() => onOpen(app)}>
                    <Solid />
                    <strong>{app.studentData.studentFirstName} {app.studentData.studentLastName}</strong>
                    <span>{app.studentData.gradeApplyingFor}</span>
                    <span>{longDate(app.updatedAt)}</span>
                    <span className="sr-only">Review application {app.referenceCode}</span>
                  </button>
                ))}
                {items.length === 0 && <p>None right now</p>}
              </div>
            </section>
          );
        })}
      </div>
    </Stage>
  );
}
