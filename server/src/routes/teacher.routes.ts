import type { Request } from 'express';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../config/firebase';
import { requireRole, verifyFirebaseToken } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/audit.service';
import type {
  AttendanceSheet,
  SchoolClass,
  StudentRecord,
} from '../types/contract';

const router = Router();

router.use(verifyFirebaseToken, requireRole('TEACHER'));

function requireTeacherSchoolId(req: Request): string {
  const schoolId = req.user?.schoolId;
  if (!schoolId) {
    throw new AppError(403, 'FORBIDDEN', 'Teacher must belong to a school tenant.');
  }
  return schoolId;
}

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

const saveAttendanceSchema = z.object({
  date: dateStringSchema,
  records: z.record(z.string().min(1), z.enum(['PRESENT', 'ABSENT', 'LATE'])),
});

async function assertClassOwnership(
  classId: string,
  schoolId: string,
  teacherUid: string
): Promise<SchoolClass> {
  const classSnap = await db.collection('classes').doc(classId).get();
  if (!classSnap.exists) {
    throw new AppError(404, 'CLASS_NOT_FOUND', 'Class not found.');
  }

  const classInfo = classSnap.data() as SchoolClass;
  if (classInfo.schoolId !== schoolId || classInfo.teacherId !== teacherUid) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'You are not assigned to manage this class.'
    );
  }

  return classInfo;
}

router.get(
  '/classes',
  asyncHandler(async (req, res) => {
    const schoolId = requireTeacherSchoolId(req);
    const snapshot = await db
      .collection('classes')
      .where('schoolId', '==', schoolId)
      .where('teacherId', '==', req.user!.uid)
      .get();

    const classes = snapshot.docs.map((doc) => doc.data() as SchoolClass);
    res.json({ classes });
  })
);

router.get(
  '/classes/:classId/register',
  asyncHandler(async (req, res) => {
    const schoolId = requireTeacherSchoolId(req);
    const { classId } = req.params;

    const rawDate =
      typeof req.query.date === 'string' && req.query.date.trim().length > 0
        ? req.query.date.trim()
        : new Date().toISOString().slice(0, 10);
    const date = dateStringSchema.parse(rawDate);

    const classInfo = await assertClassOwnership(classId, schoolId, req.user!.uid);
    const attendanceDocId = `${schoolId}_${classId}_${date}`;

    const [studentsSnap, attendanceSnap] = await Promise.all([
      db
        .collection('students')
        .where('schoolId', '==', schoolId)
        .where('currentClassId', '==', classId)
        .where('status', '==', 'ACTIVE')
        .get(),
      db.collection('attendance').doc(attendanceDocId).get(),
    ]);

    const students = studentsSnap.docs.map((doc) => ({
      ...(doc.data() as StudentRecord),
      currentClassName: classInfo.name,
    }));

    const attendance = attendanceSnap.exists
      ? (attendanceSnap.data() as AttendanceSheet)
      : null;

    res.json({
      classInfo,
      students,
      attendance,
    });
  })
);

router.post(
  '/classes/:classId/attendance',
  asyncHandler(async (req, res) => {
    const schoolId = requireTeacherSchoolId(req);
    const { classId } = req.params;
    const { date, records } = saveAttendanceSchema.parse(req.body);

    await assertClassOwnership(classId, schoolId, req.user!.uid);

    const attendanceDocId = `${schoolId}_${classId}_${date}`;
    const now = new Date().toISOString();

    const attendance: AttendanceSheet = {
      id: attendanceDocId,
      schoolId,
      classId,
      date,
      markedBy: req.user!.uid,
      records,
      updatedAt: now,
    };

    await db.collection('attendance').doc(attendanceDocId).set(attendance);

    await recordAuditLog({
      action: 'ATTENDANCE_MARKED',
      schoolId,
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      targetType: 'attendance',
      targetId: attendanceDocId,
      details: { classId, date, studentCount: Object.keys(records).length },
    });

    res.json({ attendance });
  })
);

export default router;
