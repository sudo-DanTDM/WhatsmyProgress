import { Router } from 'express';
import { verifyFirebaseToken } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

router.get(
  '/me',
  verifyFirebaseToken,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  })
);

export default router;
