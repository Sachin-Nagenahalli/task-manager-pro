import { useCallback, useContext, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  ListTodo,
  Lock,
  Mail,
  Save,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Header } from '../components/layout/Header';
import { AuthContext, TasksContext } from '../context/contexts';
import { extractApiErrorMessage } from '../services/apiClient';
import { settingsService } from '../services/settingsService';
import type { ApiUser } from '../types/api';
import { formatDisplayDate } from '../utils/dateUtils';

interface ProfileFormErrors {
  name?: string;
  role?: string;
  bio?: string;
  form?: string;
}

interface PasswordFormErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
  form?: string;
}

export function ProfilePage() {
  const authContext = useContext(AuthContext);
  const tasksContext = useContext(TasksContext);
  const bioId = useId();

  const [profile, setProfile] = useState<ApiUser | null>(authContext?.user ?? null);
  const [name, setName] = useState(authContext?.user?.name ?? '');
  const [role, setRole] = useState(authContext?.user?.role ?? '');
  const [bio, setBio] = useState(authContext?.user?.bio ?? '');

  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileErrors, setProfileErrors] = useState<ProfileFormErrors>({});
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<PasswordFormErrors>({});
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    setIsLoadingProfile(true);
    setLoadError(null);
    try {
      const data = await settingsService.getProfile();
      setProfile(data);
      setName(data.name);
      setRole(data.role ?? '');
      setBio(data.bio ?? '');
      authContext?.updateUser?.(data);
    } catch (err) {
      setLoadError(extractApiErrorMessage(err, 'Failed to load profile.'));
    } finally {
      setIsLoadingProfile(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    settingsService
      .getProfile()
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setName(data.name);
        setRole(data.role ?? '');
        setBio(data.bio ?? '');
        setLoadError(null);
        authContext?.updateUser?.(data);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(extractApiErrorMessage(err, 'Failed to load profile.'));
      })
      .finally(() => {
        if (active) setIsLoadingProfile(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const priorityBreakdown = useMemo(() => {
    const taskList = tasksContext?.tasks ?? [];
    return {
      high: taskList.filter(
        (task) => task.priority === 'HIGH' || task.priority === 'URGENT',
      ).length,
      medium: taskList.filter((task) => task.priority === 'MEDIUM').length,
      low: taskList.filter((task) => task.priority === 'LOW').length,
    };
  }, [tasksContext?.tasks]);

  const displayUser = profile ?? authContext?.user;

  const initials = (displayUser?.name ?? 'User')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileSuccess(null);

    const trimmedName = name.trim();
    const trimmedRole = role.trim();
    const trimmedBio = bio.trim();

    const nextErrors: ProfileFormErrors = {};
    if (!trimmedName) {
      nextErrors.name = 'Display name is required.';
    } else if (trimmedName.length < 2 || trimmedName.length > 120) {
      nextErrors.name = 'Display name must be between 2 and 120 characters.';
    }
    if (trimmedRole.length > 100) {
      nextErrors.role = 'Role must be at most 100 characters.';
    }
    if (trimmedBio.length > 500) {
      nextErrors.bio = 'Bio must be at most 500 characters.';
    }

    if (nextErrors.name || nextErrors.role || nextErrors.bio) {
      setProfileErrors(nextErrors);
      return;
    }

    setProfileErrors({});
    setIsSavingProfile(true);
    try {
      const updated = await settingsService.updateProfile({
        name: trimmedName,
        role: trimmedRole || undefined,
        bio: trimmedBio,
      });
      setProfile(updated);
      setName(updated.name);
      setRole(updated.role ?? '');
      setBio(updated.bio ?? '');
      authContext?.updateUser?.(updated);
      setProfileSuccess('Profile updated successfully.');
    } catch (err) {
      setProfileErrors({
        form: extractApiErrorMessage(err, 'Failed to update profile.'),
      });
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordSuccess(null);

    const nextErrors: PasswordFormErrors = {};
    if (!currentPassword) {
      nextErrors.currentPassword = 'Current password is required.';
    }
    if (!newPassword) {
      nextErrors.newPassword = 'New password is required.';
    } else if (newPassword.length < 6 || newPassword.length > 100) {
      nextErrors.newPassword = 'New password must be between 6 and 100 characters.';
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your new password.';
    } else if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (
      nextErrors.currentPassword ||
      nextErrors.newPassword ||
      nextErrors.confirmPassword
    ) {
      setPasswordErrors(nextErrors);
      return;
    }

    setPasswordErrors({});
    setIsChangingPassword(true);
    try {
      const response = await settingsService.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(response.message || 'Password updated successfully.');
    } catch (err) {
      setPasswordErrors({
        form: extractApiErrorMessage(err, 'Failed to update password.'),
      });
    } finally {
      setIsChangingPassword(false);
    }
  }

  const stats = tasksContext?.stats ?? {
    total: 0,
    completed: 0,
    pending: 0,
    overdue: 0,
    completionRate: 0,
  };

  return (
    <div className="space-y-6">
      <Header
        title="Profile"
        subtitle="Manage your personal account details, security password, and productivity overview."
      />

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => void fetchProfile()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile Summary Card */}
        <section
          aria-labelledby="profile-identity-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5"
        >
          {isLoadingProfile && !displayUser ? (
            <div aria-busy="true" className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-4 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>
              <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white shadow-sm">
                  {initials || 'U'}
                </div>
                <div className="min-w-0">
                  <h2
                    id="profile-identity-heading"
                    className="truncate text-lg font-bold text-slate-900 dark:text-white"
                  >
                    {displayUser?.name ?? 'User'}
                  </h2>
                  <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                    {displayUser?.role || 'Member'}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {displayUser?.bio || 'No bio added yet.'}
              </p>

              <dl className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>Email</span>
                  </dt>
                  <dd className="truncate font-medium text-slate-900 dark:text-slate-100">
                    {displayUser?.email ?? '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <Briefcase className="h-4 w-4" aria-hidden="true" />
                    <span>Role</span>
                  </dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {displayUser?.role || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                    <span>Member since</span>
                  </dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {displayUser?.createdAt ? formatDisplayDate(displayUser.createdAt) : '—'}
                  </dd>
                </div>
              </dl>
            </>
          )}
        </section>

        {/* Edit Profile Form */}
        <section
          aria-labelledby="edit-profile-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7"
        >
          <h2
            id="edit-profile-heading"
            className="text-base font-semibold text-slate-900 dark:text-white"
          >
            Profile Information
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Update your public display name, role, and short biography.
          </p>

          {profileErrors.form && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{profileErrors.form}</span>
            </div>
          )}

          {profileSuccess && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              {profileSuccess}
            </div>
          )}

          <form onSubmit={(e) => void handleProfileSubmit(e)} noValidate className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                name="name"
                required
                disabled={isLoadingProfile || isSavingProfile}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (profileErrors.name || profileErrors.form) {
                    setProfileErrors((prev) => ({ ...prev, name: undefined, form: undefined }));
                  }
                }}
                error={profileErrors.name}
              />

              <Input
                label="Role / Job title"
                name="role"
                placeholder="e.g. Product Designer"
                disabled={isLoadingProfile || isSavingProfile}
                value={role}
                onChange={(event) => {
                  setRole(event.target.value);
                  if (profileErrors.role || profileErrors.form) {
                    setProfileErrors((prev) => ({ ...prev, role: undefined, form: undefined }));
                  }
                }}
                error={profileErrors.role}
              />
            </div>

            <Input
              label="Email address"
              name="email"
              type="email"
              value={displayUser?.email ?? ''}
              disabled
              hint="Account email is managed by your authentication settings."
            />

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={bioId}
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Bio
              </label>
              <textarea
                id={bioId}
                name="bio"
                rows={3}
                maxLength={500}
                disabled={isLoadingProfile || isSavingProfile}
                placeholder="Share a short note about your focus areas..."
                value={bio}
                onChange={(event) => {
                  setBio(event.target.value);
                  if (profileErrors.bio) {
                    setProfileErrors((prev) => ({ ...prev, bio: undefined }));
                  }
                }}
                className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {profileErrors.bio && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {profileErrors.bio}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Button type="submit" disabled={isLoadingProfile || isSavingProfile}>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{isSavingProfile ? 'Saving...' : 'Save profile'}</span>
              </Button>
            </div>
          </form>
        </section>
      </div>

      {/* Password Change Section */}
      <section
        aria-labelledby="change-password-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="change-password-heading"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Change Password
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Use a strong password with at least 6 characters to keep your account secure.
            </p>
          </div>
        </div>

        {passwordErrors.form && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{passwordErrors.form}</span>
          </div>
        )}

        {passwordSuccess && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            {passwordSuccess}
          </div>
        )}

        <form onSubmit={(e) => void handlePasswordSubmit(e)} noValidate className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Input
              label="Current password"
              name="currentPassword"
              type={showCurrentPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Enter current password"
              disabled={isChangingPassword}
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                if (passwordErrors.currentPassword || passwordErrors.form) {
                  setPasswordErrors((prev) => ({
                    ...prev,
                    currentPassword: undefined,
                    form: undefined,
                  }));
                }
              }}
              error={passwordErrors.currentPassword}
              leftIcon={<Lock className="h-4 w-4" />}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                  aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            <Input
              label="New password"
              name="newPassword"
              type={showNewPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              placeholder="Minimum 6 characters"
              disabled={isChangingPassword}
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                if (passwordErrors.newPassword || passwordErrors.form) {
                  setPasswordErrors((prev) => ({
                    ...prev,
                    newPassword: undefined,
                    form: undefined,
                  }));
                }
              }}
              error={passwordErrors.newPassword}
              leftIcon={<Lock className="h-4 w-4" />}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            <Input
              label="Confirm new password"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              placeholder="Repeat new password"
              disabled={isChangingPassword}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (passwordErrors.confirmPassword || passwordErrors.form) {
                  setPasswordErrors((prev) => ({
                    ...prev,
                    confirmPassword: undefined,
                    form: undefined,
                  }));
                }
              }}
              error={passwordErrors.confirmPassword}
              leftIcon={<Lock className="h-4 w-4" />}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isChangingPassword}>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{isChangingPassword ? 'Updating password...' : 'Update password'}</span>
            </Button>
          </div>
        </form>
      </section>

      {/* Task Statistics Section */}
      {tasksContext && (
        <section
          aria-labelledby="profile-stats-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="profile-stats-heading"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Task Statistics
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Snapshot of your personal workload across all tasks
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {stats.completionRate}% completion rate
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <ListTodo className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span>Total</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                {stats.total}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>Completed</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                {stats.completed}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>Pending</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                {stats.pending}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>Overdue</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                {stats.overdue}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <span>
              High/Urgent priority: <strong className="tabular-nums">{priorityBreakdown.high}</strong>
            </span>
            <span aria-hidden="true">•</span>
            <span>
              Medium priority: <strong className="tabular-nums">{priorityBreakdown.medium}</strong>
            </span>
            <span aria-hidden="true">•</span>
            <span>
              Low priority: <strong className="tabular-nums">{priorityBreakdown.low}</strong>
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
