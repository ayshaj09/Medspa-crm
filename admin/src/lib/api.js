import axios from 'axios';
import { getToken, clearSession } from './auth.js';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const client = axios.create({
  baseURL: `${API_BASE_URL}/api/admin`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
});

client.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error?.config?.url === '/auth/login';
    if (error?.response?.status === 401 && !isLoginRequest) {
      clearSession();
      if (window.location.pathname !== '/admin/login') {
        window.location.assign('/admin/login');
      }
    }
    return Promise.reject(error);
  }
);

function extractErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (data?.details?.length) return `${data.error} (${data.details.join(', ')})`;
  return data?.error || error?.message || fallback;
}

export async function login(email, password) {
  try {
    const { data } = await client.post('/auth/login', { email, password });
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to sign in.'));
  }
}

export async function fetchDashboardOverview() {
  try {
    const { data } = await client.get('/dashboard/overview');
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load the dashboard overview.'));
  }
}

export async function fetchLeads() {
  try {
    const { data } = await client.get('/leads');
    return data.leads;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load leads.'));
  }
}

export async function updateLead(id, updates) {
  try {
    const { data } = await client.patch(`/leads/${id}`, updates);
    return data.lead;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update this lead.'));
  }
}

export async function fetchServices() {
  try {
    const { data } = await client.get('/services');
    return data.services;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load the service price list.'));
  }
}

export async function createService(payload) {
  try {
    const { data } = await client.post('/services', payload);
    return data.service;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to create this service.'));
  }
}

export async function updateService(id, payload) {
  try {
    const { data } = await client.patch(`/services/${id}`, payload);
    return data.service;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update this service.'));
  }
}

export async function setServiceActive(id, isActive) {
  try {
    const { data } = await client.patch(`/services/${id}/active`, { isActive });
    return data.service;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update this service.'));
  }
}

export async function fetchPractitioners() {
  try {
    const { data } = await client.get('/practitioners');
    return data.practitioners;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load practitioners.'));
  }
}

export async function setPractitionerDutyStatus(id, payload) {
  try {
    const { data } = await client.patch(`/practitioners/${id}/duty-status`, payload);
    return data.practitioner;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update duty status.'));
  }
}

export async function fetchTodaysSchedule() {
  try {
    const { data } = await client.get('/front-desk/schedule');
    return data.schedule;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Unable to load today's schedule."));
  }
}

export async function updateVisitStatus(id, visitStatus) {
  try {
    const { data } = await client.patch(`/front-desk/schedule/${id}/visit-status`, { visitStatus });
    return data.lead;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update visit status.'));
  }
}

export async function registerWalkIn(payload) {
  try {
    const { data } = await client.post('/front-desk/walk-in', payload);
    return data.lead;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to register this walk-in.'));
  }
}

export async function fetchEmailTemplate() {
  try {
    const { data } = await client.get('/email-template');
    return data.template;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load the email template.'));
  }
}

export async function saveEmailTemplate(template) {
  try {
    const { data } = await client.put('/email-template', template);
    return data.template;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to save the email template.'));
  }
}

export async function fetchUsers() {
  try {
    const { data } = await client.get('/users');
    return data.users;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load users.'));
  }
}

export async function createInternalUser(payload) {
  try {
    const { data } = await client.post('/users', payload);
    return data.user;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to create this user.'));
  }
}

export async function setUserActive(id, isActive) {
  try {
    const { data } = await client.patch(`/users/${id}/active`, { isActive });
    return data.user;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update this user.'));
  }
}

export async function markProcedureComplete(id, { procedureNotes, performedServices }) {
  try {
    const { data } = await client.patch(`/leads/${id}/procedure`, { procedureNotes, performedServices });
    return data.lead;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to mark the procedure complete.'));
  }
}

export async function uploadLeadImage(id, { file, type, caption }) {
  try {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('type', type);
    if (caption) formData.append('caption', caption);
    const { data } = await client.post(`/leads/${id}/images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.lead;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to upload this image.'));
  }
}

export async function deleteLeadImage(id, imageId) {
  try {
    const { data } = await client.delete(`/leads/${id}/images/${imageId}`);
    return data.lead;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to delete this image.'));
  }
}

export async function fetchInvoices() {
  try {
    const { data } = await client.get('/invoices');
    return data.invoices;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load invoices.'));
  }
}

export async function createInvoice(payload) {
  try {
    const { data } = await client.post('/invoices', payload);
    return data.invoice;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to create this invoice.'));
  }
}

export async function recordPayment(id, payload) {
  try {
    const { data } = await client.patch(`/invoices/${id}/payment`, payload);
    return data.invoice;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to record this payment.'));
  }
}

export async function createInvoiceCheckoutSession(id) {
  try {
    const { data } = await client.post(`/invoices/${id}/checkout-session`);
    return data.url;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to start Stripe checkout.'));
  }
}

export async function fetchCampaignTemplates() {
  try {
    const { data } = await client.get('/campaign-templates');
    return data.templates;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load campaign templates.'));
  }
}

export async function createCampaignTemplate(payload) {
  try {
    const { data } = await client.post('/campaign-templates', payload);
    return data.template;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to create this template.'));
  }
}

export async function updateCampaignTemplate(id, payload) {
  try {
    const { data } = await client.patch(`/campaign-templates/${id}`, payload);
    return data.template;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update this template.'));
  }
}

export async function setCampaignTemplateActive(id, isActive) {
  try {
    const { data } = await client.patch(`/campaign-templates/${id}/active`, { isActive });
    return data.template;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update this template.'));
  }
}

export async function previewSegment(targetSegment) {
  try {
    const { data } = await client.post('/campaigns/preview-segment', { targetSegment });
    return data.count;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to preview this audience.'));
  }
}

export async function fetchCampaigns() {
  try {
    const { data } = await client.get('/campaigns');
    return data.campaigns;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load campaigns.'));
  }
}

export async function fetchCampaign(id) {
  try {
    const { data } = await client.get(`/campaigns/${id}`);
    return data.campaign;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load this campaign.'));
  }
}

export async function createCampaign(payload) {
  try {
    const { data } = await client.post('/campaigns', payload);
    return data.campaign;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to create this campaign.'));
  }
}

export async function sendCampaign(id) {
  try {
    const { data } = await client.post(`/campaigns/${id}/send`);
    return data.campaign;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to send this campaign.'));
  }
}

export async function fetchCampaignAnalytics() {
  try {
    const { data } = await client.get('/campaigns/analytics/summary');
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load analytics.'));
  }
}

export async function fetchEmailLogs({ filter, search } = {}) {
  try {
    const { data } = await client.get('/campaigns/email-logs', { params: { filter, search } });
    return data.logs;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load email activity.'));
  }
}

export async function triggerFollowUp(logId) {
  try {
    await client.post(`/campaigns/email-logs/${logId}/follow-up`);
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to trigger this follow-up.'));
  }
}

export async function fetchSequences() {
  try {
    const { data } = await client.get('/marketing-sequences');
    return data.sequences;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load sequences.'));
  }
}

export async function createSequence(payload) {
  try {
    const { data } = await client.post('/marketing-sequences', payload);
    return data.sequence;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to create this sequence.'));
  }
}

export async function updateSequence(id, payload) {
  try {
    const { data } = await client.patch(`/marketing-sequences/${id}`, payload);
    return data.sequence;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update this sequence.'));
  }
}

export async function setSequenceActive(id, isActive) {
  try {
    const { data } = await client.patch(`/marketing-sequences/${id}/active`, { isActive });
    return data.sequence;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to update this sequence.'));
  }
}

export async function fetchSequenceEnrollments(id) {
  try {
    const { data } = await client.get(`/marketing-sequences/${id}/enrollments`);
    return data.enrollments;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load enrollments.'));
  }
}

export default client;
