import { Info } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { NexoraLogo } from '../../components/brand/NexoraLogo';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';

export function LoginPage() {
  const { user, enterLocalMode } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) {
      enterLocalMode();
      navigate('/dashboard');
      return;
    }
    setSubmitting(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) throw err;
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLocalStart = () => {
    enterLocalMode();
    navigate('/dashboard');
  };

  return (
    <AuthCard title="Welcome back" subtitle="Sign in to your NEXORA workspace">
      {!isSupabaseConfigured && (
        <div className="mb-4 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>
              <strong>Localhost Mode Ready:</strong> Supabase is not configured in <code>.env</code> yet.
              You can use the full app right now with local browser storage (IndexedDB).
            </span>
          </div>
          <button
            type="button"
            onClick={handleLocalStart}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Continue in Local Mode (No Supabase Required)
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthAlert message={error} variant="error" />}
        <div>
          <label className="mb-1 block text-sm font-medium">Email</label>
          <input
            type="email"
            required={isSupabaseConfigured}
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
            required={isSupabaseConfigured}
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
          {submitting ? 'Signing in...' : isSupabaseConfigured ? 'Sign In' : 'Enter Local Workspace'}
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
  const { user, enterLocalMode } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!isSupabaseConfigured) {
      enterLocalMode();
      navigate('/dashboard');
      return;
    }
    if (username.trim().length < 2) {
      setError('Username must be at least 2 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { username: username.trim() },
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (err) throw err;
      setMessage('Account created! Check your email to verify your address, or sign in if email confirmation is disabled.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard title="Create your account" subtitle="Start organizing tasks, habits, and goals">
      {!isSupabaseConfigured && (
        <div className="mb-4 space-y-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200">
          <p>
            Supabase is not configured yet. Click below to use NEXORA immediately in Local Mode.
          </p>
          <button
            type="button"
            onClick={() => {
              enterLocalMode();
              navigate('/dashboard');
            }}
            className="w-full rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
          >
            Continue in Local Mode
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthAlert message={error} variant="error" />}
        {message && <AuthAlert message={message} variant="success" />}
        <div>
          <label className="mb-1 block text-sm font-medium">Username</label>
          <input
            type="text"
            required={isSupabaseConfigured}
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
            required={isSupabaseConfigured}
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
            required={isSupabaseConfigured}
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
          {submitting ? 'Creating account...' : isSupabaseConfigured ? 'Create Account' : 'Enter Local Mode'}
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
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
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
