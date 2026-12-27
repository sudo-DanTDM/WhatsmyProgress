import { useCallback, useEffect, useRef, useState } from 'react';
import { Armchair, BookOpen, Check, CircleAlert, ClipboardCheck, Clock, List, Loader2, Save, Users, X } from 'lucide-react';
import { PortalShell } from '../components/PortalShell';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, teacherApi } from '../services/api';
import { Classroom } from '../spaces/Classroom';
import { Empty, Field, Loading, longDate, PageHead, RefreshButton, ViewSwitch } from '../ui';
import type {
  AttendanceSheet,
  AttendanceStatus,
  SchoolClass,
  StudentRecord,
} from '../types/contract';

function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const MARKS: Array<{ status: AttendanceStatus; label: string; Icon: typeof Check }> = [
  { status: 'PRESENT', label: 'Present', Icon: Check },
  { status: 'LATE', label: 'Late', Icon: Clock },
  { status: 'ABSENT', label: 'Absent', Icon: X },
];
const SECTIONS = [{ id: 'register' as const, label: 'Daily register', short: 'Register', Icon: ClipboardCheck }];
/** Above this size the list is quicker to work through than the room. */
const ROOM_LIMIT = 42;

export function TeacherPortal() {
  const { showToast } = useToast();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(getTodayLocalDate);
  const [loadingClasses, setLoadingClasses] = useState(true);

  const [classInfo, setClassInfo] = useState<SchoolClass | null>(null);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [existingSheet, setExistingSheet] = useState<AttendanceSheet | null>(null);
  const [records, setRecords] = useState<Record<string, AttendanceStatus>>({});
  const [loadingRegister, setLoadingRegister] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadedRegister, setLoadedRegister] = useState<{ classId: string; date: string } | null>(null);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [view, setView] = useState<'room' | 'list'>(() => (window.innerWidth < 720 ? 'list' : 'room'));
  const latestRequest = useRef(0);
  const registerReady = loadedRegister?.classId === selectedClassId && loadedRegister.date === selectedDate;

  const loadClasses = useCallback(async () => {
    setLoadingClasses(true);
    try {
      const res = await teacherApi.getClasses();
      setClasses(res.classes);
      if (res.classes.length > 0) {
        setSelectedClassId((prev) =>
          prev && res.classes.some((c) => c.id === prev) ? prev : res.classes[0].id
        );
      }
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load assigned classes.'), 'error');
    } finally {
      setLoadingClasses(false);
    }
  }, [showToast]);

  const loadRegister = useCallback(
    async (classId: string, date: string) => {
      if (!classId || !date) return;
      const request = ++latestRequest.current;
      setLoadingRegister(true);
      setRegisterError(null);
      setLoadedRegister(null);
      try {
        const res = await teacherApi.getClassRegister(classId, date);
        if (request !== latestRequest.current) return;
        setClassInfo(res.classInfo);
        setStudents(res.students);
        setExistingSheet(res.attendance);

        const initialRecords: Record<string, AttendanceStatus> = {};
        for (const student of res.students) {
          initialRecords[student.id] = res.attendance?.records?.[student.id] ?? 'PRESENT';
        }
        setRecords(initialRecords);
        setLoadedRegister({ classId, date });
      } catch (err) {
        if (request === latestRequest.current) {
          setRegisterError(getErrorMessage(err, 'Could not load the attendance register.'));
        }
      } finally {
        if (request === latestRequest.current) setLoadingRegister(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    if (selectedClassId && selectedDate) {
      void loadRegister(selectedClassId, selectedDate);
    }
    return () => { latestRequest.current += 1; };
  }, [selectedClassId, selectedDate, loadRegister]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setRecords((prev) => ({ ...prev, [studentId]: status }));
  };

  const markAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    for (const s of students) {
      next[s.id] = 'PRESENT';
    }
    setRecords(next);
  };

  const handleSaveAttendance = async () => {
    if (!registerReady || loadingRegister || saving) return;
    setSaving(true);
    try {
      const res = await teacherApi.saveAttendance(selectedClassId, {
        date: selectedDate,
        records,
      });
      setExistingSheet(res.attendance);
      showToast(
        `Attendance saved for ${classInfo?.name ?? 'class'} on ${selectedDate}.`,
        'success'
      );
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to save attendance register.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const count = (status: AttendanceStatus) => students.filter((s) => records[s.id] === status).length;
  const saved = !!existingSheet && students.every((s) => existingSheet.records[s.id] === records[s.id]);
  const touched = registerReady && !saved
    && students.some((s) => records[s.id] !== (existingSheet?.records[s.id] ?? 'PRESENT'));
  const leaving = () => !touched || window.confirm('This register has changes that are not saved. Leave without saving?');
  const roomFits = students.length <= (window.innerWidth < 720 ? 12 : ROOM_LIMIT);

  return (
    <PortalShell sections={SECTIONS} active="register" onSelect={() => undefined}>
      <PageHead title="Daily register">
        {registerReady ? `${classInfo?.name}, ${longDate(selectedDate)}` : 'Choose a class and date to take the register.'}
      </PageHead>

      <div className="bar">
        <div className="grow">
          <Field label="Class" htmlFor="teacher-class-select">
            <select id="teacher-class-select" className="field" value={selectedClassId} disabled={loadingClasses || saving || classes.length === 0}
              onChange={(e) => { if (leaving()) setSelectedClassId(e.target.value); }}>
              {loadingClasses && <option value="">Loading classes…</option>}
              {!loadingClasses && classes.length === 0 && <option value="">No assigned classes</option>}
              {classes.map((cls) => <option key={cls.id} value={cls.id}>{cls.name} (Grade {cls.grade}-{cls.section})</option>)}
            </select>
          </Field>
        </div>
        <div>
          <Field label="Date" htmlFor="attendance-date">
            <input id="attendance-date" type="date" className="field" value={selectedDate} disabled={saving}
              onChange={(e) => { if (leaving()) setSelectedDate(e.target.value); }} />
          </Field>
        </div>
        <RefreshButton busy={loadingRegister} disabled={saving || !selectedClassId || !selectedDate}
          onClick={() => { if (leaving()) void loadRegister(selectedClassId, selectedDate); }} />
        {registerReady && students.length > 0 && (
          <div className="push page-actions">
            <button type="button" className="button button-quiet button-small" disabled={saving} onClick={markAllPresent}>Mark all present</button>
            {roomFits && <ViewSwitch label="Register view" value={view} onChange={setView}
              options={[{ value: 'room', label: 'Classroom', Icon: Armchair }, { value: 'list', label: 'List', Icon: List }]} />}
          </div>
        )}
      </div>

      {loadingClasses ? <Loading>Loading your classes…</Loading>
        : classes.length === 0 ? <Empty Icon={BookOpen} title="No classes assigned yet">Ask your school admin to assign you to a class.</Empty>
        : !selectedDate ? <Empty Icon={Clock} title="Choose a date">Pick a date above to open its register.</Empty>
        : registerError ? <p className="notice notice-error" role="alert"><CircleAlert size={18} aria-hidden="true" />{registerError}</p>
        : loadingRegister || !registerReady ? <Loading>Opening the register…</Loading>
        : students.length === 0 ? <Empty Icon={Users} title="No students in this class yet">Students appear here once the school places them in this class.</Empty>
        : (
          <>
            {view === 'room' && roomFits ? (
              <Classroom students={students} records={records} disabled={saving} onMark={setStudentStatus} onUnavailable={() => setView('list')} title={classInfo?.name ?? ''} />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th scope="col">Student</th><th scope="col">Admission number</th><th scope="col">Guardian</th><th scope="col" className="end">Attendance</th></tr></thead>
                  <tbody>
                    {students.map((student) => (
                      <tr key={student.id}>
                        <td><strong>{student.firstName} {student.lastName}</strong></td>
                        <td>{student.admissionNumber}</td>
                        <td>{student.guardianName}<br /><small>{student.guardianPhone}</small></td>
                        <td className="end">
                          <div className="marks" role="group" aria-label={`Attendance for ${student.firstName} ${student.lastName}`}>
                            {MARKS.map(({ status, label, Icon }) => (
                              <button key={status} type="button" disabled={saving} aria-pressed={records[student.id] === status}
                                className={`mark is-${status.toLowerCase()}`} onClick={() => setStudentStatus(student.id, status)}>
                                <Icon size={16} aria-hidden="true" />{label}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="savebar">
              <p className={saved ? 'saved' : 'unsaved'} role="status">
                {saved ? <Check size={19} aria-hidden="true" /> : <CircleAlert size={19} aria-hidden="true" />}
                {saved ? `Saved ${new Date(existingSheet.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}` : existingSheet ? 'Changes not saved yet' : 'Not saved yet'}
              </p>
              <div className="tally">
                <span className="status status-good"><Check size={15} aria-hidden="true" />{count('PRESENT')} present</span>
                <span className="status status-wait"><Clock size={15} aria-hidden="true" />{count('LATE')} late</span>
                <span className="status status-bad"><X size={15} aria-hidden="true" />{count('ABSENT')} absent</span>
              </div>
              <div>
                <button type="button" className="button button-primary" disabled={saving || saved} onClick={() => void handleSaveAttendance()}>
                  {saving ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Save size={18} aria-hidden="true" />}
                  {saving ? 'Saving…' : 'Save register'}
                </button>
              </div>
            </div>
          </>
        )}
    </PortalShell>
  );
}
