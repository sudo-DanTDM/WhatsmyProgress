import type { SchoolClass, StudentRecord } from '../types/contract';
import { Solid, Stage, vars } from './Stage';

/** Each floor is a grade and each room is a class. Opening a room shows its students. */
export function Building({ classes, students, onOpen }: { classes: SchoolClass[]; students: StudentRecord[] | null; onOpen: (classId: string) => void }) {
  const grades = [...new Set(classes.map((c) => c.grade))].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  return (
    <Stage className="building" label="School building, one floor per grade">
      <div className="building-body">
        <div className="building-roof solid" aria-hidden="true"><Solid /></div>
        {grades.map((grade, f) => (
          <div className="storey solid" key={grade} style={vars({ '--f': f })}>
            <Solid />
            <span className="storey-name">Grade {grade}</span>
            <div className="storey-rooms">
              {classes.filter((c) => c.grade === grade).sort((a, b) => a.section.localeCompare(b.section)).map((cls) => {
                const count = students?.filter((s) => s.currentClassId === cls.id).length;
                return (
                  <button key={cls.id} type="button" className="room-block solid" onClick={() => onOpen(cls.id)}>
                    <Solid />
                    <strong>{cls.name}</strong>
                    <span>{cls.teacherName || 'No teacher yet'}</span>
                    {count !== undefined && <span>{count} {count === 1 ? 'student' : 'students'}</span>}
                    <span className="people" aria-hidden="true">{Array.from({ length: Math.min(count ?? 0, 12) }, (_, i) => <i key={i} />)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="building-steps" aria-hidden="true"><i /><i /><i /></div>
      </div>
    </Stage>
  );
}
