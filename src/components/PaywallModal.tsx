import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CreditCard,
  Crown,
  ExternalLink,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { authenticatedFetch } from '@/lib/firebase';
import { LEGAL_VERSIONS, type LegalPageKey } from '@/lib/legal-trust';

export interface PaywallModalProps {
  isOpen?: boolean;
  reason?: string | null;
  existingCheckoutAcceptedVersion?: string | null;
  existingCheckoutAcceptedAt?: string | null;
  onClose: () => void;
  onOpenLegalPage?: (page: LegalPageKey) => void;
  onRecordCheckoutAcceptance?: (version: string, acceptedAtIso: string) => Promise<void> | void;
}

const PRO_BENEFITS = [
  'Full 7-day Architect workout splits & 3D biomechanical demonstrations',
  'Complete 7-day Fuel meal plans with Indian & macro-balanced recipes',
  'Unlimited Gemini AI Gym Coach chat, Smart Plate scans & meal swaps',
  'Full progress analytics, calorie burn trends & milestone insights',
];

export const PaywallModal: React.FC<PaywallModalProps> = ({
  isOpen = true,
  reason,
  existingCheckoutAcceptedVersion,
  existingCheckoutAcceptedAt,
  onClose,
  onOpenLegalPage,
  onRecordCheckoutAcceptance,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('yearly');
  const [acceptedCheckoutTerms, setAcceptedCheckoutTerms] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedSku = selectedPlan === 'yearly' ? 'yearly_pro_1999' : 'monthly_pro_299';

  const handleStartFreeTrial = async () => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (!acceptedCheckoutTerms) {
      setErrorMessage(
        'Please confirm that you have read and accepted the Terms & Conditions, Cancellation Policy, and Refund Policy before starting your 3-day free trial.',
      );
      return;
    }

    setProcessing(true);
    const acceptedAtIso = new Date().toISOString();
    try {
      await onRecordCheckoutAcceptance?.(LEGAL_VERSIONS.terms, acceptedAtIso);

      const res = await authenticatedFetch('/api/subscriptions/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: selectedSku,
          trialDays: 3,
          acceptedTermsVersion: LEGAL_VERSIONS.terms,
          acceptedAtIso,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setStatusMessage(
          payload.message ||
            payload.error ||
            '3-day free trial checkout requires a live UPI/Card payment gateway. Your policy acceptance timestamp was saved.',
        );
        return;
      }

      setStatusMessage(
        payload.message ||
          '3-day free trial session initiated. Pro access activates automatically once server verification completes.',
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to reach checkout verification service right now.',
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Transform AI Pro Paywall"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#09090b]/88 p-4 backdrop-blur-sm"
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/15 bg-[#121216] shadow-2xl">
        <div className="p-6 sm:p-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close paywall"
            className="absolute right-4 top-4 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/10 bg-[#09090b] text-white/70 transition hover:border-[#10B981]/50 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#34D399]">
            <Crown className="h-4 w-4 text-[#10B981]" />
            <span>TRANSFORM AI Pro Membership</span>
          </div>

          <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
            Unlock Your Full 7-Day Plan
          </h2>

          {reason && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-3.5 py-2.5 text-xs font-medium text-white">
              <Lock className="h-4 w-4 shrink-0 text-[#34D399]" />
              <span>{reason}</span>
            </div>
          )}

          {/* Supported Indian Payment Badges (UPI & Card) */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#09090b] px-2.5 py-1 text-[11px] font-semibold text-white">
              <Smartphone className="h-3.5 w-3.5 text-[#10B981]" />
              <span>UPI · GPay / PhonePe / Paytm</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#09090b] px-2.5 py-1 text-[11px] font-semibold text-white">
              <CreditCard className="h-3.5 w-3.5 text-[#34D399]" />
              <span>Card · Visa / Mastercard / RuPay</span>
            </span>
          </div>

          <div className="mt-5 space-y-2.5">
            {PRO_BENEFITS.map(benefit => (
              <div key={benefit} className="flex items-start gap-3 text-xs text-white/85 sm:text-sm">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-[#34D399]">
                  <Check className="h-4 w-4" />
                </span>
                <span>{benefit}</span>
              </div>
            ))}
          </div>

          {/* Pricing Plans: ₹299/month or ₹1,999/year */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setSelectedPlan('monthly')}
              className={`rounded-2xl border p-4 text-left transition ${
                selectedPlan === 'monthly'
                  ? 'border-[#10B981] bg-[#10B981]/12'
                  : 'border-white/10 bg-[#09090b] hover:border-white/25'
              }`}
            >
              <div className="text-[11px] font-semibold text-white/70">Monthly Plan</div>
              <div className="font-mono-tabular mt-1 text-xl font-extrabold text-white">
                ₹299<span className="text-xs font-normal text-white/70">/month</span>
              </div>
              <div className="mt-1 text-[10px] font-medium text-[#34D399]">
                3-day free trial · Cancel anytime
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedPlan('yearly')}
              className={`relative rounded-2xl border p-4 text-left transition ${
                selectedPlan === 'yearly'
                  ? 'border-[#10B981] bg-[#10B981]/12'
                  : 'border-white/10 bg-[#09090b] hover:border-white/25'
              }`}
            >
              <span className="absolute right-3 top-3 rounded-md bg-[#10B981] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#09090b]">
                Save 44%
              </span>
              <div className="text-[11px] font-semibold text-white/70">Annual Plan</div>
              <div className="font-mono-tabular mt-1 text-xl font-extrabold text-white">
                ₹1,999<span className="text-xs font-normal text-white/70">/year</span>
              </div>
              <div className="mt-1 text-[10px] font-medium text-[#34D399]">
                ~₹167/mo · 3-day free trial included
              </div>
            </button>
          </div>

          {/* Legal Terms Acceptance */}
          <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-[#09090b] p-3.5 text-xs">
            <label className="flex cursor-pointer items-start gap-2.5 leading-relaxed text-white/80">
              <input
                type="checkbox"
                checked={acceptedCheckoutTerms}
                onChange={e => {
                  setAcceptedCheckoutTerms(e.target.checked);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="mt-1 h-4 w-4 shrink-0 accent-[#10B981]"
              />
              <span>
                I accept the{' '}
                {onOpenLegalPage ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenLegalPage('terms')}
                      className="font-semibold text-[#34D399] underline hover:text-white"
                    >
                      Terms &amp; Conditions
                    </button>
                    ,{' '}
                    <button
                      type="button"
                      onClick={() => onOpenLegalPage('cancellation')}
                      className="font-semibold text-[#34D399] underline hover:text-white"
                    >
                      Cancellation
                    </button>
                    ,{' '}
                    <button
                      type="button"
                      onClick={() => onOpenLegalPage('refund')}
                      className="font-semibold text-[#34D399] underline hover:text-white"
                    >
                      Refund
                    </button>
                    , and{' '}
                    <button
                      type="button"
                      onClick={() => onOpenLegalPage('privacy')}
                      className="font-semibold text-[#34D399] underline hover:text-white"
                    >
                      Privacy Policy
                    </button>
                  </>
                ) : (
                  'Terms & Conditions, Cancellation, Refund, and Privacy Policies'
                )}{' '}
                (v{LEGAL_VERSIONS.terms}).
              </span>
            </label>

            {existingCheckoutAcceptedAt && (
              <div className="flex items-center gap-1.5 pl-6 text-[11px] text-[#34D399]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Policy acceptance recorded: {existingCheckoutAcceptedVersion ?? LEGAL_VERSIONS.terms} ({existingCheckoutAcceptedAt.slice(0, 10)})
                </span>
              </div>
            )}
          </div>

          {errorMessage && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
              <span>{errorMessage}</span>
            </div>
          )}

          {statusMessage && (
            <div className="mt-3 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2.5 text-xs leading-relaxed text-white/90">
              {statusMessage}
            </div>
          )}

          <div className="mt-5 space-y-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleStartFreeTrial()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-6 py-3 text-sm font-extrabold text-[#09090b] shadow-lg shadow-[#10B981]/25 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {processing ? 'Connecting Payment Gateway...' : 'Start 3-Day Free Trial'}
              </span>
            </button>
            <p className="text-center text-[11px] text-white/60">
              {selectedPlan === 'yearly'
                ? 'Then ₹1,999/year via UPI or Card · Cancel before Day 3 at ₹0'
                : 'Then ₹299/month via UPI or Card · Cancel before Day 3 at ₹0'}
            </p>
          </div>

          {onOpenLegalPage && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border-t border-white/10 pt-3 text-[11px] text-white/60">
              <button type="button" onClick={() => onOpenLegalPage('privacy')} className="hover:text-white">
                Privacy Policy
              </button>
              <span>·</span>
              <button type="button" onClick={() => onOpenLegalPage('terms')} className="hover:text-white">
                Terms
              </button>
              <span>·</span>
              <button type="button" onClick={() => onOpenLegalPage('cancellation')} className="hover:text-white">
                Cancellation
              </button>
              <span>·</span>
              <button type="button" onClick={() => onOpenLegalPage('refund')} className="hover:text-white">
                Refunds
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => onOpenLegalPage('support')}
                className="inline-flex items-center gap-1 text-[#34D399] hover:text-white"
              >
                <span>Support</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
