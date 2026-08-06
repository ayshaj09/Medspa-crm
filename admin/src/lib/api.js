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

export default client;
