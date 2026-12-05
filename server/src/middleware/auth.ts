import type { NextFunction, Request, Response } from 'express';
import { auth, db } from '../config/firebase';
import type { SchoolTenant, UserProfile, UserRole } from '../types/contract';
import { AppError, asyncHandler } from './errorHandler';

declare global {
  namespace Express {
    interface Request {
      user?: UserProfile;
    }
  }
}

export function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing or malformed Authorization Bearer token.');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing Bearer token.');
  }

  return token;
}

/**
 * Verifies the Firebase ID token, loads the user's Firestore profile, and
 * ensures any associated school tenant is ACTIVE.
 */
export const verifyFirebaseToken = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const token = extractBearerToken(req);

    let uid: string;
    try {
      const decoded = await auth.verifyIdToken(token);
      uid = decoded.uid;
    } catch {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired Firebase ID token.');
    }

    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', 'User profile not found in Firestore.');
    }

    const profile = userSnap.data() as UserProfile;
    let schoolName: string | undefined;

    if (profile.schoolId !== null && profile.schoolId !== undefined) {
      const schoolSnap = await db.collection('schools').doc(profile.schoolId).get();
      if (!schoolSnap.exists) {
        throw new AppError(403, 'SCHOOL_SUSPENDED', 'Assigned school tenant is not active.');
      }

      const school = schoolSnap.data() as SchoolTenant;
      if (school.status !== 'ACTIVE') {
        throw new AppError(
          403,
          'SCHOOL_SUSPENDED',
          'Access denied because this school tenant is currently suspended.'
        );
      }

      schoolName = school.name;
    }

    req.user = {
      ...profile,
      uid,
      ...(schoolName !== undefined ? { schoolName } : {}),
    };

    next();
  }
);

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          `Role ${req.user.role} is not permitted to access this resource.`
        )
      );
      return;
    }

    next();
  };
}
