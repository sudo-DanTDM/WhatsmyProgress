import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Save,
  Users,
  XCircle,
} from 'lucide-react';
import { PortalShell } from '../components/PortalShell';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, teacherApi } from '../services/api';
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

const ATTENDANCE_OPTIONS: Array<{
  status: AttendanceStatus;
  label: string;
  activeClass: string;
  Icon: typeof CheckCircle2;
}> = [
  {
    status: 'PRESENT',
    label: 'Present',
    activeClass: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    Icon: CheckCircle2,
  },
  {
    status: 'ABSENT',
    label: 'Absent',
    activeClass: 'border-red-300 bg-red-50 text-red-800',
    Icon: XCircle,
  },
  {
    status: 'LATE',
    label: 'Late',
    activeClass: 'border-amber-300 bg-amber-50 text-amber-900',
    Icon: Clock,
  },
];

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

  const presentCount = students.filter((s) => records[s.id] === 'PRESENT').length;
  const absentCount = students.filter((s) => records[s.id] === 'ABSENT').length;
  const lateCount = students.filter((s) => records[s.id] === 'LATE').length;

  return (
    <PortalShell>
      <main className="workspace-main">
        <header className="workspace-heading">
          <h1>Daily attendance</h1>
          <p>Choose a class and date to mark the register.</p>
        </header>

        <div className="panel mb-5 flex flex-wrap items-end gap-3 p-4">
          <div>
            <label htmlFor="teacher-class-select" className="field-label">
              Assigned Class
            </label>
            <select
              id="teacher-class-select"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              disabled={loadingClasses || saving || classes.length === 0}
              className="field min-w-[200px] bg-white"
            >
              {loadingClasses && <option value="">Loading classes...</option>}
              {!loadingClasses && classes.length === 0 && (
                <option value="">No assigned classes</option>
              )}
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} (Grade {cls.grade}-{cls.section})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="attendance-date" className="field-label">
              Register Date
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-accent" />
              <input
                id="attendance-date"
                type="date"
                value={selectedDate}
                disabled={saving}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="field bg-white pl-9"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadRegister(selectedClassId, selectedDate)}
            disabled={loadingRegister || saving || !selectedClassId || !selectedDate}
            className="button button-secondary py-2.5 px-4 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingRegister ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Register Section */}
        {loadingClasses ? (
          <div className="panel flex items-center justify-center gap-3 py-16 text-sm text-muted">
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
            <span>Loading assigned classes...</span>
          </div>
        ) : classes.length === 0 ? (
          <div className="panel px-6 py-16 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 font-sans text-base font-semibold text-ink">
              No classes assigned to your account
            </p>
            <p className="mt-1 text-xs text-muted">
              Ask your School Administrator to assign you to a class in the School Portal.
            </p>
          </div>
        ) : (
          <section className="panel overflow-hidden">
            {/* Register Toolbar & Live Summary */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="font-sans text-lg font-semibold text-ink">
                  {registerReady ? classInfo?.name : 'Class register'}
                </h2>
                {registerReady && <p className="text-sm text-muted">
                  {existingSheet
                    ? `Last saved ${new Date(existingSheet.updatedAt).toLocaleString()}`
                    : 'Students default to Present until you change their status.'}
                </p>}
              </div>

              {registerReady && <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full border border-accent/30 bg-accent-soft px-3 py-1 font-sans text-xs font-semibold text-accent">
                  Present: {presentCount}
                </span>
                <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 font-sans text-xs font-semibold text-red-700">
                  Absent: {absentCount}
                </span>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-sans text-xs font-semibold text-amber-800">
                  Late: {lateCount}
                </span>
                {students.length > 0 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={markAllPresent}
                    className="rounded-full border border-accent/35 bg-white px-3.5 py-1 font-sans text-xs font-semibold text-accent transition-colors hover:bg-accent-soft"
                  >
                    Mark All Present
                  </button>
                )}
              </div>}
            </div>

            {!selectedDate ? (
              <p className="px-6 py-16 text-center text-muted">Choose a date to load the register.</p>
            ) : loadingRegister || (!registerReady && !registerError) ? (
              <div className="flex items-center justify-center gap-3 py-16 text-sm text-muted" role="status">
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
                <span>Loading student roster...</span>
              </div>
            ) : registerError ? (
              <div className="p-6"><p className="inline-error" role="alert">{registerError}</p></div>
            ) : students.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <Users className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 font-sans text-sm font-semibold text-ink">
                  No enrolled students in this class yet
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
                    <thead
                      className="font-sans text-xs font-semibold uppercase tracking-wider table-head"
                    >
                      <tr>
                        <th className="px-6 py-3.5">Admission #</th>
                        <th className="px-6 py-3.5">Student Name</th>
                        <th className="px-6 py-3.5">Guardian Contact</th>
                        <th className="px-6 py-3.5 text-right">Daily Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {students.map((student) => {
                        const currentStatus = records[student.id] ?? 'PRESENT';
                        return (
                          <tr
                            key={student.id}
                            className="transition-colors hover:bg-accent-soft/25"
                          >
                            <td className="px-6 py-4 font-mono text-xs font-semibold text-accent">
                              {student.admissionNumber}
                            </td>
                            <td className="px-6 py-4">
                              <p className="font-sans font-semibold text-ink">
                                {student.firstName} {student.lastName}
                              </p>
                            </td>
                            <td className="px-6 py-4 text-xs text-muted">
                              {student.guardianName} &bull; {student.guardianPhone}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="inline-flex rounded-lg border border-line bg-canvas p-1" role="group"
                                aria-label={`Attendance for ${student.firstName} ${student.lastName}`}>
                                {ATTENDANCE_OPTIONS.map(
                                  ({ status, label, activeClass, Icon }) => {
                                    const active = currentStatus === status;
                                    return (
                                      <button
                                        key={status}
                                        type="button"
                                        aria-pressed={active}
                                        disabled={saving}
                                        onClick={() => setStudentStatus(student.id, status)}
                                        className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-2.5 py-1 text-sm font-semibold transition-colors ${
                                          active
                                            ? activeClass
                                            : 'border-transparent text-muted hover:text-ink'
                                        }`}
                                      >
                                        <Icon className="h-3.5 w-3.5" />
                                        <span>{label}</span>
                                      </button>
                                    );
                                  }
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-end border-t border-slate-100 bg-canvas/70 px-6 py-4">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveAttendance()}
                    className="button button-primary"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saving Attendance...</span>
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        <span>Save Daily Attendance</span>
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </PortalShell>
  );
}
