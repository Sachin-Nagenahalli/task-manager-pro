import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CheckSquare, KeyRound, Mail } from 'lucide-react';
import { extractApiErrorMessage } from '../../services/apiClient';
import { authService } from '../../services/authService';
import { Button } from '../common/Button';
import { Input } from '../common/Input';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [resetTokenPreview, setResetTokenPreview] = useState<string | null>(null);

  function validateEmail(value: string): string | undefined {
    const trimmed = value.trim();
    if (!trimmed) return 'Email address is required.';
    if (!EMAIL_REGEX.test(trimmed)) return 'Enter an email address like name@company.com.';
    return undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextEmailError = validateEmail(email);
    if (nextEmailError) {
      setEmailError(nextEmailError);
      return;
    }

    setEmailError(undefined);
    setFormError(undefined);
    setIsSubmitting(true);

    try {
      const response = await authService.forgotPassword(email.trim());
      setSuccessMessage(
        response.message ||
          'If an account matches that email, a reset token has been generated.',
      );
      setResetTokenPreview(response.resetTokenPreview ?? null);
    } catch (err) {
      setFormError(
        extractApiErrorMessage(err, 'Unable to request password reset. Please try again.'),
      );
    } finally {
      setIsSubmitting(false);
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
            Forgot your password?
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Enter your email address and we will generate a password reset token
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {formError}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-5 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{successMessage}</span>
              </div>

              {resetTokenPreview && (
                <div className="rounded-lg border border-indigo-200 bg-white/90 p-3 text-xs text-slate-700 dark:border-indigo-900/60 dark:bg-slate-900/80 dark:text-slate-200">
                  <p className="font-semibold text-indigo-700 dark:text-indigo-300">
                    Local / Dev Reset Token Preview
                  </p>
                  <p className="mt-1 break-all font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {resetTokenPreview}
                  </p>
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(resetTokenPreview)}`}
                    className="mt-2.5 inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Continue to Reset Password</span>
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-5">
            <Input
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              placeholder="you@company.com"
              disabled={isSubmitting}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError || formError) {
                  setEmailError(undefined);
                  setFormError(undefined);
                }
              }}
              onBlur={() => setEmailError(validateEmail(email))}
              error={emailError}
              leftIcon={<Mail className="h-4 w-4" />}
            />

            <Button type="submit" size="lg" fullWidth disabled={isSubmitting}>
              {isSubmitting ? 'Sending reset link...' : 'Send reset token'}
            </Button>
          </form>

          <div className="mt-6 flex flex-col items-center gap-2 text-center text-sm text-slate-600 dark:text-slate-400">
            <Link
              to="/reset-password"
              className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Already have a reset token?
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to sign in</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
