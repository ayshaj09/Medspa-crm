import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { submitIntakeForm } from '../../lib/api.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-.\s]{7,20}$/;

const initialForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  medicalNotes: '',
};

export default function IntakeFormStep({ workspaceSubdomain, services, onSuccess }) {
  const [form, setForm] = useState(initialForm);
  const [selectedServiceIds, setSelectedServiceIds] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function toggleService(serviceId) {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  }

  function validate() {
    const nextErrors = {};
    if (!form.firstName.trim()) nextErrors.firstName = 'Required';
    if (!form.lastName.trim()) nextErrors.lastName = 'Required';

    const hasEmail = form.email.trim().length > 0;
    const hasPhone = form.phone.trim().length > 0;

    if (!hasEmail && !hasPhone) {
      nextErrors.contact = 'Add an email or phone number so we can reach you';
    }
    if (hasEmail && !EMAIL_PATTERN.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email';
    }
    if (hasPhone && !PHONE_PATTERN.test(form.phone.trim())) {
      nextErrors.phone = 'Enter a valid phone number';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const result = await submitIntakeForm(workspaceSubdomain, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        selectedServices: selectedServiceIds,
        medicalNotes: form.medicalNotes.trim(),
      });
      onSuccess(result);
    } catch (err) {
      setSubmitError(err.message || 'We could not submit your information. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col bg-[#fdfaf6]">
      <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto px-5 py-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={errors.firstName}>
            <input
              type="text"
              value={form.firstName}
              onChange={(e) => updateField('firstName', e.target.value)}
              className={inputClass(errors.firstName)}
              maxLength={100}
              autoComplete="given-name"
            />
          </Field>
          <Field label="Last name" error={errors.lastName}>
            <input
              type="text"
              value={form.lastName}
              onChange={(e) => updateField('lastName', e.target.value)}
              className={inputClass(errors.lastName)}
              maxLength={100}
              autoComplete="family-name"
            />
          </Field>
        </div>

        <Field label="Email" error={errors.email}>
          <input
            type="email"
            value={form.email}
            onChange={(e) => updateField('email', e.target.value)}
            className={inputClass(errors.email)}
            autoComplete="email"
            placeholder="you@example.com"
          />
        </Field>

        <Field label="Phone" error={errors.phone}>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            className={inputClass(errors.phone)}
            autoComplete="tel"
            placeholder="(555) 123-4567"
          />
        </Field>

        {errors.contact && <p className="-mt-2 text-xs font-medium text-rose-600">{errors.contact}</p>}

        {services?.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#a97c3f]/80">Interested in</p>
            <div className="flex flex-wrap gap-1.5">
              {services.map((service) => {
                const selected = selectedServiceIds.includes(service._id);
                return (
                  <button
                    type="button"
                    key={service._id}
                    onClick={() => toggleService(service._id)}
                    className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition ${
                      selected
                        ? 'border-[#d4a373] bg-gradient-to-r from-[#d4a373] to-[#c99a5b] text-white'
                        : 'border-rose-200 bg-white text-[#5c5347] hover:border-[#e3bf94] hover:bg-[#f6e3cf]'
                    }`}
                  >
                    {service.serviceName}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <Field label="Anything we should know? (optional)">
          <textarea
            value={form.medicalNotes}
            onChange={(e) => updateField('medicalNotes', e.target.value)}
            className={`${inputClass()} min-h-[80px] resize-none`}
            maxLength={5000}
            placeholder="Allergies, previous treatments, goals for your visit..."
          />
        </Field>

        {submitError && (
          <div className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-600">
            {submitError}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-rose-100 bg-white px-5 py-4">
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4a373] to-[#c99a5b] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 size={16} className="animate-spin" />}
          {isSubmitting ? 'Submitting...' : 'Confirm my details'}
        </button>
        <p className="mt-2 text-center text-[10.5px] text-slate-400">
          By submitting, you agree to be contacted about your appointment.
        </p>
      </div>
    </form>
  );
}

function Field({ label, error, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#a97c3f]/80">{label}</span>
      {children}
      {error && <span className="mt-1 block text-[11px] font-medium text-rose-600">{error}</span>}
    </label>
  );
}

function inputClass(error) {
  return `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#2b2620] placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
    error ? 'border-rose-300 focus:ring-rose-100' : 'border-rose-200 focus:border-[#d4a373] focus:ring-[#f0c9a0]/40'
  }`;
}
