import express from 'express';
import {
  joinOrganization,
  getMyOrganizations,
  inviteStudentToGroup,
  getOrganizationDetails,
  createGroup,
  getMyProject,
  getInviteableStudents,
  getMyGroupInvitations,
  respondToGroupInvitation
} from '../controllers/studentController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/join-organization', authMiddleware, joinOrganization);
router.get('/my-organizations', authMiddleware, getMyOrganizations);
router.post('/create-project', authMiddleware, createGroup);
router.get('/my-project/:organizationId', authMiddleware, getMyProject);
router.post('/groups/:groupId/invitations',authMiddleware, inviteStudentToGroup);
router.get('/organization-details/:organizationId/inviteable-students',authMiddleware,getInviteableStudents);
router.get('/group-invitations',authMiddleware,getMyGroupInvitations);
router.patch('/group-invitations/:invitationId',authMiddleware,respondToGroupInvitation);
export default router; 