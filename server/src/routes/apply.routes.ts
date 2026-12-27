import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../config/firebase';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { limit } from '../middleware/rateLimit';
import { generateReferenceCode, prepareCorrection, studentApplicationDataSchema } from '../services/applicationForm.service';
import type { EnrolmentApplication, SchoolTenant } from '../types/contract';

/**
 * Applying without an account. The family receives one private code, shown once.
 * It works like a password for that application, so only its hash is stored, and in a
 * separate collection so it never travels with the application itself.
 */
const router = Router();
const ACCESS = 'applicationAccess';
// No 0/O, 1/I/L or U, so a code survives being written down and read aloud.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 12;

const newCode = () => Array.from({ length: CODE_LENGTH }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
const pretty = (code: string) => code.match(/.{4}/g)!.join('-');
const hashOf = (code: string) => crypto.createHash('sha256').update(`application:${code}`).digest('hex');

const guestData = studentApplicationDataSchema.omit({ documentUrl: true }).strict().extend({
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date of birth.').refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) && date.getTime() < Date.now() && date.getUTCFullYear() > 1950;
  }, 'Enter a valid date of birth.'),
});
const applySchema = z.object({ schoolId: z.string().trim().min(1, 'Choose a school.').max(128), studentData: guestData });
const codeSchema = z.string().max(40).transform((value) => value.toUpperCase().replace(/[^0-9A-Z]/g, ''));

async function activeSchool(id: string): Promise<SchoolTenant> {
  const school = id.includes('/') ? undefined : ((await db.collection('schools').doc(id).get()).data() as SchoolTenant | undefined);
  if (!school || school.status !== 'ACTIVE') throw new AppError(400, 'SCHOOL_UNAVAILABLE', 'This school is not taking applications right now.');
  return school;
}

/** Only what the family needs to see. Staff ids and internal ids stay on the server. */
function forFamily(application: EnrolmentApplication, schoolName: string) {
  const { documentUrl: _document, ...studentData } = application.studentData;
  const { referenceCode, status, flaggedFields, createdAt, updatedAt } = application;
  return {
    referenceCode, status, flaggedFields, createdAt, updatedAt, schoolName, studentData,
    ...(status === 'CORRECTION_REQUESTED' && application.adminNotes ? { adminNotes: application.adminNotes } : {}),
  };
}

async function find(rawCode: unknown) {
  const code = codeSchema.parse(rawCode);
  const access = code.length === CODE_LENGTH ? (await db.collection(ACCESS).doc(hashOf(code)).get()).data() : undefined;
  const ref = access && db.collection('applications').doc(String(access.applicationId));
  const application = ref && ((await ref.get()).data() as EnrolmentApplication | undefined);
  if (!ref || !application) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'No application matches that code. Check it and try again.');
  const school = (await db.collection('schools').doc(application.schoolId).get()).data() as SchoolTenant | undefined;
  return { ref, application, schoolName: school?.name ?? 'Your school' };
}

router.post('/applications', asyncHandler(async (req, res) => {
  limit(req, 30, 'Many applications are arriving at once. Try again in a minute.');
  const { schoolId, studentData } = applySchema.parse(req.body);
  const school = await activeSchool(schoolId);
  const code = newCode();
  const now = new Date().toISOString();
  const ref = db.collection('applications').doc();
  const application: EnrolmentApplication = {
    id: ref.id, referenceCode: generateReferenceCode(3), schoolId, parentId: '', submittedBy: 'GUEST',
    status: 'SUBMITTED', studentData, flaggedFields: [], createdAt: now, updatedAt: now,
  };
  const log = db.collection('auditLogs').doc();
  // Together or not at all: an application without its code could never be followed.
  const batch = db.batch();
  batch.set(ref, application);
  batch.set(db.collection(ACCESS).doc(hashOf(code)), { applicationId: ref.id, createdAt: now });
  batch.set(log, {
    id: log.id, action: 'APPLICATION_SUBMITTED', schoolId, actorId: 'guest', actorRole: 'GUEST', targetType: 'application',
    targetId: ref.id, details: { referenceCode: application.referenceCode }, createdAt: now,
  });
  await batch.commit();
  res.status(201).json({ code: pretty(code), application: forFamily(application, school.name) });
}));

// POST, so the private code never appears in an address, a log or a browser history.
router.post('/applications/find', asyncHandler(async (req, res) => {
  limit(req, 120);
  const { application, schoolName } = await find(req.body?.code);
  res.set('Cache-Control', 'no-store');
  res.json({ application: forFamily(application, schoolName) });
}));

router.post('/applications/correct', asyncHandler(async (req, res) => {
  limit(req, 60);
  const { ref, schoolName } = await find(req.body?.code);
  const log = db.collection('auditLogs').doc();
  const updated = await db.runTransaction(async (tx) => {
    const existing = (await tx.get(ref)).data() as EnrolmentApplication;
    const { changes, updatedFields } = prepareCorrection(existing, req.body?.changes);
    guestData.partial().parse(req.body.changes);
    tx.update(ref, changes);
    tx.set(log, {
      id: log.id, action: 'APPLICATION_RESUBMITTED', schoolId: existing.schoolId, actorId: 'guest', actorRole: 'GUEST', targetType: 'application',
      targetId: existing.id, details: { updatedFields }, createdAt: changes.updatedAt,
    });
    return { ...existing, ...changes } as EnrolmentApplication;
  });
  res.json({ application: forFamily(updated, schoolName) });
}));

export default router;
