// Renders {{patient.firstName}}, {{clinic.name}}, {{appointment.date}} style
// dotted merge tags against a plain nested context object. Distinct from
// emailService.js's flat {{patient_name}} tags used by the single
// confirmation-email template - this powers the campaign template library.
const TAG_PATTERN = /\{\{\s*([\w.]+)\s*\}\}/g;

function resolvePath(context, path) {
  return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), context);
}

export function renderMergeTags(template, context) {
  if (!template) return '';
  return template.replace(TAG_PATTERN, (match, path) => {
    const value = resolvePath(context, path);
    return value === undefined || value === null ? '' : String(value);
  });
}

export function buildMergeContext({ patient, workspace, appointmentDate }) {
  return {
    patient: {
      firstName: patient?.firstName || '',
      lastName: patient?.lastName || '',
      email: patient?.email || '',
    },
    clinic: {
      name: workspace?.name || 'our clinic',
    },
    appointment: {
      date: appointmentDate || 'your next visit',
    },
  };
}

export default { renderMergeTags, buildMergeContext };
