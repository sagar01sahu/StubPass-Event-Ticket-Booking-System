import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { StubPassLogo } from '../components/StubPassLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { ApiClientError } from '../lib/api.ts';

type AuthMode = 'login' | 'register' | 'admin-setup';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export function AuthPage({ mode }: AuthPageProps) {
  const { user, token, isRestoring, needsAdminSetup, login, register, setupAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [activeMode, setActiveMode] = useState<AuthMode>(mode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sync mode when route changes between /login and /register
  const effectiveMode: AuthMode = activeMode === 'admin-setup' ? 'admin-setup' : mode;

  if (!isRestoring && user && token) {
    const redirectTo =
      (location.state as { from?: string } | null)?.from || '/events';
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (effectiveMode === 'register') {
        await register(name, email, password);
        navigate('/events', { replace: true });
      } else if (effectiveMode === 'admin-setup') {
        await setupAdmin(name, email, password);
        navigate('/admin/events', { replace: true });
      } else {
        await login(email, password);
        const redirectTo =
          (location.state as { from?: string } | null)?.from || '/events';
        navigate(redirectTo, { replace: true });
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to complete authentication. Please try again.');
      }
      setSubmitting(false);
    }
  };

  const title =
    effectiveMode === 'register'
      ? 'Create your account'
      : effectiveMode === 'admin-setup'
        ? 'Set up admin account'
        : 'Log in to StubPass';

  const submitLabel =
    effectiveMode === 'register'
      ? submitting
        ? 'Creating account...'
        : 'Register'
      : effectiveMode === 'admin-setup'
        ? submitting
          ? 'Creating admin...'
          : 'Create admin account'
        : submitting
          ? 'Logging in...'
          : 'Log in';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <section className="lg:w-[46%] bg-[#1E1242] text-white px-8 py-12 lg:px-16 lg:py-16 flex flex-col justify-center">
        <div className="max-w-md mx-auto lg:mx-0">
          <StubPassLogo size="lg" />
          <p className="mt-6 text-lg sm:text-xl text-[#DFDCEB] leading-relaxed font-normal">
            Your seat for concerts, conferences, sports and theatre.
          </p>
        </div>
      </section>

      {/* Right Form Panel */}
      <main className="flex-1 bg-[#F6F6FA] px-6 py-12 sm:px-12 flex items-center justify-center">
        <div className="w-full max-w-[400px]">
          <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#1E1242] tracking-tight">
            {title}
          </h1>

          {effectiveMode === 'admin-setup' && (
            <p className="mt-2 text-sm text-[#5D5A72] leading-relaxed">
              No admin account exists yet. Claim the initial administrator account below—this one-time setup locks immediately afterward.
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
            {(effectiveMode === 'register' || effectiveMode === 'admin-setup') && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-bold text-[#1E1242] mb-1.5">
                  Name
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={effectiveMode === 'admin-setup' ? 'Admin' : 'Asha Verma'}
                  className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#8E8BA3] focus:border-[#1E1242] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-bold text-[#1E1242] mb-1.5">
                Email
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  effectiveMode === 'admin-setup' ? 'admin@stubpass.local' : 'asha@example.com'
                }
                className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#8E8BA3] focus:border-[#1E1242] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-bold text-[#1E1242] mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={effectiveMode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#8E8BA3] focus:border-[#1E1242] focus:outline-none"
              />
              {effectiveMode !== 'login' && (
                <p className="mt-1 text-xs text-[#6E6B85]">Use at least 8 characters.</p>
              )}
            </div>

            {error && (
              <p role="alert" className="text-sm font-medium text-[#C62828]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg bg-[#FFB81C] hover:bg-[#ECA406] text-sm font-bold text-[#1E1242] transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1242]"
            >
              {submitLabel}
            </button>
          </form>

          <div className="mt-6 text-center space-y-2.5">
            {effectiveMode === 'register' && (
              <p className="text-sm text-[#5D5A72]">
                Already registered?{' '}
                <Link
                  to="/login"
                  onClick={() => {
                    setError(null);
                    setActiveMode('login');
                  }}
                  className="font-bold text-[#1E1242] hover:underline"
                >
                  Log in
                </Link>
              </p>
            )}

            {effectiveMode === 'login' && (
              <p className="text-sm text-[#5D5A72]">
                New to StubPass?{' '}
                <Link
                  to="/register"
                  onClick={() => {
                    setError(null);
                    setActiveMode('register');
                  }}
                  className="font-bold text-[#1E1242] hover:underline"
                >
                  Create your account
                </Link>
              </p>
            )}

            {effectiveMode === 'admin-setup' && (
              <p className="text-sm text-[#5D5A72]">
                Want a standard attendee account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setActiveMode(mode);
                  }}
                  className="font-bold text-[#1E1242] hover:underline"
                >
                  Back to {mode === 'register' ? 'register' : 'log in'}
                </button>
              </p>
            )}

            {needsAdminSetup && effectiveMode !== 'admin-setup' && (
              <p className="pt-2 border-t border-[#E4E4EE] text-xs text-[#6E6B85]">
                First time running StubPass?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setActiveMode('admin-setup');
                  }}
                  className="font-bold text-[#1E1242] hover:underline"
                >
                  Set up admin account
                </button>
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
