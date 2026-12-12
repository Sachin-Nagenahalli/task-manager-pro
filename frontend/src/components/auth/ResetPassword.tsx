import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
} from 'lucide-react';
import { extractApiErrorMessage } from '../../services/apiClient';
import { authService } from '../../services/authService';
import { Button } from '../common/Button';
import { Input } from '../common/Input';

interface ResetErrors {
  token?: string;
  newPassword?: string;
  confirmPassword?: string;
  form?: string;
}

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') ?? '';

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<ResetErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function validateField(
    field: 'token' | 'newPassword' | 'confirmPassword',
    value: string,
  ): string | undefined {
    if (field === 'token') {
      if (!value.trim()) return 'Reset token is required.';
    }
    if (field === 'newPassword') {
      if (!value) return 'New password is required.';
      if (value.length < 6) return 'Password must be at least 6 characters.';
    }
    if (field === 'confirmPassword') {
      if (!value) return 'Please confirm your password.';
      if (value !== newPassword) return 'Passwords do not match.';
    }
    return undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: ResetErrors = {
      token: validateField('token', token),
      newPassword: validateField('newPassword', newPassword),
      confirmPassword: validateField('confirmPassword', confirmPassword),
    };

    if (nextErrors.token || nextErrors.newPassword || nextErrors.confirmPassword) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const response = await authService.resetPassword(token.trim(), newPassword);
      setSuccessMessage(
        response.message || 'Password has been reset successfully. You may now sign in.',
      );
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrors({
        form: extractApiErrorMessage(err, 'Failed to reset password. Check your reset token.'),
      });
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
            Set a new password
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Paste your reset token and choose a new password for your account
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          {errors.form && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {errors.form}
            </div>
          )}

          {successMessage ? (
            <div className="space-y-5">
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{successMessage}</span>
              </div>
              <Link
                to="/login"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
              >
                Sign in with new password
              </Link>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-4">
              <Input
                label="Reset token"
                name="token"
                required
                placeholder="Paste your password reset token"
                disabled={isSubmitting}
                value={token}
                onChange={(event) => {
                  setToken(event.target.value);
                  if (errors.token || errors.form) {
                    setErrors((prev) => ({ ...prev, token: undefined, form: undefined }));
                  }
                }}
                onBlur={() =>
                  setErrors((prev) => ({ ...prev, token: validateField('token', token) }))
                }
                error={errors.token}
                leftIcon={<KeyRound className="h-4 w-4" />}
              />

              <Input
                label="New password"
                hint="Minimum 6 characters"
                type={showNewPassword ? 'text' : 'password'}
                name="newPassword"
                autoComplete="new-password"
                required
                placeholder="Create a new password"
                disabled={isSubmitting}
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  if (errors.newPassword || errors.form) {
                    setErrors((prev) => ({ ...prev, newPassword: undefined, form: undefined }));
                  }
                }}
                onBlur={() =>
                  setErrors((prev) => ({
                    ...prev,
                    newPassword: validateField('newPassword', newPassword),
                  }))
                }
                error={errors.newPassword}
                leftIcon={<Lock className="h-4 w-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-pressed={showNewPassword}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />

              <Input
                label="Confirm new password"
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                required
                placeholder="Repeat new password"
                disabled={isSubmitting}
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  if (errors.confirmPassword || errors.form) {
                    setErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
                      form: undefined,
                    }));
                  }
                }}
                onBlur={() =>
                  setErrors((prev) => ({
                    ...prev,
                    confirmPassword: validateField('confirmPassword', confirmPassword),
                  }))
                }
                error={errors.confirmPassword}
                leftIcon={<Lock className="h-4 w-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-pressed={showConfirmPassword}
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                }
              />

              <div className="pt-2">
                <Button type="submit" size="lg" fullWidth disabled={isSubmitting}>
                  {isSubmitting ? 'Resetting password...' : 'Reset password'}
                </Button>
              </div>
            </form>
          )}

          <div className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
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
