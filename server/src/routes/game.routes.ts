import crypto from 'crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { db } from '../config/firebase';
import { AppError, asyncHandler } from '../middleware/errorHandler';

/**
 * Shared leaderboard for the hidden game. It is open to visitors who are not signed in, so:
 * - no personal data is stored. Names are picked from fixed lists, never typed.
 * - each player has one record, holding their best run.
 * - the server works out the score and rejects runs that could not have been played in the time taken.
 */
const router = Router();
const COLLECTION = 'gameScores';
const TOP_COUNT = 10;
const CACHE_MS = 10_000;
const MAX_RUN_MS = 2 * 60 * 60 * 1000;

// Keep these in step with client/src/game/rules.ts.
export const FIRST = ['Swift', 'Cosmic', 'Turbo', 'Neon', 'Silent', 'Lucky', 'Electric', 'Golden', 'Midnight', 'Rapid', 'Solar', 'Stellar', 'Brave', 'Clever', 'Frosty', 'Atomic'];
export const SECOND = ['Falcon', 'Comet', 'Tiger', 'Panda', 'Rocket', 'Dolphin', 'Phoenix', 'Otter', 'Lynx', 'Raven', 'Koala', 'Cheetah', 'Dragon', 'Fox', 'Orca', 'Gecko'];
const MAX_SPEED = 32;
const STAR_POINTS = 25;
const CLOSE_POINTS = 15;

interface ScoreRecord {
  name: string;
  score: number;
  distance: number;
  stars: number;
  updatedAt: string;
}

// Derived from a secret the server already has, so runs survive a restart without new settings.
const signingKey = crypto.createHash('sha256').update(`game-run:${process.env.FIREBASE_SERVICE_ACCOUNT ?? crypto.randomUUID()}`).digest();
const sign = (body: string) => crypto.createHmac('sha256', signingKey).update(body).digest('base64url');
// The browser's player id works like a password for its record, so only its hash is stored.
const recordId = (playerId: string) => crypto.createHash('sha256').update(playerId).digest('hex').slice(0, 32);

const playerId = z.string().uuid();
const nameSchema = z.string().refine((name) => {
  const [first, second, number, ...rest] = name.split(' ');
  return FIRST.includes(first) && SECOND.includes(second) && /^[1-9]\d?$/.test(number ?? '') && rest.length === 0;
}, 'Choose a name from the game.');
const scoreSchema = z.object({
  run: z.string().max(200),
  playerId,
  name: nameSchema,
  distance: z.number().int().min(0).max(300_000),
  stars: z.number().int().min(0),
  close: z.number().int().min(0),
});

const hits = new Map<string, { count: number; resets: number }>();
function limit(req: Request, perMinute: number) {
  const now = Date.now();
  if (hits.size > 5000) for (const [key, hit] of hits) if (hit.resets < now) hits.delete(key);
  const key = `${req.path}:${req.ip}`;
  const hit = hits.get(key);
  if (!hit || hit.resets < now) { hits.set(key, { count: 1, resets: now + 60_000 }); return; }
  hit.count += 1;
  // A whole school can share one address, so this only stops floods.
  if (hit.count > perMinute) throw new AppError(429, 'TOO_MANY_REQUESTS', 'Too many games at once. Try again in a minute.');
}

let cache: { at: number; rows: Array<ScoreRecord & { id: string }> } | null = null;
async function topScores(viewer?: string) {
  if (!cache || Date.now() - cache.at > CACHE_MS) {
    const snapshot = await db.collection(COLLECTION).orderBy('score', 'desc').limit(TOP_COUNT).get();
    cache = { at: Date.now(), rows: snapshot.docs.map((doc) => ({ ...(doc.data() as ScoreRecord), id: doc.id })) };
  }
  const mine = viewer ? recordId(viewer) : null;
  return cache.rows.map(({ id, name, score, distance }) => ({ name, score, distance, you: id === mine }));
}

router.get('/scores', asyncHandler(async (req, res) => {
  limit(req, 600);
  const viewer = playerId.safeParse(req.get('X-Player-Id'));
  res.set('Cache-Control', 'no-store');
  res.json({ top: await topScores(viewer.success ? viewer.data : undefined) });
}));

router.post('/runs', asyncHandler(async (req, res) => {
  limit(req, 300);
  const player = playerId.parse(req.body?.playerId);
  const body = `${Date.now()}.${recordId(player)}`;
  res.json({ run: `${body}.${sign(body)}` });
}));

router.post('/scores', asyncHandler(async (req, res) => {
  limit(req, 300);
  const input = scoreSchema.parse(req.body);
  const [started, owner, signature = ''] = input.run.split('.');
  const expected = sign(`${started}.${owner}`);
  const genuine = signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  const id = recordId(input.playerId);
  if (!genuine || owner !== id) throw new AppError(400, 'INVALID_RUN', 'This run could not be verified.');

  const elapsed = Date.now() - Number(started);
  const possible = elapsed <= MAX_RUN_MS
    && input.distance <= (elapsed / 1000) * MAX_SPEED + 30
    && input.stars <= input.distance / 3 + 5
    && input.close <= input.distance / 8 + 2;
  if (!possible) throw new AppError(400, 'INVALID_RUN', 'This run could not be verified.');

  const score = input.distance + input.stars * STAR_POINTS + input.close * CLOSE_POINTS;
  const ref = db.collection(COLLECTION).doc(id);
  const best = await db.runTransaction(async (transaction) => {
    const current = (await transaction.get(ref)).data() as ScoreRecord | undefined;
    if (current && current.score >= score) {
      if (current.name !== input.name) transaction.update(ref, { name: input.name });
      return current.score;
    }
    const record: ScoreRecord = { name: input.name, score, distance: input.distance, stars: input.stars, updatedAt: new Date().toISOString() };
    transaction.set(ref, record);
    return score;
  });

  cache = null;
  const [above, top] = await Promise.all([
    db.collection(COLLECTION).where('score', '>', best).count().get(),
    topScores(input.playerId),
  ]);
  res.json({ score, best, rank: above.data().count + 1, top });
}));

export default router;
