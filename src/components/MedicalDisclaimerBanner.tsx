import React from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { MEDICAL_SAFETY_DISCLAIMER } from '@/lib/legal-trust';

interface MedicalDisclaimerBannerProps {
  context?: 'coach' | 'nutrition' | 'workout' | 'general';
  compact?: boolean;
  onOpenSafetyScreening?: () => void;
  onOpenLegalTrust?: () => void;
}

const CONTEXT_LINE: Record<NonNullable<MedicalDisclaimerBannerProps['context']>, string> = {
  coach:
    'Aria AI Coach provides educational fitness & habit guidance only — never medical diagnosis, clinical treatment, or prescription care.',
  nutrition:
    'Calorie, macro, hydration, and meal suggestions are evidence-based estimates for general wellness — consult a physician or registered dietitian for medical nutrition therapy.',
  workout:
    'Training programs, exercise demos, and load recommendations are educational fitness templates — adjust or stop immediately if you feel pain, dizziness, or chest discomfort.',
  general: MEDICAL_SAFETY_DISCLAIMER.shortText,
};

export const MedicalDisclaimerBanner: React.FC<MedicalDisclaimerBannerProps> = ({
  context = 'general',
  compact = false,
  onOpenSafetyScreening,
  onOpenLegalTrust,
}) => {
  return (
    <aside
      role="note"
      aria-label="AI fitness and medical safety disclaimer"
      className={`rounded-2xl border border-[#D6B98C]/25 bg-[#0D0F14]/90 text-xs text-[#CBD5E1] ${
        compact ? 'px-3.5 py-2.5' : 'p-4'
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          {context === 'workout' || context === 'coach' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D6B98C]" />
          ) : (
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
          )}
          <div className="space-y-0.5 leading-relaxed">
            <div className="font-semibold text-[#FAF8F5]">
              {MEDICAL_SAFETY_DISCLAIMER.title}
            </div>
            <p className="text-[11px] text-[#CBD5E1]/90">{CONTEXT_LINE[context]}</p>
            {!compact && (
              <p className="text-[11px] text-[#94A3B8]">
                {MEDICAL_SAFETY_DISCLAIMER.emergencyText}
              </p>
            )}
          </div>
        </div>

        {(onOpenSafetyScreening || onOpenLegalTrust) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 pl-6 sm:pl-0">
            {onOpenSafetyScreening && (
              <button
                type="button"
                onClick={onOpenSafetyScreening}
                className="min-h-[32px] rounded-lg border border-white/15 bg-[#07080B] px-2.5 py-1 text-[11px] font-semibold text-[#EAD7B7] hover:border-[#D6B98C]/50 whitespace-nowrap"
              >
                PAR-Q+ Screen
              </button>
            )}
            {onOpenLegalTrust && (
              <button
                type="button"
                onClick={onOpenLegalTrust}
                className="min-h-[32px] rounded-lg border border-white/10 bg-[#07080B] px-2.5 py-1 text-[11px] font-semibold text-[#94A3B8] hover:text-white whitespace-nowrap"
              >
                Terms &amp; Safety
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
