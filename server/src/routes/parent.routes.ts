import type { Request } from 'express';
import { Router } from 'express';
import { db } from '../config/firebase';
import { requireRole, verifyFirebaseToken } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { generateReferenceCode, prepareCorrection, studentApplicationDataSchema } from '../services/applicationForm.service';
import { recordAuditLog } from '../services/audit.service';
import type {
  EnrolmentApplication,
  SchoolClass,
  StudentApplicationData,
  StudentRecord,
} from '../types/contract';

const router = Router();

router.use(verifyFirebaseToken, requireRole('PARENT'));

function requireParentSchoolId(req: Request): string {
  const schoolId = req.user?.schoolId;
  if (!schoolId) {
    throw new AppError(403, 'FORBIDDEN', 'Parent account must be associated with a school.');
  }
  return schoolId;
}

router.post(
  '/applications',
  asyncHandler(async (req, res) => {
    const schoolId = requireParentSchoolId(req);
    const studentData: StudentApplicationData = studentApplicationDataSchema.parse(req.body);

    const appRef = db.collection('applications').doc();
    const now = new Date().toISOString();

    const application: EnrolmentApplication = {
      id: appRef.id,
      referenceCode: generateReferenceCode(),
      schoolId,
      parentId: req.user!.uid,
      status: 'SUBMITTED',
      studentData,
      flaggedFields: [],
      createdAt: now,
      updatedAt: now,
    };

    await appRef.set(application);

    await recordAuditLog({
      action: 'APPLICATION_SUBMITTED',
      schoolId,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'application',
      targetId: application.id,
      details: { referenceCode: application.referenceCode },
    });

    res.status(201).json({ application });
  })
);

router.get(
  '/applications',
  asyncHandler(async (req, res) => {
    const snapshot = await db
      .collection('applications')
      .where('parentId', '==', req.user!.uid)
      .get();

    const applications = snapshot.docs
      .map((doc) => doc.data() as EnrolmentApplication)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({ applications });
  })
);

router.patch(
  '/applications/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const appRef = db.collection('applications').doc(id);
    const appSnap = await appRef.get();

    if (!appSnap.exists) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Enrolment application not found.');
    }

    const existing = appSnap.data() as EnrolmentApplication;
    if (existing.parentId !== req.user!.uid) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'You are not authorized to modify this application.'
      );
    }

    const rawBody = req.body as Record<string, unknown> | undefined;
    const candidatePayload =
      rawBody &&
      typeof rawBody === 'object' &&
      'studentData' in rawBody &&
      typeof rawBody.studentData === 'object' &&
      rawBody.studentData !== null &&
      !Array.isArray(rawBody.studentData)
        ? (rawBody.studentData as Record<string, unknown>)
        : rawBody;

    const { changes, updatedFields } = prepareCorrection(existing, candidatePayload);
    const updatedApplication: EnrolmentApplication = { ...existing, ...changes };
    await appRef.update(changes);

    await recordAuditLog({
      action: 'APPLICATION_RESUBMITTED',
      schoolId: existing.schoolId,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'application',
      targetId: id,
      details: { updatedFields },
    });

    res.json({ application: updatedApplication });
  })
);

router.get(
  '/students',
  asyncHandler(async (req, res) => {
    const snapshot = await db
      .collection('students')
      .where('parentId', '==', req.user!.uid)
      .get();

    const rawStudents = snapshot.docs.map((doc) => doc.data() as StudentRecord);
    const uniqueClassIds = Array.from(
      new Set(rawStudents.map((s) => s.currentClassId).filter(Boolean))
    );

    const classNameMap = new Map<string, string>();
    await Promise.all(
      uniqueClassIds.map(async (classId) => {
        const classSnap = await db.collection('classes').doc(classId).get();
        if (classSnap.exists) {
          const cls = classSnap.data() as SchoolClass;
          classNameMap.set(classId, cls.name);
        }
      })
    );

    const students = rawStudents.map((student) => ({
      ...student,
      currentClassName: classNameMap.get(student.currentClassId),
    }));

    res.json({ students });
  })
);

export default router;
