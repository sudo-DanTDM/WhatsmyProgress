import { auth, db } from './config/firebase';
import { hashApiKey } from './middleware/apiKey';
import type { SchoolClass, SchoolTenant, UserProfile } from './types/contract';

const DEMO_PASSWORD = 'Password123!';
const DEMO_SCHOOL_ID = 'sch-greenvalley';
const DEMO_API_KEY = 'sk_live_demo_greenvalley_2026';

async function upsertAuthUser(
  email: string,
  password: string,
  displayName: string
): Promise<string> {
  try {
    const existing = await auth.getUserByEmail(email);
    await auth.updateUser(existing.uid, { password, displayName });
    return existing.uid;
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: string }).code === 'auth/user-not-found'
    ) {
      const created = await auth.createUser({ email, password, displayName });
      return created.uid;
    }
    throw err;
  }
}

async function seed(): Promise<void> {
  const now = new Date().toISOString();

  // 1. Demo School Tenant
  const schoolRef = db.collection('schools').doc(DEMO_SCHOOL_ID);
  const existingSchool = await schoolRef.get();
  const schoolData: SchoolTenant = {
    id: DEMO_SCHOOL_ID,
    name: 'Green Valley High',
    code: 'GVS-01',
    address: '42 Evergreen Avenue, Springfield',
    contactEmail: 'office@greenvalley.edu',
    status: 'ACTIVE',
    createdAt: existingSchool.exists
      ? (existingSchool.data() as SchoolTenant).createdAt
      : now,
  };
  await schoolRef.set(schoolData, { merge: true });

  // 2. Ultra Admin
  const ultraUid = await upsertAuthUser(
    'ultra@platform.com',
    DEMO_PASSWORD,
    'Platform Ultra Admin'
  );
  const ultraProfile: UserProfile = {
    uid: ultraUid,
    email: 'ultra@platform.com',
    name: 'Platform Ultra Admin',
    role: 'ULTRA_ADMIN',
    schoolId: null,
    createdAt: now,
  };
  await db.collection('users').doc(ultraUid).set(ultraProfile, { merge: true });

  // 3. School Admin
  const schoolAdminUid = await upsertAuthUser(
    'admin@greenvalley.edu',
    DEMO_PASSWORD,
    'Green Valley Principal'
  );
  const schoolAdminProfile: UserProfile = {
    uid: schoolAdminUid,
    email: 'admin@greenvalley.edu',
    name: 'Green Valley Principal',
    role: 'SCHOOL_ADMIN',
    schoolId: DEMO_SCHOOL_ID,
    createdAt: now,
  };
  await db.collection('users').doc(schoolAdminUid).set(schoolAdminProfile, { merge: true });

  // 4. Teachers
  const teacher6aUid = await upsertAuthUser(
    'teacher6a@greenvalley.edu',
    DEMO_PASSWORD,
    'Alice Carter'
  );
  const teacher6bUid = await upsertAuthUser(
    'teacher6b@greenvalley.edu',
    DEMO_PASSWORD,
    'Brian Patel'
  );

  const teacher6aProfile: UserProfile = {
    uid: teacher6aUid,
    email: 'teacher6a@greenvalley.edu',
    name: 'Alice Carter',
    role: 'TEACHER',
    schoolId: DEMO_SCHOOL_ID,
    assignedClassIds: ['class-6a'],
    createdAt: now,
  };
  const teacher6bProfile: UserProfile = {
    uid: teacher6bUid,
    email: 'teacher6b@greenvalley.edu',
    name: 'Brian Patel',
    role: 'TEACHER',
    schoolId: DEMO_SCHOOL_ID,
    assignedClassIds: ['class-6b'],
    createdAt: now,
  };
  await Promise.all([
    db.collection('users').doc(teacher6aUid).set(teacher6aProfile, { merge: true }),
    db.collection('users').doc(teacher6bUid).set(teacher6bProfile, { merge: true }),
  ]);

  // 5. Classes
  const class6a: SchoolClass = {
    id: 'class-6a',
    schoolId: DEMO_SCHOOL_ID,
    name: 'Class 6A',
    grade: '6',
    section: 'A',
    teacherId: teacher6aUid,
    teacherName: 'Alice Carter',
  };
  const class6b: SchoolClass = {
    id: 'class-6b',
    schoolId: DEMO_SCHOOL_ID,
    name: 'Class 6B',
    grade: '6',
    section: 'B',
    teacherId: teacher6bUid,
    teacherName: 'Brian Patel',
  };
  await Promise.all([
    db.collection('classes').doc('class-6a').set(class6a, { merge: true }),
    db.collection('classes').doc('class-6b').set(class6b, { merge: true }),
  ]);

  // 6. Parent
  const parentUid = await upsertAuthUser(
    'parent@example.com',
    DEMO_PASSWORD,
    'Jordan Rivera'
  );
  const parentProfile: UserProfile = {
    uid: parentUid,
    email: 'parent@example.com',
    name: 'Jordan Rivera',
    role: 'PARENT',
    schoolId: DEMO_SCHOOL_ID,
    createdAt: now,
  };
  await db.collection('users').doc(parentUid).set(parentProfile, { merge: true });

  // 7. Deterministic Demo External API Key
  const apiKeyDocId = 'key-demo-greenvalley';
  await db
    .collection('apiKeys')
    .doc(apiKeyDocId)
    .set(
      {
        id: apiKeyDocId,
        keyHash: hashApiKey(DEMO_API_KEY),
        schoolId: DEMO_SCHOOL_ID,
        appName: 'Demo External Attendance App',
        active: true,
        createdBy: schoolAdminUid,
        createdAt: now,
      },
      { merge: true }
    );

  console.log('\n==============================================================');
  console.log('Seed completed successfully (idempotent). Demo Credentials:');
  console.log('==============================================================');
  console.log(`School:        Green Valley High (${DEMO_SCHOOL_ID}, GVS-01)`);
  console.log(`Classes:       class-6a ("Class 6A"), class-6b ("Class 6B")`);
  console.log('--------------------------------------------------------------');
  console.log(`ULTRA_ADMIN:   ultra@platform.com         / ${DEMO_PASSWORD}`);
  console.log(`SCHOOL_ADMIN:  admin@greenvalley.edu      / ${DEMO_PASSWORD}`);
  console.log(`TEACHER (6A):  teacher6a@greenvalley.edu  / ${DEMO_PASSWORD}`);
  console.log(`TEACHER (6B):  teacher6b@greenvalley.edu  / ${DEMO_PASSWORD}`);
  console.log(`PARENT:        parent@example.com         / ${DEMO_PASSWORD}`);
  console.log('--------------------------------------------------------------');
  console.log(`External Key:  ${DEMO_API_KEY}`);
  console.log('==============================================================\n');
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
