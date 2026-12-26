import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  HelpCircle,
  KeyRound,
  Lock,
  Mail,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  LEGAL_DOCUMENTS,
  LEGAL_VERSIONS,
  MEDICAL_SAFETY_DISCLAIMER,
  SUPPORT_CONFIG,
  type LegalPageKey,
} from '@/lib/legal-trust';
import { IS_FREE_BETA_MODE } from '@/lib/storage';

export interface LegalTrustPagesProps {
  initialPage?: LegalPageKey;
  onSelectPage?: (page: LegalPageKey) => void;
  isModal?: boolean;
  onClose?: () => void;
  accountEmail?: string | null;
  accountUid?: string | null;
  termsAcceptedVersion?: string | null;
  termsAcceptedAt?: string | null;
  checkoutTermsAcceptedVersion?: string | null;
  checkoutTermsAcceptedAt?: string | null;
  onAcceptCurrentTerms?: () => void;
  onSendPasswordReset?: () => Promise<void>;
  onExportWorkspaceBackup?: () => void;
  onOpenSubscriptionSection?: () => void;
}

const LEGAL_TABS: { key: LegalPageKey; label: string; icon: React.ReactNode }[] = [
  { key: 'privacy', label: 'Privacy Policy', icon: <Lock className="h-3.5 w-3.5" /> },
  { key: 'terms', label: 'Terms & Conditions', icon: <FileText className="h-3.5 w-3.5" /> },
  { key: 'cancellation', label: 'Cancellation Policy', icon: <RotateCcw className="h-3.5 w-3.5" /> },
  { key: 'refund', label: 'Refund Policy', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  { key: 'support', label: 'Customer Support', icon: <HelpCircle className="h-3.5 w-3.5" /> },
];

export const LegalTrustPages: React.FC<LegalTrustPagesProps> = ({
  initialPage = 'privacy',
  onSelectPage,
  isModal = false,
  onClose,
  accountEmail = null,
  accountUid = null,
  termsAcceptedVersion = null,
  termsAcceptedAt = null,
  checkoutTermsAcceptedVersion = null,
  checkoutTermsAcceptedAt = null,
  onAcceptCurrentTerms,
  onSendPasswordReset,
  onExportWorkspaceBackup,
  onOpenSubscriptionSection,
}) => {
  const [activePage, setActivePage] = useState<LegalPageKey>(initialPage);
  const [copiedInfo, setCopiedInfo] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  useEffect(() => {
    setActivePage(initialPage);
  }, [initialPage]);

  const switchPage = (page: LegalPageKey) => {
    setActivePage(page);
    onSelectPage?.(page);
  };

  const handleCopyDiagnostic = async () => {
    const lines = [
      'TRANSFORM AI Support Summary',
      `Account UID: ${accountUid ?? 'Not signed in'}`,
      `Account Email: ${accountEmail ?? 'Not signed in'}`,
      `Terms Version Recorded: ${termsAcceptedVersion ?? 'Not recorded'}`,
      `Terms Accepted At: ${termsAcceptedAt ?? 'Not recorded'}`,
      `Browser Origin: ${typeof window !== 'undefined' ? window.location.origin : 'N/A'}`,
      `Timestamp: ${new Date().toISOString()}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedInfo(true);
      window.setTimeout(() => setCopiedInfo(false), 2500);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const handleTriggerReset = async () => {
    if (!onSendPasswordReset) return;
    try {
      await onSendPasswordReset();
      setResetNotice(`Password reset link sent to ${accountEmail}.`);
    } catch {
      setResetNotice('Unable to send password reset right now. Check your connection.');
    }
  };

  const currentDoc = activePage === 'support' ? null : LEGAL_DOCUMENTS[activePage];

  const innerContent = (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D6B98C]">
            <ShieldCheck className="h-4 w-4 text-[#34D399]" />
            <span>Customer Trust, Legal &amp; Support Center</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#FAF8F5] sm:text-3xl">
            {activePage === 'support'
              ? IS_FREE_BETA_MODE
                ? 'Customer Support & Account Help'
                : 'Customer Support & Billing Help'
              : currentDoc?.title}
          </h1>
          <p className="max-w-3xl text-xs leading-relaxed text-[#94A3B8]">
            {activePage === 'support'
              ? 'Official support channels, configurable contact setup, and self-service account tools.'
              : currentDoc?.subtitle}
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-[#FAF8F5] hover:border-[#D6B98C]/50"
          >
            {isModal ? <X className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            <span>{isModal ? 'Close' : 'Back'}</span>
          </button>
        )}
      </div>

      {/* Sub-navigation across all 5 dedicated pages */}
      <nav
        aria-label="Legal and support pages"
        className="flex flex-wrap gap-2 border-b border-white/10 pb-4"
      >
        {LEGAL_TABS.map(tab => {
          const active = activePage === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchPage(tab.key)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
                active
                  ? 'border-[#D6B98C]/60 bg-[#D6B98C] text-[#07080B]'
                  : 'border-white/10 bg-[#0D0F14] text-[#CBD5E1] hover:border-white/25 hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Recorded Legal Acceptance Status (when signed in) */}
      {accountUid && (
        <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0D0F14] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 text-xs">
            <div className="font-semibold text-[#FAF8F5]">
              Your Recorded Legal Acceptance ({accountEmail ?? accountUid})
            </div>
            <div className="text-[#94A3B8]">
              Registration / Account Terms:{' '}
              {termsAcceptedAt ? (
                <span className="font-mono-tabular text-[#34D399]">
                  {termsAcceptedVersion ?? LEGAL_VERSIONS.terms} · accepted {termsAcceptedAt.slice(0, 19).replace('T', ' ')} UTC
                </span>
              ) : (
                <span className="text-[#FBBF24]">Not yet recorded on profile</span>
              )}
            </div>
            {checkoutTermsAcceptedAt && (
              <div className="text-[#94A3B8]">
                Checkout Policy Acceptance:{' '}
                <span className="font-mono-tabular text-[#EAD7B7]">
                  {checkoutTermsAcceptedVersion ?? LEGAL_VERSIONS.terms} · accepted {checkoutTermsAcceptedAt.slice(0, 19).replace('T', ' ')} UTC
                </span>
              </div>
            )}
          </div>

          {!termsAcceptedAt && onAcceptCurrentTerms && (
            <button
              type="button"
              onClick={onAcceptCurrentTerms}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-4 py-2 text-xs font-bold text-[#050608] hover:brightness-110"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Accept v{LEGAL_VERSIONS.terms}</span>
            </button>
          )}
        </div>
      )}

      {/* Dedicated Policy Document View */}
      {currentDoc && (
        <article className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D6B98C]/25 bg-[#D6B98C]/10 px-4 py-2.5 text-xs text-[#EAD7B7]">
            <span>
              Document Version: <strong className="font-mono-tabular">{currentDoc.version}</strong>
            </span>
            <span>
              Effective / Last Inspected: <strong className="font-mono-tabular">{currentDoc.lastUpdated}</strong>
            </span>
          </div>

          {currentDoc.sections.map(section => (
            <section
              key={section.id}
              className="space-y-3 rounded-2xl border border-white/10 bg-[#0D0F14] p-5"
            >
              <h2 className="text-base font-bold text-[#FAF8F5]">{section.heading}</h2>

              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="text-xs leading-relaxed text-[#CBD5E1]">
                  {p}
                </p>
              ))}

              {section.bullets && section.bullets.length > 0 && (
                <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[#CBD5E1]">
                  {section.bullets.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              )}

              {section.manualConfirmationNote && (
                <div className="flex items-start gap-2 rounded-xl border border-[#FBBF24]/35 bg-[#FBBF24]/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#FDE68A]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
                  <span>{section.manualConfirmationNote}</span>
                </div>
              )}
            </section>
          ))}

          {activePage === 'cancellation' && onOpenSubscriptionSection && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D0F14] p-5">
              <div className="space-y-1 text-xs">
                <div className="font-bold text-[#FAF8F5]">Manage Subscription &amp; Cancellation Status</div>
                <p className="text-[#94A3B8]">
                  View your live server subscription state and cancellation availability in Progress &amp; Profile.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSubscriptionSection}
                className="min-h-[40px] rounded-xl border border-[#D6B98C]/50 bg-[#D6B98C]/15 px-4 py-2 text-xs font-bold text-[#EAD7B7] hover:bg-[#D6B98C]/25"
              >
                Open Subscription &amp; Billing
              </button>
            </div>
          )}
        </article>
      )}

      {/* Dedicated Customer Support Page */}
      {activePage === 'support' && (
        <div className="space-y-5">
          {/* Configurable Support Email Card */}
          <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0D0F14] p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#D6B98C]">
                  <Mail className="h-4 w-4" />
                  <span>Official Support Email</span>
                </div>
                <h2 className="text-lg font-bold text-[#FAF8F5]">
                  {SUPPORT_CONFIG.isConfigured
                    ? SUPPORT_CONFIG.supportEmail
                    : SUPPORT_CONFIG.supportEmailPlaceholder}
                </h2>
                <p className="max-w-2xl text-xs leading-relaxed text-[#94A3B8]">
                  {SUPPORT_CONFIG.isConfigured
                    ? 'Contact our support channel for account help, data privacy requests, or billing questions.'
                    : 'No support email address has been configured yet. Set VITE_SUPPORT_EMAIL in your environment variables before accepting customers — no placeholder address has been fabricated.'}
                </p>
              </div>

              {SUPPORT_CONFIG.isConfigured && SUPPORT_CONFIG.supportEmail ? (
                <a
                  href={`mailto:${SUPPORT_CONFIG.supportEmail}?subject=${encodeURIComponent('TRANSFORM AI Support Request')}`}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#D6B98C] to-[#B89768] px-4 py-2 text-xs font-bold text-[#07080B] hover:brightness-105"
                >
                  <Mail className="h-4 w-4" />
                  <span>Email Support</span>
                </a>
              ) : (
                <span className="inline-flex min-h-[36px] shrink-0 items-center rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-3 py-1.5 text-[11px] font-semibold text-[#FDE68A]">
                  Configuration Required (VITE_SUPPORT_EMAIL)
                </span>
              )}
            </div>

            <div className="grid gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-[#07080B] p-3.5">
                <div className="text-[#94A3B8]">Business Legal Name</div>
                <div className="mt-1 font-semibold text-[#FAF8F5]">
                  {SUPPORT_CONFIG.legalEntityPlaceholder}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#07080B] p-3.5">
                <div className="text-[#94A3B8]">Expected Response SLA</div>
                <div className="mt-1 font-semibold text-[#FAF8F5]">
                  {SUPPORT_CONFIG.responseSlaPlaceholder}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#07080B] p-3.5">
                <div className="text-[#94A3B8]">Registered Business Address</div>
                <div className="mt-1 font-semibold text-[#FAF8F5]">
                  {SUPPORT_CONFIG.businessAddressPlaceholder}
                </div>
              </div>
            </div>
          </section>

          {/* Self-Service Account & Privacy Actions */}
          <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0D0F14] p-5 sm:p-6">
            <h3 className="text-base font-bold text-[#FAF8F5]">Self-Service Account &amp; Data Tools</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                onClick={() => void handleCopyDiagnostic()}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#07080B] px-4 py-2.5 text-xs font-semibold text-[#FAF8F5] hover:border-[#D6B98C]/50"
              >
                <Copy className="h-4 w-4 text-[#D6B98C]" />
                <span>{copiedInfo ? 'Account Diagnostics Copied' : 'Copy Account Diagnostics'}</span>
              </button>

              {onExportWorkspaceBackup && (
                <button
                  type="button"
                  onClick={onExportWorkspaceBackup}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#07080B] px-4 py-2.5 text-xs font-semibold text-[#FAF8F5] hover:border-[#34D399]/50"
                >
                  <Download className="h-4 w-4 text-[#34D399]" />
                  <span>Export Full JSON Data</span>
                </button>
              )}

              {onSendPasswordReset && accountEmail && (
                <button
                  type="button"
                  onClick={() => void handleTriggerReset()}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#07080B] px-4 py-2.5 text-xs font-semibold text-[#FAF8F5] hover:border-[#D6B98C]/50"
                >
                  <KeyRound className="h-4 w-4 text-[#D6B98C]" />
                  <span>Send Password Reset Link</span>
                </button>
              )}
            </div>

            {resetNotice && (
              <p className="text-xs font-semibold text-[#34D399]">{resetNotice}</p>
            )}
          </section>

          {/* Medical & Emergency Safety Notice */}
          <section className="rounded-2xl border border-[#F87171]/30 bg-[#F87171]/10 p-5 text-xs text-[#FCA5A5]">
            <div className="font-bold text-[#FAF8F5]">Medical Emergencies &amp; Clinical Guidance</div>
            <p className="mt-1 leading-relaxed">
              {MEDICAL_SAFETY_DISCLAIMER.shortText} {MEDICAL_SAFETY_DISCLAIMER.emergencyText} Customer support cannot provide medical advice or emergency clinical triage.
            </p>
          </section>
        </div>
      )}
    </div>
  );

  if (!isModal) {
    return innerContent;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customer Trust, Legal and Support Pages"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07080B]/92 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="phoenix-surface max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#D6B98C]/25 p-5 sm:p-8">
        {innerContent}
      </div>
    </div>
  );
};
