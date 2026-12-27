import crypto from 'crypto';
import { z } from 'zod';
import { AppError } from '../middleware/errorHandler';
import type { EnrolmentApplication, StudentApplicationData } from '../types/contract';

/** The application form, shared by signed-in families and those applying without an account. */
export const studentApplicationDataSchema = z.object({
  studentFirstName: z.string().trim().min(1, 'studentFirstName is required.').max(80),
  studentLastName: z.string().trim().min(1, 'studentLastName is required.').max(80),
  dob: z.string().trim().min(1, 'dob is required.').max(32),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  gradeApplyingFor: z.string().trim().min(1, 'gradeApplyingFor is required.').max(40),
  guardianName: z.string().trim().min(1, 'guardianName is required.').max(120),
  guardianPhone: z.string().trim().min(5, 'guardianPhone is required.').max(30),
  address: z.string().trim().min(1, 'address is required.').max(300),
  previousSchool: z.string().trim().max(150).optional(),
  documentUrl: z.string().trim().url('documentUrl must be a valid URL.').optional(),
});

export function generateReferenceCode(bytes = 2): string {
  return `APP-${new Date().getFullYear()}-${crypto.randomBytes(bytes).toString('hex').toUpperCase()}`;
}

/** Checks a correction against the fields the school flagged and returns the values to store. */
export function prepareCorrection(existing: EnrolmentApplication, payload: unknown) {
  if (existing.status !== 'CORRECTION_REQUESTED') {
    throw new AppError(400, 'INVALID_APPLICATION_STATUS', 'Application can only be edited when status is CORRECTION_REQUESTED.');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Request body must contain updated field values.');
  }
  const updatedFields = Object.keys(payload);
  if (updatedFields.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'At least one flagged field must be updated.');
  }
  const flagged = new Set<string>(existing.flaggedFields);
  for (const key of updatedFields) {
    if (!flagged.has(key)) {
      throw new AppError(400, 'UNFLAGGED_FIELD_EDIT', `Field '${key}' was not flagged for correction and cannot be modified.`);
    }
  }
  const studentData: StudentApplicationData = {
    ...existing.studentData,
    ...studentApplicationDataSchema.partial().parse(payload),
  };
  const changes = { studentData, status: 'RESUBMITTED' as const, flaggedFields: [], updatedAt: new Date().toISOString() };
  return { changes, updatedFields };
}
