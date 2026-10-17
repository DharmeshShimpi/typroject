import express from 'express';
import { createOrganization, getMyOrganizations, getTeacherOrganizationOverview, deleteOrganization } from '../controllers/orgController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/', authMiddleware, createOrganization);
router.get('/', authMiddleware, getMyOrganizations);
router.get('/:organizationId/overview', authMiddleware, getTeacherOrganizationOverview);
router.delete('/:organizationId', authMiddleware, deleteOrganization);

export default router;