import React, { useState } from 'react';
import { Check, Crown, Flame, Lock, Sparkles, X } from 'lucide-react';

interface PaywallModalProps {
  reason?: string | null;
  onClose: () => void;
  onSubscribePro: (sku: string) => void;
  onEnableTestMode: () => void;
}

const PRO_BENEFITS = [
  'Unlimited Gemini AI Gym Coach conversations & meal swaps',
  'Full weekly custom workout plans with exercise form video demos',
  'Unlimited daily meal logs with complete Indian & macro tracking',
  'Full progress analytics, calorie burn trends & milestone insights',
];

export const PaywallModal: React.FC<PaywallModalProps> = ({
  reason,
  onClose,
  onSubscribePro,
  onEnableTestMode,
}) => {
  const [processing, setProcessing] = useState(false);

  const handlePurchase = () => {
    setProcessing(true);
    window.setTimeout(() => {
      setProcessing(false);
      onSubscribePro('monthly_pro_299');
    }, 350);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="phoenix-surface animate-enter relative w-full max-w-lg overflow-hidden rounded-3xl shadow-2xl">
        <div className="bg-gradient-to-br from-[#1F101A] via-[#121318] to-[#0E0F13] p-6 sm:p-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close paywall"
            className="absolute right-4 top-4 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/5 text-[#9CA3AF] transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold text-[#F43F8E]">
            <Crown className="h-4 w-4" />
            <span>TRANSFORM AI Pro · monthly_pro_299</span>
          </div>

          <h2 className="mt-2 text-2xl font-extrabold text-[#FAF8F5] sm:text-3xl">
            Unlock Your Full Training &amp; Coaching Studio
          </h2>

          {reason && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#E11D74]/35 bg-[#E11D74]/10 px-3.5 py-2.5 text-xs font-medium text-[#FAF8F5]">
              <Lock className="h-4 w-4 shrink-0 text-[#F43F8E]" />
              <span>{reason}</span>
            </div>
          )}

          <div className="mt-6 space-y-3">
            {PRO_BENEFITS.map(benefit => (
              <div key={benefit} className="flex items-start gap-3 text-sm text-[#D1D5DB]">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-[#F43F8E]">
                  <Check className="h-4 w-4" />
                </span>
                <span>{benefit}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#09090B]/70 p-4">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-xs text-[#9CA3AF]">Monthly Membership</span>
                <div className="font-mono-tabular mt-0.5 text-2xl font-extrabold text-[#FAF8F5]">
                  ₹299 <span className="text-xs font-normal text-[#9CA3AF]">/ month</span>
                </div>
              </div>
              <span className="flex items-center gap-1 text-xs font-semibold text-[#F43F8E]">
                <Flame className="h-3.5 w-3.5" /> Cancel anytime
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              disabled={processing}
              onClick={handlePurchase}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#E11D74]/25 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>{processing ? 'Activating Pro...' : 'Start Pro – ₹299/month'}</span>
            </button>

            <button
              type="button"
              onClick={onEnableTestMode}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-[#FAF8F5] transition hover:border-[#F43F8E]/50 hover:bg-white/[0.08]"
            >
              Simulate Pro Unlock (Test Mode)
            </button>
          </div>

          <p className="mt-3 text-center text-[11px] text-[#6B7280]">
            Product SKU: <span className="font-mono-tabular">monthly_pro_299</span> · Instant test toggle also available in Progress.
          </p>
        </div>
      </div>
    </div>
  );
};
