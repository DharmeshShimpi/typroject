import express from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import {
    getProjectSubmission,
    submitProject,
    withdrawProjectSubmission,
    reviewProjectSubmission
} from '../controllers/submissionController.js';

const router = express.Router();

router.get('/group/:groupId', authMiddleware, getProjectSubmission);
router.post('/group/:groupId', authMiddleware, submitProject);
router.delete('/:submissionId', authMiddleware, withdrawProjectSubmission);
router.patch('/:submissionId/review', authMiddleware, reviewProjectSubmission);

export default router;
