// Mirrors backend/models/User.js USER_ROLES. There is no cross-workspace
// "Super Admin" concept in the schema (User is always scoped to one
// workspace), so roles are limited to what the backend actually enforces
// via middleware/tenant.js's requireRole().
export const USER_ROLES = ['owner', 'admin', 'practitioner', 'receptionist'];

export const ROLE_LABELS = {
  owner: 'Clinic Owner',
  admin: 'Admin',
  practitioner: 'Practitioner',
  receptionist: 'Front Desk Receptionist',
};

export const ROLE_DESCRIPTIONS = {
  owner: 'Full access within their clinic: staff, patients, invoices, and marketing.',
  admin: 'Broad administrative access, just short of ownership-level actions.',
  practitioner: 'Access to their own schedule, patient charts, and treatment records.',
  receptionist: 'Manages bookings, check-ins, and basic patient info. No billing or staff access.',
};

export const ROLE_TONE = {
  owner: 'warning',
  admin: 'danger',
  practitioner: 'success',
  receptionist: 'info',
};

export const BRANCH_SUGGESTIONS = ['Main Clinic', 'Downtown', 'Uptown'];
