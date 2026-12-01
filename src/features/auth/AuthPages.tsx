import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { isUserEmailVerified, useAuth } from '../../app/providers/AuthProvider';
import { NexoraLogo } from '../../components/brand/NexoraLogo';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import { loginSchema, registerSchema } from '../../lib/validation/schemas';

const getEmailRedirectUrl = () => `${window.location.origin}/login?verified=1`;

async function resendSignupVerification(rawEmail: string): Promise<string> {
  const parsed = loginSchema.shape.email.safeParse(rawEmail);
  if (!parsed.success) {
    throw new Error('Enter your registered email address first.');
  }
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: parsed.data,
    options: {
      emailRedirectTo: getEmailRedirectUrl(),
    },
  });
  if (error) throw error;
  return parsed.data;
}

export function LoginPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(() =>
    searchParams.get('verified') === '1'
      ? 'Email verified! You can now sign in with your registered email and password.'
      : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const authError =
      searchParams.get('error_description') ?? hashParams.get('error_description');
    if (authError) {
      setError(authError);
    }
  }, [searchParams]);

  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setNeedsVerification(false);

    if (!isSupabaseConfigured) {
      setError('Authentication service is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return;
    }

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please enter a valid email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: err } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (err) {
        const msg = err.message.toLowerCase();
        if (msg.includes('email not confirmed')) {
          setNeedsVerification(true);
          throw new Error(
            'Your email address is not verified yet. Please click the verification link sent to your inbox before signing in.',
          );
        }
        if (msg.includes('invalid login credentials')) {
          throw new Error(
            'Invalid email or password. Unregistered or unauthorized accounts cannot sign in.',
          );
        }
        throw err;
      }

      if (!data.user || !isUserEmailVerified(data.user)) {
        await supabase.auth.signOut();
        setNeedsVerification(true);
        throw new Error(
          'Your email address is not verified yet. Please verify your email before signing in.',
        );
      }

      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setResending(true);
    setError(null);
    try {
      const sentEmail = await resendSignupVerification(email);
      setMessage(`Verification email resent to ${sentEmail}. Please check your inbox.`);
      setNeedsVerification(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend verification email');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthCard title="Welcome back" subtitle="Sign in to your NEXORA workspace">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthAlert message={error} variant="error" />}
        {message && <AuthAlert message={message} variant="success" />}
        {needsVerification && (
          <button
            type="button"
            onClick={handleResendVerification}
            disabled={resending}
            className="w-full rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300"
          >
            {resending ? 'Sending verification email...' : 'Resend verification email'}
          </button>
        )}
        <div>
          <label className="mb-1 block text-sm font-medium">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="you@example.com"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="••••••••"
          />
        </div>
        <div className="flex justify-end text-xs">
          <Link to="/forgot-password" className="text-indigo-600 hover:underline dark:text-indigo-400">
            Forgot password?
          </Link>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>
        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
            Create one
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}

export function RegisterPage() {
  const { user } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canResend, setCanResend] = useState(false);
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setCanResend(false);

    if (!isSupabaseConfigured) {
      setError('Authentication service is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return;
    }

    const parsed = registerSchema.safeParse({ username, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your registration details.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: err } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: { username: parsed.data.username },
          emailRedirectTo: getEmailRedirectUrl(),
        },
      });
      if (err) throw err;

      // Supabase returns empty identities when an account with this email already exists
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError('An account with this email already exists. Please sign in or reset your password.');
        return;
      }

      // Never auto-login right after sign-up; require verification first
      if (data.session) {
        await supabase.auth.signOut();
        if (isUserEmailVerified(data.user)) {
          setError(
            'Account created, but email confirmation is disabled in Supabase Auth settings so no verification email was sent. Enable "Confirm email" in Supabase Dashboard (Authentication -> Providers -> Email), then sign in.',
          );
          return;
        }
      }

      setCanResend(true);
      setMessage(
        `Account created! A verification email has been sent to ${parsed.data.email}. Click the verification link in your inbox before your first sign-in.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setResending(true);
    setError(null);
    try {
      const sentEmail = await resendSignupVerification(email);
      setMessage(`Verification email resent to ${sentEmail}. Please check your inbox.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend verification email');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthCard title="Create your account" subtitle="Start organizing tasks, habits, and goals">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthAlert message={error} variant="error" />}
        {message && <AuthAlert message={message} variant="success" />}
        {canResend && (
          <button
            type="button"
            onClick={handleResendVerification}
            disabled={resending}
            className="w-full rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300"
          >
            {resending ? 'Sending verification email...' : 'Resend verification email'}
          </button>
        )}
        <div>
          <label className="mb-1 block text-sm font-medium">Username</label>
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="Alex"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="you@example.com"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="At least 6 characters"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? 'Creating account...' : 'Create Account'}
        </button>
        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
            Sign in
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!isSupabaseConfigured) {
      setError('Password recovery requires Supabase to be configured in .env.');
      return;
    }
    setSubmitting(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (err) throw err;
      setMessage('Password recovery link sent! Check your email inbox.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send recovery email');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard title="Reset your password" subtitle="We will email you a password recovery link">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthAlert message={error} variant="error" />}
        {message && <AuthAlert message={message} variant="success" />}
        <div>
          <label className="mb-1 block text-sm font-medium">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="you@example.com"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? 'Sending...' : 'Send Recovery Link'}
        </button>
        <p className="text-center text-sm">
          <Link to="/login" className="text-indigo-600 hover:underline dark:text-indigo-400">
            Back to Sign In
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Authentication service is not configured.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        throw new Error('Recovery session is missing or expired. Please request a new password reset link.');
      }
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) throw err;
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard title="Set new password" subtitle="Choose a strong new password for your account">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthAlert message={error} variant="error" />}
        <div>
          <label className="mb-1 block text-sm font-medium">New Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="At least 6 characters"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </AuthCard>
  );
}

function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 md:grid-cols-2">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-700 to-indigo-900 p-8 text-white md:flex">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <NexoraLogo className="h-6 w-6" />
            </div>
            <span className="text-xl font-extrabold tracking-tight">NEXORA</span>
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-bold leading-snug">
              Your personal workspace for tasks, habits, and goals.
            </h2>
            <ul className="space-y-2 text-sm text-indigo-100">
              <li>• Smart task, habit &amp; goal tracking</li>
              <li>• Offline-ready PWA with automatic sync</li>
              <li>• XP rewards, unlocked badges &amp; analytics</li>
            </ul>
          </div>
          <p className="text-xs text-indigo-200">100% private personal productivity ecosystem</p>
        </div>

        <div className="p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-2.5 md:block">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white md:hidden">
              <NexoraLogo className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">{title}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

function AuthAlert({ message, variant }: { message: string; variant: 'error' | 'success' }) {
  return (
    <div
      className={`rounded-lg p-3 text-xs font-medium ${
        variant === 'error'
          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
      }`}
    >
      {message}
    </div>
  );
}
