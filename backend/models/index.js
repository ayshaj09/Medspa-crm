import Workspace from './Workspace.js';
import User, { USER_ROLES, DUTY_STATUS_VALUES } from './User.js';
import Patient from './Patient.js';
import Service from './Service.js';
import Appointment, { APPOINTMENT_STATUS_VALUES } from './Appointment.js';
import TreatmentRecord from './TreatmentRecord.js';
import Invoice, { INVOICE_STATUS_VALUES } from './Invoice.js';
import PaymentTransaction, { PAYMENT_METHOD_VALUES } from './PaymentTransaction.js';
import MailboxConfig from './MailboxConfig.js';
import MarketingSequence, { MARKETING_TRIGGER_EVENTS } from './MarketingSequence.js';
import SequenceEnrollment, {
  SEQUENCE_ENROLLMENT_STATUS_VALUES,
  SEQUENCE_STEP_STATUS_VALUES,
} from './SequenceEnrollment.js';
import IntakeForm from './IntakeForm.js';
import RevenueAnalyticsCache from './RevenueAnalyticsCache.js';
import Deal, { DEAL_STAGE_VALUES, DEAL_SOURCE_VALUES, VISIT_STATUS_VALUES } from './Deal.js';
import ChatbotConfig from './ChatbotConfig.js';
import EmailTemplate, { DEFAULT_EMAIL_TEMPLATE } from './EmailTemplate.js';
import CampaignTemplate, { CAMPAIGN_TEMPLATE_CATEGORY_VALUES } from './CampaignTemplate.js';
import Campaign, { CAMPAIGN_STATUS_VALUES } from './Campaign.js';
import EmailLog from './EmailLog.js';

export {
  Workspace,
  User,
  Patient,
  Service,
  Appointment,
  TreatmentRecord,
  Invoice,
  PaymentTransaction,
  MailboxConfig,
  MarketingSequence,
  SequenceEnrollment,
  IntakeForm,
  RevenueAnalyticsCache,
  Deal,
  ChatbotConfig,
  EmailTemplate,
  CampaignTemplate,
  Campaign,
  EmailLog,
  // enum helpers
  USER_ROLES,
  APPOINTMENT_STATUS_VALUES,
  INVOICE_STATUS_VALUES,
  PAYMENT_METHOD_VALUES,
  MARKETING_TRIGGER_EVENTS,
  DEAL_STAGE_VALUES,
  DEAL_SOURCE_VALUES,
  DEFAULT_EMAIL_TEMPLATE,
  CAMPAIGN_TEMPLATE_CATEGORY_VALUES,
  CAMPAIGN_STATUS_VALUES,
  VISIT_STATUS_VALUES,
  DUTY_STATUS_VALUES,
  SEQUENCE_ENROLLMENT_STATUS_VALUES,
  SEQUENCE_STEP_STATUS_VALUES,
};

export default {
  Workspace,
  User,
  Patient,
  Service,
  Appointment,
  TreatmentRecord,
  Invoice,
  PaymentTransaction,
  MailboxConfig,
  MarketingSequence,
  SequenceEnrollment,
  IntakeForm,
  RevenueAnalyticsCache,
  Deal,
  ChatbotConfig,
  EmailTemplate,
  CampaignTemplate,
  Campaign,
  EmailLog,
};
