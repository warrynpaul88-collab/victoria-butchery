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
      className="min-h-screen bg-[#F8F4EC] text-[#171412] flex flex-col"
      data-testid="admin-login-screen"
    >
      {/* Top Charcoal & Steel Brand Strip */}
      <div className="bg-[#111111] border-b border-[#C9CDD2]/30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="bg-white px-2 py-1 rounded-md shadow-xs flex items-center justify-center">
              <img
                src="/logo.jpeg"
                alt="Victoria Butcheries Limited logo"
                className="h-8 w-auto max-w-[140px] object-contain"
              />
            </div>
            <span className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#C9CDD2] hidden sm:inline">
              Admin Portal
            </span>
          </div>
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/85 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Storefront</span>
          </button>
        </div>
      </div>

      {/* Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-md bg-white border border-[#E2E4E8] rounded-xl shadow-[0_14px_38px_-22px_rgba(17,17,17,0.28)] overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-[#E31E24] via-[#C9CDD2] to-[#E31E24]" />

          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-2 text-[#6E0F1F]">
              {mode === 'signin' ? (
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em]">
                {mode === 'signin' ? 'Approved Staff Only' : 'Password Reset'}
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#171412] tracking-tight">
              {mode === 'signin' ? 'Admin Sign In' : 'Reset Admin Password'}
            </h1>
            <p className="mt-1.5 text-sm text-[#575049] leading-relaxed">
              {mode === 'signin'
                ? 'Sign in with your approved Victoria Butcheries email and password to manage orders, messages, customers, and products.'
                : 'Enter your approved staff email address and we will send you a password reset link.'}
            </p>

            {errorMessage && (
              <div
                role="alert"
                data-testid="admin-auth-error"
                className="mt-5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#991B1B]"
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {resetSentEmail && mode === 'reset' && (
              <div
                role="status"
                data-testid="admin-reset-success"
                className="mt-5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#15803D]"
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
                <div className="rounded-lg bg-[#FEF9E7] border border-[#F39C12]/40 p-4 text-xs text-[#784212] space-y-2">
                  <p className="font-semibold text-sm text-[#9A6510]">Email Verification Required</p>
                  <p className="leading-relaxed">
                    Account <span className="font-semibold">{unverifiedUser.email}</span> is signed in, but its email address has not been verified yet.
                  </p>
                  <p className="leading-relaxed">
                    Click the button below to receive a verification link in your inbox. Once verified, return here and sign in again.
                  </p>
                </div>

                {verificationSent && (
                  <div className="rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#15803D]">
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
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-md bg-[#E31E24] text-white text-sm font-semibold hover:bg-[#B3141B] transition-colors disabled:opacity-60 cursor-pointer"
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
                  className="w-full min-h-[42px] px-4 py-2 rounded-md border border-[#D8CEBE] bg-[#F7F8FA] text-xs font-semibold text-[#111111] hover:border-[#E31E24] transition-colors cursor-pointer"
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
                    className="block text-xs font-semibold text-[#111111] mb-1.5"
                  >
                    Staff Email
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[#8C8277] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm bg-white border border-[#D8CEBE] rounded-md text-[#111111] placeholder:text-[#8C8277] focus:outline-none focus:border-[#E31E24] focus:ring-1 focus:ring-[#E31E24]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="admin-password"
                      className="block text-xs font-semibold text-[#111111]"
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
                      className="text-xs font-semibold text-[#E31E24] hover:underline cursor-pointer"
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
                      className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-sm bg-white border border-[#D8CEBE] rounded-md text-[#111111] placeholder:text-[#8C8277] focus:outline-none focus:border-[#E31E24] focus:ring-1 focus:ring-[#E31E24]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded text-[#6B6157] hover:text-[#111111] cursor-pointer"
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
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-md bg-[#E31E24] text-white text-sm font-semibold hover:bg-[#B3141B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E31E24] transition-colors disabled:opacity-60 cursor-pointer"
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
                    className="block text-xs font-semibold text-[#111111] mb-1.5"
                  >
                    Approved Staff Email
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[#8C8277] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm bg-white border border-[#D8CEBE] rounded-md text-[#111111] placeholder:text-[#8C8277] focus:outline-none focus:border-[#E31E24] focus:ring-1 focus:ring-[#E31E24]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="admin-reset-submit"
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-md bg-[#E31E24] text-white text-sm font-semibold hover:bg-[#B3141B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E31E24] transition-colors disabled:opacity-60 cursor-pointer"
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
                  className="w-full min-h-[42px] px-4 py-2 rounded-md border border-[#D8CEBE] bg-[#F8F4EC] text-xs font-semibold text-[#171412] hover:border-[#B8935A] transition-colors cursor-pointer"
                >
                  Back to Sign In
                </button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-[#EFE8DC] text-xs text-[#6B6157] leading-relaxed">
              Public sign-up is disabled. Only accounts provisioned and approved by{' '}
              {BUSINESS_INFO.name} can access this panel.
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
