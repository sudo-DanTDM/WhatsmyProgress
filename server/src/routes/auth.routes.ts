import { Router } from 'express';
import { z } from 'zod';
import { auth, db } from '../config/firebase';
import { extractBearerToken, verifyFirebaseToken } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/audit.service';
import type { SchoolTenant, UserProfile } from '../types/contract';

const router = Router();

const registerParentSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(120),
  schoolId: z.string().trim().min(1, 'schoolId is required.'),
});

router.post(
  '/register-parent',
  asyncHandler(async (req, res) => {
    const token = extractBearerToken(req);

    let uid: string;
    let email = '';
    try {
      const decoded = await auth.verifyIdToken(token);
      uid = decoded.uid;
      email = decoded.email ?? '';
    } catch {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired Firebase ID token.');
    }

    const { name, schoolId } = registerParentSchema.parse(req.body);

    const existingUserSnap = await db.collection('users').doc(uid).get();
    if (existingUserSnap.exists) {
      throw new AppError(409, 'PROFILE_EXISTS', 'User profile already exists.');
    }

    const schoolSnap = await db.collection('schools').doc(schoolId).get();
    if (!schoolSnap.exists) {
      throw new AppError(404, 'SCHOOL_NOT_FOUND', 'Selected school was not found.');
    }

    const school = schoolSnap.data() as SchoolTenant;
    if (school.status !== 'ACTIVE') {
      throw new AppError(403, 'SCHOOL_SUSPENDED', 'Selected school is not currently active.');
    }

    if (!email) {
      const userRecord = await auth.getUser(uid);
      email = userRecord.email ?? '';
    }

    const now = new Date().toISOString();
    const profile: UserProfile = {
      uid,
      email,
      name,
      role: 'PARENT',
      schoolId,
      createdAt: now,
    };

    await db.collection('users').doc(uid).set(profile);

    await recordAuditLog({
      action: 'PARENT_REGISTERED',
      schoolId,
      actorId: uid,
      actorRole: 'PARENT',
      targetType: 'user',
      targetId: uid,
      details: { email, name },
    });

    res.status(201).json({
      user: {
        ...profile,
        schoolName: school.name,
      },
    });
  })
);

router.get(
  '/me',
  verifyFirebaseToken,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  })
);

export default router;
