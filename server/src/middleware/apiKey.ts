import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../config/firebase';
import type { SchoolTenant } from '../types/contract';
import { AppError, asyncHandler } from './errorHandler';

export interface ApiClientContext {
  id: string;
  schoolId: string;
  appName: string;
}

declare global {
  namespace Express {
    interface Request {
      apiClient?: ApiClientContext;
    }
  }
}

interface ApiKeyDocument {
  keyHash: string;
  schoolId: string;
  appName: string;
  active: boolean;
  createdAt: string;
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

/**
 * Authenticates external third-party integrations via X-API-Key (SHA-256 hashed)
 * and verifies that the linked school tenant is ACTIVE.
 */
export const verifyExternalApiKey = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const rawKeyHeader = req.header('x-api-key');
    const rawKey = typeof rawKeyHeader === 'string' ? rawKeyHeader.trim() : '';

    if (!rawKey) {
      throw new AppError(401, 'MISSING_API_KEY', 'X-API-Key header is required.');
    }

    const keyHash = hashApiKey(rawKey);
    const snapshot = await db
      .collection('apiKeys')
      .where('keyHash', '==', keyHash)
      .where('active', '==', true)
      .limit(1)
      .get();

    if (snapshot.empty) {
      throw new AppError(401, 'INVALID_API_KEY', 'Invalid or inactive API key.');
    }

    const keyDoc = snapshot.docs[0];
    const keyData = keyDoc.data() as ApiKeyDocument;

    const schoolSnap = await db.collection('schools').doc(keyData.schoolId).get();
    if (!schoolSnap.exists) {
      throw new AppError(403, 'SCHOOL_SUSPENDED', 'Linked school tenant is not active.');
    }

    const school = schoolSnap.data() as SchoolTenant;
    if (school.status !== 'ACTIVE') {
      throw new AppError(
        403,
        'SCHOOL_SUSPENDED',
        'Access denied because the linked school tenant is suspended.'
      );
    }

    req.apiClient = {
      id: keyDoc.id,
      schoolId: keyData.schoolId,
      appName: keyData.appName,
    };

    next();
  }
);
