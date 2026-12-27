import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;
const { store } = vi.hoisted(() => ({ store: new Map<string, Record<string, unknown>>() }));

vi.mock('../config/firebase', () => {
  let n = 0;
  const doc = (col: string, id = `id${(n += 1)}`) => ({ id, path: `${col}/${id}`, get: async () => ({ exists: store.has(`${col}/${id}`), data: () => store.get(`${col}/${id}`) }) });
  type Ref = ReturnType<typeof doc>;
  const set = (r: Ref, d: Row) => { store.set(r.path, d); };
  const update = (r: Ref, d: Row) => { store.set(r.path, { ...store.get(r.path), ...d }); };
  const db = {
    collection: (col: string) => ({ doc: (id?: string) => doc(col, id) }),
    batch: () => ({ set, commit: async () => undefined }),
    runTransaction: async <T>(fn: (t: unknown) => Promise<T>) => fn({ get: (r: Ref) => r.get(), set, update }),
  };
  return { db, auth: {}, admin: {} };
});

import { app } from '../index';

const API = '/api/v1/public/apply/applications';
const studentData = {
  studentFirstName: 'Zoe', studentLastName: 'Shah', dob: '2015-04-02', gender: 'FEMALE', gradeApplyingFor: 'Grade 6',
  guardianName: 'Sam Shah', guardianPhone: '555 0100', address: '1 New Road',
};
const apply = (data: Row = {}, schoolId = 's1') => request(app).post(API).send({ schoolId, studentData: { ...studentData, ...data } });
const stored = () => [...store].find(([k]) => k.startsWith('applications/'))!;

describe('applying without an account', () => {
  beforeEach(() => {
    store.clear();
    store.set('schools/s1', { name: 'Green Valley', status: 'ACTIVE' });
    store.set('schools/s2', { name: 'Closed', status: 'SUSPENDED' });
  });

  it('creates an application and opens it with the private code', async () => {
    const res = await apply();
    expect(res.status).toBe(201);
    expect(res.body.code).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    expect(stored()[1]).toMatchObject({ schoolId: 's1', parentId: '', submittedBy: 'GUEST', status: 'SUBMITTED' });
    const found = await request(app).post(`${API}/find`).send({ code: ` ${res.body.code.toLowerCase().replace(/-/g, ' ')} ` });
    expect(found.body.application).toMatchObject({ referenceCode: res.body.application.referenceCode, schoolName: 'Green Valley', status: 'SUBMITTED' });
  });

  it('stores only a hash of the code, away from the application', async () => {
    const { code } = (await apply()).body;
    const all = JSON.stringify([...store]);
    expect(all).not.toContain(code);
    expect(all).not.toContain(code.replace(/-/g, ''));
  });

  it('never returns internal ids', async () => {
    const res = await apply();
    expect(Object.keys(res.body.application)).not.toEqual(expect.arrayContaining(['id']));
    expect(JSON.stringify(res.body)).not.toContain('parentId');
  });

  it('refuses wrong codes, closed schools and bad details', async () => {
    await apply();
    for (const code of ['AAAA-BBBB-CCCC', 'x', '../s1', undefined]) expect((await request(app).post(`${API}/find`).send({ code })).status).toBeGreaterThanOrEqual(400);
    expect((await apply({}, 's2')).status).toBe(400);
    expect((await apply({}, 'nope')).status).toBe(400);
    expect((await apply({ dob: '2015-02-31' })).status).toBe(400);
    expect((await apply({ dob: '2999-01-01' })).status).toBe(400);
    expect((await apply({ documentUrl: 'https://example.com/x' })).status).toBe(400);
    expect((await apply({ status: 'APPROVED' })).status).toBe(400);
  });

  it('lets the family correct flagged fields only, once', async () => {
    const { code } = (await apply()).body;
    const [key, row] = stored();
    const correct = (changes: Row) => request(app).post(`${API}/correct`).send({ code, changes });
    expect((await correct({ guardianPhone: '555 0199' })).status).toBe(400);
    store.set(key, { ...row, status: 'CORRECTION_REQUESTED', flaggedFields: ['guardianPhone', 'dob'], adminNotes: 'Check phone', reviewedBy: 'staff-1' });
    const seen = await request(app).post(`${API}/find`).send({ code });
    expect(seen.body.application.adminNotes).toBe('Check phone');
    expect(JSON.stringify(seen.body)).not.toContain('staff-1');
    expect((await correct({ address: 'Elsewhere' })).status).toBe(400);
    expect((await correct({ dob: '2015-02-31' })).status).toBe(400);
    const ok = await correct({ guardianPhone: '555 0199' });
    expect(ok.body.application).toMatchObject({ status: 'RESUBMITTED', flaggedFields: [] });
    expect((store.get(key)!.studentData as Row).guardianPhone).toBe('555 0199');
    expect((await correct({ guardianPhone: '1 000 000' })).status).toBe(400);
  });
});
