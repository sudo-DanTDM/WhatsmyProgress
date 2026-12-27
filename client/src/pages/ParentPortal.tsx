import React, { useCallback, useEffect, useState } from 'react';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { ExternalLink, FileText, GraduationCap, Loader2, PencilLine, Plus, Send, Upload } from 'lucide-react';
import { PortalShell, type Section } from '../components/PortalShell';
import { StatusBadge } from '../components/StatusBadge';
import { storage } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, parentApi } from '../services/api';
import { SchoolPath } from '../spaces/SchoolPath';
import type { EnrolmentApplication, StudentApplicationData, StudentRecord } from '../types/contract';
import { Empty, Field, genderLabel, Loading, longDate, Modal, PageHead, RefreshButton, useSection } from '../ui';

const TABS = ['applications', 'students'] as const;
type ParentTab = (typeof TABS)[number];
const STEPS = ['Child', 'Guardian', 'Document'];

const EMPTY_FORM: StudentApplicationData = {
  studentFirstName: '',
  studentLastName: '',
  dob: '',
  gender: 'FEMALE',
  gradeApplyingFor: 'Grade 6',
  guardianName: '',
  guardianPhone: '',
  address: '',
  previousSchool: '',
  documentUrl: '',
};

const EDITABLE_FIELD_ORDER: Array<{
  key: keyof StudentApplicationData;
  label: string;
  type: 'text' | 'date' | 'gender' | 'textarea' | 'document';
}> = [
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

export function ParentPortal() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useSection<ParentTab>(TABS);

  // Applications & Students state
  const [applications, setApplications] = useState<EnrolmentApplication[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(true);

  // New Enrolment Application Form
  const [showNewForm, setShowNewForm] = useState(false);
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState<StudentApplicationData>({
    ...EMPTY_FORM,
    guardianName: user?.name ?? '',
  });
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [submittingApp, setSubmittingApp] = useState(false);

  // Fix Flagged Fields Modal
  const [editingApp, setEditingApp] = useState<EnrolmentApplication | null>(null);
  const [correctionData, setCorrectionData] = useState<StudentApplicationData>(EMPTY_FORM);
  const [uploadingCorrectionFile, setUploadingCorrectionFile] = useState(false);
  const [submittingCorrection, setSubmittingCorrection] = useState(false);

  useEffect(() => {
    if (user?.name) {
      setFormData((prev) => (prev.guardianName ? prev : { ...prev, guardianName: user.name }));
    }
  }, [user?.name]);

  const loadApplications = useCallback(async () => {
    setLoadingApps(true);
    try {
      const res = await parentApi.getApplications();
      setApplications(res.applications);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load your enrolment applications.'), 'error');
    } finally {
      setLoadingApps(false);
    }
  }, [showToast]);

  const loadStudents = useCallback(async () => {
    setLoadingStudents(true);
    try {
      const res = await parentApi.getStudents();
      setStudents(res.students);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load admitted student profiles.'), 'error');
    } finally {
      setLoadingStudents(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadApplications();
    void loadStudents();
  }, [loadApplications, loadStudents]);

  const uploadDocumentToStorage = async (file: File): Promise<string> => {
    if (!user?.uid) {
      throw new Error('Authenticated user ID missing for upload.');
    }
    const storagePath = `applications/${user.uid}/${Date.now()}_${file.name}`;
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, file);
    return getDownloadURL(storageRef);
  };

  const handleNewFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const url = await uploadDocumentToStorage(file);
      setFormData((prev) => ({ ...prev, documentUrl: url }));
      setUploadedFileName(file.name);
      showToast(`Uploaded "${file.name}" to secure storage.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Document upload failed.'), 'error');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    // The browser has already checked this step's required fields.
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    setSubmittingApp(true);
    try {
      const payload: StudentApplicationData = {
        studentFirstName: formData.studentFirstName.trim(),
        studentLastName: formData.studentLastName.trim(),
        dob: formData.dob,
        gender: formData.gender,
        gradeApplyingFor: formData.gradeApplyingFor.trim(),
        guardianName: formData.guardianName.trim(),
        guardianPhone: formData.guardianPhone.trim(),
        address: formData.address.trim(),
        ...(formData.previousSchool?.trim()
          ? { previousSchool: formData.previousSchool.trim() }
          : {}),
        ...(formData.documentUrl ? { documentUrl: formData.documentUrl } : {}),
      };
      const res = await parentApi.createApplication(payload);
      setApplications((prev) => [res.application, ...prev]);
      setFormData({ ...EMPTY_FORM, guardianName: user?.name ?? '' });
      setUploadedFileName(null);
      setShowNewForm(false);
      setStep(0);
      showToast(
        `Application submitted! Reference: ${res.application.referenceCode}`,
        'success'
      );
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not submit enrolment application.'), 'error');
    } finally {
      setSubmittingApp(false);
    }
  };

  const openCorrectionModal = (app: EnrolmentApplication) => {
    setEditingApp(app);
    setCorrectionData({
      ...EMPTY_FORM,
      ...app.studentData,
    });
  };

  const handleCorrectionFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCorrectionFile(true);
    try {
      const url = await uploadDocumentToStorage(file);
      setCorrectionData((prev) => ({ ...prev, documentUrl: url }));
      showToast(`Replacement document "${file.name}" uploaded.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Replacement upload failed.'), 'error');
    } finally {
      setUploadingCorrectionFile(false);
    }
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApp) return;

    const patchPayload: Partial<StudentApplicationData> = {};
    for (const field of editingApp.flaggedFields) {
      const val = correctionData[field];
      if (field === 'gender') {
        patchPayload.gender = correctionData.gender;
      } else if (typeof val === 'string') {
        (patchPayload as Record<string, string>)[field] = val.trim();
      }
    }

    setSubmittingCorrection(true);
    try {
      const res = await parentApi.updateApplication(editingApp.id, patchPayload);
      setApplications((prev) =>
        prev.map((a) => (a.id === editingApp.id ? res.application : a))
      );
      setEditingApp(null);
      showToast(
        `Corrections resubmitted for ${res.application.referenceCode}.`,
        'success'
      );
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to submit corrections.'), 'error');
    } finally {
      setSubmittingCorrection(false);
    }
  };

  const needsYou = applications.filter((a) => a.status === 'CORRECTION_REQUESTED').length;
  const sections: Section<ParentTab>[] = [
    { id: 'applications', label: 'Applications', short: 'Applications', Icon: FileText, count: needsYou },
    { id: 'students', label: 'My children', short: 'Children', Icon: GraduationCap },
  ];
  const labelOf = (field: string) => EDITABLE_FIELD_ORDER.find(({ key }) => key === field)?.label ?? field;
  const set = (key: keyof StudentApplicationData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setFormData((prev) => ({ ...prev, [key]: e.target.value }));
  const genderOptions = <><option value="FEMALE">Female</option><option value="MALE">Male</option><option value="OTHER">Other</option></>;

  return (
    <PortalShell sections={sections} active={activeTab} onSelect={setActiveTab}>
      {activeTab === 'applications' && (
        <>
          <PageHead title="Applications" actions={<>
            <RefreshButton busy={loadingApps} onClick={() => void loadApplications()} />
            {!showNewForm && <button type="button" className="button button-primary" onClick={() => setShowNewForm(true)}><Plus size={18} aria-hidden="true" />New application</button>}
          </>}>
            {needsYou ? `${needsYou} ${needsYou === 1 ? 'application needs' : 'applications need'} a correction from you.` : 'Apply for a place and follow each application here.'}
          </PageHead>

          <div className="stack">
            {showNewForm && (
              <form className="panel panel-pad" onSubmit={handleSubmitApplication} aria-label="New application">
                <h2>New application</h2>
                <ol className="form-steps">{STEPS.map((label, i) => (
                  <li key={label} className={i < step ? 'done' : undefined} aria-current={i === step ? 'step' : undefined}><b>{i + 1}</b>{label}</li>
                ))}</ol>
                {step === 0 && (
                  <div className="form-grid two">
                    <Field label="First name" htmlFor="app-first"><input id="app-first" className="field" required maxLength={80} value={formData.studentFirstName} onChange={set('studentFirstName')} /></Field>
                    <Field label="Last name" htmlFor="app-last"><input id="app-last" className="field" required maxLength={80} value={formData.studentLastName} onChange={set('studentLastName')} /></Field>
                    <Field label="Date of birth" htmlFor="app-dob"><input id="app-dob" type="date" className="field" required value={formData.dob} onChange={set('dob')} /></Field>
                    <Field label="Gender" htmlFor="app-gender"><select id="app-gender" className="field" value={formData.gender} onChange={set('gender')}>{genderOptions}</select></Field>
                    <Field label="Grade applying for" htmlFor="app-grade"><input id="app-grade" className="field" required maxLength={40} value={formData.gradeApplyingFor} onChange={set('gradeApplyingFor')} /></Field>
                    <Field label="Previous school (optional)" htmlFor="app-prev-school"><input id="app-prev-school" className="field" maxLength={150} value={formData.previousSchool} onChange={set('previousSchool')} /></Field>
                  </div>
                )}
                {step === 1 && (
                  <div className="form-grid two">
                    <Field label="Guardian name" htmlFor="app-guardian"><input id="app-guardian" className="field" required maxLength={120} value={formData.guardianName} onChange={set('guardianName')} /></Field>
                    <Field label="Guardian phone" htmlFor="app-phone"><input id="app-phone" type="tel" className="field" required minLength={5} maxLength={30} value={formData.guardianPhone} onChange={set('guardianPhone')} /></Field>
                    <Field wide label="Home address" htmlFor="app-address"><textarea id="app-address" className="field" required rows={3} maxLength={300} value={formData.address} onChange={set('address')} /></Field>
                  </div>
                )}
                {step === 2 && (
                  <div>
                    <p className="field-label">Birth certificate or transcript (optional)</p>
                    <div className="upload">
                      <label htmlFor="app-doc-upload" className="button button-quiet">
                        {uploadingFile ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Upload size={18} aria-hidden="true" />}{uploadingFile ? 'Uploading…' : formData.documentUrl ? 'Choose another file' : 'Choose file'}
                      </label>
                      <input id="app-doc-upload" type="file" className="sr-only" disabled={uploadingFile} onChange={(e) => void handleNewFileUpload(e)} />
                      {formData.documentUrl
                        ? <a className="text-link" href={formData.documentUrl} target="_blank" rel="noopener noreferrer">{uploadedFileName ?? 'Document uploaded'}</a>
                        : <span className="sub">You can also send the application without one.</span>}
                    </div>
                  </div>
                )}
                <div className="modal-actions">
                  <button type="button" className="button button-quiet" onClick={() => (step ? setStep(step - 1) : setShowNewForm(false))}>{step ? 'Back' : 'Cancel'}</button>
                  <button type="submit" className="button button-primary" disabled={submittingApp || uploadingFile}>
                    {submittingApp && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
                    {step < STEPS.length - 1 ? 'Continue' : submittingApp ? 'Sending…' : 'Send application'}
                  </button>
                </div>
              </form>
            )}

            {loadingApps ? <Loading>Loading your applications…</Loading>
              : applications.length === 0 ? !showNewForm && <Empty Icon={FileText} title="No applications yet">Select New application to apply for a place.</Empty>
              : applications.map((app) => (
                <article key={app.id} className="panel app-card">
                  <div>
                    <h2>{app.studentData.studentFirstName} {app.studentData.studentLastName}</h2>
                    <div className="app-meta"><StatusBadge status={app.status} /><span className="sub">{app.referenceCode}</span></div>
                    <p className="sub" style={{ marginTop: '.7rem' }}>{app.studentData.gradeApplyingFor}. Updated {longDate(app.updatedAt)}.</p>
                    {app.studentData.documentUrl && <a className="text-link" href={app.studentData.documentUrl} target="_blank" rel="noopener noreferrer">View document</a>}
                  </div>
                  <SchoolPath status={app.status} name={app.studentData.studentFirstName} />
                  {app.status === 'CORRECTION_REQUESTED' && (
                    <div className="note full">
                      <strong>The school asked for a correction</strong>
                      <p>{app.adminNotes || 'Please check the fields below and update them.'}</p>
                      <div className="tags">{app.flaggedFields.map((field) => <span key={field} className="tag">{labelOf(field)}</span>)}</div>
                      <button type="button" className="button button-primary" onClick={() => openCorrectionModal(app)}><PencilLine size={18} aria-hidden="true" />Make the correction</button>
                    </div>
                  )}
                </article>
              ))}
          </div>
        </>
      )}

      {activeTab === 'students' && (
        <>
          <PageHead title="My children" actions={<RefreshButton busy={loadingStudents} onClick={() => void loadStudents()} />}>School records for children who have been enrolled.</PageHead>
          {loadingStudents ? <Loading>Loading records…</Loading>
            : students.length === 0 ? <Empty Icon={GraduationCap} title="No school records yet">When the school approves an application, your child’s record appears here.</Empty>
            : (
              <div className="split">{students.map((student) => (
                <article key={student.id} className="panel student-card">
                  <header>
                    <span className="avatar" aria-hidden="true">{student.firstName[0]}{student.lastName[0]}</span>
                    <div><h2>{student.firstName} {student.lastName}</h2><p className="sub">Admission number {student.admissionNumber}</p></div>
                    <span className={`status ${student.status === 'ACTIVE' ? 'status-good' : 'status-off'}`}>{student.status === 'ACTIVE' ? 'Active' : 'Transferred out'}</span>
                  </header>
                  <dl className="pairs">
                    <div><dt>Class</dt><dd>{student.currentClassName ?? student.currentClassId}</dd></div>
                    <div><dt>Date of birth</dt><dd>{longDate(student.dob)}</dd></div>
                    <div><dt>Gender</dt><dd>{genderLabel[student.gender]}</dd></div>
                    <div><dt>Guardian</dt><dd>{student.guardianName}</dd></div>
                    <div><dt>Phone</dt><dd>{student.guardianPhone}</dd></div>
                    <div><dt>Address</dt><dd>{student.address}</dd></div>
                  </dl>
                </article>
              ))}</div>
            )}
        </>
      )}

      {editingApp && (
        <Modal id="correction-dialog-title" busy={submittingCorrection || uploadingCorrectionFile} onClose={() => setEditingApp(null)}
          title="Make the correction" subtitle={`${editingApp.studentData.studentFirstName}, ${editingApp.referenceCode}`}>
          <form onSubmit={handleSubmitCorrection} className="form-grid">
            {editingApp.adminNotes && <p className="notice notice-warn">{editingApp.adminNotes}</p>}
            {EDITABLE_FIELD_ORDER.filter(({ key }) => editingApp.flaggedFields.includes(key)).map(({ key, label, type }) => {
              const id = `fix-${key}`;
              const value = String(correctionData[key] ?? '');
              const update = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setCorrectionData((p) => ({ ...p, [key]: e.target.value }));
              if (type === 'document') return (
                <div key={key}>
                  <p className="field-label">{label}</p>
                  <div className="upload">
                    <label htmlFor="fix-doc-upload" className="button button-quiet">
                      {uploadingCorrectionFile ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Upload size={18} aria-hidden="true" />}{uploadingCorrectionFile ? 'Uploading…' : 'Upload a new file'}
                    </label>
                    <input id="fix-doc-upload" type="file" className="sr-only" disabled={uploadingCorrectionFile} onChange={(e) => void handleCorrectionFileUpload(e)} />
                    {correctionData.documentUrl && <a className="text-link" href={correctionData.documentUrl} target="_blank" rel="noopener noreferrer">View current file <ExternalLink size={14} className="inline" aria-hidden="true" /></a>}
                  </div>
                </div>
              );
              return (
                <Field key={key} label={label} htmlFor={id}>
                  {type === 'gender' ? <select id={id} className="field" value={value} onChange={update}>{genderOptions}</select>
                    : type === 'textarea' ? <textarea id={id} className="field" rows={3} required value={value} onChange={update} />
                    : <input id={id} type={type} className="field" required={key !== 'previousSchool'} value={value} onChange={update} />}
                </Field>
              );
            })}
            <details>
              <summary className="text-link">See the rest of the application</summary>
              <dl className="pairs" style={{ marginTop: '1rem' }}>
                {EDITABLE_FIELD_ORDER.filter(({ key }) => key !== 'documentUrl' && !editingApp.flaggedFields.includes(key)).map(({ key, label }) => (
                  <div key={key}><dt>{label}</dt><dd>{key === 'gender' ? genderLabel[editingApp.studentData.gender] : key === 'dob' ? longDate(editingApp.studentData.dob) : editingApp.studentData[key] || 'Not given'}</dd></div>
                ))}
              </dl>
            </details>
            <div className="modal-actions" style={{ marginTop: 0 }}>
              <button type="button" className="button button-quiet" disabled={submittingCorrection || uploadingCorrectionFile} onClick={() => setEditingApp(null)}>Cancel</button>
              <button type="submit" className="button button-primary" disabled={submittingCorrection || uploadingCorrectionFile}>
                {submittingCorrection ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}{submittingCorrection ? 'Sending…' : 'Send correction'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </PortalShell>
  );
}
