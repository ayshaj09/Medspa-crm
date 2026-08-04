import nodemailer from 'nodemailer';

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
 * Sends a confirmation email to the patient, if they provided an email address.
 */
export async function sendPatientConfirmationEmail({ workspace, patient, deal }) {
  if (!patient?.email) {
    return { sent: false, reason: 'patient_has_no_email' };
  }

  const clinicName = workspace?.name || 'our clinic';
  const servicesText = formatServiceList(deal.interestedServices);
  const phone = workspace?.clinicSettings?.phone;

  const subject = `We received your request — ${clinicName}`;
  const text = `Hi ${patient.firstName},

Thanks for reaching out to ${clinicName}! We've received your details${
    deal.interestedServices?.length ? ` and noted your interest in: ${servicesText}` : ''
  }.

A member of our team will contact you shortly to confirm your appointment.
${phone ? `\nQuestions in the meantime? Call us at ${phone}.` : ''}

- ${clinicName}`;

  const html = `
    <div style="font-family: sans-serif; color: #1e293b; max-width: 480px;">
      <h2>Thanks, ${patient.firstName}!</h2>
      <p>We've received your details${
        deal.interestedServices?.length ? ` and noted your interest in <strong>${servicesText}</strong>` : ''
      }.</p>
      <p>A member of the ${clinicName} team will contact you shortly to confirm your appointment.</p>
      ${phone ? `<p style="color: #64748b;">Questions in the meantime? Call us at ${phone}.</p>` : ''}
      <p style="margin-top: 24px; color: #64748b;">— ${clinicName}</p>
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

export default { sendNewLeadNotification, sendPatientConfirmationEmail, notifyNewIntake };
