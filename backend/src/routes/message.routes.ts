import { Router } from 'express';
import { Role } from '@prisma/client';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody } from '../middleware/validate';
import {
  getConversation,
  getUnreadCount,
  markMessageRead,
  sendMessage,
  sendMessageSchema,
} from '../controllers/message.controller';

const router = Router();

router.use(
  authenticate,
  requireRole(Role.CLIENT, Role.DEMO_CLIENT, Role.EMPLOYEE, Role.DEMO_EMPLOYEE)
);

// Place /unread/count before /:requestId so it does not collide with requestId param
router.get('/unread/count', asyncHandler(getUnreadCount));
router.get('/:requestId', asyncHandler(getConversation));
router.post('/:requestId', validateBody(sendMessageSchema), asyncHandler(sendMessage));
router.patch('/:messageId/read', asyncHandler(markMessageRead));

export default router;
