import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckSquare, Eye, EyeOff, Info, Lock, Mail, Sparkles } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../common/Button';
import { Input } from '../common/Input';

interface LoginErrors {
  email?: string;
  password?: string;
  form?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DEMO_CREDENTIALS = {
  email: 'demo@taskflow.app',
  password: 'Password1!',
} as const;

export function Login() {
  const { login, loginDemo, error: authError, clearError } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submittingMode, setSubmittingMode] = useState<'login' | 'demo' | null>(null);

  const isBusy = submittingMode !== null;
  const displayedFormError = errors.form ?? authError ?? undefined;

  function validateField(field: 'email' | 'password', value: string): string | undefined {
    if (field === 'email') {
      const trimmed = value.trim();
      if (!trimmed) return 'Email address is required.';
      if (!EMAIL_REGEX.test(trimmed)) return 'Enter an email address like name@company.com.';
    }
    if (field === 'password') {
      if (!value) return 'Password is required.';
      if (value.length < 6) return 'Password must be at least 6 characters.';
    }
    return undefined;
  }

  function handleBlur(field: 'email' | 'password') {
    const value = field === 'email' ? email : password;
    const fieldError = validateField(field, value);
    setErrors((prev) => ({ ...prev, [field]: fieldError }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearError();

    const emailError = validateField('email', email);
    const passwordError = validateField('password', password);

    if (emailError || passwordError) {
      setErrors({ email: emailError, password: passwordError });
      return;
    }

    setSubmittingMode('login');
    try {
      const result = await login({ email, password });
      if (!result.ok) {
        setErrors({ form: result.error });
        return;
      }
      navigate('/', { replace: true });
    } finally {
      setSubmittingMode(null);
    }
  }

  async function handleDemoLogin() {
    clearError();
    setErrors({});
    setSubmittingMode('demo');
    try {
      const result = await loginDemo();
      if (!result.ok) {
        setErrors({ form: result.error });
        return;
      }
      navigate('/', { replace: true });
    } finally {
      setSubmittingMode(null);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20">
            <CheckSquare className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sign in to TaskFlow
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Manage tasks, track priorities, and stay on top of your week
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div
            role="note"
            className="mb-6 flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-3 text-xs text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>
              <strong>Workspace authentication:</strong> Protected by backend JWT access
              and refresh tokens. Sign in with your credentials or explore using the seeded
              demo account.
            </span>
          </div>

          {displayedFormError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {displayedFormError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
            <Input
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              disabled={isBusy}
              placeholder="you@company.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (authError) clearError();
                if (errors.email || errors.form) {
                  setErrors((prev) => ({ ...prev, email: undefined, form: undefined }));
                }
              }}
              onBlur={() => handleBlur('email')}
              error={errors.email}
              leftIcon={<Mail className="h-4 w-4" />}
            />

            <div className="flex flex-col gap-2">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                required
                disabled={isBusy}
                placeholder="Enter your password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (authError) clearError();
                  if (errors.password || errors.form) {
                    setErrors((prev) => ({ ...prev, password: undefined, form: undefined }));
                  }
                }}
                onBlur={() => handleBlur('password')}
                error={errors.password}
                leftIcon={<Lock className="h-4 w-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <Button type="submit" size="lg" fullWidth disabled={isBusy}>
              {submittingMode === 'login' ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2.5 text-slate-400 dark:bg-slate-900">
                Or explore immediately
              </span>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            fullWidth
            disabled={isBusy}
            onClick={handleDemoLogin}
          >
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>
              {submittingMode === 'demo'
                ? 'Signing in with Demo...'
                : 'Continue with Demo Account'}
            </span>
          </Button>

          <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
            Demo credentials: <code className="font-mono">{DEMO_CREDENTIALS.email}</code> /{' '}
            <code className="font-mono">{DEMO_CREDENTIALS.password}</code>
          </p>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            New to TaskFlow?{' '}
            <Link
              to="/register"
              className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
