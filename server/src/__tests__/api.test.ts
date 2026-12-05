import crypto from 'crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type StoreMap = Map<string, Map<string, Record<string, unknown>>>;

const { mockStore, mockAuthUsers, mockTokens } = vi.hoisted(() => ({
  mockStore: new Map<string, Map<string, Record<string, unknown>>>(),
  mockAuthUsers: new Map<string, { uid: string; email: string; displayName: string }>(),
  mockTokens: new Map<string, { uid: string; email?: string }>(),
}));

let autoIdCounter = 1;

function getCollectionMap(name: string): Map<string, Record<string, unknown>> {
  let col = mockStore.get(name);
  if (!col) {
    col = new Map();
    mockStore.set(name, col);
  }
  return col;
}

function clone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function makeDocSnapshot(id: string, data: Record<string, unknown> | undefined) {
  return {
    id,
    exists: data !== undefined,
    data: () => (data ? clone(data) : undefined),
  };
}

function makeDocRef(collectionName: string, docId?: string) {
  const id = docId ?? `auto-${autoIdCounter++}`;
  return {
    id,
    path: `${collectionName}/${id}`,
    async get() {
      const col = getCollectionMap(collectionName);
      return makeDocSnapshot(id, col.get(id));
    },
    async set(data: Record<string, unknown>, options?: { merge?: boolean }) {
      const col = getCollectionMap(collectionName);
      if (options?.merge && col.has(id)) {
        col.set(id, { ...col.get(id), ...clone(data) });
      } else {
        col.set(id, clone(data));
      }
    },
    async update(data: Record<string, unknown>) {
      const col = getCollectionMap(collectionName);
      const existing = col.get(id);
      if (!existing) {
        throw new Error(`Document ${collectionName}/${id} does not exist`);
      }
      const next = { ...existing };
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === 'object' && '__arrayUnion' in v) {
          const prevArr = Array.isArray(next[k]) ? (next[k] as unknown[]) : [];
          const additions = (v as { __arrayUnion: unknown[] }).__arrayUnion;
          next[k] = Array.from(new Set([...prevArr, ...additions]));
        } else {
          next[k] = clone(v);
        }
      }
      col.set(id, next);
    },
  };
}

interface Filter {
  field: string;
  op: string;
  value: unknown;
}

function makeQuery(
  collectionName: string,
  filters: Filter[] = [],
  orderField?: string,
  orderDir: 'asc' | 'desc' = 'asc',
  limitCount?: number
) {
  return {
    where(field: string, op: string, value: unknown) {
      return makeQuery(
        collectionName,
        [...filters, { field, op, value }],
        orderField,
        orderDir,
        limitCount
      );
    },
    orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
      return makeQuery(collectionName, filters, field, dir, limitCount);
    },
    limit(n: number) {
      return makeQuery(collectionName, filters, orderField, orderDir, n);
    },
    async get() {
      const col = getCollectionMap(collectionName);
      let docs = Array.from(col.entries()).map(([id, data]) => ({ id, data }));
      for (const f of filters) {
        docs = docs.filter(({ data }) => {
          if (f.op === '==') return data[f.field] === f.value;
          return true;
        });
      }
      if (orderField) {
        docs.sort((a, b) => {
          const av = String(a.data[orderField] ?? '');
          const bv = String(b.data[orderField] ?? '');
          return orderDir === 'desc' ? bv.localeCompare(av) : av.localeCompare(bv);
        });
      }
      if (limitCount !== undefined) {
        docs = docs.slice(0, limitCount);
      }
      const snapshots = docs.map((d) => makeDocSnapshot(d.id, d.data));
      return {
        empty: snapshots.length === 0,
        docs: snapshots,
      };
    },
  };
}

vi.mock('firebase-admin/firestore', () => ({
  FieldValue: {
    arrayUnion: (...items: unknown[]) => ({ __arrayUnion: items }),
  },
}));

vi.mock('../config/firebase', () => {
  const db = {
    collection(name: string) {
      return {
        doc: (id?: string) => makeDocRef(name, id),
        where: (field: string, op: string, value: unknown) =>
          makeQuery(name, [{ field, op, value }]),
        orderBy: (field: string, dir: 'asc' | 'desc' = 'asc') =>
          makeQuery(name, [], field, dir),
      };
    },
    batch() {
      const ops: Array<() => Promise<void>> = [];
      return {
        set(ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) {
          ops.push(() => ref.set(data));
        },
        update(ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) {
          ops.push(() => ref.update(data));
        },
        async commit() {
          for (const op of ops) {
            await op();
          }
        },
      };
    },
    async runTransaction<T>(
      fn: (tx: {
        get: (ref: ReturnType<typeof makeDocRef>) => Promise<ReturnType<typeof makeDocSnapshot>>;
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => void;
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => void;
      }) => Promise<T>
    ): Promise<T> {
      const writes: Array<() => Promise<void>> = [];
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          writes.push(() => ref.set(data));
        },
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          writes.push(() => ref.update(data));
        },
      };
      const result = await fn(tx);
      for (const write of writes) {
        await write();
      }
      return result;
    },
  };

  const auth = {
    async verifyIdToken(token: string) {
      const decoded = mockTokens.get(token);
      if (!decoded) {
        throw new Error('Invalid token');
      }
      return decoded;
    },
    async createUser({
      email,
      displayName,
    }: {
      email: string;
      password: string;
      displayName: string;
    }) {
      for (const user of mockAuthUsers.values()) {
        if (user.email === email) {
          const err = new Error('Email exists') as Error & { code: string };
          err.code = 'auth/email-already-exists';
          throw err;
        }
      }
      const uid = `uid-${autoIdCounter++}`;
      const record = { uid, email, displayName };
      mockAuthUsers.set(uid, record);
      return record;
    },
    async deleteUser(uid: string) {
      mockAuthUsers.delete(uid);
    },
    async getUser(uid: string) {
      const user = mockAuthUsers.get(uid);
      if (!user) throw new Error('User not found');
      return user;
    },
  };

  return { db, auth, admin: {} };
});

import { app } from '../index';

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function seedBaseline() {
  (mockStore as StoreMap).clear();
  mockAuthUsers.clear();
  mockTokens.clear();
  autoIdCounter = 1;

  const now = '2026-01-01T00:00:00.000Z';

  getCollectionMap('schools').set('sch-1', {
    id: 'sch-1',
    name: 'Green Valley High',
    code: 'GVS-01',
    address: '42 Evergreen Ave',
    contactEmail: 'office@greenvalley.edu',
    status: 'ACTIVE',
    createdAt: now,
  });

  getCollectionMap('schools').set('sch-2', {
    id: 'sch-2',
    name: 'Suspended Academy',
    code: 'SUS-02',
    address: '99 Closed Rd',
    contactEmail: 'admin@suspended.edu',
    status: 'SUSPENDED',
    createdAt: now,
  });

  getCollectionMap('classes').set('cls-6a', {
    id: 'cls-6a',
    schoolId: 'sch-1',
    name: 'Class 6A',
    grade: '6',
    section: 'A',
    teacherId: 'uid-teacher',
    teacherName: 'Alice Teacher',
  });

  getCollectionMap('classes').set('cls-6b', {
    id: 'cls-6b',
    schoolId: 'sch-1',
    name: 'Class 6B',
    grade: '6',
    section: 'B',
    teacherId: '',
    teacherName: '',
  });

  getCollectionMap('users').set('uid-ultra', {
    uid: 'uid-ultra',
    email: 'ultra@platform.com',
    name: 'Ultra Admin',
    role: 'ULTRA_ADMIN',
    schoolId: null,
    createdAt: now,
  });

  getCollectionMap('users').set('uid-admin', {
    uid: 'uid-admin',
    email: 'admin@greenvalley.edu',
    name: 'School Admin',
    role: 'SCHOOL_ADMIN',
    schoolId: 'sch-1',
    createdAt: now,
  });

  getCollectionMap('users').set('uid-suspended-admin', {
    uid: 'uid-suspended-admin',
    email: 'admin@suspended.edu',
    name: 'Suspended Admin',
    role: 'SCHOOL_ADMIN',
    schoolId: 'sch-2',
    createdAt: now,
  });

  getCollectionMap('users').set('uid-teacher', {
    uid: 'uid-teacher',
    email: 'teacher6a@greenvalley.edu',
    name: 'Alice Teacher',
    role: 'TEACHER',
    schoolId: 'sch-1',
    assignedClassIds: ['cls-6a'],
    createdAt: now,
  });

  getCollectionMap('users').set('uid-parent', {
    uid: 'uid-parent',
    email: 'parent@example.com',
    name: 'Jordan Parent',
    role: 'PARENT',
    schoolId: 'sch-1',
    createdAt: now,
  });

  getCollectionMap('apiKeys').set('key-1', {
    id: 'key-1',
    keyHash: sha256('sk_live_test_key'),
    schoolId: 'sch-1',
    appName: 'Attendance Sync',
    active: true,
    createdAt: now,
  });

  mockTokens.set('tok-ultra', { uid: 'uid-ultra', email: 'ultra@platform.com' });
  mockTokens.set('tok-admin', { uid: 'uid-admin', email: 'admin@greenvalley.edu' });
  mockTokens.set('tok-suspended-admin', {
    uid: 'uid-suspended-admin',
    email: 'admin@suspended.edu',
  });
  mockTokens.set('tok-teacher', { uid: 'uid-teacher', email: 'teacher6a@greenvalley.edu' });
  mockTokens.set('tok-parent', { uid: 'uid-parent', email: 'parent@example.com' });
  mockTokens.set('tok-new-parent', { uid: 'uid-new-parent', email: 'newparent@example.com' });
}

describe('Unified School Portal Backend API', () => {
  beforeEach(() => {
    seedBaseline();
  });

  it('lists only ACTIVE schools on GET /api/v1/public/schools', async () => {
    const res = await request(app).get('/api/v1/public/schools');
    expect(res.status).toBe(200);
    expect(res.body.schools).toEqual([
      { id: 'sch-1', name: 'Green Valley High', code: 'GVS-01' },
    ]);
  });

  it('rejects requests from users belonging to a SUSPENDED school with 403 SCHOOL_SUSPENDED', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer tok-suspended-admin');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SCHOOL_SUSPENDED');
  });

  it('registers a new parent via POST /api/v1/auth/register-parent', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register-parent')
      .set('Authorization', 'Bearer tok-new-parent')
      .send({ name: 'New Parent', schoolId: 'sch-1' });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      uid: 'uid-new-parent',
      role: 'PARENT',
      schoolId: 'sch-1',
      schoolName: 'Green Valley High',
    });
  });

  it('completes full enrolment lifecycle: submit -> flag correction -> reject unflagged edit -> resubmit -> approve -> transfer -> teacher attendance -> external roster', async () => {
    // 1. Parent submits application
    const submitRes = await request(app)
      .post('/api/v1/parent/applications')
      .set('Authorization', 'Bearer tok-parent')
      .send({
        studentFirstName: 'Maya',
        studentLastName: 'Rivera',
        dob: '2014-05-12',
        gender: 'FEMALE',
        gradeApplyingFor: '6',
        guardianName: 'Jordan Rivera',
        guardianPhone: '+15550199',
        address: '101 Maple Street',
      });

    expect(submitRes.status).toBe(201);
    const appId = submitRes.body.application.id as string;
    expect(submitRes.body.application.status).toBe('SUBMITTED');
    expect(submitRes.body.application.referenceCode).toMatch(/^APP-2026-/);

    // 2. School Admin flags address for correction
    const flagRes = await request(app)
      .post(`/api/v1/school/applications/${appId}/request-correction`)
      .set('Authorization', 'Bearer tok-admin')
      .send({
        flaggedFields: ['address'],
        adminNotes: 'Please include apartment number.',
      });

    expect(flagRes.status).toBe(200);
    expect(flagRes.body.application.status).toBe('CORRECTION_REQUESTED');

    // 3. Parent attempts to edit an UNFLAGGED field -> 400 UNFLAGGED_FIELD_EDIT
    const badPatch = await request(app)
      .patch(`/api/v1/parent/applications/${appId}`)
      .set('Authorization', 'Bearer tok-parent')
      .send({ studentFirstName: 'Tampered' });

    expect(badPatch.status).toBe(400);
    expect(badPatch.body.error.code).toBe('UNFLAGGED_FIELD_EDIT');

    // 4. Parent edits only the flagged field -> RESUBMITTED
    const goodPatch = await request(app)
      .patch(`/api/v1/parent/applications/${appId}`)
      .set('Authorization', 'Bearer tok-parent')
      .send({ address: '101 Maple Street, Apt 4B' });

    expect(goodPatch.status).toBe(200);
    expect(goodPatch.body.application.status).toBe('RESUBMITTED');
    expect(goodPatch.body.application.flaggedFields).toEqual([]);
    expect(goodPatch.body.application.studentData.address).toBe('101 Maple Street, Apt 4B');

    // 5. School Admin approves application atomically into cls-6a
    const approveRes = await request(app)
      .post(`/api/v1/school/applications/${appId}/approve`)
      .set('Authorization', 'Bearer tok-admin')
      .send({ classId: 'cls-6a' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.application.status).toBe('APPROVED');
    expect(approveRes.body.student.admissionNumber).toMatch(/^ADM-2026-/);
    expect(approveRes.body.student.currentClassId).toBe('cls-6a');
    expect(approveRes.body.student.address).toBe('101 Maple Street, Apt 4B');
    const studentId = approveRes.body.student.id as string;

    // 6. External Attendance App fetches roster via X-API-Key
    const rosterRes = await request(app)
      .get('/api/v1/external/rosters/cls-6a')
      .set('X-API-Key', 'sk_live_test_key');

    expect(rosterRes.status).toBe(200);
    expect(rosterRes.body.classId).toBe('cls-6a');
    expect(rosterRes.body.roster).toHaveLength(1);
    expect(rosterRes.body.roster[0]).toMatchObject({
      studentId,
      firstName: 'Maya',
      lastName: 'Rivera',
    });

    // 7. Teacher views register and marks attendance
    const regRes = await request(app)
      .get('/api/v1/teacher/classes/cls-6a/register?date=2026-12-04')
      .set('Authorization', 'Bearer tok-teacher');

    expect(regRes.status).toBe(200);
    expect(regRes.body.students).toHaveLength(1);
    expect(regRes.body.attendance).toBeNull();

    const markRes = await request(app)
      .post('/api/v1/teacher/classes/cls-6a/attendance')
      .set('Authorization', 'Bearer tok-teacher')
      .send({
        date: '2026-12-04',
        records: { [studentId]: 'PRESENT' },
      });

    expect(markRes.status).toBe(200);
    expect(markRes.body.attendance.records[studentId]).toBe('PRESENT');

    // 8. School Admin transfers student to cls-6b
    const transferRes = await request(app)
      .post(`/api/v1/school/students/${studentId}/transfer`)
      .set('Authorization', 'Bearer tok-admin')
      .send({ targetClassId: 'cls-6b' });

    expect(transferRes.status).toBe(200);
    expect(transferRes.body.student.currentClassId).toBe('cls-6b');
    expect(transferRes.body.student.currentClassName).toBe('Class 6B');

    // Verify audit logs recorded all key events
    const auditLogs = Array.from(getCollectionMap('auditLogs').values());
    const actions = auditLogs.map((l) => l.action);
    expect(actions).toContain('APPLICATION_SUBMITTED');
    expect(actions).toContain('APPLICATION_CORRECTION_REQUESTED');
    expect(actions).toContain('APPLICATION_RESUBMITTED');
    expect(actions).toContain('APPLICATION_APPROVED');
    expect(actions).toContain('ATTENDANCE_MARKED');
    expect(actions).toContain('STUDENT_TRANSFERRED');
  });

  it('rejects invalid external API keys and returns 404 JSON for unmatched /api paths', async () => {
    const badKeyRes = await request(app)
      .get('/api/v1/external/rosters/cls-6a')
      .set('X-API-Key', 'sk_live_invalid');
    expect(badKeyRes.status).toBe(401);
    expect(badKeyRes.body.error.code).toBe('INVALID_API_KEY');

    const notFoundRes = await request(app).get('/api/v1/unknown/endpoint');
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'API route not found',
      },
    });
  });

  it('enforces role boundaries across ultra, school, teacher, and parent routes', async () => {
    const res = await request(app)
      .get('/api/v1/ultra/schools')
      .set('Authorization', 'Bearer tok-admin');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');

    const ultraRes = await request(app)
      .get('/api/v1/ultra/schools')
      .set('Authorization', 'Bearer tok-ultra');
    expect(ultraRes.status).toBe(200);
    expect(ultraRes.body.schools).toHaveLength(2);
  });
});
