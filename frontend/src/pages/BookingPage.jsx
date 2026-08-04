import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Loader2, AlertTriangle } from 'lucide-react';
import { fetchWorkspaceConfig } from '../lib/api.js';
import StepperHeader from '../components/booking/StepperHeader.jsx';
import ChatStep from '../components/booking/ChatStep.jsx';
import IntakeFormStep from '../components/booking/IntakeFormStep.jsx';
import ConfirmationStep from '../components/booking/ConfirmationStep.jsx';

export default function BookingPage() {
  const { workspaceSubdomain } = useParams();
  const [searchParams] = useSearchParams();
  const [config, setConfig] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  // A visitor who already established booking intent elsewhere (e.g. the
  // landing page concierge chat) should land straight on the intake form,
  // not have to restart a fresh chat here - see LandingPage's onBookingIntent.
  const [step, setStep] = useState(searchParams.get('step') === 'intake' ? 'intake' : 'chat');
  const [confirmedPatient, setConfirmedPatient] = useState(null);

  useEffect(() => {
    let cancelled = false;

    setIsLoading(true);
    setLoadError('');

    fetchWorkspaceConfig(workspaceSubdomain)
      .then((data) => {
        if (!cancelled) setConfig(data);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [workspaceSubdomain]);

  function handleIntakeSuccess(result) {
    setConfirmedPatient(result.patient);
    setStep('confirmation');
  }

  function handleStartOver() {
    setConfirmedPatient(null);
    setStep('chat');
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#fdfaf6] to-[#f8ece0] p-0 sm:p-6">
      <div className="flex h-screen w-full max-w-md flex-col bg-white shadow-xl sm:h-[720px] sm:max-h-[90vh] sm:rounded-3xl sm:border sm:border-rose-100">
        {isLoading && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-3xl bg-white px-6 text-center">
            <Loader2 size={26} className="animate-spin text-[#c99a5b]" />
            <p className="text-sm text-slate-400">Loading booking assistant...</p>
          </div>
        )}

        {!isLoading && loadError && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-3xl bg-white px-6 text-center">
            <AlertTriangle size={26} className="text-rose-500" />
            <p className="text-sm font-medium text-slate-700">{loadError}</p>
            <p className="max-w-xs text-xs text-slate-400">
              Double check the booking link, or contact the clinic directly.
            </p>
          </div>
        )}

        {!isLoading && !loadError && config && (
          <>
            <StepperHeader
              workspace={config.workspace}
              step={step}
              onBack={() => setStep('chat')}
              onBook={() => setStep('intake')}
            />

            {step === 'chat' && (
              <ChatStep
                workspaceSubdomain={workspaceSubdomain}
                chatbotConfig={config.chatbot}
                services={config.services}
                onBookingIntent={() => setStep('intake')}
                onManualBook={() => setStep('intake')}
              />
            )}

            {step === 'intake' && (
              <IntakeFormStep
                workspaceSubdomain={workspaceSubdomain}
                services={config.services}
                onSuccess={handleIntakeSuccess}
              />
            )}

            {step === 'confirmation' && (
              <ConfirmationStep patient={confirmedPatient} onStartOver={handleStartOver} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
