import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import {
  checkIsApprovedAdmin,
  sendAdminEmailVerification,
  sendAdminPasswordReset,
  signInAdminWithEmailPassword,
  signOutStaff,
  type User,
} from '../lib/firebase';
import { BUSINESS_INFO } from '../lib/butcheryLogic';
import { BrandEmblem } from './BrandEmblem';
import { BrandSwoosh } from './BrandSwoosh';
import { ThemeToggleButton } from './ThemeToggleButton';

interface AdminLoginScreenProps {
  onBackToStore: () => void;
  onNotify: (message: string) => void;
}

type AuthScreenMode = 'signin' | 'reset';

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This admin account has been disabled. Contact the store owner.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Wait a few minutes or reset your password.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method).';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    default:
      return 'Unable to sign in right now. Please try again.';
  }
}

export function AdminLoginScreen({
  onBackToStore,
  onNotify,
}: AdminLoginScreenProps) {
  const [mode, setMode] = useState<AuthScreenMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);
  const [unverifiedUser, setUnverifiedUser] = useState<User | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationSending, setVerificationSending] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setUnverifiedUser(null);
    setVerificationSent(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Enter a valid staff email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Enter your admin password.');
      return;
    }

    setSubmitting(true);
    try {
      const credential = await signInAdminWithEmailPassword(trimmedEmail, password);

      if (!credential.user.emailVerified) {
        setUnverifiedUser(credential.user);
        setErrorMessage(
          `Your email address (${credential.user.email}) is not verified yet. Please click "Send Verification Email" below.`
        );
        setSubmitting(false);
        return;
      }

      const approved = await checkIsApprovedAdmin(credential.user);
      if (!approved) {
        await signOutStaff();
        setErrorMessage(
          `The account ${trimmedEmail} is not approved for ${BUSINESS_INFO.shortName} admin access.`
        );
        return;
      }
      setPassword('');
      onNotify('Signed in to Victoria Butcheries Admin.');
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendVerification = async () => {
    if (!unverifiedUser) return;
    setVerificationSending(true);
    setErrorMessage(null);
    try {
      await sendAdminEmailVerification(unverifiedUser);
      setVerificationSent(true);
      onNotify('Verification email sent! Please check your inbox.');
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setVerificationSending(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResetSentEmail(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Enter the email address for your approved admin account.');
      return;
    }

    setSubmitting(true);
    try {
      await sendAdminPasswordReset(trimmedEmail);
      setResetSentEmail(trimmedEmail);
      onNotify('Password reset instructions sent if the account exists.');
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen relative overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col transition-colors duration-200"
      data-testid="admin-login-screen"
    >
      {/* Top Charcoal Brand Strip */}
      <div className="relative z-20 bg-[var(--chrome-dark)] border-b border-[var(--brand-gold)]/30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandEmblem variant="compact" />
            <div className="min-w-0 leading-tight">
              <span className="font-display text-sm sm:text-base font-bold text-white truncate block">
                Victoria Butcheries
              </span>
              <span className="text-[10px] font-bold tracking-[0.18em] uppercase text-[var(--brand-gold-light)] hidden sm:block">
                Admin Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggleButton size="touch" testId="admin-login-theme-toggle" />
            <button
              type="button"
              onClick={onBackToStore}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--brand-gold)] text-xs font-semibold text-white hover:bg-[var(--brand-primary)] transition-colors duration-200 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Storefront</span>
            </button>
          </div>
        </div>
      </div>

      {/* Subtle Burgundy & Gold Swoosh Motifs in Page Corners (never behind card text) */}
      <BrandSwoosh
        variant="edge-left"
        className="hidden md:block absolute top-24 -left-10 w-56 lg:w-72 h-auto opacity-95"
      />
      <BrandSwoosh
        variant="edge-right"
        className="hidden md:block absolute bottom-8 -right-10 w-56 lg:w-72 h-auto opacity-95"
      />

      {/* Centered Auth Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-md vb-card rounded-2xl sm:rounded-3xl overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[var(--brand-primary)] via-[var(--brand-gold)] to-[var(--brand-primary)]" />

          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-2 text-[var(--brand-accent-ink)]">
              {mode === 'signin' ? (
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="vb-eyebrow">
                {mode === 'signin' ? 'Approved Staff Only' : 'Password Reset'}
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
              {mode === 'signin' ? 'Admin Sign In' : 'Reset Admin Password'}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              {mode === 'signin'
                ? 'Sign in with your approved Victoria Butcheries email and password to manage orders, messages, customers, and products.'
                : 'Enter your approved staff email address and we will send you a password reset link.'}
            </p>

            {errorMessage && (
              <div
                role="alert"
                data-testid="admin-auth-error"
                className="mt-5 rounded-2xl bg-[var(--brand-surface-tint)] border border-[var(--brand-primary)]/35 px-3.5 py-3 flex items-start gap-2.5 text-xs text-[var(--text-error)]"
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {resetSentEmail && mode === 'reset' && (
              <div
                role="status"
                data-testid="admin-reset-success"
                className="mt-5 rounded-2xl bg-[#F0FDF4] dark:bg-[#14532D]/25 border border-[#BBF7D0] dark:border-[#166534]/50 px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#15803D] dark:text-[#86EFAC]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  If an approved admin account exists for{' '}
                  <span className="font-semibold">{resetSentEmail}</span>, a password
                  reset link has been sent to that email address.
                </p>
              </div>
            )}

            {unverifiedUser ? (
              <div className="mt-6 space-y-4" data-testid="admin-verification-prompt">
                <div className="rounded-2xl bg-[#FEF9E7] dark:bg-[#78350F]/25 border border-[#F39C12]/40 p-4 text-xs text-[#784212] dark:text-[#FDE68A] space-y-2">
                  <p className="font-semibold text-sm text-[#9A6510] dark:text-[#FCD34D]">
                    Email Verification Required
                  </p>
                  <p className="leading-relaxed">
                    Account <span className="font-semibold">{unverifiedUser.email}</span> is signed in, but its email address has not been verified yet.
                  </p>
                  <p className="leading-relaxed">
                    Click the button below to receive a verification link in your inbox. Once verified, return here and sign in again.
                  </p>
                </div>

                {verificationSent && (
                  <div className="rounded-2xl bg-[#F0FDF4] dark:bg-[#14532D]/25 border border-[#BBF7D0] dark:border-[#166534]/50 px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#15803D] dark:text-[#86EFAC]">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="leading-relaxed">
                      Verification email successfully sent to <span className="font-semibold">{unverifiedUser.email}</span>. Please check your inbox and spam folder.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={verificationSending}
                  onClick={handleSendVerification}
                  data-testid="send-verification-button"
                  className="vb-btn-primary w-full min-h-[46px] px-4 py-2.5 text-sm disabled:opacity-60 cursor-pointer"
                >
                  {verificationSending ? 'Sending Verification Email...' : 'Send Verification Email'}
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await signOutStaff();
                    setUnverifiedUser(null);
                    setVerificationSent(false);
                    setErrorMessage(null);
                  }}
                  className="vb-btn-outline w-full min-h-[42px] px-4 py-2 text-xs cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            ) : mode === 'signin' ? (
              <form
                onSubmit={handleSignIn}
                noValidate
                className="mt-6 space-y-4"
                data-testid="admin-login-form"
              >
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                  >
                    Staff Email
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="admin@victoriabutcheries.co.ke"
                      className="vb-input w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="admin-password"
                      className="block text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setErrorMessage(null);
                        setResetSentEmail(null);
                      }}
                      data-testid="admin-forgot-password-button"
                      className="text-xs font-semibold text-[var(--brand-accent-ink)] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="admin-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Enter your password"
                      className="vb-input w-full min-h-[44px] pl-3.5 pr-11 py-2 text-sm rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="admin-signin-submit"
                  className="vb-btn-primary w-full min-h-[46px] px-4 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Signing in...' : 'Sign In to Admin Panel'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleResetSubmit}
                noValidate
                className="mt-6 space-y-4"
                data-testid="admin-reset-form"
              >
                <div>
                  <label
                    htmlFor="admin-reset-email"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                  >
                    Approved Staff Email
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-reset-email"
                      name="resetEmail"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="admin@victoriabutcheries.co.ke"
                      className="vb-input w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm rounded-xl"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="admin-reset-submit"
                  className="vb-btn-primary w-full min-h-[46px] px-4 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Sending Reset Link...' : 'Send Password Reset Email'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMessage(null);
                    setResetSentEmail(null);
                  }}
                  data-testid="admin-back-to-signin"
                  className="vb-btn-outline w-full min-h-[42px] px-4 py-2 text-xs cursor-pointer"
                >
                  Back to Sign In
                </button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] leading-relaxed">
              Public sign-up is disabled. Only accounts provisioned and approved by{' '}
              {BUSINESS_INFO.name} can access this panel.
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
