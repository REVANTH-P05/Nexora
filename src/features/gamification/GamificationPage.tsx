import { Award, History, Sparkles, Trophy } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { BADGE_CATALOG, XP_RULES } from '../../services/gamificationLogic';
import { fetchActivityLogs, fetchUnlockedBadges } from '../../services/profileSettingsService';
import type { ActivityLog, UserBadge } from '../../types/domain';

export function GamificationPage() {
  const { user, profile, isOnline } = useAuth();
  const [badges, setBadges] = useState<UserBadge[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user || !isOnline) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [b, l] = await Promise.all([
        fetchUnlockedBadges(user.id),
        fetchActivityLogs(user.id, 25),
      ]);
      setBadges(b);
      setLogs(l);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Achievements &amp; Journey</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Celebrate your unlocked badges, XP points, and personal productivity journey.
        </p>
      </div>

      {/* XP Summary */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-indigo-700 p-6 text-white dark:border-indigo-900">
          <p className="flex items-center gap-2 text-sm font-medium text-indigo-100">
            <Sparkles className="h-4 w-4" />
            Total Experience Points
          </p>
          <p className="mt-2 text-4xl font-extrabold">{profile?.xp_total ?? 0} XP</p>
          <p className="mt-2 text-xs text-indigo-100">
            +{XP_RULES.task_completed} XP per task · +{XP_RULES.habit_completed} XP per habit · +
            {XP_RULES.goal_completed} XP per goal
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <p className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
            <Trophy className="h-4 w-4 text-amber-500" />
            Unlocked Badges
          </p>
          <p className="mt-2 text-4xl font-extrabold">{badges.length}</p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Badges are awarded automatically as you complete tasks, habits, and goals.
          </p>
        </div>
      </div>

      {/* Achievement Gallery (Unlocked Only per Spec 4.6) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Award className="h-5 w-5 text-amber-500" />
          Achievement Gallery
        </h2>
        {loading ? (
          <p className="text-sm text-slate-500">Loading achievements...</p>
        ) : badges.length === 0 ? (
          <p className="text-sm text-slate-500">
            Complete your first task, habit, or goal to unlock your first badge!
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {badges.map((b) => {
              const def = BADGE_CATALOG[b.badge_key] ?? {
                key: b.badge_key,
                title: b.badge_key,
                description: 'Achievement unlocked',
                icon: 'Award',
              };
              return (
                <div
                  key={b.id}
                  className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{def.title}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{def.description}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Unlocked {new Date(b.unlocked_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Personal Productivity Journey */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <History className="h-5 w-5 text-indigo-600" />
          Personal Productivity Journey
        </h2>
        {logs.length === 0 ? (
          <p className="text-sm text-slate-500">No recorded journey milestones yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {logs.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60"
              >
                <span className="capitalize">
                  {log.action.replace(/_/g, ' ')}
                  {typeof log.metadata?.xp === 'number' ? ` (+${log.metadata.xp} XP)` : ''}
                </span>
                <span className="text-xs text-slate-400">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
