import nodemailer from 'nodemailer';
import { EmailTemplate, DEFAULT_EMAIL_TEMPLATE } from '../models/index.js';

let transporter = null;
let transporterChecked = false;

function getTransporter() {
  if (transporterChecked) return transporter;
  transporterChecked = true;

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
}

function getFromAddress(workspace) {
  const name = workspace?.name || 'MedSpa CRM';
  const address = process.env.SMTP_FROM || process.env.SMTP_USER;
  return `"${name}" <${address}>`;
}

/**
 * Sends an email if SMTP is configured; otherwise logs what would have been
 * sent. Keeps the public intake flow functional in local dev without real
 * SMTP credentials, mirroring the AI concierge's fallback pattern.
 */
async function dispatchEmail({ to, subject, html, text, workspace }) {
  const mailer = getTransporter();

  if (!mailer) {
    console.log(`[email] SMTP not configured, skipping send. Would have emailed "${to}": ${subject}`);
    return { sent: false, reason: 'smtp_not_configured' };
  }

  await mailer.sendMail({
    from: getFromAddress(workspace),
    to,
    subject,
    text,
    html,
  });

  return { sent: true };
}

function formatServiceList(interestedServices) {
  if (!interestedServices?.length) return 'Not specified';
  return interestedServices.map((s) => s.serviceName).join(', ');
}

function formatAppointmentDate(scheduledAt, timezone) {
  if (!scheduledAt) return 'a time to be confirmed';
  try {
    return new Date(scheduledAt).toLocaleString('en-US', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: timezone || 'UTC',
    });
  } catch {
    return 'a time to be confirmed';
  }
}

function renderTemplateString(template, replacements) {
  return Object.entries(replacements).reduce(
    (str, [key, value]) => str.split(`{{${key}}}`).join(value),
    template
  );
}

async function getWorkspaceEmailTemplate(workspaceId) {
  if (!workspaceId) return DEFAULT_EMAIL_TEMPLATE;
  const saved = await EmailTemplate.findOne({ workspaceId }).lean();
  return saved || DEFAULT_EMAIL_TEMPLATE;
}

/**
 * Notifies clinic staff of a new lead. Sent to workspace.clinicSettings.notificationEmail
 * if configured; otherwise this is a silent no-op (logged) rather than a hard failure,
 * since not every workspace will have set up lead alerts yet.
 */
export async function sendNewLeadNotification({ workspace, patient, deal }) {
  const notificationEmail = workspace?.clinicSettings?.notificationEmail;

  if (!notificationEmail) {
    console.log(`[email] No notificationEmail configured for workspace ${workspace?.subdomain}, skipping lead alert.`);
    return { sent: false, reason: 'no_notification_email' };
  }

  const servicesText = formatServiceList(deal.interestedServices);
  const contactLine = [patient.email, patient.phone].filter(Boolean).join(' · ');

  const subject = `New lead: ${patient.firstName} ${patient.lastName}`;
  const text = `New lead from your booking widget.

Name: ${patient.firstName} ${patient.lastName}
Contact: ${contactLine}
Interested in: ${servicesText}
${deal.notes ? `\nNotes:\n${deal.notes}\n` : ''}
Stage: ${deal.stage}`;

  const html = `
    <div style="font-family: sans-serif; color: #1e293b; max-width: 480px;">
      <h2 style="margin-bottom: 4px;">New lead: ${patient.firstName} ${patient.lastName}</h2>
      <p style="color: #64748b; margin-top: 0;">via public booking widget</p>
      <table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
        <tr><td style="padding: 6px 0; color: #64748b;">Contact</td><td style="padding: 6px 0;">${contactLine}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Interested in</td><td style="padding: 6px 0;">${servicesText}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Stage</td><td style="padding: 6px 0;">${deal.stage}</td></tr>
      </table>
      ${deal.notes ? `<p style="margin-top: 16px; white-space: pre-wrap;"><strong>Notes:</strong><br/>${deal.notes}</p>` : ''}
    </div>
  `;

  return dispatchEmail({ to: notificationEmail, subject, html, text, workspace });
}

/**
 * Notifies clinic staff that a practitioner marked a lead's procedure as
 * complete, so the front desk/admin knows to create an invoice. Sent to
 * workspace.clinicSettings.notificationEmail, same as sendNewLeadNotification.
 */
export async function notifyProcedureCompleted({ workspace, patient, deal, practitioner }) {
  const notificationEmail = workspace?.clinicSettings?.notificationEmail;

  if (!notificationEmail) {
    console.log(`[email] No notificationEmail configured for workspace ${workspace?.subdomain}, skipping procedure-complete alert.`);
    return { sent: false, reason: 'no_notification_email' };
  }

  const patientName = `${patient.firstName} ${patient.lastName}`;
  const servicesText = formatServiceList(deal.interestedServices);

  const subject = `Ready to invoice: ${patientName}`;
  const text = `${practitioner?.name || 'A practitioner'} marked the procedure complete for ${patientName}.

Services: ${servicesText}
${deal.procedureNotes ? `\nProcedure notes:\n${deal.procedureNotes}\n` : ''}
This lead is ready for an invoice.`;

  const html = `
    <div style="font-family: sans-serif; color: #1e293b; max-width: 480px;">
      <h2 style="margin-bottom: 4px;">Ready to invoice: ${patientName}</h2>
      <p style="color: #64748b; margin-top: 0;">${practitioner?.name || 'A practitioner'} marked this procedure complete.</p>
      <table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
        <tr><td style="padding: 6px 0; color: #64748b;">Services</td><td style="padding: 6px 0;">${servicesText}</td></tr>
      </table>
      ${deal.procedureNotes ? `<p style="margin-top: 16px; white-space: pre-wrap;"><strong>Procedure notes:</strong><br/>${deal.procedureNotes}</p>` : ''}
    </div>
  `;

  return dispatchEmail({ to: notificationEmail, subject, html, text, workspace });
}

/**
 * Sends a confirmation email to the patient, if they provided an email address.
 * Rendered from the workspace's customizable EmailTemplate (Marketing Hub ->
 * Template Editor in the admin dashboard), falling back to DEFAULT_EMAIL_TEMPLATE
 * if the clinic hasn't saved one yet. Reused both at intake time (deal.scheduledAt
 * is still unset) and when a practitioner/time gets assigned to the lead, so the
 * subject/body adapt automatically based on whether an appointment is booked.
 */
export async function sendPatientConfirmationEmail({ workspace, patient, deal }) {
  if (!patient?.email) {
    return { sent: false, reason: 'patient_has_no_email' };
  }

  const clinicName = workspace?.name || 'our clinic';
  const template = await getWorkspaceEmailTemplate(workspace?._id);
  const logoText = template.logoText || clinicName;
  const appointmentDate = formatAppointmentDate(deal?.scheduledAt, workspace?.clinicSettings?.timezone);

  const bodyText = renderTemplateString(template.bodyTemplate || DEFAULT_EMAIL_TEMPLATE.bodyTemplate, {
    patient_name: patient.firstName,
    clinic_name: clinicName,
    appointment_date: appointmentDate,
  });

  const ctaText = template.ctaText || DEFAULT_EMAIL_TEMPLATE.ctaText;
  const ctaColor = template.ctaColor || DEFAULT_EMAIL_TEMPLATE.ctaColor;
  const ctaUrl =
    template.ctaUrl ||
    (process.env.PUBLIC_APP_URL && workspace?.subdomain
      ? `${process.env.PUBLIC_APP_URL}/book/${workspace.subdomain}`
      : null);

  const subject = deal?.scheduledAt
    ? `Your appointment is scheduled — ${clinicName}`
    : `We received your request — ${clinicName}`;

  const text = `${bodyText}${ctaUrl ? `\n\n${ctaText}: ${ctaUrl}` : ''}\n\n- ${clinicName}`;

  const ctaMarkup = ctaUrl
    ? `<a href="${ctaUrl}" style="display: inline-block; background: ${ctaColor}; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 999px; font-size: 14px; font-weight: 600; font-family: Arial, sans-serif;">${ctaText}</a>`
    : `<span style="display: inline-block; background: ${ctaColor}; color: #ffffff; padding: 12px 28px; border-radius: 999px; font-size: 14px; font-weight: 600; font-family: Arial, sans-serif;">${ctaText}</span>`;

  const html = `
    <div style="font-family: Georgia, 'Times New Roman', serif; color: #1A1A1A; max-width: 480px; margin: 0 auto; border: 1px solid #EAE1CF; border-radius: 16px; overflow: hidden;">
      <div style="background: #F9F6F0; text-align: center; padding: 24px 16px; font-size: 20px; font-weight: 600;">
        ${logoText}
      </div>
      <div style="padding: 32px 28px; text-align: center;">
        <p style="font-size: 15px; line-height: 1.6; white-space: pre-wrap; margin: 0 0 24px;">${bodyText}</p>
        ${ctaMarkup}
      </div>
    </div>
  `;

  return dispatchEmail({ to: patient.email, subject, html, text, workspace });
}

/**
 * Fires both notification emails for a new intake submission. Each email is
 * attempted independently so one failing (e.g. patient gave no email) never
 * blocks the other, and failures are logged rather than thrown - a lead
 * that's already saved to the database should never be lost over an SMTP hiccup.
 */
export async function notifyNewIntake({ workspace, patient, deal }) {
  const [staffResult, patientResult] = await Promise.allSettled([
    sendNewLeadNotification({ workspace, patient, deal }),
    sendPatientConfirmationEmail({ workspace, patient, deal }),
  ]);

  if (staffResult.status === 'rejected') {
    console.error('[email] Failed to send staff lead notification:', staffResult.reason?.message);
  }
  if (patientResult.status === 'rejected') {
    console.error('[email] Failed to send patient confirmation email:', patientResult.reason?.message);
  }

  return {
    staff: staffResult.status === 'fulfilled' ? staffResult.value : { sent: false, reason: 'error' },
    patient: patientResult.status === 'fulfilled' ? patientResult.value : { sent: false, reason: 'error' },
  };
}

/**
 * Sends one campaign/follow-up email. Thin wrapper around the same
 * dispatchEmail() used by transactional emails, so campaign sends share the
 * same SMTP transporter, from-address, and "log instead of fail" dev
 * fallback as the rest of the app.
 */
export async function sendCampaignEmail({ to, subject, html, text, workspace }) {
  return dispatchEmail({ to, subject, html, text, workspace });
}

/**
 * A transparent 1x1 tracking pixel pointed at the public open-tracking
 * endpoint (see trackingController.js). API_PUBLIC_URL must be the
 * backend's own reachable URL (not PUBLIC_APP_URL, which points at the
 * patient-facing booking widget) since this is what the recipient's email
 * client actually requests.
 */
export function buildTrackingPixelTag(trackingId) {
  const base = process.env.API_PUBLIC_URL || 'http://localhost:5000';
  return `<img src="${base}/api/track/open/${trackingId}" width="1" height="1" alt="" style="display:none;border:0;" />`;
}

export default {
  sendNewLeadNotification,
  sendPatientConfirmationEmail,
  notifyNewIntake,
  notifyProcedureCompleted,
  sendCampaignEmail,
  buildTrackingPixelTag,
};
