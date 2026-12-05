import { Router } from 'express';
import { z } from 'zod';
import { auth, db } from '../config/firebase';
import { requireRole, verifyFirebaseToken } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/audit.service';
import type { SchoolTenant, UserProfile } from '../types/contract';

const router = Router();

router.use(verifyFirebaseToken, requireRole('ULTRA_ADMIN'));

const createSchoolSchema = z.object({
  name: z.string().trim().min(1, 'School name is required.').max(150),
  code: z.string().trim().min(2, 'School code is required.').max(32),
  address: z.string().trim().min(1, 'School address is required.').max(300),
  contactEmail: z.string().trim().email('Valid contactEmail is required.'),
});

const updateStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
});

const createSchoolAdminSchema = z.object({
  name: z.string().trim().min(1, 'Admin name is required.').max(120),
  email: z.string().trim().email('Valid email is required.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

router.post(
  '/schools',
  asyncHandler(async (req, res) => {
    const input = createSchoolSchema.parse(req.body);
    const normalizedCode = input.code.toUpperCase();

    const existing = await db
      .collection('schools')
      .where('code', '==', normalizedCode)
      .limit(1)
      .get();

    if (!existing.empty) {
      throw new AppError(409, 'SCHOOL_CODE_TAKEN', `School code '${normalizedCode}' is already taken.`);
    }

    const schoolRef = db.collection('schools').doc();
    const now = new Date().toISOString();
    const school: SchoolTenant = {
      id: schoolRef.id,
      name: input.name,
      code: normalizedCode,
      address: input.address,
      contactEmail: input.contactEmail,
      status: 'ACTIVE',
      createdAt: now,
    };

    await schoolRef.set(school);

    await recordAuditLog({
      action: 'SCHOOL_CREATED',
      schoolId: school.id,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'school',
      targetId: school.id,
      details: { name: school.name, code: school.code },
    });

    res.status(201).json({ school });
  })
);

router.get(
  '/schools',
  asyncHandler(async (_req, res) => {
    const snapshot = await db
      .collection('schools')
      .orderBy('createdAt', 'desc')
      .get();

    const schools = snapshot.docs.map((doc) => doc.data() as SchoolTenant);
    res.json({ schools });
  })
);

router.patch(
  '/schools/:schoolId/status',
  asyncHandler(async (req, res) => {
    const { schoolId } = req.params;
    const { status } = updateStatusSchema.parse(req.body);

    const schoolRef = db.collection('schools').doc(schoolId);
    const schoolSnap = await schoolRef.get();

    if (!schoolSnap.exists) {
      throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');
    }

    const existing = schoolSnap.data() as SchoolTenant;
    await schoolRef.update({ status });

    const updated: SchoolTenant = { ...existing, status };

    await recordAuditLog({
      action: 'SCHOOL_STATUS_UPDATED',
      schoolId,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'school',
      targetId: schoolId,
      details: { previousStatus: existing.status, newStatus: status },
    });

    res.json({ school: updated });
  })
);

router.post(
  '/schools/:schoolId/admins',
  asyncHandler(async (req, res) => {
    const { schoolId } = req.params;
    const { name, email, password } = createSchoolAdminSchema.parse(req.body);

    const schoolSnap = await db.collection('schools').doc(schoolId).get();
    if (!schoolSnap.exists) {
      throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');
    }

    const userRecord = await auth.createUser({
      email,
      password,
      displayName: name,
    });

    const now = new Date().toISOString();
    const adminProfile: UserProfile = {
      uid: userRecord.uid,
      email,
      name,
      role: 'SCHOOL_ADMIN',
      schoolId,
      createdAt: now,
    };

    try {
      await db.collection('users').doc(userRecord.uid).set(adminProfile);
    } catch (err) {
      // Roll back Auth user if Firestore write fails to prevent orphan accounts
      await auth.deleteUser(userRecord.uid).catch(() => undefined);
      throw err;
    }

    await recordAuditLog({
      action: 'SCHOOL_ADMIN_CREATED',
      schoolId,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'user',
      targetId: userRecord.uid,
      details: { email, name },
    });

    res.status(201).json({ admin: adminProfile });
  })
);

router.get(
  '/schools/:schoolId/admins',
  asyncHandler(async (req, res) => {
    const { schoolId } = req.params;
    const schoolSnap = await db.collection('schools').doc(schoolId).get();
    if (!schoolSnap.exists) {
      throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');
    }

    const snapshot = await db
      .collection('users')
      .where('schoolId', '==', schoolId)
      .where('role', '==', 'SCHOOL_ADMIN')
      .get();

    const admins = snapshot.docs.map((doc) => doc.data() as UserProfile);
    res.json({ admins });
  })
);

export default router;
