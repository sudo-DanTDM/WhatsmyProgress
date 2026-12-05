import { Router } from 'express';
import { db } from '../config/firebase';
import { asyncHandler } from '../middleware/errorHandler';
import type { SchoolTenant } from '../types/contract';

const router = Router();

router.get(
  '/schools',
  asyncHandler(async (_req, res) => {
    const snapshot = await db
      .collection('schools')
      .where('status', '==', 'ACTIVE')
      .get();

    const schools = snapshot.docs.map((doc) => {
      const data = doc.data() as SchoolTenant;
      return {
        id: doc.id,
        name: data.name,
        code: data.code,
      };
    });

    res.json({ schools });
  })
);

export default router;
