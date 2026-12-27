import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { store } = vi.hoisted(() => ({ store: new Map<string, Record<string, unknown>>() }));

vi.mock('../config/firebase', () => {
  type Row = Record<string, unknown>;
  const snap = (id: string) => ({ id, exists: store.has(id), data: () => store.get(id) });
  const doc = (id: string) => ({ id });
  const sorted = () => [...store.keys()].sort((a, b) => Number(store.get(b)!.score) - Number(store.get(a)!.score));
  const db = {
    collection: () => ({
      doc,
      orderBy: () => ({ limit: (n: number) => ({ get: async () => ({ docs: sorted().slice(0, n).map(snap) }) }) }),
      where: (_f: string, _o: string, v: number) => ({ count: () => ({ get: async () => ({ data: () => ({ count: [...store.values()].filter((r) => Number(r.score) > v).length }) }) }) }),
    }),
    runTransaction: async <T>(fn: (t: unknown) => Promise<T>) => fn({
      get: async (r: { id: string }) => snap(r.id),
      set: (r: { id: string }, data: Row) => store.set(r.id, data),
      update: (r: { id: string }, data: Row) => store.set(r.id, { ...store.get(r.id), ...data }),
    }),
  };
  return { db, auth: {}, admin: {} };
});

import { app } from '../index';

const API = '/api/v1/public/game';
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

async function play(playerId: string, name: string, run: Partial<{ distance: number; stars: number; close: number }>, seconds = 60) {
  const start = await request(app).post(`${API}/runs`).send({ playerId });
  vi.setSystemTime(Date.now() + seconds * 1000);
  return request(app).post(`${API}/scores`).send({ run: start.body.run, playerId, name, distance: 0, stars: 0, close: 0, ...run });
}

describe('game leaderboard', () => {
  beforeEach(() => { store.clear(); vi.useFakeTimers({ toFake: ['Date'] }); });

  it('scores a run on the server and ranks it against others', async () => {
    const first = await play(A, 'Swift Falcon 27', { distance: 500, stars: 10, close: 2 });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ score: 780, best: 780, rank: 1 });
    const second = await play(B, 'Neon Otter 4', { distance: 300 });
    expect(second.body.rank).toBe(2);
    expect(second.body.top.map((r: { name: string; you: boolean }) => [r.name, r.you])).toEqual([['Swift Falcon 27', false], ['Neon Otter 4', true]]);
  });

  it('keeps one record per player, with the best run', async () => {
    await play(A, 'Swift Falcon 27', { distance: 900 });
    const worse = await play(A, 'Lucky Fox 3', { distance: 100 });
    expect(worse.body).toMatchObject({ score: 100, best: 900 });
    expect(store.size).toBe(1);
    expect(worse.body.top[0]).toMatchObject({ name: 'Lucky Fox 3', score: 900 });
  });

  it('never stores or returns the player id', async () => {
    const res = await play(A, 'Swift Falcon 27', { distance: 100 });
    expect(JSON.stringify([...store]) + JSON.stringify(res.body)).not.toContain(A);
  });

  it('rejects impossible, forged, borrowed and stale runs', async () => {
    expect((await play(A, 'Swift Falcon 27', { distance: 90000 }, 10)).status).toBe(400);
    expect((await play(A, 'Swift Falcon 27', { distance: 100, stars: 400 })).status).toBe(400);
    const own = (await request(app).post(`${API}/runs`).send({ playerId: A })).body.run as string;
    const body = { name: 'Swift Falcon 27', distance: 1, stars: 0, close: 0 };
    expect((await request(app).post(`${API}/scores`).send({ ...body, playerId: B, run: own })).status).toBe(400);
    expect((await request(app).post(`${API}/scores`).send({ ...body, playerId: A, run: own.replace(/^\d/, '0') })).status).toBe(400);
    expect((await play(A, 'Swift Falcon 27', { distance: 10 }, 3 * 3600)).status).toBe(400);
    expect(store.size).toBe(0);
  });

  it('accepts only names built from the lists', async () => {
    for (const name of ['Real Name', 'Swift Falcon', 'Swift Falcon 0', 'Swift Falcon 27 x', '<b> Falcon 2']) {
      expect((await play(A, name, { distance: 10 })).status).toBe(400);
    }
  });
});
