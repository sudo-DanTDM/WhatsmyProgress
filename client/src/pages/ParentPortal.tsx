import { Dialog } from '../components/Dialog';
import React, { useCallback, useEffect, useState } from 'react';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { PortalShell } from '../components/PortalShell';
import { StatusBadge } from '../components/StatusBadge';
import { storage } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, parentApi } from '../services/api';
import type {
  EnrolmentApplication,
  StudentApplicationData,
  StudentRecord,
} from '../types/contract';

type ParentTab = 'applications' | 'students';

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
  { key: 'studentFirstName', label: 'Student First Name', type: 'text' },
  { key: 'studentLastName', label: 'Student Last Name', type: 'text' },
  { key: 'dob', label: 'Date of Birth', type: 'date' },
  { key: 'gender', label: 'Gender', type: 'gender' },
  { key: 'gradeApplyingFor', label: 'Grade Applying For', type: 'text' },
  { key: 'guardianName', label: 'Guardian Name', type: 'text' },
  { key: 'guardianPhone', label: 'Guardian Phone', type: 'text' },
  { key: 'previousSchool', label: 'Previous School', type: 'text' },
  { key: 'address', label: 'Home Address', type: 'textarea' },
  { key: 'documentUrl', label: 'Supporting Document', type: 'document' },
];

export function ParentPortal() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<ParentTab>('applications');

  // Applications & Students state
  const [applications, setApplications] = useState<EnrolmentApplication[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(true);

  // New Enrolment Application Form
  const [showNewForm, setShowNewForm] = useState(false);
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

  return (
    <PortalShell>
      <main className="workspace-main workspace-main-narrow">
        <header className="workspace-heading">
          <h1>Family portal</h1>
          <p>Track enrolment applications and find your child’s school records.</p>
        </header>

        <nav className="workspace-tabs" aria-label="Family portal">
          <button type="button" onClick={() => setActiveTab('applications')} aria-pressed={activeTab === 'applications'}>
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Applications
          </button>
          <button type="button" onClick={() => setActiveTab('students')} aria-pressed={activeTab === 'students'}>
            <UserCheck className="h-4 w-4" aria-hidden="true" />
            Student profiles
          </button>
        </nav>

        {/* TAB 1: Enrolment Applications */}
        {activeTab === 'applications' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-sans text-lg font-semibold text-ink">
                Your Applications
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadApplications()}
                  disabled={loadingApps}
                  className="button button-secondary py-2 px-4 text-xs"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingApps ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewForm((prev) => !prev)}
                  className="button button-primary py-2 px-5 text-xs"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {showNewForm ? 'Hide Application Form' : 'New Enrolment Application'}
                  </span>
                </button>
              </div>
            </div>

            {/* New Enrolment Application Form */}
            {showNewForm && (
              <form
                onSubmit={handleSubmitApplication}
                className="panel space-y-5 p-5 sm:p-7"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="font-sans text-lg font-semibold text-ink">
                      New Enrolment Application
                    </h3>
                    <p className="text-xs text-muted">
                      Complete all required student and guardian details below.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewForm(false)}
                    className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
                    aria-label="Close form"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="app-first" className="field-label">
                      Student First Name *
                    </label>
                    <input
                      id="app-first"
                      type="text"
                      required
                      value={formData.studentFirstName}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, studentFirstName: e.target.value }))
                      }
                      placeholder="Aarav"
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="app-last" className="field-label">
                      Student Last Name *
                    </label>
                    <input
                      id="app-last"
                      type="text"
                      required
                      value={formData.studentLastName}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, studentLastName: e.target.value }))
                      }
                      placeholder="Sharma"
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="app-dob" className="field-label">
                      Date of Birth *
                    </label>
                    <input
                      id="app-dob"
                      type="date"
                      required
                      value={formData.dob}
                      onChange={(e) => setFormData((p) => ({ ...p, dob: e.target.value }))}
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="app-gender" className="field-label">
                      Gender *
                    </label>
                    <select
                      id="app-gender"
                      required
                      value={formData.gender}
                      onChange={(e) =>
                        setFormData((p) => ({
                          ...p,
                          gender: e.target.value as StudentApplicationData['gender'],
                        }))
                      }
                      className="field"
                    >
                      <option value="FEMALE">Female</option>
                      <option value="MALE">Male</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="app-grade" className="field-label">
                      Grade Applying For *
                    </label>
                    <input
                      id="app-grade"
                      type="text"
                      required
                      value={formData.gradeApplyingFor}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, gradeApplyingFor: e.target.value }))
                      }
                      placeholder="Grade 6"
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="app-prev-school" className="field-label">
                      Previous School (Optional)
                    </label>
                    <input
                      id="app-prev-school"
                      type="text"
                      value={formData.previousSchool ?? ''}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, previousSchool: e.target.value }))
                      }
                      placeholder="Oakridge Elementary"
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="app-guardian" className="field-label">
                      Guardian Full Name *
                    </label>
                    <input
                      id="app-guardian"
                      type="text"
                      required
                      value={formData.guardianName}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, guardianName: e.target.value }))
                      }
                      placeholder="Priya Sharma"
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="app-phone" className="field-label">
                      Guardian Phone *
                    </label>
                    <input
                      id="app-phone"
                      type="tel"
                      required
                      value={formData.guardianPhone}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, guardianPhone: e.target.value }))
                      }
                      placeholder="+1 555-0192"
                      className="field"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="app-address" className="field-label">
                    Residential Address *
                  </label>
                  <textarea
                    id="app-address"
                    required
                    rows={2}
                    value={formData.address}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, address: e.target.value }))
                    }
                    placeholder="742 Evergreen Terrace"
                    className="field resize-none"
                  />
                </div>

                {/* Firebase Storage Upload */}
                <div className="rounded-xl border border-dashed border-line bg-canvas p-4">
                  <label htmlFor="app-doc-upload" className="field-label">
                    Supporting Document (Birth Certificate / Transcript)
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <label
                      htmlFor="app-doc-upload"
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-accent/40 bg-white px-4 py-2 font-sans text-xs font-semibold text-accent transition-colors hover:bg-accent-soft"
                    >
                      {uploadingFile ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>{uploadingFile ? 'Uploading...' : 'Choose File'}</span>
                    </label>
                    <input
                      id="app-doc-upload"
                      type="file"
                      onChange={(e) => void handleNewFileUpload(e)}
                      disabled={uploadingFile}
                      className="sr-only"
                    />
                    {formData.documentUrl && (
                      <a
                        href={formData.documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:underline"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{uploadedFileName ?? 'Document uploaded'}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewForm(false)}
                    className="button button-secondary py-2 px-5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingApp || uploadingFile}
                    className="button button-primary py-2.5 px-6 text-xs"
                  >
                    {submittingApp ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Submit Application</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Applications List */}
            {loadingApps ? (
              <div className="panel flex items-center justify-center gap-3 py-16 text-sm text-muted">
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
                <span>Loading applications...</span>
              </div>
            ) : applications.length === 0 ? (
              <div className="panel px-6 py-16 text-center">
                <FileText className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 font-sans text-base font-semibold text-ink">
                  No enrolment applications yet
                </p>
                <p className="mt-1 text-xs text-muted">
                  Tap &ldquo;New Enrolment Application&rdquo; above to begin.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {applications.map((app) => (
                  <article
                    key={app.id}
                    className="panel border-l-4 border-l-accent p-5 sm:p-6"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div>
                        <h3 className="mb-2 font-sans text-xl font-bold text-ink">
                          {app.studentData.studentFirstName} {app.studentData.studentLastName}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="rounded bg-accent-soft/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-ink">
                            {app.referenceCode}
                          </span>
                          <StatusBadge status={app.status} />
                        </div>

                        <p className="mt-0.5 text-xs text-muted">
                          Applying for <strong>{app.studentData.gradeApplyingFor}</strong>{' '}
                          &bull; DOB: {app.studentData.dob} &bull; Guardian:{' '}
                          {app.studentData.guardianName}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {app.studentData.documentUrl && (
                          <a
                            href={app.studentData.documentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="button button-secondary py-1.5 px-3.5 text-xs"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Document</span>
                          </a>
                        )}
                        {app.status === 'CORRECTION_REQUESTED' && (
                          <button
                            type="button"
                            onClick={() => openCorrectionModal(app)}
                            className="button button-primary py-2 px-4 text-xs"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>Fix Flagged Fields</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {app.status === 'CORRECTION_REQUESTED' && (
                      <div className="notes mt-4 border border-amber-200 bg-amber-50/80">
                        <p className="font-sans text-xs font-semibold uppercase tracking-wider text-amber-900">
                          School Review Notes
                        </p>
                        <p className="mt-1 text-sm text-amber-950">
                          {app.adminNotes || 'Please review and update the flagged fields.'}
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {app.flaggedFields.map((field) => (
                            <span
                              key={EDITABLE_FIELD_ORDER.find(({ key }) => key === field)?.label ?? field}
                              className="rounded-full border border-amber-200 bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-800"
                            >
                              {field}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Admitted Student Profile */}
        {activeTab === 'students' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-sans text-lg font-semibold text-ink">
                Admitted Student Profiles
              </h2>
              <button
                type="button"
                onClick={() => void loadStudents()}
                disabled={loadingStudents}
                className="button button-secondary py-2 px-4 text-xs"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingStudents ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            {loadingStudents ? (
              <div className="panel flex items-center justify-center gap-3 py-16 text-sm text-muted">
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
                <span>Loading student profiles...</span>
              </div>
            ) : students.length === 0 ? (
              <div className="panel px-6 py-16 text-center">
                <Award className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 font-sans text-base font-semibold text-ink">
                  No admitted student records yet
                </p>
                <p className="mt-1 text-xs text-muted">
                  Once your application is approved by the school, your child&apos;s official
                  student card will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {students.map((student) => (
                  <article
                    key={student.id}
                    className="panel overflow-hidden p-6"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                      <div className="flex items-center gap-3.5">
                        <div className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
                          <GraduationCap className="h-6 w-6" />
                        </div>
                        <div>
                          <h3 className="font-sans text-lg font-bold text-ink">
                            {student.firstName} {student.lastName}
                          </h3>
                          <p className="font-mono text-xs font-semibold text-accent">
                            Admission #: {student.admissionNumber}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`rounded-full border px-3 py-1 font-sans text-xs font-semibold ${
                          student.status === 'ACTIVE'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {student.status}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-lg bg-accent-soft p-3">
                        <span className="block font-sans text-[10px] font-semibold uppercase tracking-wider text-accent">
                          Assigned Class
                        </span>
                        <span className="mt-1 block font-sans text-sm font-bold text-ink">
                          {student.currentClassName ?? student.currentClassId}
                        </span>
                      </div>
                      <div className="rounded-lg bg-accent-soft/60 p-3">
                        <span className="block font-sans text-[10px] font-semibold uppercase tracking-wider text-muted">
                          DOB &amp; Gender
                        </span>
                        <span className="mt-1 block font-medium text-ink">
                          {student.dob} &bull; {student.gender}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1.5 text-xs text-muted">
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-3.5 w-3.5 text-accent" />
                        <span>Guardian: {student.guardianName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-accent" />
                        <span>{student.guardianPhone}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                        <span>{student.address}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Fix Flagged Fields Modal */}
      {editingApp && (
        <Dialog labelledBy="correction-dialog-title" busy={submittingCorrection || uploadingCorrectionFile} onClose={() => setEditingApp(null)}>
          <div className="panel flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-line bg-canvas px-6 py-4">
              <div>
                <h3 id="correction-dialog-title" className="font-sans text-lg font-semibold text-ink">
                  Fix Flagged Fields &mdash; {editingApp.referenceCode}
                </h3>
                <p className="text-xs text-muted">
                  Only fields flagged by the school are editable. Locked fields are read-only.
                </p>
              </div>
              <button
                type="button"
                disabled={submittingCorrection || uploadingCorrectionFile} onClick={() => setEditingApp(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-white"
                aria-label="Close correction modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCorrection} className="space-y-5 overflow-y-auto p-6">
              {editingApp.adminNotes && (
                <div className="notes border border-amber-300 bg-amber-50">
                  <p className="flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-wider text-amber-900">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Admin Notes
                  </p>
                  <p className="mt-1 text-sm text-amber-950">{editingApp.adminNotes}</p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[...EDITABLE_FIELD_ORDER].sort((a, b) => Number(editingApp.flaggedFields.includes(b.key)) - Number(editingApp.flaggedFields.includes(a.key))).map(({ key, label, type }) => {
                  const isEditable = editingApp.flaggedFields.includes(key);
                  const value = correctionData[key] ?? '';

                  return (
                    <div
                      key={key}
                      className={`${
                        type === 'textarea' || type === 'document' ? 'sm:col-span-2' : ''
                      } rounded-xl border p-3 ${
                        isEditable
                          ? 'border-amber-300 bg-amber-50/40'
                          : 'border-slate-200/70 bg-slate-50/70'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`fix-${key}`}
                          className="font-sans text-xs font-semibold uppercase tracking-wider text-ink"
                        >
                          {label}
                        </label>
                        {isEditable ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-sans text-[10px] font-semibold text-amber-900">
                            Editable
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-200/70 px-2 py-0.5 font-sans text-[10px] font-medium text-slate-600">
                            Locked
                          </span>
                        )}
                      </div>

                      {type === 'gender' ? (
                        <select
                          id={`fix-${key}`}
                          disabled={!isEditable}
                          value={correctionData.gender}
                          onChange={(e) =>
                            setCorrectionData((p) => ({
                              ...p,
                              gender: e.target.value as StudentApplicationData['gender'],
                            }))
                          }
                          className="field"
                        >
                          <option value="FEMALE">Female</option>
                          <option value="MALE">Male</option>
                          <option value="OTHER">Other</option>
                        </select>
                      ) : type === 'textarea' ? (
                        <textarea
                          id={`fix-${key}`}
                          rows={2}
                          disabled={!isEditable}
                          required={isEditable}
                          value={String(value)}
                          onChange={(e) =>
                            setCorrectionData((p) => ({ ...p, [key]: e.target.value }))
                          }
                          className="field resize-none"
                        />
                      ) : type === 'document' ? (
                        <div className="space-y-2">
                          {correctionData.documentUrl && (
                            <a
                              href={correctionData.documentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>Current Document</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {isEditable && (
                            <div>
                              <label
                                htmlFor="fix-doc-upload"
                                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-amber-300 bg-white px-3.5 py-1.5 font-sans text-xs font-semibold text-amber-900 hover:bg-amber-50"
                              >
                                {uploadingCorrectionFile ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Upload className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {uploadingCorrectionFile
                                    ? 'Uploading...'
                                    : 'Upload Replacement Document'}
                                </span>
                              </label>
                              <input
                                id="fix-doc-upload"
                                type="file"
                                disabled={uploadingCorrectionFile}
                                onChange={(e) => void handleCorrectionFileUpload(e)}
                                className="sr-only"
                              />
                            </div>
                          )}
                        </div>
                      ) : (
                        <input
                          id={`fix-${key}`}
                          type={type}
                          disabled={!isEditable}
                          required={isEditable && key !== 'previousSchool'}
                          value={String(value)}
                          onChange={(e) =>
                            setCorrectionData((p) => ({ ...p, [key]: e.target.value }))
                          }
                          className="field"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={submittingCorrection || uploadingCorrectionFile} onClick={() => setEditingApp(null)}
                  className="button button-secondary py-2 px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCorrection || uploadingCorrectionFile}
                  className="button button-primary py-2.5 px-6 text-xs"
                >
                  {submittingCorrection ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Resubmitting...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Resubmit Corrections</span>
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
