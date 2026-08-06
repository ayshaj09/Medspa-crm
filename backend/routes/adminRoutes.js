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
import {
  listCampaignTemplates,
  createCampaignTemplate,
  updateCampaignTemplate,
  setCampaignTemplateActive,
} from '../controllers/adminCampaignTemplatesController.js';
import {
  previewSegment,
  listCampaigns,
  getCampaign,
  createCampaign,
  triggerCampaignSend,
  getAnalyticsSummary,
  listEmailLogs,
  triggerManualFollowUp,
} from '../controllers/adminCampaignsController.js';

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

router.get('/campaign-templates', requireAuth, resolveTenant, listCampaignTemplates);
router.post('/campaign-templates', requireAuth, resolveTenant, requireRole('owner', 'admin'), createCampaignTemplate);
router.patch('/campaign-templates/:id', requireAuth, resolveTenant, requireRole('owner', 'admin'), updateCampaignTemplate);
router.patch(
  '/campaign-templates/:id/active',
  requireAuth,
  resolveTenant,
  requireRole('owner', 'admin'),
  setCampaignTemplateActive
);

// Specific paths must come before the /:id param route below.
router.post('/campaigns/preview-segment', requireAuth, resolveTenant, previewSegment);
router.get('/campaigns/analytics/summary', requireAuth, resolveTenant, getAnalyticsSummary);
router.get('/campaigns/email-logs', requireAuth, resolveTenant, listEmailLogs);
router.post(
  '/campaigns/email-logs/:id/follow-up',
  requireAuth,
  resolveTenant,
  requireRole('owner', 'admin'),
  triggerManualFollowUp
);

router.get('/campaigns', requireAuth, resolveTenant, listCampaigns);
router.post('/campaigns', requireAuth, resolveTenant, requireRole('owner', 'admin'), createCampaign);
router.get('/campaigns/:id', requireAuth, resolveTenant, getCampaign);
router.post('/campaigns/:id/send', requireAuth, resolveTenant, requireRole('owner', 'admin'), triggerCampaignSend);

export default router;
