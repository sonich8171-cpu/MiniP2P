import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type AuthMode = 'signin' | 'register' | 'reset';

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthGate() {
  const {
    firebaseUser,
    authReady,
    profileLoading,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshAuthUser,
    signOutUser,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setLocalError(null);
    setInfoNotice(null);
    clearAuthError();
  };

  if (!authReady || (firebaseUser && firebaseUser.emailVerified && profileLoading)) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-lg px-6 py-5 flex items-center gap-3">
          <Loader2 className="w-5 h-5 text-[#0A6ED1] animate-spin" aria-hidden="true" />
          <span className="text-sm font-medium text-slate-700">
            Verifying MiniP2P session...
          </span>
        </div>
      </div>
    );
  }

  // Verification gate for newly registered unverified email/password users
  if (firebaseUser && !firebaseUser.emailVerified) {
    const displayedError = localError || authError;
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between p-4 sm:p-6">
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 sm:p-7 space-y-5">
            <div className="flex items-start gap-3">
              <MailCheck className="w-6 h-6 text-[#0A6ED1] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h1 className="text-lg font-bold text-slate-900">
                  Verify Your Email Address
                </h1>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  We sent a verification link to{' '}
                  <span className="font-mono font-medium text-slate-900">
                    {firebaseUser.email}
                  </span>
                  . Verify your email before accessing the MiniP2P workspace.
                </p>
              </div>
            </div>

            {displayedError && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{displayedError}</span>
              </div>
            )}

            {infoNotice && (
              <div
                role="status"
                className="flex items-start gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{infoNotice}</span>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  setLocalError(null);
                  setInfoNotice(null);
                  try {
                    await refreshAuthUser();
                    setInfoNotice(
                      'Checked verification status. If you already clicked the email link, reload will proceed automatically.'
                    );
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] disabled:opacity-60 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                I&apos;ve Verified — Continue
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  setLocalError(null);
                  setInfoNotice(null);
                  const sent = await resendVerificationEmail();
                  if (sent) {
                    setInfoNotice('Verification email sent again. Check your inbox and spam folder.');
                  }
                  setSubmitting(false);
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
              >
                Resend Verification Email
              </button>

              <button
                type="button"
                onClick={() => void signOutUser()}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out &amp; Use Another Account
              </button>
            </div>
          </div>
        </div>

        <footer className="text-center text-xs text-slate-500 py-3">
          Simulated coursework prototype. Not SAP software. All data is synthetic.
        </footer>
      </div>
    );
  }

  const handleGoogleClick = async () => {
    setLocalError(null);
    setInfoNotice(null);
    clearAuthError();
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoNotice(null);
    clearAuthError();

    if (mode === 'register') {
      if (!displayName.trim()) {
        setLocalError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        await registerWithEmail(displayName, email, password);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        const ok = await sendPasswordReset(email);
        if (ok) {
          setInfoNotice(
            `Password recovery instructions sent to ${email.trim()} if an email/password account exists.`
          );
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
    } finally {
      setSubmitting(false);
    }
  };

  const displayedError = localError || authError;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between p-4 sm:p-6">
      <div className="flex-1 flex items-center justify-center py-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 sm:p-7">
          {/* Header */}
          <div className="pb-5 border-b border-slate-100">
            <div className="font-display text-xl font-bold tracking-tight text-slate-900">
              MiniP2P
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Procure-to-Pay Operations Workspace · Sign in to access ERP modules
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="mt-5 grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                mode === 'signin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => switchMode('reset')}
              className={`py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                mode === 'reset'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Reset Password
            </button>
          </div>

          {/* Google Sign-In Button */}
          {mode !== 'reset' && (
            <div className="mt-5">
              <button
                type="button"
                disabled={googleLoading || submitting}
                onClick={handleGoogleClick}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#0A6ED1] disabled:opacity-60 transition-colors"
              >
                {googleLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#0A6ED1]" aria-hidden="true" />
                    <span>Signing in with Google...</span>
                  </>
                ) : (
                  <>
                    <GoogleMark />
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-[11px]">
                  <span className="bg-white px-2.5 text-slate-400">
                    or continue with email
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Error & Status Alerts */}
          {displayedError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{displayedError}</span>
            </div>
          )}

          {infoNotice && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{infoNotice}</span>
            </div>
          )}

          {/* Email/Password Form */}
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Ananya Deshmukh"
                  autoComplete="name"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Work Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.in"
                autoComplete="email"
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-[11px] font-medium text-[#0A6ED1] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Confirm Password
                </label>
                <input
                  id="auth-confirm-password"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>
                {mode === 'signin'
                  ? 'Sign In with Email'
                  : mode === 'register'
                  ? 'Create Buyer Account'
                  : 'Send Password Reset Email'}
              </span>
            </button>
          </form>

          <p className="mt-4 text-[11px] text-slate-500 leading-relaxed">
            New accounts default to the standard <span className="font-mono text-slate-700">buyer</span> role. Elevated manager or administrator permissions are assigned strictly by authorized administrators.
          </p>
        </div>
      </div>

      <footer className="text-center text-xs text-slate-500 py-3">
        Simulated coursework prototype. Not SAP software. All data is synthetic.
      </footer>
    </div>
  );
}
