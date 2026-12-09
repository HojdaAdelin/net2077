import express from 'express';
import { createSupportRequest, getUserSupportRequests, getAllSupportRequests, getSupportUnread, getSupportThread,
  markSupportRead, updateSupportStatus, deleteSupportRequest, replyToSupportRequest, followUpSupportRequest, awardGoldToUser } from '../controllers/supportController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { isRoot } from '../middleware/checkRole.js';
import { supportRateLimit } from '../middleware/supportRateLimit.js';

const router = express.Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/', authMiddleware, supportRateLimit, createSupportRequest);
router.get('/', authMiddleware, getUserSupportRequests);
router.get('/all', authMiddleware, isRoot, getAllSupportRequests);
router.get('/unread', authMiddleware, getSupportUnread);
router.get('/:id', authMiddleware, getSupportThread);
router.post('/:id/read', authMiddleware, markSupportRead);
router.post('/:id/messages', authMiddleware, followUpSupportRequest);
router.patch('/:id/status', authMiddleware, isRoot, updateSupportStatus);
router.post('/:id/reply', authMiddleware, isRoot, replyToSupportRequest);
router.post('/:id/gold', authMiddleware, isRoot, awardGoldToUser);
router.delete('/:id', authMiddleware, isRoot, deleteSupportRequest);

export default router;
