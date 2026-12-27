import type { SchoolTenant } from '../types/contract';
import { Solid, Stage, vars } from './Stage';

/** One building per school: windows are lit while it is active. Selecting it opens its administrators. */
export function Skyline({ schools, onOpen }: { schools: SchoolTenant[]; onOpen: (school: SchoolTenant) => void }) {
  return (
    <Stage className="skyline" label="Schools on the platform">
      <div className="skyline-row">
        {schools.map((school, i) => (
          <button key={school.id} type="button" className={`tower tower-${school.status.toLowerCase()}`} style={vars({ '--i': i })} onClick={() => onOpen(school)}>
            <span className={`tower-body solid roof-${i % 3}`} aria-hidden="true">
              <Solid />
              <span className="tower-cap" />
              <span className="tower-windows">{Array.from({ length: 12 }, (_, w) => <i key={w} />)}</span>
              <span className="tower-door" />
            </span>
            <strong>{school.name}</strong>
            <span>{school.status === 'ACTIVE' ? 'Active' : 'Suspended'}</span>
          </button>
        ))}
      </div>
    </Stage>
  );
}
