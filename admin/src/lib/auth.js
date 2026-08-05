const TOKEN_KEY = 'admin_token';
const USER_KEY = 'admin_user';

function storageFor(remember) {
  return remember ? window.localStorage : window.sessionStorage;
}

export function setSession(token, user, remember) {
  clearSession();
  const storage = storageFor(remember);
  storage.setItem(TOKEN_KEY, token);
  storage.setItem(USER_KEY, JSON.stringify(user));
}

export function getToken() {
  return window.localStorage.getItem(TOKEN_KEY) || window.sessionStorage.getItem(TOKEN_KEY);
}

export function getUser() {
  const raw = window.localStorage.getItem(USER_KEY) || window.sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearSession() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(USER_KEY);
}

// Practitioners land on their own single-purpose dashboard; every other
// role gets the full admin dashboard.
export function getHomeRouteForRole(role) {
  return role === 'practitioner' ? '/practitioner' : '/admin/dashboard';
}

export default { setSession, getToken, getUser, clearSession, getHomeRouteForRole };
