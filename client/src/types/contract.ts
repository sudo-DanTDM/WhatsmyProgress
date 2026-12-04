export type UserRole = 'ULTRA_ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'PARENT';

export type ApplicationStatus =
  | 'SUBMITTED'
  | 'CORRECTION_REQUESTED'
  | 'RESUBMITTED'
  | 'APPROVED'
  | 'REJECTED';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE';

export interface SchoolTenant {
  id: string;
  name: string;
  code: string;
  address: string;
  contactEmail: string;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  schoolId: string | null;
  schoolName?: string;
  assignedClassIds?: string[];
  createdAt: string;
}

export interface StudentApplicationData {
  studentFirstName: string;
  studentLastName: string;
  dob: string; // YYYY-MM-DD
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  gradeApplyingFor: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  previousSchool?: string;
  documentUrl?: string;
}

export interface EnrolmentApplication {
  id: string;
  referenceCode: string;
  schoolId: string;
  parentId: string;
  status: ApplicationStatus;
  studentData: StudentApplicationData;
  flaggedFields: (keyof StudentApplicationData)[];
  adminNotes?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentRecord {
  id: string;
  admissionNumber: string;
  schoolId: string;
  applicationId: string;
  parentId: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  guardianName: string;
  guardianPhone: string;
  address: string;
  currentClassId: string;
  currentClassName?: string;
  status: 'ACTIVE' | 'TRANSFERRED_OUT';
  createdAt: string;
  updatedAt: string;
}

export interface SchoolClass {
  id: string;
  schoolId: string;
  name: string;
  grade: string;
  section: string;
  teacherId: string;
  teacherName: string;
}

export interface AttendanceSheet {
  id: string;
  schoolId: string;
  classId: string;
  date: string;
  markedBy: string;
  records: Record<string, AttendanceStatus>;
  updatedAt: string;
}

export interface PublicSchoolSummary {
  id: string;
  name: string;
  code: string;
}

export interface ExternalRosterStudent {
  studentId: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
}

export interface ExternalRosterResponse {
  schoolId: string;
  classId: string;
  className: string;
  syncedAt: string;
  roster: ExternalRosterStudent[];
}
