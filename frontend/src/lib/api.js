import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const client = axios.create({
  baseURL: `${API_BASE_URL}/api/public`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
});

function extractErrorMessage(error, fallback) {
  return error?.response?.data?.error || error?.message || fallback;
}

export async function fetchWorkspaceConfig(workspaceSubdomain) {
  try {
    const { data } = await client.get(`/${encodeURIComponent(workspaceSubdomain)}/config`);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Unable to load this booking page.'));
  }
}

export async function sendChatMessage(workspaceSubdomain, messages) {
  try {
    const { data } = await client.post('/chat', { workspaceSubdomain, messages });
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'The concierge is unavailable right now.'));
  }
}

export async function submitIntakeForm(workspaceSubdomain, payload) {
  try {
    const { data } = await client.post('/intake', { workspaceSubdomain, ...payload });
    return data;
  } catch (error) {
    const details = error?.response?.data?.details;
    const message = extractErrorMessage(error, 'We could not submit your information. Please try again.');
    throw new Error(details?.length ? `${message} (${details.join(', ')})` : message);
  }
}

export default { fetchWorkspaceConfig, sendChatMessage, submitIntakeForm };
