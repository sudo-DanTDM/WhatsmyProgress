import crypto from 'crypto';
import type { Request } from 'express';
import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { auth, db } from '../config/firebase';
import { hashApiKey } from '../middleware/apiKey';
import { requireRole, verifyFirebaseToken } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/audit.service';
import {
  approveApplicationTransaction,
  transferStudentTransaction,
} from '../services/enrolment.service';
import type {
  ApplicationStatus,
  EnrolmentApplication,
  SchoolClass,
  StudentApplicationData,
  StudentRecord,
  UserProfile,
} from '../types/contract';

const router = Router();

router.use(verifyFirebaseToken, requireRole('SCHOOL_ADMIN'));

function requireAdminSchoolId(req: Request): string {
  const schoolId = req.user?.schoolId;
  if (!schoolId) {
    throw new AppError(403, 'FORBIDDEN', 'School administrator must belong to a school tenant.');
  }
  return schoolId;
}

const STUDENT_DATA_KEYS = [
  'studentFirstName',
  'studentLastName',
  'dob',
  'gender',
  'gradeApplyingFor',
  'guardianName',
  'guardianPhone',
  'address',
  'previousSchool',
  'documentUrl',
] as const satisfies readonly (keyof StudentApplicationData)[];

const APPLICATION_STATUSES = [
  'SUBMITTED',
  'CORRECTION_REQUESTED',
  'RESUBMITTED',
  'APPROVED',
  'REJECTED',
] as const satisfies readonly ApplicationStatus[];

const createClassSchema = z.object({
  name: z.string().trim().min(1, 'Class name is required.').max(80),
  grade: z.string().trim().min(1, 'Grade is required.').max(30),
  section: z.string().trim().min(1, 'Section is required.').max(30),
  teacherId: z.string().trim().min(1).optional(),
});

const createTeacherSchema = z.object({
  name: z.string().trim().min(1, 'Teacher name is required.').max(120),
  email: z.string().trim().email('Valid email is required.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  assignedClassIds: z.array(z.string().trim().min(1)).default([]),
});

const requestCorrectionSchema = z.object({
  flaggedFields: z
    .array(z.enum(STUDENT_DATA_KEYS))
    .min(1, 'At least one flagged field must be specified.'),
  adminNotes: z.string().trim().min(1, 'Admin notes are required.').max(1000),
});

const approveApplicationSchema = z.object({
  classId: z.string().trim().min(1, 'Target classId is required.'),
});

const transferStudentSchema = z.object({
  targetClassId: z.string().trim().min(1, 'targetClassId is required.'),
});

const createApiKeySchema = z.object({
  appName: z.string().trim().min(1, 'appName is required.').max(100),
});

router.post(
  '/classes',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const input = createClassSchema.parse(req.body);

    let teacherId = '';
    let teacherName = '';

    if (input.teacherId) {
      const teacherSnap = await db.collection('users').doc(input.teacherId).get();
      if (!teacherSnap.exists) {
        throw new AppError(404, 'TEACHER_NOT_FOUND', 'Specified teacher was not found.');
      }

      const teacher = teacherSnap.data() as UserProfile;
      if (teacher.role !== 'TEACHER' || teacher.schoolId !== schoolId) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Assigned teacher must belong to your school.'
        );
      }

      teacherId = teacher.uid;
      teacherName = teacher.name;
    }

    const classRef = db.collection('classes').doc();
    const newClass: SchoolClass = {
      id: classRef.id,
      schoolId,
      name: input.name,
      grade: input.grade,
      section: input.section,
      teacherId,
      teacherName,
    };

    const batch = db.batch();
    batch.set(classRef, newClass);
    if (teacherId) {
      batch.update(db.collection('users').doc(teacherId), {
        assignedClassIds: FieldValue.arrayUnion(classRef.id),
      });
    }
    await batch.commit();

    await recordAuditLog({
      action: 'CLASS_CREATED',
      schoolId,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'class',
      targetId: newClass.id,
      details: { name: newClass.name, grade: newClass.grade, section: newClass.section },
    });

    res.status(201).json({ class: newClass });
  })
);

router.get(
  '/classes',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const snapshot = await db
      .collection('classes')
      .where('schoolId', '==', schoolId)
      .get();

    const classes = snapshot.docs.map((doc) => doc.data() as SchoolClass);
    res.json({ classes });
  })
);

router.post(
  '/teachers',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const { name, email, password, assignedClassIds } = createTeacherSchema.parse(req.body);

    const uniqueClassIds = Array.from(new Set(assignedClassIds));
    for (const classId of uniqueClassIds) {
      const classSnap = await db.collection('classes').doc(classId).get();
      if (!classSnap.exists) {
        throw new AppError(404, 'CLASS_NOT_FOUND', `Class '${classId}' was not found.`);
      }
      const cls = classSnap.data() as SchoolClass;
      if (cls.schoolId !== schoolId) {
        throw new AppError(
          403,
          'FORBIDDEN',
          `Class '${classId}' does not belong to your school.`
        );
      }
    }

    const userRecord = await auth.createUser({
      email,
      password,
      displayName: name,
    });

    const now = new Date().toISOString();
    const teacherProfile: UserProfile = {
      uid: userRecord.uid,
      email,
      name,
      role: 'TEACHER',
      schoolId,
      assignedClassIds: uniqueClassIds,
      createdAt: now,
    };

    try {
      const batch = db.batch();
      batch.set(db.collection('users').doc(userRecord.uid), teacherProfile);
      for (const classId of uniqueClassIds) {
        batch.update(db.collection('classes').doc(classId), {
          teacherId: userRecord.uid,
          teacherName: name,
        });
      }
      await batch.commit();
    } catch (err) {
      await auth.deleteUser(userRecord.uid).catch(() => undefined);
      throw err;
    }

    await recordAuditLog({
      action: 'TEACHER_CREATED',
      schoolId,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'user',
      targetId: userRecord.uid,
      details: { email, name, assignedClassIds: uniqueClassIds },
    });

    res.status(201).json({ teacher: teacherProfile });
  })
);

router.get(
  '/teachers',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const snapshot = await db
      .collection('users')
      .where('schoolId', '==', schoolId)
      .where('role', '==', 'TEACHER')
      .get();

    const teachers = snapshot.docs.map((doc) => doc.data() as UserProfile);
    res.json({ teachers });
  })
);

router.get(
  '/applications',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    let query = db
      .collection('applications')
      .where('schoolId', '==', schoolId);

    if (statusParam) {
      const parsedStatus = z.enum(APPLICATION_STATUSES).parse(statusParam);
      query = query.where('status', '==', parsedStatus);
    }

    const snapshot = await query.get();
    const applications = snapshot.docs
      .map((doc) => doc.data() as EnrolmentApplication)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({ applications });
  })
);

router.post(
  '/applications/:id/request-correction',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const { id } = req.params;
    const { flaggedFields, adminNotes } = requestCorrectionSchema.parse(req.body);

    const appRef = db.collection('applications').doc(id);
    const appSnap = await appRef.get();

    if (!appSnap.exists) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Enrolment application not found.');
    }

    const existing = appSnap.data() as EnrolmentApplication;
    if (existing.schoolId !== schoolId) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Cannot modify an application belonging to another school.'
      );
    }

    if (existing.status !== 'SUBMITTED' && existing.status !== 'RESUBMITTED') {
      throw new AppError(
        400,
        'INVALID_APPLICATION_STATUS',
        `Corrections cannot be requested when status is '${existing.status}'.`
      );
    }

    if (existing.submittedBy === 'GUEST' && flaggedFields.includes('documentUrl')) {
      throw new AppError(400, 'GUEST_DOCUMENT', 'This family applied without an account, so they cannot upload a document. Ask for it in your message or by phone.');
    }

    const now = new Date().toISOString();
    const uniqueFlaggedFields = Array.from(new Set(flaggedFields));

    const updated: EnrolmentApplication = {
      ...existing,
      status: 'CORRECTION_REQUESTED',
      flaggedFields: uniqueFlaggedFields,
      adminNotes,
      reviewedBy: req.user!.uid,
      updatedAt: now,
    };

    await appRef.update({
      status: 'CORRECTION_REQUESTED',
      flaggedFields: uniqueFlaggedFields,
      adminNotes,
      reviewedBy: req.user!.uid,
      updatedAt: now,
    });

    await recordAuditLog({
      action: 'APPLICATION_CORRECTION_REQUESTED',
      schoolId,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'application',
      targetId: id,
      details: { flaggedFields: uniqueFlaggedFields, adminNotes },
    });

    res.json({ application: updated });
  })
);

router.post(
  '/applications/:id/approve',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const { id } = req.params;
    const { classId } = approveApplicationSchema.parse(req.body);

    const result = await approveApplicationTransaction({
      applicationId: id,
      classId,
      schoolId,
      reviewerUid: req.user!.uid,
      reviewerRole: req.user!.role,
    });

    res.json(result);
  })
);

router.get(
  '/students',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const classIdParam = typeof req.query.classId === 'string' ? req.query.classId.trim() : '';

    let studentsQuery = db
      .collection('students')
      .where('schoolId', '==', schoolId);

    if (classIdParam) {
      studentsQuery = studentsQuery.where('currentClassId', '==', classIdParam);
    }

    const [studentsSnap, classesSnap] = await Promise.all([
      studentsQuery.get(),
      db.collection('classes').where('schoolId', '==', schoolId).get(),
    ]);

    const classNameMap = new Map<string, string>();
    for (const doc of classesSnap.docs) {
      const cls = doc.data() as SchoolClass;
      classNameMap.set(cls.id, cls.name);
    }

    const students = studentsSnap.docs.map((doc) => {
      const student = doc.data() as StudentRecord;
      return {
        ...student,
        currentClassName: classNameMap.get(student.currentClassId),
      };
    });

    res.json({ students });
  })
);

router.post(
  '/students/:id/transfer',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const { id } = req.params;
    const { targetClassId } = transferStudentSchema.parse(req.body);

    const student = await transferStudentTransaction({
      studentId: id,
      targetClassId,
      schoolId,
      actorUid: req.user!.uid,
      actorRole: req.user!.role,
    });

    res.json({ student });
  })
);

router.post(
  '/api-keys',
  asyncHandler(async (req, res) => {
    const schoolId = requireAdminSchoolId(req);
    const { appName } = createApiKeySchema.parse(req.body);

    const rawApiKey = `sk_live_${crypto.randomBytes(24).toString('hex')}`;
    const keyHash = hashApiKey(rawApiKey);
    const keyRef = db.collection('apiKeys').doc();
    const now = new Date().toISOString();

    await keyRef.set({
      id: keyRef.id,
      keyHash,
      schoolId,
      appName,
      active: true,
      createdBy: req.user!.uid,
      createdAt: now,
    });

    await recordAuditLog({
      action: 'API_KEY_CREATED',
      schoolId,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'apiKey',
      targetId: keyRef.id,
      details: { appName },
    });

    res.status(201).json({
      id: keyRef.id,
      apiKey: rawApiKey,
    });
  })
);

export default router;
