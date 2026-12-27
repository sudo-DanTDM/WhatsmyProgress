import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, BookOpen, Building, Check, ClipboardList, Columns3, Copy, ExternalLink, FileText, Key, List, Loader2, UserPlus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PortalShell, type Section } from '../components/PortalShell';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, schoolApi } from '../services/api';
import { Building as SchoolBuilding } from '../spaces/Building';
import { Lanes } from '../spaces/Lanes';
import { Empty, Field, genderLabel, Loading, longDate, Modal, PageHead, RefreshButton, useSection, ViewSwitch } from '../ui';
import type {
  ApplicationStatus,
  EnrolmentApplication,
  SchoolClass,
  StudentApplicationData,
  StudentRecord,
  UserProfile,
} from '../types/contract';

const TABS = ['admissions', 'students', 'classes', 'apikeys'] as const;
type PortalTab = (typeof TABS)[number];

const APPLICATION_FIELD_LABELS: Array<{
  key: keyof StudentApplicationData;
  label: string;
}> = [
  { key: 'studentFirstName', label: 'First name' },
  { key: 'studentLastName', label: 'Last name' },
  { key: 'dob', label: 'Date of birth' },
  { key: 'gender', label: 'Gender' },
  { key: 'gradeApplyingFor', label: 'Grade applying for' },
  { key: 'guardianName', label: 'Guardian name' },
  { key: 'guardianPhone', label: 'Guardian phone' },
  { key: 'address', label: 'Home address' },
  { key: 'previousSchool', label: 'Previous school' },
  { key: 'documentUrl', label: 'Supporting document' },
];

const STATUS_FILTERS: Array<{ value: ApplicationStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'CORRECTION_REQUESTED', label: 'Correction requested' },
  { value: 'RESUBMITTED', label: 'Resubmitted' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];

export function SchoolMgmtPortal() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useSection<PortalTab>(TABS);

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
  const [allStudents, setAllStudents] = useState<StudentRecord[] | null>(null);
  const [queueView, setQueueView] = useState<'lanes' | 'list'>(() => (window.innerWidth < 720 ? 'list' : 'lanes'));
  const [classView, setClassView] = useState<'building' | 'list'>('building');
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
    async () => {
      setLoadingApps(true);
      try {
        const res = await schoolApi.getApplications();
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
        if (!classId) setAllStudents(res.students);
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
    void loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    if (activeTab === 'students') void loadStudents(studentClassFilter);
    if (activeTab === 'classes') void loadStudents('');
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
      await loadApplications();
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
        loadApplications(),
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
      showToast(`${res.class.name} created.`, 'success');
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
      showToast(`Teacher account created for ${res.teacher.name}.`, 'success');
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

  const needsReview = applications.filter((a) => a.status === 'SUBMITTED' || a.status === 'RESUBMITTED').length;
  const shownApps = statusFilter ? applications.filter((a) => a.status === statusFilter) : applications;
  const sections: Section<PortalTab>[] = [
    { id: 'admissions', label: 'Admissions', short: 'Admissions', Icon: ClipboardList, count: needsReview },
    { id: 'students', label: 'Students', short: 'Students', Icon: Users },
    { id: 'classes', label: 'Classes and teachers', short: 'Classes', Icon: BookOpen },
    { id: 'apikeys', label: 'Connected apps', short: 'Apps', Icon: Key },
  ];
  const openClass = (classId: string) => { setStudentClassFilter(classId); setActiveTab('students'); };
  const classOptions = classes.map((cls) => <option key={cls.id} value={cls.id}>{cls.name} (Grade {cls.grade}-{cls.section})</option>);

  return (
    <PortalShell sections={sections} active={activeTab} onSelect={setActiveTab}>
      {activeTab === 'admissions' && (
        <>
          <PageHead title="Admissions" actions={<>
            <ViewSwitch label="Admissions view" value={queueView} onChange={setQueueView}
              options={[{ value: 'lanes', label: 'Lanes', Icon: Columns3 }, { value: 'list', label: 'List', Icon: List }]} />
            <RefreshButton busy={loadingApps} onClick={() => void loadApplications()} />
          </>}>
            {loadingApps ? user?.schoolName ?? 'Your school' : needsReview === 0 ? 'Nothing is waiting for review.' : `${needsReview} ${needsReview === 1 ? 'application is' : 'applications are'} waiting for review.`}
          </PageHead>
          {loadingApps ? <Loading>Loading applications…</Loading>
            : applications.length === 0 ? <Empty Icon={ClipboardList} title="No applications yet">Applications appear here when families send them.</Empty>
            : queueView === 'lanes' ? <Lanes applications={applications} onOpen={openReviewModal} />
            : (
              <>
                <div className="bar"><div className="grow">
                  <Field label="Status" htmlFor="status-filter">
                    <select id="status-filter" className="field" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as ApplicationStatus | '')}>
                      {STATUS_FILTERS.map(({ value, label }) => <option key={label} value={value}>{label}</option>)}
                    </select>
                  </Field>
                </div></div>
                {shownApps.length === 0 ? <Empty Icon={ClipboardList} title="No applications with this status" /> : (
                  <div className="table-wrap"><table className="table">
                    <thead><tr><th scope="col">Applicant</th><th scope="col">Reference</th><th scope="col">Grade</th><th scope="col">Guardian</th><th scope="col">Status</th><th><span className="sr-only">Action</span></th></tr></thead>
                    <tbody>{shownApps.map((app) => (
                      <tr key={app.id}>
                        <td><strong>{app.studentData.studentFirstName} {app.studentData.studentLastName}</strong><small>Born {longDate(app.studentData.dob)}</small></td>
                        <td>{app.referenceCode}</td>
                        <td>{app.studentData.gradeApplyingFor}</td>
                        <td>{app.studentData.guardianName}<br /><small>{app.studentData.guardianPhone}</small></td>
                        <td><StatusBadge status={app.status} /></td>
                        <td className="end"><button type="button" className="button button-quiet button-small" onClick={() => openReviewModal(app)}>Review</button></td>
                      </tr>
                    ))}</tbody>
                  </table></div>
                )}
              </>
            )}
        </>
      )}

      {activeTab === 'students' && (
        <>
          <PageHead title="Students">Find a student’s record or move them to another class.</PageHead>
          <div className="bar">
            <div className="grow">
              <Field label="Class" htmlFor="student-class-filter">
                <select id="student-class-filter" className="field" value={studentClassFilter} onChange={(e) => setStudentClassFilter(e.target.value)}>
                  <option value="">All classes</option>{classOptions}
                </select>
              </Field>
            </div>
            <RefreshButton busy={loadingStudents} onClick={() => void loadStudents(studentClassFilter)} />
          </div>
          {loadingStudents ? <Loading>Loading student records…</Loading>
            : students.length === 0 ? <Empty Icon={Users} title="No students here yet">Approve an application to enrol a student.</Empty>
            : (
              <div className="table-wrap"><table className="table">
                <thead><tr><th scope="col">Student</th><th scope="col">Admission number</th><th scope="col">Class</th><th scope="col">Guardian</th><th scope="col">Status</th><th><span className="sr-only">Action</span></th></tr></thead>
                <tbody>{students.map((student) => (
                  <tr key={student.id}>
                    <td><strong>{student.firstName} {student.lastName}</strong><small>Born {longDate(student.dob)}, {genderLabel[student.gender].toLowerCase()}</small></td>
                    <td>{student.admissionNumber}</td>
                    <td><span className="tag">{student.currentClassName ?? student.currentClassId}</span></td>
                    <td>{student.guardianName}<br /><small>{student.guardianPhone}</small></td>
                    <td><span className={`status ${student.status === 'ACTIVE' ? 'status-good' : 'status-off'}`}>{student.status === 'ACTIVE' ? 'Active' : 'Transferred out'}</span></td>
                    <td className="end"><button type="button" className="button button-quiet button-small" onClick={() => openTransferModal(student)}><ArrowRightLeft size={16} aria-hidden="true" />Transfer</button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
        </>
      )}

      {activeTab === 'classes' && (
        <>
          <PageHead title="Classes and teachers" actions={
            <ViewSwitch label="Classes view" value={classView} onChange={setClassView}
              options={[{ value: 'building', label: 'Building', Icon: Building }, { value: 'list', label: 'List', Icon: List }]} />
          }>Each floor is a grade. Open a room to see who is in it.</PageHead>
          <div className="stack">
            {loadingClassesTeachers && classes.length === 0 ? <Loading>Loading classes…</Loading>
              : classes.length === 0 ? <Empty Icon={BookOpen} title="No classes yet">Create your first class below.</Empty>
              : classView === 'building' ? <SchoolBuilding classes={classes} students={allStudents} onOpen={openClass} />
              : (
                <div className="table-wrap"><table className="table">
                  <thead><tr><th scope="col">Class</th><th scope="col">Grade and section</th><th scope="col">Class ID</th><th scope="col">Teacher</th><th><span className="sr-only">Action</span></th></tr></thead>
                  <tbody>{classes.map((cls) => (
                    <tr key={cls.id}>
                      <td><strong>{cls.name}</strong></td><td>Grade {cls.grade}, section {cls.section}</td><td><code>{cls.id}</code></td><td>{cls.teacherName || 'No teacher yet'}</td>
                      <td className="end"><button type="button" className="button button-quiet button-small" onClick={() => openClass(cls.id)}>See students</button></td>
                    </tr>
                  ))}</tbody>
                </table></div>
              )}

            <div className="split">
              <section className="panel panel-pad">
                <h2>Create a class</h2>
                <form className="form-grid two" style={{ marginTop: '1.2rem' }} onSubmit={handleCreateClass}>
                  <Field wide label="Class name" htmlFor="cls-name"><input id="cls-name" className="field" required maxLength={80} placeholder="Class 6A" value={className} onChange={(e) => setClassName(e.target.value)} /></Field>
                  <Field label="Grade" htmlFor="cls-grade"><input id="cls-grade" className="field" required maxLength={30} placeholder="6" value={classGrade} onChange={(e) => setClassGrade(e.target.value)} /></Field>
                  <Field label="Section" htmlFor="cls-section"><input id="cls-section" className="field" required maxLength={30} placeholder="A" value={classSection} onChange={(e) => setClassSection(e.target.value)} /></Field>
                  <Field wide label="Homeroom teacher (optional)" htmlFor="cls-teacher">
                    <select id="cls-teacher" className="field" value={classTeacherId} onChange={(e) => setClassTeacherId(e.target.value)}>
                      <option value="">Choose later</option>
                      {teachers.map((t) => <option key={t.uid} value={t.uid}>{t.name} ({t.email})</option>)}
                    </select>
                  </Field>
                  <div className="wide"><button type="submit" className="button button-primary" disabled={creatingClass}>
                    {creatingClass ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <BookOpen size={18} aria-hidden="true" />}{creatingClass ? 'Creating…' : 'Create class'}
                  </button></div>
                </form>
              </section>

              <section className="panel panel-pad">
                <h2>Create a teacher account</h2>
                <form className="form-grid two" style={{ marginTop: '1.2rem' }} onSubmit={handleCreateTeacher}>
                  <Field wide label="Full name" htmlFor="tch-name"><input id="tch-name" className="field" required maxLength={120} placeholder="Clara Chen" value={teacherName} onChange={(e) => setTeacherName(e.target.value)} /></Field>
                  <Field label="Email" htmlFor="tch-email"><input id="tch-email" type="email" className="field" required autoComplete="off" placeholder="teacher@school.edu" value={teacherEmail} onChange={(e) => setTeacherEmail(e.target.value)} /></Field>
                  <Field label="Password" htmlFor="tch-pass" hint="At least 6 characters"><input id="tch-pass" type="password" className="field" required minLength={6} autoComplete="new-password" value={teacherPassword} onChange={(e) => setTeacherPassword(e.target.value)} /></Field>
                  <fieldset className="wide">
                    <legend className="field-label">Classes they teach</legend>
                    {classes.length === 0 ? <p className="sub">Create a class first, then assign it here.</p> : (
                      <div className="choices">{classes.map((cls) => (
                        <label key={cls.id} className="choice"><input type="checkbox" checked={teacherClassIds.includes(cls.id)} onChange={() => toggleTeacherClass(cls.id)} />{cls.name}</label>
                      ))}</div>
                    )}
                  </fieldset>
                  <div className="wide"><button type="submit" className="button button-primary" disabled={creatingTeacher}>
                    {creatingTeacher ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}{creatingTeacher ? 'Creating…' : 'Create teacher'}
                  </button></div>
                </form>
              </section>
            </div>

            <section className="panel panel-pad">
              <h2>Teachers ({teachers.length})</h2>
              {teachers.length === 0 ? <p className="panel-intro">No teachers yet.</p> : (
                <ul className="list" style={{ marginTop: '.6rem' }}>{teachers.map((teacher) => (
                  <li key={teacher.uid} className="list-row">
                    <div><strong>{teacher.name}</strong><div className="sub">{teacher.email}</div></div>
                    <div className="tags">
                      {(teacher.assignedClassIds ?? []).length === 0 ? <span className="sub">No classes assigned</span>
                        : (teacher.assignedClassIds ?? []).map((cid) => <span key={cid} className="tag">{classes.find((c) => c.id === cid)?.name ?? cid}</span>)}
                    </div>
                  </li>
                ))}</ul>
              )}
            </section>
          </div>
        </>
      )}

      {activeTab === 'apikeys' && (
        <>
          <PageHead title="Connected apps">Give an attendance or transport app a read-only key to your class rosters.</PageHead>
          <div className="split">
            <section className="panel panel-pad">
              <h2>Create a key</h2>
              <p className="panel-intro">Use one key per app, named after the app that will use it.</p>
              <form className="form-grid" onSubmit={handleGenerateApiKey}>
                <Field label="App name" htmlFor="app-name"><input id="app-name" className="field" required maxLength={100} placeholder="Attendance kiosk" value={appName} onChange={(e) => setAppName(e.target.value)} /></Field>
                <div><button type="submit" className="button button-primary" disabled={creatingKey}>
                  {creatingKey ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Key size={18} aria-hidden="true" />}{creatingKey ? 'Creating…' : 'Create key'}
                </button></div>
              </form>
            </section>
            {generatedKey && (
              <section className="panel panel-pad" aria-live="polite">
                <h2>Key for {generatedKey.appName}</h2>
                <p className="notice notice-warn" style={{ marginTop: '1rem' }}>Copy this key now. It is shown only once.</p>
                <div className="key">
                  <code>{generatedKey.apiKey}</code>
                  <button type="button" className="button button-quiet button-small" onClick={() => void handleCopyKey()}>
                    {copiedKey ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{copiedKey ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="sub">Key ID: {generatedKey.id}</p>
                <Link to="/external-attendance" className="text-link">Test it in Rollcall</Link>
              </section>
            )}
          </div>
        </>
      )}

      {reviewApp && (
        <Modal wide id="review-dialog-title" busy={submittingReview} onClose={() => setReviewApp(null)}
          title={`${reviewApp.studentData.studentFirstName} ${reviewApp.studentData.studentLastName}`}
          subtitle={<><span>{reviewApp.referenceCode}</span><StatusBadge status={reviewApp.status} /></>}>
          {reviewApp.submittedBy === 'GUEST' && (
            <p className="notice notice-info" style={{ marginBottom: '1.2rem' }}>This family applied without an account. They check back with a private code, so call {reviewApp.studentData.guardianPhone} if it’s urgent or you need a document.</p>
          )}
          <div className="review">
            <ul className="facts">
              {APPLICATION_FIELD_LABELS.map(({ key, label }) => {
                const value = reviewApp.studentData[key];
                return (
                  <li key={key} className={flaggedFields.includes(key) ? 'is-flagged' : undefined}>
                    <div>
                      <span className="sub">{label}</span>
                      {key === 'documentUrl'
                        ? value ? <a className="text-link" href={value} target="_blank" rel="noopener noreferrer"><FileText size={16} className="inline" aria-hidden="true" /> View document <ExternalLink size={14} className="inline" aria-hidden="true" /></a> : 'None uploaded'
                        : <strong>{!value ? 'Not given' : key === 'dob' ? longDate(value) : key === 'gender' ? genderLabel[reviewApp.studentData.gender] : value}</strong>}
                    </div>
                    {reviewApp.status !== 'APPROVED' && !(key === 'documentUrl' && reviewApp.submittedBy === 'GUEST') && (
                      <label><input type="checkbox" checked={flaggedFields.includes(key)} onChange={() => toggleFlaggedField(key)} aria-label={`Flag ${label.toLowerCase()}`} />Flag</label>
                    )}
                  </li>
                );
              })}
            </ul>
            {reviewApp.status === 'APPROVED' ? (
              <div className="decision"><h3>Approved and enrolled</h3><p>This student now has a record in the Students section.</p></div>
            ) : (
              <div className="stack" style={{ alignContent: 'start' }}>
                {reviewApp.status === 'CORRECTION_REQUESTED' && <p className="notice notice-warn">Waiting for the family to send their correction.</p>}
                <section className="decision">
                  <h3>Approve and enrol</h3>
                  <Field label="Place in class" htmlFor="approve-class-select">
                    <select id="approve-class-select" className="field" value={approveClassId} onChange={(e) => setApproveClassId(e.target.value)}>
                      {classes.length === 0 && <option value="">No classes available</option>}{classOptions}
                    </select>
                  </Field>
                  <button type="button" className="button button-primary" disabled={submittingReview || !approveClassId || reviewApp.status === 'CORRECTION_REQUESTED'} onClick={() => void handleApproveApplication()}>
                    {submittingReview && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}Approve and enrol
                  </button>
                </section>
                <section className="decision">
                  <h3>Request a correction</h3>
                  <Field label="What should the family change?" htmlFor="review-notes" hint={flaggedFields.length ? `${flaggedFields.length} flagged` : 'Flag at least one field in the list.'}>
                    <textarea id="review-notes" rows={3} maxLength={1000} className="field" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} />
                  </Field>
                  <button type="button" className="button button-warn" disabled={submittingReview || reviewApp.status === 'CORRECTION_REQUESTED'} onClick={() => void handleRequestCorrection()}>Request correction</button>
                </section>
              </div>
            )}
          </div>
        </Modal>
      )}

      {transferStudent && (
        <Modal id="transfer-dialog-title" busy={submittingTransfer} onClose={() => setTransferStudent(null)}
          title={`Transfer ${transferStudent.firstName}`} subtitle={`Now in ${transferStudent.currentClassName ?? transferStudent.currentClassId}`}>
          <form onSubmit={handleTransferStudent}>
            <Field label="Move to" htmlFor="transfer-target-class">
              <select id="transfer-target-class" className="field" required value={targetClassId} onChange={(e) => setTargetClassId(e.target.value)}>{classOptions}</select>
            </Field>
            <div className="modal-actions">
              <button type="button" className="button button-quiet" disabled={submittingTransfer} onClick={() => setTransferStudent(null)}>Cancel</button>
              <button type="submit" className="button button-primary" disabled={submittingTransfer || !targetClassId || targetClassId === transferStudent.currentClassId}>
                {submittingTransfer ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <ArrowRightLeft size={18} aria-hidden="true" />}{submittingTransfer ? 'Transferring…' : 'Transfer student'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </PortalShell>
  );
}
