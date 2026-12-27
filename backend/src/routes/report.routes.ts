import { Router } from 'express';
import { Role } from '@prisma/client';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import { asyncHandler } from '../middleware/asyncHandler';
import {
  downloadReportPdf,
  getLatestReportForRequest,
  getReportById,
  listReportsForRequest,
  previewReportPdf,
  retryReportGeneration,
} from '../controllers/report.controller';

const router = Router();

router.use(
  authenticate,
  requireRole(Role.CLIENT, Role.DEMO_CLIENT, Role.EMPLOYEE, Role.DEMO_EMPLOYEE)
);

router.get('/request/:requestId/latest', asyncHandler(getLatestReportForRequest));
router.get('/request/:requestId', asyncHandler(listReportsForRequest));
router.get('/:reportId/preview', asyncHandler(previewReportPdf));
router.get('/:reportId/download', asyncHandler(downloadReportPdf));
router.get('/:reportId', asyncHandler(getReportById));

router.post(
  '/:reportId/retry',
  requireRole(Role.EMPLOYEE, Role.DEMO_EMPLOYEE),
  asyncHandler(retryReportGeneration)
);

export default router;
