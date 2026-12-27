import type { Request } from 'express';
import { AppError } from './errorHandler';

const hits = new Map<string, { count: number; resets: number }>();

/** A simple per-address ceiling for routes that need no sign-in. A whole school can share one address, so keep it generous. */
export function limit(req: Request, perMinute: number, message = 'Too many requests. Try again in a minute.') {
  const now = Date.now();
  if (hits.size > 5000) for (const [key, hit] of hits) if (hit.resets < now) hits.delete(key);
  const key = `${req.method}:${req.baseUrl}${req.route?.path ?? req.path}:${req.ip}`;
  const hit = hits.get(key);
  if (!hit || hit.resets < now) { hits.set(key, { count: 1, resets: now + 60_000 }); return; }
  hit.count += 1;
  if (hit.count > perMinute) throw new AppError(429, 'TOO_MANY_REQUESTS', message);
}
