import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { resolveTenant, requireRole } from '../middleware/tenant.js';
import { login, me } from '../controllers/adminAuthController.js';
import { listLeads, updateLead } from '../controllers/adminLeadsController.js';
import { listPractitioners } from '../controllers/adminPractitionersController.js';
import { getEmailTemplate, updateEmailTemplate } from '../controllers/adminEmailTemplateController.js';
import { listUsers, createUser, setUserActive } from '../controllers/adminUsersController.js';

const router = Router();

router.post('/auth/login', login);
router.get('/auth/me', requireAuth, me);

router.get('/leads', requireAuth, resolveTenant, listLeads);
router.patch('/leads/:id', requireAuth, resolveTenant, updateLead);

router.get('/practitioners', requireAuth, resolveTenant, listPractitioners);

router.get('/email-template', requireAuth, resolveTenant, getEmailTemplate);
router.put('/email-template', requireAuth, resolveTenant, updateEmailTemplate);

router.get('/users', requireAuth, resolveTenant, listUsers);
router.post('/users', requireAuth, resolveTenant, requireRole('owner', 'admin'), createUser);
router.patch('/users/:id/active', requireAuth, resolveTenant, requireRole('owner', 'admin'), setUserActive);

export default router;
