import crypto from 'crypto';
import { db } from '../config/firebase';
import { AppError } from '../middleware/errorHandler';
import type {
  EnrolmentApplication,
  SchoolClass,
  StudentRecord,
  UserRole,
} from '../types/contract';
import { appendAuditLogInTransaction } from './audit.service';

export interface ApproveApplicationParams {
  applicationId: string;
  classId: string;
  schoolId: string;
  reviewerUid: string;
  reviewerRole: UserRole;
}

export interface TransferStudentParams {
  studentId: string;
  targetClassId: string;
  schoolId: string;
  actorUid: string;
  actorRole: UserRole;
}

function generateAdmissionNumber(): string {
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ADM-2026-${suffix}`;
}

/**
 * Atomically approves an enrolment application, creates the official student
 * record by copying verified `studentData`, and writes an audit log entry.
 */
export async function approveApplicationTransaction(
  params: ApproveApplicationParams
): Promise<{ application: EnrolmentApplication; student: StudentRecord }> {
  const { applicationId, classId, schoolId, reviewerUid, reviewerRole } = params;

  return db.runTransaction(async (tx) => {
    const appRef = db.collection('applications').doc(applicationId);
    const classRef = db.collection('classes').doc(classId);

    const [appSnap, classSnap] = await Promise.all([tx.get(appRef), tx.get(classRef)]);

    if (!appSnap.exists) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Enrolment application not found.');
    }

    const app = appSnap.data() as EnrolmentApplication;
    if (app.schoolId !== schoolId) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Cannot approve an application belonging to another school.'
      );
    }

    if (app.status !== 'SUBMITTED' && app.status !== 'RESUBMITTED') {
      throw new AppError(
        400,
        'INVALID_APPLICATION_STATUS',
        `Application cannot be approved from status '${app.status}'.`
      );
    }

    if (!classSnap.exists) {
      throw new AppError(404, 'CLASS_NOT_FOUND', 'Target class not found.');
    }

    const targetClass = classSnap.data() as SchoolClass;
    if (targetClass.schoolId !== schoolId) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Target class does not belong to your school.'
      );
    }

    const now = new Date().toISOString();
    const updatedApp: EnrolmentApplication = {
      ...app,
      status: 'APPROVED',
      reviewedBy: reviewerUid,
      flaggedFields: [],
      updatedAt: now,
    };

    const studentRef = db.collection('students').doc();
    const admissionNumber = generateAdmissionNumber();

    const newStudent: StudentRecord = {
      id: studentRef.id,
      admissionNumber,
      schoolId,
      applicationId,
      parentId: app.parentId,
      firstName: app.studentData.studentFirstName,
      lastName: app.studentData.studentLastName,
      dob: app.studentData.dob,
      gender: app.studentData.gender,
      guardianName: app.studentData.guardianName,
      guardianPhone: app.studentData.guardianPhone,
      address: app.studentData.address,
      currentClassId: classId,
      currentClassName: targetClass.name,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };

    // Persist StudentRecord without transient currentClassName if preferred, or store clean fields
    const persistedStudent: StudentRecord = {
      id: newStudent.id,
      admissionNumber: newStudent.admissionNumber,
      schoolId: newStudent.schoolId,
      applicationId: newStudent.applicationId,
      parentId: newStudent.parentId,
      firstName: newStudent.firstName,
      lastName: newStudent.lastName,
      dob: newStudent.dob,
      gender: newStudent.gender,
      guardianName: newStudent.guardianName,
      guardianPhone: newStudent.guardianPhone,
      address: newStudent.address,
      currentClassId: newStudent.currentClassId,
      status: newStudent.status,
      createdAt: newStudent.createdAt,
      updatedAt: newStudent.updatedAt,
    };

    tx.update(appRef, {
      status: 'APPROVED',
      reviewedBy: reviewerUid,
      flaggedFields: [],
      updatedAt: now,
    });
    tx.set(studentRef, persistedStudent);

    appendAuditLogInTransaction(
      tx,
      {
        action: 'APPLICATION_APPROVED',
        schoolId,
        actorId: reviewerUid,
        actorRole: reviewerRole,
        targetType: 'application',
        targetId: applicationId,
        details: {
          studentId: studentRef.id,
          admissionNumber,
          classId,
          className: targetClass.name,
        },
      },
      now
    );

    return {
      application: updatedApp,
      student: newStudent,
    };
  });
}

/**
 * Atomically transfers an active student to another class within the same
 * school tenant and records a `STUDENT_TRANSFERRED` audit log entry.
 */
export async function transferStudentTransaction(
  params: TransferStudentParams
): Promise<StudentRecord> {
  const { studentId, targetClassId, schoolId, actorUid, actorRole } = params;

  return db.runTransaction(async (tx) => {
    const studentRef = db.collection('students').doc(studentId);
    const classRef = db.collection('classes').doc(targetClassId);

    const [studentSnap, classSnap] = await Promise.all([tx.get(studentRef), tx.get(classRef)]);

    if (!studentSnap.exists) {
      throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student record not found.');
    }

    const student = studentSnap.data() as StudentRecord;
    if (student.schoolId !== schoolId) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Cannot transfer a student belonging to another school.'
      );
    }

    if (student.status !== 'ACTIVE') {
      throw new AppError(
        400,
        'INVALID_STUDENT_STATUS',
        `Cannot transfer student with status '${student.status}'.`
      );
    }

    if (!classSnap.exists) {
      throw new AppError(404, 'CLASS_NOT_FOUND', 'Target class not found.');
    }

    const targetClass = classSnap.data() as SchoolClass;
    if (targetClass.schoolId !== schoolId) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Target class does not belong to your school.'
      );
    }

    if (student.currentClassId === targetClassId) {
      throw new AppError(
        400,
        'SAME_CLASS_TRANSFER',
        'Student is already assigned to the target class.'
      );
    }

    const fromClassId = student.currentClassId;
    const now = new Date().toISOString();

    tx.update(studentRef, {
      currentClassId: targetClassId,
      updatedAt: now,
    });

    appendAuditLogInTransaction(
      tx,
      {
        action: 'STUDENT_TRANSFERRED',
        schoolId,
        actorId: actorUid,
        actorRole,
        targetType: 'student',
        targetId: studentId,
        details: {
          fromClassId,
          toClassId: targetClassId,
          toClassName: targetClass.name,
        },
      },
      now
    );

    return {
      ...student,
      currentClassId: targetClassId,
      currentClassName: targetClass.name,
      updatedAt: now,
    };
  });
}
