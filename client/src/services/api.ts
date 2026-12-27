import { auth } from '../config/firebase';
import type {
  ApplicationStatus,
  AttendanceSheet,
  AttendanceStatus,
  EnrolmentApplication,
  ExternalRosterResponse,
  SchoolClass,
  SchoolTenant,
  StudentApplicationData,
  StudentRecord,
  UserProfile,
} from '../types/contract';

export class ApiError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(message: string, code = 'UNKNOWN_ERROR', status = 500) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

interface RequestOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>;
}

function isUnauthenticatedRoute(path: string): boolean {
  return path.startsWith('/api/v1/public/') || path.startsWith('/api/v1/external/');
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers ?? {}),
  };

  if (options.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (!isUnauthenticatedRoute(path)) {
    const currentUser = auth.currentUser;
    if (currentUser) {
      const token = await currentUser.getIdToken();
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new ApiError('Could not connect to the school service. Please try again.', 'NETWORK_ERROR', 0);
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const payload: unknown = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    if (
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      payload.error &&
      typeof payload.error === 'object'
    ) {
      const errObj = payload.error as { code?: unknown; message?: unknown };
      const code = typeof errObj.code === 'string' ? errObj.code : `HTTP_${response.status}`;
      const message =
        typeof errObj.message === 'string'
          ? errObj.message
          : `Request failed with status ${response.status}`;
      throw new ApiError(message, code, response.status);
    }

    throw new ApiError(
      response.status >= 500
        ? 'The school service is temporarily unavailable. Please try again.'
        : `The school service returned an error (${response.status}).`,
      `HTTP_${response.status}`,
      response.status
    );
  }

  if (payload === null) {
    throw new ApiError('The school service returned an invalid response. Please try again.', 'INVALID_RESPONSE', response.status);
  }

  return payload as T;
}

export function getErrorMessage(err: unknown, fallback = 'An unexpected error occurred.'): string {
  if (err instanceof ApiError) {
    return err.message;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

// -----------------------------------------------------------------------------
// 1. Auth
// -----------------------------------------------------------------------------
export const authApi = {
  getMe: () => request<{ user: UserProfile }>('/api/v1/auth/me'),
};

// -----------------------------------------------------------------------------
// 2. Ultra Admin (ULTRA_ADMIN)
// -----------------------------------------------------------------------------
export const ultraApi = {
  createSchool: (body: {
    name: string;
    code: string;
    address: string;
    contactEmail: string;
  }) =>
    request<{ school: SchoolTenant }>('/api/v1/ultra/schools', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getSchools: () => request<{ schools: SchoolTenant[] }>('/api/v1/ultra/schools'),

  updateSchoolStatus: (schoolId: string, status: 'ACTIVE' | 'SUSPENDED') =>
    request<{ school: SchoolTenant }>(`/api/v1/ultra/schools/${encodeURIComponent(schoolId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  createSchoolAdmin: (
    schoolId: string,
    body: { name: string; email: string; password: string }
  ) =>
    request<{ admin: UserProfile }>(`/api/v1/ultra/schools/${encodeURIComponent(schoolId)}/admins`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getSchoolAdmins: (schoolId: string) =>
    request<{ admins: UserProfile[] }>(`/api/v1/ultra/schools/${encodeURIComponent(schoolId)}/admins`),
};

// -----------------------------------------------------------------------------
// 3. School Management (SCHOOL_ADMIN)
// -----------------------------------------------------------------------------
export const schoolApi = {
  createClass: (body: { name: string; grade: string; section: string; teacherId?: string }) =>
    request<{ class: SchoolClass }>('/api/v1/school/classes', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getClasses: () => request<{ classes: SchoolClass[] }>('/api/v1/school/classes'),

  createTeacher: (body: {
    name: string;
    email: string;
    password: string;
    assignedClassIds: string[];
  }) =>
    request<{ teacher: UserProfile }>('/api/v1/school/teachers', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getTeachers: () => request<{ teachers: UserProfile[] }>('/api/v1/school/teachers'),

  getApplications: (status?: ApplicationStatus | '') => {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return request<{ applications: EnrolmentApplication[] }>(`/api/v1/school/applications${query}`);
  },

  requestCorrection: (
    applicationId: string,
    body: { flaggedFields: string[]; adminNotes: string }
  ) =>
    request<{ application: EnrolmentApplication }>(
      `/api/v1/school/applications/${encodeURIComponent(applicationId)}/request-correction`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  approveApplication: (applicationId: string, classId: string) =>
    request<{ application: EnrolmentApplication; student: StudentRecord }>(
      `/api/v1/school/applications/${encodeURIComponent(applicationId)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ classId }),
      }
    ),

  getStudents: (classId?: string) => {
    const query = classId ? `?classId=${encodeURIComponent(classId)}` : '';
    return request<{ students: StudentRecord[] }>(`/api/v1/school/students${query}`);
  },

  transferStudent: (studentId: string, targetClassId: string) =>
    request<{ student: StudentRecord }>(
      `/api/v1/school/students/${encodeURIComponent(studentId)}/transfer`,
      {
        method: 'POST',
        body: JSON.stringify({ targetClassId }),
      }
    ),

  createApiKey: (appName: string) =>
    request<{ id: string; apiKey: string }>('/api/v1/school/api-keys', {
      method: 'POST',
      body: JSON.stringify({ appName }),
    }),
};

// -----------------------------------------------------------------------------
// 4. Teacher's Management (TEACHER)
// -----------------------------------------------------------------------------
export const teacherApi = {
  getClasses: () => request<{ classes: SchoolClass[] }>('/api/v1/teacher/classes'),

  getClassRegister: (classId: string, date: string) =>
    request<{
      classInfo: SchoolClass;
      students: StudentRecord[];
      attendance: AttendanceSheet | null;
    }>(
      `/api/v1/teacher/classes/${encodeURIComponent(classId)}/register?date=${encodeURIComponent(
        date
      )}`
    ),

  saveAttendance: (
    classId: string,
    body: { date: string; records: Record<string, AttendanceStatus> }
  ) =>
    request<{ attendance: AttendanceSheet }>(
      `/api/v1/teacher/classes/${encodeURIComponent(classId)}/attendance`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),
};

// -----------------------------------------------------------------------------
// 5. Parent / Student Portal (PARENT)
// -----------------------------------------------------------------------------
export const parentApi = {
  createApplication: (body: StudentApplicationData) =>
    request<{ application: EnrolmentApplication }>('/api/v1/parent/applications', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getApplications: () =>
    request<{ applications: EnrolmentApplication[] }>('/api/v1/parent/applications'),

  updateApplication: (applicationId: string, body: Partial<StudentApplicationData>) =>
    request<{ application: EnrolmentApplication }>(
      `/api/v1/parent/applications/${encodeURIComponent(applicationId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    ),

  getStudents: () => request<{ students: StudentRecord[] }>('/api/v1/parent/students'),
};

// -----------------------------------------------------------------------------
// 6. External Attendance App
// -----------------------------------------------------------------------------
export const externalApi = {
  getRoster: (classId: string, apiKey: string) =>
    request<ExternalRosterResponse>(
      `/api/v1/external/rosters/${encodeURIComponent(classId)}`,
      {
        headers: {
          'X-API-Key': apiKey,
        },
      }
    ),
};

// -----------------------------------------------------------------------------
// 7. Hidden game leaderboard (public, no personal data)
// -----------------------------------------------------------------------------
export interface GameScore { name: string; score: number; distance: number; you: boolean }

export const gameApi = {
  getScores: (playerId: string) =>
    request<{ top: GameScore[] }>('/api/v1/public/game/scores', { headers: { 'X-Player-Id': playerId } }),

  setName: (playerId: string, name: string) =>
    request<{ name: string; top: GameScore[] }>('/api/v1/public/game/name', { method: 'POST', body: JSON.stringify({ playerId, name }) }),

  startRun: (playerId: string) =>
    request<{ run: string }>('/api/v1/public/game/runs', { method: 'POST', body: JSON.stringify({ playerId }) }),

  saveScore: (body: { run: string; playerId: string; name: string; distance: number; stars: number; close: number }) =>
    request<{ score: number; best: number; rank: number; top: GameScore[] }>('/api/v1/public/game/scores', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

// -----------------------------------------------------------------------------
// 8. Applying without an account
// -----------------------------------------------------------------------------
export type GuestFormData = Omit<StudentApplicationData, 'documentUrl'>;
export interface GuestApplication {
  referenceCode: string;
  schoolName: string;
  status: ApplicationStatus;
  studentData: GuestFormData;
  flaggedFields: (keyof StudentApplicationData)[];
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export const applyApi = {
  getSchools: () => request<{ schools: Array<{ id: string; name: string; code: string }> }>('/api/v1/public/schools'),

  send: (schoolId: string, studentData: GuestFormData) =>
    request<{ code: string; application: GuestApplication }>('/api/v1/public/apply/applications', {
      method: 'POST',
      body: JSON.stringify({ schoolId, studentData }),
    }),

  find: (code: string) =>
    request<{ application: GuestApplication }>('/api/v1/public/apply/applications/find', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  correct: (code: string, changes: Partial<GuestFormData>) =>
    request<{ application: GuestApplication }>('/api/v1/public/apply/applications/correct', {
      method: 'POST',
      body: JSON.stringify({ code, changes }),
    }),
};
