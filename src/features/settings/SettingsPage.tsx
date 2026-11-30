import { AlertTriangle, Download, Palette, Shield, Trash2, Upload } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { supabase } from '../../lib/supabase/client';
import {
  deleteUserAccount,
  exportAllUserData,
  importUserDataBackup,
  updateUserSettings,
} from '../../services/profileSettingsService';
import type {
  ColorTheme,
  DashboardSectionPreferences,
  FontSize,
  ThemeMode,
} from '../../types/domain';

const COLOR_THEMES: Array<{ id: ColorTheme; label: string; swatch: string }> = [
  { id: 'indigo', label: 'Indigo (Default)', swatch: '#4f46e5' },
  { id: 'emerald', label: 'Emerald Green', swatch: '#059669' },
  { id: 'rose', label: 'Rose Red', swatch: '#e11d48' },
  { id: 'amber', label: 'Amber Gold', swatch: '#d97706' },
  { id: 'sky', label: 'Sky Blue', swatch: '#0284c7' },
];

const DASHBOARD_SECTION_LABELS: Array<{ key: keyof DashboardSectionPreferences; label: string }> = [
  { key: 'todayOverview', label: "Today's Overview" },
  { key: 'quickAdd', label: 'Quick Task Creation' },
  { key: 'upcomingDeadlines', label: 'Upcoming Deadlines' },
  { key: 'dailyProgress', label: 'Daily Progress Bar' },
  { key: 'habitOverview', label: 'Habit Overview' },
  { key: 'goalProgress', label: 'Goal Progress' },
];

export function SettingsPage() {
  const { user, profile, settings, refreshSettings, isOnline, signOut } = useAuth();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');

  if (!user) return null;

  const currentSettings = settings ?? {
    user_id: user.id,
    theme_mode: 'system' as ThemeMode,
    color_theme: 'indigo' as ColorTheme,
    font_size: 'md' as FontSize,
    reading_comfortable: false,
    dashboard_sections: {
      todayOverview: true,
      quickAdd: true,
      upcomingDeadlines: true,
      dailyProgress: true,
      habitOverview: true,
      goalProgress: true,
    },
    updated_at: '',
  };

  const activeTheme =
    COLOR_THEMES.find((t) => t.id === currentSettings.color_theme) ?? COLOR_THEMES[0];

  const handleSettingUpdate = async (patch: Record<string, unknown>) => {
    if (!isOnline) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await updateUserSettings(user.id, patch);
      await refreshSettings();
      setStatusMsg('Settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update settings');
    }
  };

  const handleToggleSection = (key: keyof DashboardSectionPreferences) => {
    const updated = {
      ...currentSettings.dashboard_sections,
      [key]: !currentSettings.dashboard_sections[key],
    };
    void handleSettingUpdate({ dashboard_sections: updated });
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setStatusMsg('Password updated successfully.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update password');
    }
  };

  const handleExportJson = async () => {
    try {
      const payload = await exportAllUserData(user.id);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smartlife-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleExportTasksCsv = async () => {
    try {
      const payload = await exportAllUserData(user.id);
      const header = 'id,title,status,due_date,notes,created_at\n';
      const rows = (payload.tasks as Array<Record<string, unknown>>)
        .map((t) =>
          [t.id, t.title, t.status, t.due_date ?? '', t.notes ?? '', t.created_at]
            .map((v) => `"${String(v).replace(/"/g, '""')}"`)
            .join(','),
        )
        .join('\n');
      const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smartlife-tasks-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'CSV export failed');
    }
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      if (!window.confirm('Restore tasks, habits, and goals from this backup file? Existing IDs will be skipped.')) {
        return;
      }
      const res = await importUserDataBackup(user.id, text);
      setStatusMsg(
        `Restored ${res.tasksRestored} tasks, ${res.habitsRestored} habits, ${res.goalsRestored} goals.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Import failed');
    } finally {
      e.target.value = '';
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'DELETE') return;
    setErrorMsg(null);
    try {
      await deleteUserAccount(user.id, profile?.avatar_path ?? null);
      await signOut();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete account');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Customize appearance, dashboard sections, security, and personal data.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}

      {/* Appearance with clean Option Dropdowns */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Palette className="h-4 w-4 text-indigo-600" />
          Appearance &amp; Reading Preferences
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="theme-mode-select" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Theme Mode
            </label>
            <select
              id="theme-mode-select"
              disabled={!isOnline}
              value={currentSettings.theme_mode}
              onChange={(e) => void handleSettingUpdate({ theme_mode: e.target.value as ThemeMode })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="system">System Default</option>
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>

          <div>
            <label htmlFor="color-theme-select" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Color Theme
            </label>
            <div className="flex items-center gap-2">
              <span
                className="h-4 w-4 shrink-0 rounded-full ring-2 ring-slate-200 dark:ring-slate-700"
                style={{ backgroundColor: activeTheme.swatch }}
              />
              <select
                id="color-theme-select"
                disabled={!isOnline}
                value={currentSettings.color_theme}
                onChange={(e) =>
                  void handleSettingUpdate({ color_theme: e.target.value as ColorTheme })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-800"
              >
                {COLOR_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="font-size-select" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Font Size
            </label>
            <select
              id="font-size-select"
              disabled={!isOnline}
              value={currentSettings.font_size}
              onChange={(e) => void handleSettingUpdate({ font_size: e.target.value as FontSize })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="sm">Small (14px)</option>
              <option value="md">Medium (16px)</option>
              <option value="lg">Large (18px)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Dashboard Personalization */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold">Dashboard Sections</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {DASHBOARD_SECTION_LABELS.map(({ key, label }) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm font-medium dark:bg-slate-800/60"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                disabled={!isOnline}
                checked={currentSettings.dashboard_sections[key]}
                onChange={() => handleToggleSection(key)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Account Security */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Shield className="h-4 w-4 text-indigo-600" />
          Account Security
        </h2>
        <form onSubmit={handlePasswordChange} className="flex flex-wrap gap-2">
          <input
            type="password"
            minLength={6}
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 chars)"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            disabled={!isOnline}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Update Password
          </button>
        </form>
      </section>

      {/* Data Export & Recovery */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold">Data Export &amp; Recovery</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Exports include only your authenticated account data. Dates are local YYYY-MM-DD; timestamps are ISO-8601 UTC.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!isOnline}
            onClick={() => void handleExportJson()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export Full JSON
          </button>
          <button
            type="button"
            disabled={!isOnline}
            onClick={() => void handleExportTasksCsv()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export Tasks CSV
          </button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <Upload className="h-4 w-4" />
            Restore JSON Backup
            <input
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              disabled={!isOnline}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* Account Deletion */}
      <section className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/50 p-6 dark:border-rose-900 dark:bg-rose-950/20">
        <h2 className="flex items-center gap-2 text-base font-semibold text-rose-700 dark:text-rose-400">
          <AlertTriangle className="h-4 w-4" />
          Delete Account
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          This permanently deletes your account, tasks, habits, goals, XP, badges, and stored avatar. Type{' '}
          <strong>DELETE</strong> to confirm.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="Type DELETE"
            className="rounded-xl border border-rose-300 bg-white px-3 py-2 text-sm dark:border-rose-800 dark:bg-slate-900"
          />
          <button
            type="button"
            disabled={!isOnline || deleteConfirm !== 'DELETE'}
            onClick={() => void handleDeleteAccount()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            Permanently Delete Account
          </button>
        </div>
      </section>
    </div>
  );
}
