import { Dialog } from '../components/Dialog';
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  FileText,
  Key,
  Loader2,
  Plus,
  RefreshCw,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { IconTile, PortalShell } from '../components/PortalShell';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, schoolApi } from '../services/api';
import type {
  ApplicationStatus,
  EnrolmentApplication,
  SchoolClass,
  StudentApplicationData,
  StudentRecord,
  UserProfile,
} from '../types/contract';

type PortalTab = 'admissions' | 'students' | 'classes' | 'apikeys';

const APPLICATION_FIELD_LABELS: Array<{
  key: keyof StudentApplicationData;
  label: string;
}> = [
  { key: 'studentFirstName', label: 'Student First Name' },
  { key: 'studentLastName', label: 'Student Last Name' },
  { key: 'dob', label: 'Date of Birth' },
  { key: 'gender', label: 'Gender' },
  { key: 'gradeApplyingFor', label: 'Grade Applying For' },
  { key: 'guardianName', label: 'Guardian Name' },
  { key: 'guardianPhone', label: 'Guardian Phone' },
  { key: 'address', label: 'Home Address' },
  { key: 'previousSchool', label: 'Previous School' },
  { key: 'documentUrl', label: 'Supporting Document' },
];

const STATUS_FILTERS: Array<{ value: ApplicationStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'CORRECTION_REQUESTED', label: 'Correction Requested' },
  { value: 'RESUBMITTED', label: 'Resubmitted' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];

export function SchoolMgmtPortal() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<PortalTab>('admissions');

  // Shared Classes & Teachers data
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [teachers, setTeachers] = useState<UserProfile[]>([]);

  // Tab 1: Admissions
  const [applications, setApplications] = useState<EnrolmentApplication[]>([]);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [loadingApps, setLoadingApps] = useState(true);
  const [reviewApp, setReviewApp] = useState<EnrolmentApplication | null>(null);
  const [flaggedFields, setFlaggedFields] = useState<(keyof StudentApplicationData)[]>([]);
  const [adminNotes, setAdminNotes] = useState('');
  const [approveClassId, setApproveClassId] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Tab 2: Student directory
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [studentClassFilter, setStudentClassFilter] = useState('');
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [transferStudent, setTransferStudent] = useState<StudentRecord | null>(null);
  const [targetClassId, setTargetClassId] = useState('');
  const [submittingTransfer, setSubmittingTransfer] = useState(false);

  // Tab 3: Classes & Teachers
  const [loadingClassesTeachers, setLoadingClassesTeachers] = useState(false);
  const [className, setClassName] = useState('');
  const [classGrade, setClassGrade] = useState('');
  const [classSection, setClassSection] = useState('');
  const [classTeacherId, setClassTeacherId] = useState('');
  const [creatingClass, setCreatingClass] = useState(false);

  const [teacherName, setTeacherName] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [teacherClassIds, setTeacherClassIds] = useState<string[]>([]);
  const [creatingTeacher, setCreatingTeacher] = useState(false);

  // Tab 4: API keys
  const [appName, setAppName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [generatedKey, setGeneratedKey] = useState<{
    id: string;
    apiKey: string;
    appName: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadClassesAndTeachers = useCallback(async () => {
    setLoadingClassesTeachers(true);
    try {
      const [clsRes, tchRes] = await Promise.all([
        schoolApi.getClasses(),
        schoolApi.getTeachers(),
      ]);
      setClasses(clsRes.classes);
      setTeachers(tchRes.teachers);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load classes and teachers.'), 'error');
    } finally {
      setLoadingClassesTeachers(false);
    }
  }, [showToast]);

  const loadApplications = useCallback(
    async (status: ApplicationStatus | '') => {
      setLoadingApps(true);
      try {
        const res = await schoolApi.getApplications(status);
        setApplications(res.applications);
      } catch (err) {
        showToast(getErrorMessage(err, 'Failed to load enrolment applications.'), 'error');
      } finally {
        setLoadingApps(false);
      }
    },
    [showToast]
  );

  const loadStudents = useCallback(
    async (classId: string) => {
      setLoadingStudents(true);
      try {
        const res = await schoolApi.getStudents(classId || undefined);
        setStudents(res.students);
      } catch (err) {
        showToast(getErrorMessage(err, 'Failed to load student directory.'), 'error');
      } finally {
        setLoadingStudents(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    void loadClassesAndTeachers();
  }, [loadClassesAndTeachers]);

  useEffect(() => {
    void loadApplications(statusFilter);
  }, [loadApplications, statusFilter]);

  useEffect(() => {
    if (activeTab === 'students') {
      void loadStudents(studentClassFilter);
    }
  }, [activeTab, loadStudents, studentClassFilter]);

  // Review Modal handlers
  const openReviewModal = (app: EnrolmentApplication) => {
    setReviewApp(app);
    setFlaggedFields(app.flaggedFields ?? []);
    setAdminNotes(app.adminNotes ?? '');
    setApproveClassId(classes[0]?.id ?? '');
  };

  const toggleFlaggedField = (field: keyof StudentApplicationData) => {
    setFlaggedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const handleRequestCorrection = async () => {
    if (!reviewApp) return;
    if (flaggedFields.length === 0) {
      showToast('Select at least one field to flag for correction.', 'error');
      return;
    }
    if (!adminNotes.trim()) {
      showToast('Please enter admin notes explaining the requested correction.', 'error');
      return;
    }

    setSubmittingReview(true);
    try {
      await schoolApi.requestCorrection(reviewApp.id, {
        flaggedFields,
        adminNotes: adminNotes.trim(),
      });
      showToast(`Correction requested for ${reviewApp.referenceCode}.`, 'success');
      setReviewApp(null);
      await loadApplications(statusFilter);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to send correction request.'), 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleApproveApplication = async () => {
    if (!reviewApp) return;
    if (!approveClassId) {
      showToast('Please select a target class before approving.', 'error');
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await schoolApi.approveApplication(reviewApp.id, approveClassId);
      showToast(
        `Approved! ${res.student.firstName} ${res.student.lastName} enrolled (${res.student.admissionNumber}).`,
        'success'
      );
      setReviewApp(null);
      await Promise.all([
        loadApplications(statusFilter),
        loadStudents(studentClassFilter),
      ]);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to approve application.'), 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  // Transfer Modal handlers
  const openTransferModal = (student: StudentRecord) => {
    setTransferStudent(student);
    const otherClass = classes.find((c) => c.id !== student.currentClassId);
    setTargetClassId(otherClass?.id ?? classes[0]?.id ?? '');
  };

  const handleTransferStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferStudent || !targetClassId) return;

    setSubmittingTransfer(true);
    try {
      const res = await schoolApi.transferStudent(transferStudent.id, targetClassId);
      showToast(
        `${res.student.firstName} ${res.student.lastName} transferred to ${
          res.student.currentClassName ?? 'new class'
        }.`,
        'success'
      );
      setTransferStudent(null);
      await loadStudents(studentClassFilter);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to transfer student.'), 'error');
    } finally {
      setSubmittingTransfer(false);
    }
  };

  // Create Class & Create Teacher handlers
  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingClass(true);
    try {
      const res = await schoolApi.createClass({
        name: className.trim(),
        grade: classGrade.trim(),
        section: classSection.trim(),
        teacherId: classTeacherId || undefined,
      });
      setClasses((prev) => [...prev, res.class]);
      setClassName('');
      setClassGrade('');
      setClassSection('');
      setClassTeacherId('');
      showToast(`Class "${res.class.name}" created.`, 'success');
      await loadClassesAndTeachers();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to create class.'), 'error');
    } finally {
      setCreatingClass(false);
    }
  };

  const toggleTeacherClass = (id: string) => {
    setTeacherClassIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingTeacher(true);
    try {
      const res = await schoolApi.createTeacher({
        name: teacherName.trim(),
        email: teacherEmail.trim(),
        password: teacherPassword,
        assignedClassIds: teacherClassIds,
      });
      setTeachers((prev) => [...prev, res.teacher]);
      setTeacherName('');
      setTeacherEmail('');
      setTeacherPassword('');
      setTeacherClassIds([]);
      showToast(`Teacher "${res.teacher.name}" created.`, 'success');
      await loadClassesAndTeachers();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to create teacher account.'), 'error');
    } finally {
      setCreatingTeacher(false);
    }
  };

  // API Key handler
  const handleGenerateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    setCopiedKey(false);
    try {
      const res = await schoolApi.createApiKey(appName.trim());
      setGeneratedKey({ id: res.id, apiKey: res.apiKey, appName: appName.trim() });
      setAppName('');
      showToast('API key generated. Copy it now — it is displayed only once.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to generate API key.'), 'error');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleCopyKey = async () => {
    if (!generatedKey) return;
    try {
      await navigator.clipboard.writeText(generatedKey.apiKey);
      setCopiedKey(true);
      showToast('API key copied to clipboard.', 'info');
    } catch {
      showToast('Could not copy automatically. Please select and copy the key.', 'error');
    }
  };

  const tabs: Array<{ id: PortalTab; label: string; Icon: typeof ClipboardList }> = [
    { id: 'admissions', label: 'Admissions Queue', Icon: ClipboardList },
    { id: 'students', label: 'Student Directory & Transfers', Icon: Users },
    { id: 'classes', label: 'Classes & Teachers', Icon: BookOpen },
    { id: 'apikeys', label: 'External App API Keys', Icon: Key },
  ];

  return (
    <PortalShell>
      <main className="workspace-main school-workspace">
        <header className="workspace-heading">
          <h1>{user?.schoolName || 'School management'}</h1>
          <p>Review admissions, manage classes and staff, and connect external attendance apps.</p>
        </header>

        <label className="school-section-picker field-label">School management section
          <select className="field mt-2" value={activeTab} onChange={(event) => setActiveTab(event.target.value as PortalTab)}>
            {tabs.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <nav className="workspace-tabs" aria-label="School management">
          {tabs.map(({ id, label, Icon }) => (
            <button key={id} type="button" onClick={() => setActiveTab(id)} aria-pressed={activeTab === id}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>

        {/* TAB 1: Admissions Queue */}
        {activeTab === 'admissions' && (
          <section className="panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div className="flex flex-wrap items-center gap-2">
                {STATUS_FILTERS.map((filter) => (
                  <button
                    key={filter.label}
                    type="button"
                    aria-pressed={statusFilter === filter.value}
                    onClick={() => setStatusFilter(filter.value)}
                    className={`rounded-full px-3.5 py-1.5 font-sans text-xs font-medium transition-colors ${
                      statusFilter === filter.value
                        ? 'bg-accent text-white'
                        : 'bg-canvas text-muted hover:text-accent'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadApplications(statusFilter)}
                disabled={loadingApps}
                className="button button-secondary py-1.5 px-4 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingApps ? 'animate-spin' : ''}`} />
                <span>Refresh Queue</span>
              </button>
            </div>

            {loadingApps ? (
              <div className="flex items-center justify-center gap-3 py-16 text-sm text-muted">
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
                <span>Loading enrolment applications...</span>
              </div>
            ) : applications.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <ClipboardList className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 font-sans text-sm font-semibold text-ink">
                  No applications match this filter
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-canvas text-left text-sm">
                  <thead
                    className="font-sans text-xs font-semibold uppercase tracking-wider table-head"
                  >
                    <tr>
                      <th className="px-6 py-3.5">Reference</th>
                      <th className="px-6 py-3.5">Applicant</th>
                      <th className="px-6 py-3.5">Grade</th>
                      <th className="px-6 py-3.5">Guardian</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-canvas bg-white">
                    {applications.map((app) => (
                      <tr key={app.id} className="transition-colors hover:bg-canvas">
                        <td className="px-6 py-4 font-mono text-xs font-semibold text-accent">
                          {app.referenceCode}
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-sans font-semibold text-ink">
                            {app.studentData.studentFirstName}{' '}
                            {app.studentData.studentLastName}
                          </p>
                          <p className="text-xs text-muted">
                            DOB: {app.studentData.dob} &bull; {app.studentData.gender}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-sm text-muted">
                          {app.studentData.gradeApplyingFor}
                        </td>
                        <td className="px-6 py-4 text-xs text-muted">
                          <p className="font-medium text-ink">
                            {app.studentData.guardianName}
                          </p>
                          <p className="text-muted">{app.studentData.guardianPhone}</p>
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge status={app.status} />
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => openReviewModal(app)}
                            className="button button-secondary py-1.5 px-4 text-xs"
                          >
                            Review Application
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: Student Directory & Transfers */}
        {activeTab === 'students' && (
          <section className="panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div className="flex items-center gap-3">
                <label htmlFor="student-class-filter" className="field-label mb-0">
                  Filter by Class
                </label>
                <select
                  id="student-class-filter"
                  value={studentClassFilter}
                  onChange={(e) => setStudentClassFilter(e.target.value)}
                  className="field w-56 py-2"
                >
                  <option value="">All Classes</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} (Grade {cls.grade}-{cls.section})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => void loadStudents(studentClassFilter)}
                disabled={loadingStudents}
                className="button button-secondary py-1.5 px-4 text-xs"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingStudents ? 'animate-spin' : ''}`}
                />
                <span>Refresh Directory</span>
              </button>
            </div>

            {loadingStudents ? (
              <div className="flex items-center justify-center gap-3 py-16 text-sm text-muted">
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
                <span>Loading student records...</span>
              </div>
            ) : students.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <Users className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 font-sans text-sm font-semibold text-ink">
                  No enrolled students found
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-canvas text-left text-sm">
                  <thead
                    className="font-sans text-xs font-semibold uppercase tracking-wider table-head"
                  >
                    <tr>
                      <th className="px-6 py-3.5">Admission #</th>
                      <th className="px-6 py-3.5">Student Name</th>
                      <th className="px-6 py-3.5">Class</th>
                      <th className="px-6 py-3.5">Guardian</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Transfer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-canvas bg-white">
                    {students.map((student) => (
                      <tr key={student.id} className="transition-colors hover:bg-canvas">
                        <td className="px-6 py-4 font-mono text-xs font-semibold text-accent">
                          {student.admissionNumber}
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-sans font-semibold text-ink">
                            {student.firstName} {student.lastName}
                          </p>
                          <p className="text-xs text-muted">
                            DOB: {student.dob} &bull; {student.gender}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="rounded-full bg-accent-soft px-3 py-1 font-sans text-xs font-semibold text-emerald-800">
                            {student.currentClassName ?? student.currentClassId}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs text-muted">
                          <p className="font-medium text-ink">
                            {student.guardianName}
                          </p>
                          <p className="text-muted">{student.guardianPhone}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 font-sans text-xs font-semibold ${
                              student.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {student.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => openTransferModal(student)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-3.5 py-1.5 font-sans text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-white"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            <span>Transfer Class</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Classes & Teachers */}
        {activeTab === 'classes' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* Classes Column */}
            <section className="space-y-6">
              <div className="panel p-6">
                <h2 className="flex items-center gap-2 font-sans text-lg font-semibold text-ink">
                  <Plus className="h-5 w-5 text-accent" />
                  Create New Class
                </h2>
                <form onSubmit={handleCreateClass} className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="cls-name" className="field-label">
                      Class Name
                    </label>
                    <input
                      id="cls-name"
                      type="text"
                      required
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      placeholder="Class 6A"
                      className="field"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="cls-grade" className="field-label">
                        Grade
                      </label>
                      <input
                        id="cls-grade"
                        type="text"
                        required
                        value={classGrade}
                        onChange={(e) => setClassGrade(e.target.value)}
                        placeholder="6"
                        className="field"
                      />
                    </div>
                    <div>
                      <label htmlFor="cls-section" className="field-label">
                        Section
                      </label>
                      <input
                        id="cls-section"
                        type="text"
                        required
                        value={classSection}
                        onChange={(e) => setClassSection(e.target.value)}
                        placeholder="A"
                        className="field"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="cls-teacher" className="field-label">
                      Homeroom Teacher (Optional)
                    </label>
                    <select
                      id="cls-teacher"
                      value={classTeacherId}
                      onChange={(e) => setClassTeacherId(e.target.value)}
                      className="field"
                    >
                      <option value="">Unassigned</option>
                      {teachers.map((t) => (
                        <option key={t.uid} value={t.uid}>
                          {t.name} ({t.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={creatingClass}
                    className="button button-primary w-full"
                  >
                    {creatingClass ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <BookOpen className="h-4 w-4" />
                    )}
                    <span>{creatingClass ? 'Creating...' : 'Create Class'}</span>
                  </button>
                </form>
              </div>

              <div className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 bg-canvas px-6 py-4">
                  <h3 className="font-sans text-base font-semibold text-ink">
                    School Classes ({classes.length})
                  </h3>
                  {loadingClassesTeachers && (
                    <Loader2 className="h-4 w-4 animate-spin text-accent" />
                  )}
                </div>
                <div className="divide-y divide-slate-100">
                  {classes.length === 0 ? (
                    <p className="p-6 text-center text-xs text-muted">
                      No classes created yet.
                    </p>
                  ) : (
                    classes.map((cls) => (
                      <div
                        key={cls.id}
                        className="flex items-center justify-between px-6 py-3.5 hover:bg-canvas"
                      >
                        <div>
                          <p className="font-sans text-sm font-semibold text-ink">
                            {cls.name}
                          </p>
                          <p className="text-xs text-muted">
                            Grade {cls.grade} &bull; Section {cls.section} &bull; ID:{' '}
                            <span className="font-mono">{cls.id}</span>
                          </p>
                        </div>
                        <span className="rounded-full border border-line bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
                          {cls.teacherName || 'Unassigned'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>

            {/* Teachers Column */}
            <section className="space-y-6">
              <div className="panel p-6">
                <h2 className="flex items-center gap-2 font-sans text-lg font-semibold text-ink">
                  <UserPlus className="h-5 w-5 text-accent" />
                  Create Teacher Account
                </h2>
                <form onSubmit={handleCreateTeacher} className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="tch-name" className="field-label">
                      Teacher Name
                    </label>
                    <input
                      id="tch-name"
                      type="text"
                      required
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      placeholder="Ms. Clara Chen"
                      className="field"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="tch-email" className="field-label">
                        Email
                      </label>
                      <input
                        id="tch-email"
                        type="email"
                        required
                        value={teacherEmail}
                        onChange={(e) => setTeacherEmail(e.target.value)}
                        placeholder="teacher@school.edu"
                        className="field"
                      />
                    </div>
                    <div>
                      <label htmlFor="tch-pass" className="field-label">
                        Password
                      </label>
                      <input
                        id="tch-pass"
                        type="password"
                        required
                        minLength={6}
                        value={teacherPassword}
                        onChange={(e) => setTeacherPassword(e.target.value)}
                        placeholder="Min 6 chars"
                        className="field"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="field-label">Assigned Classes (Multi-select)</span>
                    {classes.length === 0 ? (
                      <p className="text-xs text-muted">
                        Create classes first to assign them to teachers.
                      </p>
                    ) : (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {classes.map((cls) => {
                          const checked = teacherClassIds.includes(cls.id);
                          return (
                            <label
                              key={cls.id}
                              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                                checked
                                  ? 'border-accent bg-accent-soft/60 text-emerald-900'
                                  : 'border-slate-200 bg-field text-ink'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleTeacherClass(cls.id)}
                                className="rounded text-accent focus:ring-accent"
                              />
                              <span>{cls.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={creatingTeacher}
                    className="button button-primary w-full"
                  >
                    {creatingTeacher ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                    <span>{creatingTeacher ? 'Creating...' : 'Create Teacher'}</span>
                  </button>
                </form>
              </div>

              <div className="panel overflow-hidden">
                <div className="border-b border-slate-100 bg-canvas px-6 py-4">
                  <h3 className="font-sans text-base font-semibold text-ink">
                    Faculty Roster ({teachers.length})
                  </h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {teachers.length === 0 ? (
                    <p className="p-6 text-center text-xs text-muted">
                      No teachers registered yet.
                    </p>
                  ) : (
                    teachers.map((teacher) => (
                      <div key={teacher.uid} className="px-6 py-3.5 hover:bg-canvas">
                        <div className="flex items-center justify-between">
                          <p className="font-sans text-sm font-semibold text-ink">
                            {teacher.name}
                          </p>
                          <span className="text-xs text-muted">{teacher.email}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(teacher.assignedClassIds ?? []).length === 0 ? (
                            <span className="text-xs text-muted">No classes assigned</span>
                          ) : (
                            (teacher.assignedClassIds ?? []).map((cid) => {
                              const cls = classes.find((c) => c.id === cid);
                              return (
                                <span
                                  key={cid}
                                  className="rounded-full bg-accent-soft px-2.5 py-0.5 font-sans text-[11px] font-semibold text-emerald-800"
                                >
                                  {cls ? cls.name : cid}
                                </span>
                              );
                            })
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: External App API Keys */}
        {activeTab === 'apikeys' && (
          <section className="mx-auto max-w-2xl">
            <div className="panel p-6 sm:p-8">
              <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
                <IconTile
                  size="sm"
                  icon={<Key className="h-5 w-5" />}
                />
                <div>
                  <h2 className="font-sans text-lg font-semibold text-ink">
                    External App API Keys
                  </h2>
                  <p className="text-xs text-muted">
                    Issue read-only <code className="font-mono">X-API-Key</code> credentials
                    for third-party attendance or bus tracking apps.
                  </p>
                </div>
              </div>

              <form onSubmit={handleGenerateApiKey} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="app-name" className="field-label">
                    External Application Name
                  </label>
                  <input
                    id="app-name"
                    type="text"
                    required
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="Smart Attendance Kiosk"
                    className="field"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingKey}
                  className="button button-primary"
                >
                  {creatingKey ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating Key...</span>
                    </>
                  ) : (
                    <>
                      <Key className="h-4 w-4" />
                      <span>Generate X-API-Key</span>
                    </>
                  )}
                </button>
              </form>

              {generatedKey && (
                <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-amber-900">
                      <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
                      <h3 className="font-sans text-sm font-semibold">
                        Copy Your API Key Now ({generatedKey.appName})
                      </h3>
                    </div>
                    <span className="font-mono text-[11px] text-amber-800">
                      ID: {generatedKey.id}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-amber-800">
                    For security, this raw key is shown only once. Store it safely or test it
                    in the External Attendance App Simulator.
                  </p>

                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-white p-3">
                    <code className="flex-1 break-all font-mono text-xs font-semibold text-ink">
                      {generatedKey.apiKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyKey()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 font-sans text-xs font-semibold text-white transition-colors hover:bg-accent"
                    >
                      {copiedKey ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-3 flex justify-end">
                    <Link
                      to="/external-attendance"
                      className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-accent hover:underline"
                    >
                      <span>Test in External Attendance Simulator</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Application Review Modal */}
      {reviewApp && (
        <Dialog labelledBy="review-dialog-title" busy={submittingReview} onClose={() => setReviewApp(null)}>
          <div className="panel flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-line bg-canvas px-6 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <h3 id="review-dialog-title" className="font-sans text-lg font-semibold text-ink">
                  Review Application: {reviewApp.referenceCode}
                </h3>
                <StatusBadge status={reviewApp.status} />
              </div>
              <button
                type="button"
                disabled={submittingReview} onClick={() => setReviewApp(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-white hover:text-ink"
                aria-label="Close review modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 overflow-y-auto p-6">
              <div>
                <p className="text-xs text-muted">
                  Check the box beside any field that needs parent correction before
                  clicking <strong>Request Correction</strong>, or assign a class below to{' '}
                  <strong>Approve &amp; Enrol Student</strong>.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {APPLICATION_FIELD_LABELS.map(({ key, label }) => {
                    const value = reviewApp.studentData[key];
                    const isFlagged = flaggedFields.includes(key);

                    return (
                      <div
                        key={key}
                        className={`rounded-xl border p-3.5 transition-colors ${
                          isFlagged
                            ? 'border-amber-300 bg-amber-50/70'
                            : 'border-slate-200/80 bg-canvas'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans text-[11px] font-semibold uppercase tracking-wider text-muted">
                            {label}
                          </span>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-amber-800">
                            <input
                              type="checkbox"
                              checked={isFlagged}
                              onChange={() => toggleFlaggedField(key)}
                              className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                            />
                            <span>Flag</span>
                          </label>
                        </div>

                        {key === 'documentUrl' ? (
                          value ? (
                            <a
                              href={value}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
                            >
                              <FileText className="h-4 w-4" />
                              <span>View Uploaded Document</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : (
                            <p className="mt-1.5 text-sm text-slate-400">
                              No document uploaded
                            </p>
                          )
                        ) : (
                          <p className="mt-1 text-sm font-medium text-ink">
                            {value || '—'}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Split: Request Correction vs Approve */}
              <div className="grid grid-cols-1 gap-5 border-t border-slate-100 pt-5 md:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                  <h4 className="flex items-center gap-2 font-sans text-sm font-semibold text-amber-900">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Request Correction ({flaggedFields.length} flagged)
                  </h4>
                  <textarea
                    rows={3}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Explain what the parent must update..."
                    className="field resize-none bg-white"
                  />
                  <button
                    type="button"
                    disabled={submittingReview || reviewApp.status === 'APPROVED'}
                    onClick={() => void handleRequestCorrection()}
                    className="w-full rounded-full border border-amber-300 bg-amber-500 px-4 py-2.5 font-sans text-xs font-semibold text-white transition-colors hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submittingReview ? 'Submitting...' : 'Request Correction'}
                  </button>
                </div>

                <div className="space-y-3 rounded-xl border border-emerald-200 bg-accent-soft/45 p-4">
                  <h4 className="flex items-center gap-2 font-sans text-sm font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Approve &amp; Enrol Student
                  </h4>
                  <div>
                    <label htmlFor="approve-class-select" className="field-label">
                      Assign Target Class
                    </label>
                    <select
                      id="approve-class-select"
                      value={approveClassId}
                      onChange={(e) => setApproveClassId(e.target.value)}
                      className="field bg-white"
                    >
                      {classes.length === 0 && <option value="">No classes available</option>}
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name} (Grade {cls.grade}-{cls.section})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={
                      submittingReview ||
                      !approveClassId ||
                      reviewApp.status === 'APPROVED'
                    }
                    onClick={() => void handleApproveApplication()}
                    className="button button-primary w-full text-xs"
                  >
                    {submittingReview ? 'Processing...' : 'Approve & Enrol Student'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {/* Transfer Class Modal */}
      {transferStudent && (
        <Dialog labelledBy="transfer-dialog-title" busy={submittingTransfer} onClose={() => setTransferStudent(null)}>
          <div className="panel w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between border-b border-line bg-canvas px-6 py-4">
              <h3 id="transfer-dialog-title" className="font-sans text-base font-semibold text-ink">
                Transfer Class
              </h3>
              <button
                type="button"
                disabled={submittingTransfer} onClick={() => setTransferStudent(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-white"
                aria-label="Close transfer modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleTransferStudent} className="space-y-4 p-6">
              <div className="rounded-lg bg-canvas p-3.5 text-sm">
                <p className="font-sans font-semibold text-ink">
                  {transferStudent.firstName} {transferStudent.lastName}
                </p>
                <p className="text-xs text-muted">
                  Admission #: {transferStudent.admissionNumber} &bull; Current:{' '}
                  <strong>
                    {transferStudent.currentClassName ?? transferStudent.currentClassId}
                  </strong>
                </p>
              </div>

              <div>
                <label htmlFor="transfer-target-class" className="field-label">
                  Destination Class
                </label>
                <select
                  id="transfer-target-class"
                  required
                  value={targetClassId}
                  onChange={(e) => setTargetClassId(e.target.value)}
                  className="field"
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} (Grade {cls.grade}-{cls.section})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={submittingTransfer} onClick={() => setTransferStudent(null)}
                  className="button button-secondary py-2 px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingTransfer || !targetClassId}
                  className="button button-primary py-2 px-5 text-xs"
                >
                  {submittingTransfer ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Transferring...</span>
                    </>
                  ) : (
                    <>
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      <span>Confirm Transfer</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </Dialog>
      )}
    </PortalShell>
  );
}
