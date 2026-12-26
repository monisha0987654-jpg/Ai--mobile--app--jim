import React, { useEffect, useMemo, useState } from 'react';
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  auth,
  browserPopupRedirectResolver,
  googleProvider,
  warmGoogleAuthPopup,
} from '@/lib/firebase';
import { inspectPendingLocalState } from '@/lib/cloud-store';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { LegalTrustPages } from '@/components/LegalTrustPages';
import {
  LEGAL_VERSIONS,
  savePendingRegistrationAcceptance,
  type LegalPageKey,
} from '@/lib/legal-trust';

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset_confirm';

interface AuthGateProps {
  currentUser: User | null;
  onUserVerified: () => void;
  initialAuthError?: unknown;
}

const REDIRECT_LOOP_GUARD_KEY = 'transform_ai_google_redirect_guard_v1';

function detectTopLevelWindow(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.self === window.top;
  } catch {
    return false;
  }
}

function detectAndroidOrMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

function canAttemptAutoRedirect(): boolean {
  if (!detectTopLevelWindow()) return false;
  try {
    const raw = sessionStorage.getItem(REDIRECT_LOOP_GUARD_KEY);
    if (!raw) return true;
    const lastTs = Number(raw);
    return !Number.isFinite(lastTs) || Date.now() - lastTs > 20000;
  } catch {
    return true;
  }
}

function markAutoRedirectAttempt(): void {
  try {
    sessionStorage.setItem(REDIRECT_LOOP_GUARD_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

function isOperationNotAllowedError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/operation-not-allowed') return true;
  if (err instanceof Error && err.message.includes('PASSWORD_LOGIN_DISABLED')) return true;
  return false;
}

function mapFirebaseAuthError(
  err: unknown,
  context?: { isTopLevel?: boolean; isMobile?: boolean },
): string {
  const code = (err as { code?: string })?.code ?? '';
  if (isOperationNotAllowedError(err)) {
    return 'Email/Password sign-in is currently disabled in this Firebase project. Use Google Sign-In above right now, or enable Email/Password in Firebase Console.';
  }
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In window was closed before completing.';
    case 'auth/cancelled-popup-request':
      return 'Previous sign-in window was superseded. Please try once more.';
    case 'auth/popup-blocked':
      return context?.isTopLevel
        ? 'Browser blocked the sign-in popup. Use "Full-Page Google Sign-In" above or allow popups.'
        : 'Browser blocked the sign-in popup. Allow popups for this preview frame or retry Google Sign-In.';
    case 'auth/network-request-failed':
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return 'You appear to be offline. Reconnect to the internet and try again.';
      }
      return context?.isTopLevel
        ? 'Network request to Firebase Authentication failed (possible slow bridge or tab switch). Tap "Continue with Google" again or use "Full-Page Google Sign-In".'
        : 'Network request to Firebase Authentication failed while initializing Google Sign-In. Check your connection/ad-blocker, tap retry now that the bridge is warmed, or open the app in a full browser tab.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication settings.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'This password reset link is invalid or expired. Request a fresh reset email below.';
    default:
      return err instanceof Error ? err.message : 'Authentication error occurred. Please try again.';
  }
}

export const AuthGate: React.FC<AuthGateProps> = ({
  currentUser,
  onUserVerified,
  initialAuthError,
}) => {
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const urlMode = urlParams.get('mode');
  const oobCode = urlParams.get('oobCode') || '';
  const isTopLevel = useMemo(() => detectTopLevelWindow(), []);
  const isMobile = useMemo(() => detectAndroidOrMobile(), []);

  const [mode, setMode] = useState<AuthMode>(
    urlMode === 'resetPassword' && oobCode ? 'reset_confirm' : 'login',
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [resetTargetEmail, setResetTargetEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [emailProviderDisabled, setEmailProviderDisabled] = useState(false);
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [legalModalPage, setLegalModalPage] = useState<LegalPageKey | null>(null);

  const pendingLocal = useMemo(() => inspectPendingLocalState(), []);

  useEffect(() => {
    void warmGoogleAuthPopup();
  }, []);

  useEffect(() => {
    if (initialAuthError) {
      setErrorMsg(mapFirebaseAuthError(initialAuthError, { isTopLevel, isMobile }));
      if (isOperationNotAllowedError(initialAuthError)) {
        setEmailProviderDisabled(true);
      }
    }
  }, [initialAuthError, isTopLevel, isMobile]);

  useEffect(() => {
    if (mode === 'reset_confirm' && oobCode) {
      setBusy(true);
      verifyPasswordResetCode(auth, oobCode)
        .then(targetEmail => {
          setResetTargetEmail(targetEmail);
        })
        .catch(err => {
          setErrorMsg(mapFirebaseAuthError(err, { isTopLevel, isMobile }));
          setMode('forgot');
        })
        .finally(() => setBusy(false));
    }
  }, [mode, oobCode, isTopLevel, isMobile]);

  async function withAuthNetworkRetry<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (code === 'auth/network-request-failed' && online) {
        await new Promise(resolve => setTimeout(resolve, 550));
        return await fn();
      }
      throw err;
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Reconnect to the internet and try again.');
      return;
    }
    setBusy(true);
    try {
      await withAuthNetworkRetry(() => signInWithEmailAndPassword(auth, email.trim(), password));
      setEmailProviderDisabled(false);
    } catch (err) {
      if (isOperationNotAllowedError(err)) {
        setEmailProviderDisabled(true);
      }
      setErrorMsg(mapFirebaseAuthError(err, { isTopLevel, isMobile }));
    } finally {
      setBusy(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Reconnect to the internet and try again.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPass) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!acceptedLegal) {
      setErrorMsg(
        'Please accept the Terms & Conditions and Privacy Policy before creating an account.',
      );
      return;
    }
    setBusy(true);
    try {
      const acceptedAtIso = new Date().toISOString();
      savePendingRegistrationAcceptance({
        termsAcceptedVersion: LEGAL_VERSIONS.terms,
        termsAcceptedAtIso: acceptedAtIso,
        privacyAcceptedVersion: LEGAL_VERSIONS.privacy,
      });
      const cred = await withAuthNetworkRetry(() =>
        createUserWithEmailAndPassword(auth, email.trim(), password),
      );
      setEmailProviderDisabled(false);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
      }
      await sendEmailVerification(cred.user, {
        url: window.location.origin,
      });
      setStatusMsg('Account created. A verification link has been sent to your inbox.');
    } catch (err) {
      if (isOperationNotAllowedError(err)) {
        setEmailProviderDisabled(true);
      }
      setErrorMsg(mapFirebaseAuthError(err, { isTopLevel, isMobile }));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Reconnect to the internet and try again.');
      return;
    }
    if (mode === 'signup') {
      if (!acceptedLegal) {
        setErrorMsg(
          'Please check the Terms & Conditions and Privacy Policy acceptance box below before creating an account.',
        );
        return;
      }
      savePendingRegistrationAcceptance({
        termsAcceptedVersion: LEGAL_VERSIONS.terms,
        termsAcceptedAtIso: new Date().toISOString(),
        privacyAcceptedVersion: LEGAL_VERSIONS.privacy,
      });
    }

    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-blocked' && canAttemptAutoRedirect()) {
        try {
          markAutoRedirectAttempt();
          setStatusMsg('Popup blocked — switching to full-page Google Sign-In...');
          await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
          return;
        } catch (redirectErr) {
          setStatusMsg(null);
          setErrorMsg(mapFirebaseAuthError(redirectErr, { isTopLevel, isMobile }));
        }
      } else {
        if (code === 'auth/network-request-failed') {
          void warmGoogleAuthPopup(true);
        }
        setErrorMsg(mapFirebaseAuthError(err, { isTopLevel, isMobile }));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleRedirectSignIn = async () => {
    if (!isTopLevel) return;
    setErrorMsg(null);
    setStatusMsg(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Reconnect to the internet and try again.');
      return;
    }
    if (mode === 'signup') {
      if (!acceptedLegal) {
        setErrorMsg(
          'Please check the Terms & Conditions and Privacy Policy acceptance box below before creating an account.',
        );
        return;
      }
      savePendingRegistrationAcceptance({
        termsAcceptedVersion: LEGAL_VERSIONS.terms,
        termsAcceptedAtIso: new Date().toISOString(),
        privacyAcceptedVersion: LEGAL_VERSIONS.privacy,
      });
    }
    setBusy(true);
    try {
      markAutoRedirectAttempt();
      await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, { isTopLevel, isMobile }));
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Reconnect to the internet and try again.');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Enter your account email address.');
      return;
    }
    setBusy(true);
    try {
      await withAuthNetworkRetry(() =>
        sendPasswordResetEmail(auth, email.trim(), {
          url: window.location.origin,
        }),
      );
      setStatusMsg(
        `Password reset email sent to ${email.trim()}. Open the link in your inbox to set a new password.`,
      );
    } catch (err) {
      if (isOperationNotAllowedError(err)) {
        setEmailProviderDisabled(true);
      }
      setErrorMsg(mapFirebaseAuthError(err, { isTopLevel, isMobile }));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Reconnect to the internet and try again.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPass) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await withAuthNetworkRetry(() => confirmPasswordReset(auth, oobCode, password));
      window.history.replaceState({}, '', window.location.pathname);
      setPassword('');
      setConfirmPass('');
      setMode('login');
      setStatusMsg('Password updated successfully. You can now sign in.');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, { isTopLevel, isMobile }));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!currentUser) return;
    setErrorMsg(null);
    setStatusMsg(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Reconnect to the internet and try again.');
      return;
    }
    setBusy(true);
    try {
      await withAuthNetworkRetry(() =>
        sendEmailVerification(currentUser, { url: window.location.origin }),
      );
      setStatusMsg(`Verification link re-sent to ${currentUser.email}.`);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, { isTopLevel, isMobile }));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!currentUser) return;
    setErrorMsg(null);
    setStatusMsg(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Reconnect to the internet and try again.');
      return;
    }
    setBusy(true);
    try {
      await withAuthNetworkRetry(() => currentUser.reload());
      if (auth.currentUser?.emailVerified) {
        await auth.currentUser.getIdToken(true);
        onUserVerified();
      } else {
        setErrorMsg('Email is not verified yet. Open the verification email in your inbox first.');
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, { isTopLevel, isMobile }));
    } finally {
      setBusy(false);
    }
  };

  // Unverified Email Hold State
  if (currentUser && !currentUser.emailVerified) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07080B] px-4 py-10 text-[#F8FAFC]">
        <AmbientBackdrop variant="auth" />
        <div className="phoenix-surface phoenix-aura-hero relative z-10 w-full max-w-md space-y-5 rounded-3xl p-7">
          <div className="flex items-center gap-3">
            <img
              src="/icon.png"
              alt="TRANSFORM AI"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-xl border border-[#D6B98C]/30 object-cover"
            />
            <div>
              <span className="font-display block text-base font-extrabold">
                TRANSFORM <span className="text-[#D6B98C]">AI</span>
              </span>
              <span className="text-[11px] font-semibold text-[#EAD7B7]">
                Email Verification Required
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-extrabold text-[#F8FAFC]">Verify your email address</h1>
            <p className="text-xs leading-relaxed text-[#94A3B8]">
              For multi-user cloud security, Firestore isolation and Gemini coaching require a verified email. We sent a verification link to{' '}
              <strong className="text-[#F8FAFC]">{currentUser.email}</strong>.
            </p>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[#34D399]/35 bg-[#34D399]/10 px-3.5 py-2.5 text-xs text-[#A7F3D0]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
              <span>{statusMsg}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleCheckVerification}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-xs font-bold text-[#050608] shadow-lg shadow-black/40 transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              <span>I Have Verified — Continue</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleResendVerification}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0D0F14] px-4 text-xs font-semibold text-[#F8FAFC] hover:border-[#D6B98C]/50 disabled:opacity-50"
            >
              <Mail className="h-4 w-4 text-[#D6B98C]" />
              <span>Resend Verification Email</span>
            </button>

            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-xs font-semibold text-[#94A3B8] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out / Switch Account</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-white/10 pt-3 text-[11px] text-[#94A3B8]">
            <button type="button" onClick={() => setLegalModalPage('privacy')} className="hover:text-white">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setLegalModalPage('terms')} className="hover:text-white">
              Terms
            </button>
            <button type="button" onClick={() => setLegalModalPage('support')} className="text-[#D6B98C] hover:text-white">
              Customer Support
            </button>
          </div>
        </div>

        {legalModalPage && (
          <LegalTrustPages
            isModal
            initialPage={legalModalPage}
            accountEmail={currentUser.email}
            accountUid={currentUser.uid}
            onClose={() => setLegalModalPage(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07080B] px-4 py-10 text-[#F8FAFC]">
      <AmbientBackdrop variant="auth" />
      <div className="phoenix-surface phoenix-aura-hero relative z-10 w-full max-w-md space-y-5 rounded-3xl p-6 sm:p-8">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/icon.png"
              alt="TRANSFORM AI"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-xl border border-[#D6B98C]/30 object-cover shadow-lg shadow-black/50"
            />
            <div>
              <span className="font-display block text-lg font-extrabold tracking-tight text-[#F8FAFC]">
                TRANSFORM <span className="text-[#D6B98C]">AI</span>
              </span>
              <span className="block text-[10px] font-semibold tracking-wider text-[#94A3B8]">
                PRECISION FITNESS COACH
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-xl border border-[#34D399]/30 bg-[#34D399]/10 px-2.5 py-1 text-[10px] font-bold text-[#34D399]">
            <Cloud className="h-3 w-3" />
            <span>Cloud Sync</span>
          </span>
        </div>

        {/* Pending V24 localStorage Detection Notice */}
        {pendingLocal && (
          <div className="rounded-2xl border border-[#D6B98C]/35 bg-[#D6B98C]/10 p-3.5 text-xs text-[#CBD5E1]">
            <div className="flex items-center gap-1.5 font-bold text-[#EAD7B7]">
              <Sparkles className="h-3.5 w-3.5 text-[#D6B98C]" />
              <span>Previous Local Fitness Records Detected</span>
            </div>
            <p className="mt-1 leading-relaxed text-[#CBD5E1]">
              Sign in or create an account to sync your{' '}
              {pendingLocal.summary.workoutLogsCount} workouts,{' '}
              {pendingLocal.summary.nutritionDaysCount} meal logs,{' '}
              {pendingLocal.summary.personalRecordsCount} PRs, and profile metrics into Cloud Firestore.
            </p>
          </div>
        )}

        {/* Google Sign-In Section — Enabled & Ready on Android and Desktop */}
        {(mode === 'login' || mode === 'signup') && (
          <div className="space-y-2.5 rounded-2xl border border-[#34D399]/25 bg-[#0D0F14]/90 p-3.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-[#F8FAFC]">Instant Sign-In</span>
              <span className="font-semibold text-[#34D399]">Ready now · Android &amp; Desktop</span>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#F8FAFC] px-5 text-xs font-extrabold text-[#07080B] shadow-md transition hover:bg-[#EAD7B7] disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#07080B]" />
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>

            {isTopLevel && (
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleRedirectSignIn}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#07080B]/80 px-4 text-[11px] font-semibold text-[#94A3B8] transition hover:border-[#D6B98C]/40 hover:text-white disabled:opacity-50"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#D6B98C]" />
                <span>
                  {isMobile
                    ? 'Full-Page Google Sign-In (Android Fallback)'
                    : 'Use Full-Page Google Redirect'}
                </span>
              </button>
            )}
          </div>
        )}

        {(mode === 'login' || mode === 'signup') && (
          <div className="relative flex items-center justify-center">
            <div className="h-px w-full bg-white/10" />
            <span className="bg-[#0D0F14] px-3 text-[10px] font-semibold tracking-wider text-[#64748B]">
              OR USE EMAIL &amp; PASSWORD
            </span>
            <div className="h-px w-full bg-white/10" />
          </div>
        )}

        {/* Mode Switcher Tabs (Login / Sign Up) */}
        {(mode === 'login' || mode === 'signup') && (
          <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-[#07080B] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setStatusMsg(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-[#D6B98C] to-[#C2A06C] text-[#07080B]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
                setStatusMsg(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold transition ${
                mode === 'signup'
                  ? 'bg-gradient-to-r from-[#D6B98C] to-[#C2A06C] text-[#07080B]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="space-y-2.5 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-3.5 py-3 text-xs text-[#FCA5A5]">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
              <span>{errorMsg}</span>
            </div>

            {emailProviderDisabled && (
              <div className="space-y-2 border-t border-[#F87171]/25 pt-2 text-[11px] text-[#E5E7EB]">
                <p className="leading-relaxed text-[#CBD5E1]">
                  To enable Email/Password on Android Chrome: open Firebase Console, tap the Chrome{' '}
                  <strong className="text-white">&#8942;</strong> menu, switch on{' '}
                  <strong className="text-white">Desktop site</strong>, then open{' '}
                  <strong className="text-white">Authentication &rarr; Sign-in method &rarr; Email/Password &rarr; Enable</strong>.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignIn}
                  className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-[#F8FAFC] px-3 text-xs font-bold text-[#07080B] hover:bg-[#EAD7B7] disabled:opacity-50"
                >
                  <span>Sign In with Google Instead</span>
                </button>
              </div>
            )}
          </div>
        )}

        {statusMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-[#34D399]/40 bg-[#34D399]/10 px-3.5 py-3 text-xs text-[#A7F3D0]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
            <span>{statusMsg}</span>
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Email Address</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="athlete@example.com"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs text-[#94A3B8]">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setErrorMsg(null);
                    setStatusMsg(null);
                  }}
                  className="text-[11px] font-semibold text-[#D6B98C] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-sm font-bold text-[#050608] shadow-lg shadow-black/40 transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>Sign In with Email</span>
            </button>
          </form>
        )}

        {mode === 'signup' && (
          <form onSubmit={handleSignup} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your name"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Email Address</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="athlete@example.com"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Confirm Password</label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPass}
                onChange={e => setConfirmPass(e.target.value)}
                placeholder="••••••••"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-[#07080B]/90 p-3 text-xs">
              <label className="flex cursor-pointer items-start gap-2.5 leading-relaxed text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={acceptedLegal}
                  onChange={e => setAcceptedLegal(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#10B981]"
                />
                <span>
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModalPage('terms')}
                    className="font-semibold text-[#D6B98C] underline hover:text-white"
                  >
                    Terms &amp; Conditions
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModalPage('privacy')}
                    className="font-semibold text-[#D6B98C] underline hover:text-white"
                  >
                    Privacy Policy
                  </button>
                  , and understand AI fitness/nutrition outputs are educational guidance, not medical advice (v{LEGAL_VERSIONS.terms}).
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-sm font-bold text-[#050608] shadow-lg shadow-black/40 transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>Create Verified Account</span>
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#F8FAFC]">Reset Password</h2>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                  setStatusMsg(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#94A3B8] hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Sign In</span>
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[#94A3B8]">
              Enter your registered email address and Firebase will send a secure password reset link.
            </p>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Account Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="athlete@example.com"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-sm font-bold text-[#050608] transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              <span>Send Reset Link</span>
            </button>
          </form>
        )}

        {mode === 'reset_confirm' && (
          <form onSubmit={handleConfirmReset} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#F8FAFC]">Choose New Password</h2>
              <button
                type="button"
                onClick={() => {
                  window.history.replaceState({}, '', window.location.pathname);
                  setMode('login');
                }}
                className="text-xs font-semibold text-[#94A3B8] hover:text-white"
              >
                Cancel
              </button>
            </div>
            {resetTargetEmail && (
              <p className="text-xs text-[#94A3B8]">
                Setting new password for <strong className="text-[#F8FAFC]">{resetTargetEmail}</strong>
              </p>
            )}
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPass}
                onChange={e => setConfirmPass(e.target.value)}
                placeholder="••••••••"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-sm font-bold text-[#050608] transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>Save New Password</span>
            </button>
          </form>
        )}

        <div className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-[#07080B]/70 px-3.5 py-2.5 text-[11px] text-[#94A3B8]">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
          <span>
            Each athlete&rsquo;s workouts, nutrition logs, progress photos, and Gemini coaching memory are isolated privately per authenticated Firebase UID.
          </span>
        </div>

        <nav
          aria-label="Legal and support links"
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border-t border-white/10 pt-3 text-[11px] text-[#94A3B8]"
        >
          <button type="button" onClick={() => setLegalModalPage('privacy')} className="hover:text-white">
            Privacy Policy
          </button>
          <span>·</span>
          <button type="button" onClick={() => setLegalModalPage('terms')} className="hover:text-white">
            Terms &amp; Conditions
          </button>
          <span>·</span>
          <button type="button" onClick={() => setLegalModalPage('cancellation')} className="hover:text-white">
            Cancellation
          </button>
          <span>·</span>
          <button type="button" onClick={() => setLegalModalPage('refund')} className="hover:text-white">
            Refund Policy
          </button>
          <span>·</span>
          <button type="button" onClick={() => setLegalModalPage('support')} className="font-semibold text-[#D6B98C] hover:text-white">
            Customer Support
          </button>
        </nav>
      </div>

      {legalModalPage && (
        <LegalTrustPages
          isModal
          initialPage={legalModalPage}
          onClose={() => setLegalModalPage(null)}
        />
      )}
    </div>
  );
};
