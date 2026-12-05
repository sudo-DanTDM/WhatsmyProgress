import { Router } from 'express';
import { db } from '../config/firebase';
import { verifyExternalApiKey } from '../middleware/apiKey';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import type { SchoolClass, StudentRecord } from '../types/contract';

const router = Router();

router.use(verifyExternalApiKey);

router.get(
  '/rosters/:classId',
  asyncHandler(async (req, res) => {
    const { classId } = req.params;
    const schoolId = req.apiClient!.schoolId;

    const classSnap = await db.collection('classes').doc(classId).get();
    if (!classSnap.exists) {
      throw new AppError(404, 'CLASS_NOT_FOUND', 'Class not found.');
    }

    const classDoc = classSnap.data() as SchoolClass;
    if (classDoc.schoolId !== schoolId) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'API key is not authorized to access classes from another school.'
      );
    }

    const studentsSnap = await db
      .collection('students')
      .where('schoolId', '==', schoolId)
      .where('currentClassId', '==', classId)
      .where('status', '==', 'ACTIVE')
      .get();

    const students = studentsSnap.docs.map((doc) => doc.data() as StudentRecord);

    res.json({
      schoolId,
      classId,
      className: classDoc.name,
      syncedAt: new Date().toISOString(),
      roster: students.map((s) => ({
        studentId: s.id,
        admissionNumber: s.admissionNumber,
        firstName: s.firstName,
        lastName: s.lastName,
      })),
    });
  })
);

export default router;
