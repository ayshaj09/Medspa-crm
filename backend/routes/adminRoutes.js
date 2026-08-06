import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { resolveTenant, requireRole } from '../middleware/tenant.js';
import { handleImageUpload } from '../middleware/upload.js';
import { login, me } from '../controllers/adminAuthController.js';
import {
  listLeads,
  updateLead,
  markProcedureComplete,
  uploadLeadImage,
  deleteLeadImage,
} from '../controllers/adminLeadsController.js';
import { listPractitioners } from '../controllers/adminPractitionersController.js';
import { listServices, createService, updateService, setServiceActive } from '../controllers/adminServicesController.js';
import { getEmailTemplate, updateEmailTemplate } from '../controllers/adminEmailTemplateController.js';
import { listUsers, createUser, setUserActive } from '../controllers/adminUsersController.js';
import { listInvoices, createInvoice, recordPayment, createCheckoutSession } from '../controllers/adminInvoicesController.js';

const router = Router();

router.post('/auth/login', login);
router.get('/auth/me', requireAuth, me);

router.get('/leads', requireAuth, resolveTenant, listLeads);
router.patch('/leads/:id', requireAuth, resolveTenant, updateLead);
router.patch('/leads/:id/procedure', requireAuth, resolveTenant, markProcedureComplete);
router.post('/leads/:id/images', requireAuth, resolveTenant, handleImageUpload, uploadLeadImage);
router.delete('/leads/:id/images/:imageId', requireAuth, resolveTenant, deleteLeadImage);

router.get('/practitioners', requireAuth, resolveTenant, listPractitioners);
router.get('/services', requireAuth, resolveTenant, listServices);
router.post('/services', requireAuth, resolveTenant, requireRole('owner', 'admin'), createService);
router.patch('/services/:id', requireAuth, resolveTenant, requireRole('owner', 'admin'), updateService);
router.patch('/services/:id/active', requireAuth, resolveTenant, requireRole('owner', 'admin'), setServiceActive);

router.get('/email-template', requireAuth, resolveTenant, getEmailTemplate);
router.put('/email-template', requireAuth, resolveTenant, updateEmailTemplate);

router.get('/users', requireAuth, resolveTenant, listUsers);
router.post('/users', requireAuth, resolveTenant, requireRole('owner', 'admin'), createUser);
router.patch('/users/:id/active', requireAuth, resolveTenant, requireRole('owner', 'admin'), setUserActive);

router.get('/invoices', requireAuth, resolveTenant, listInvoices);
router.post('/invoices', requireAuth, resolveTenant, createInvoice);
router.patch('/invoices/:id/payment', requireAuth, resolveTenant, recordPayment);
router.post('/invoices/:id/checkout-session', requireAuth, resolveTenant, createCheckoutSession);

export default router;
