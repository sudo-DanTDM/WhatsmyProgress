import type { ChangeEvent } from 'react';
import type { StudentApplicationData } from '../types/contract';
import { Field } from './index';

/** The application form, shared by signed-in families and those applying without an account. */
export const EMPTY_FORM: StudentApplicationData = {
  studentFirstName: '', studentLastName: '', dob: '', gender: 'FEMALE', gradeApplyingFor: 'Grade 6',
  guardianName: '', guardianPhone: '', address: '', previousSchool: '', documentUrl: '',
};

export const APPLICATION_FIELDS: Array<{ key: keyof StudentApplicationData; label: string; type: 'text' | 'date' | 'gender' | 'textarea' | 'document' }> = [
  { key: 'studentFirstName', label: 'First name', type: 'text' },
  { key: 'studentLastName', label: 'Last name', type: 'text' },
  { key: 'dob', label: 'Date of birth', type: 'date' },
  { key: 'gender', label: 'Gender', type: 'gender' },
  { key: 'gradeApplyingFor', label: 'Grade applying for', type: 'text' },
  { key: 'guardianName', label: 'Guardian name', type: 'text' },
  { key: 'guardianPhone', label: 'Guardian phone', type: 'text' },
  { key: 'previousSchool', label: 'Previous school', type: 'text' },
  { key: 'address', label: 'Home address', type: 'textarea' },
  { key: 'documentUrl', label: 'Supporting document', type: 'document' },
];
export const fieldLabel = (field: string) => APPLICATION_FIELDS.find(({ key }) => key === field)?.label ?? field;

export const genderOptions = <><option value="FEMALE">Female</option><option value="MALE">Male</option><option value="OTHER">Other</option></>;
type Change = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
interface StepProps { data: StudentApplicationData; set: (key: keyof StudentApplicationData) => Change }

const today = () => new Date().toLocaleDateString('en-CA');

export function ChildStep({ data, set }: StepProps) {
  return (
    <div className="form-grid two">
      <Field label="First name" htmlFor="app-first"><input id="app-first" className="field" required maxLength={80} value={data.studentFirstName} onChange={set('studentFirstName')} /></Field>
      <Field label="Last name" htmlFor="app-last"><input id="app-last" className="field" required maxLength={80} value={data.studentLastName} onChange={set('studentLastName')} /></Field>
      <Field label="Date of birth" htmlFor="app-dob"><input id="app-dob" type="date" className="field" required min="1951-01-01" max={today()} value={data.dob} onChange={set('dob')} /></Field>
      <Field label="Gender" htmlFor="app-gender"><select id="app-gender" className="field" value={data.gender} onChange={set('gender')}>{genderOptions}</select></Field>
      <Field label="Grade applying for" htmlFor="app-grade"><input id="app-grade" className="field" required maxLength={40} value={data.gradeApplyingFor} onChange={set('gradeApplyingFor')} /></Field>
      <Field label="Previous school (optional)" htmlFor="app-prev-school"><input id="app-prev-school" className="field" maxLength={150} value={data.previousSchool} onChange={set('previousSchool')} /></Field>
    </div>
  );
}

export function GuardianStep({ data, set }: StepProps) {
  return (
    <div className="form-grid two">
      <Field label="Guardian name" htmlFor="app-guardian"><input id="app-guardian" className="field" required maxLength={120} autoComplete="name" value={data.guardianName} onChange={set('guardianName')} /></Field>
      <Field label="Guardian phone" htmlFor="app-phone"><input id="app-phone" type="tel" className="field" required minLength={5} maxLength={30} autoComplete="tel" value={data.guardianPhone} onChange={set('guardianPhone')} /></Field>
      <Field wide label="Home address" htmlFor="app-address"><textarea id="app-address" className="field" required rows={3} maxLength={300} autoComplete="street-address" value={data.address} onChange={set('address')} /></Field>
    </div>
  );
}

export function StepList({ steps, step }: { steps: string[]; step: number }) {
  return (
    <ol className="form-steps">{steps.map((label, i) => (
      <li key={label} className={i < step ? 'done' : undefined} aria-current={i === step ? 'step' : undefined}><b>{i + 1}</b>{label}</li>
    ))}</ol>
  );
}

/** One field of a correction. Documents are handled by the page itself. */
export function CorrectionField({ field, data, set }: StepProps & { field: (typeof APPLICATION_FIELDS)[number] }) {
  const { key, label, type } = field;
  const id = `fix-${key}`;
  const value = String(data[key] ?? '');
  return (
    <Field label={label} htmlFor={id}>
      {type === 'gender' ? <select id={id} className="field" value={value} onChange={set(key)}>{genderOptions}</select>
        : type === 'textarea' ? <textarea id={id} className="field" rows={3} required value={value} onChange={set(key)} />
        : <input id={id} type={type} className="field" required={key !== 'previousSchool'} value={value} onChange={set(key)} />}
    </Field>
  );
}
