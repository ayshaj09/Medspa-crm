import Workspace from './Workspace.js';
import User, { USER_ROLES } from './User.js';
import Patient from './Patient.js';
import Service from './Service.js';
import Appointment, { APPOINTMENT_STATUS_VALUES } from './Appointment.js';
import TreatmentRecord from './TreatmentRecord.js';
import Invoice, { INVOICE_STATUS_VALUES } from './Invoice.js';
import PaymentTransaction, { PAYMENT_METHOD_VALUES } from './PaymentTransaction.js';
import MailboxConfig from './MailboxConfig.js';
import MarketingSequence, { MARKETING_TRIGGER_EVENTS } from './MarketingSequence.js';
import IntakeForm from './IntakeForm.js';
import RevenueAnalyticsCache from './RevenueAnalyticsCache.js';
import Deal, { DEAL_STAGE_VALUES, DEAL_SOURCE_VALUES } from './Deal.js';
import ChatbotConfig from './ChatbotConfig.js';
import EmailTemplate, { DEFAULT_EMAIL_TEMPLATE } from './EmailTemplate.js';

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
  IntakeForm,
  RevenueAnalyticsCache,
  Deal,
  ChatbotConfig,
  EmailTemplate,
  // enum helpers
  USER_ROLES,
  APPOINTMENT_STATUS_VALUES,
  INVOICE_STATUS_VALUES,
  PAYMENT_METHOD_VALUES,
  MARKETING_TRIGGER_EVENTS,
  DEAL_STAGE_VALUES,
  DEAL_SOURCE_VALUES,
  DEFAULT_EMAIL_TEMPLATE,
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
  IntakeForm,
  RevenueAnalyticsCache,
  Deal,
  ChatbotConfig,
  EmailTemplate,
};
