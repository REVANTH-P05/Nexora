import {
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  ListChecks,
  Plus,
  Sparkles,
  Target,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { listGoals } from '../../services/goalService';
import { isHabitScheduledOnDate } from '../../services/habitLogic';
import { listHabitCompletions, listHabits, toggleHabitCompletion } from '../../services/habitService';
import { createTask, listTasks } from '../../services/taskService';
import type { Goal, Habit, HabitCompletion, Task } from '../../types/domain';
import { formatReadableDate, getTimeGreeting, toLocalDateString } from '../../utils/dates';

export function DashboardPage() {
  const { user, profile, settings, refreshPendingSync, refreshProfile } = useAuth();
  const today = toLocalDateString();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDueDate, setQuickDueDate] = useState(today);
  const [loading, setLoading] = useState(true);

  const sections = settings?.dashboard_sections ?? {
    todayOverview: true,
    quickAdd: true,
    upcomingDeadlines: true,
    dailyProgress: true,
    habitOverview: true,
    goalProgress: true,
  };

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [t, h, hc, g] = await Promise.all([
        listTasks(user.id),
        listHabits(user.id),
        listHabitCompletions(user.id),
        listGoals(user.id),
      ]);
      setTasks(t);
      setHabits(h);
      setCompletions(hc);
      setGoals(g);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleQuickAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !quickTitle.trim()) return;
    const res = await createTask(user.id, {
      title: quickTitle,
      due_date: quickDueDate || null,
    });
    setTasks((prev) => [res.task, ...prev]);
    setQuickTitle('');
    await refreshPendingSync();
  };

  const handleQuickHabitToggle = async (habitId: string) => {
    if (!user) return;
    await toggleHabitCompletion(user.id, habitId, today);
    const updated = await listHabitCompletions(user.id);
    setCompletions(updated);
    await refreshPendingSync();
    await refreshProfile();
  };

  const todayTasks = tasks.filter((t) => t.due_date === today);
  const completedTasks = tasks.filter((t) => t.status === 'Completed');
  const pendingTasks = tasks.filter((t) => t.status !== 'Completed');
  const upcomingDeadlines = pendingTasks
    .filter((t) => t.due_date !== null)
    .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''))
    .slice(0, 5);

  const scheduledHabitsToday = habits.filter((h) => isHabitScheduledOnDate(h, today));
  const completedTodaySet = new Set(
    completions.filter((c) => c.completion_date === today).map((c) => c.habit_id),
  );
  const habitsDoneToday = scheduledHabitsToday.filter((h) => completedTodaySet.has(h.id)).length;

  const dailyTotalItems = todayTasks.length + scheduledHabitsToday.length;
  const dailyDoneItems =
    todayTasks.filter((t) => t.status === 'Completed').length + habitsDoneToday;
  const dailyProgressPct =
    dailyTotalItems === 0 ? 0 : Math.round((dailyDoneItems / dailyTotalItems) * 100);

  const activeGoals = goals.filter((g) => g.status !== 'Completed').slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-indigo-800 p-6 text-white shadow-sm">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
              {formatReadableDate(today)}
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
              {getTimeGreeting()}, {profile?.username ?? 'there'}
            </h1>
            <p className="mt-1 text-sm text-indigo-100">
              Stay focused on today&apos;s priorities, habits, and long-term goals.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 backdrop-blur-sm">
            <Sparkles className="h-5 w-5 text-amber-300" />
            <div>
              <p className="text-[11px] uppercase tracking-wide text-indigo-100">Total XP</p>
              <p className="text-lg font-extrabold">{profile?.xp_total ?? 0}</p>
            </div>
          </div>
        </div>
      </div>

      {sections.todayOverview && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Today's Tasks"
            value={todayTasks.length}
            icon={<ListChecks className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
            accent="indigo"
          />
          <StatCard
            label="Completed Tasks"
            value={completedTasks.length}
            icon={<CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
            accent="emerald"
          />
          <StatCard
            label="Pending Tasks"
            value={pendingTasks.length}
            icon={<Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />}
            accent="amber"
          />
        </div>
      )}

      {sections.quickAdd && (
        <form
          onSubmit={handleQuickAdd}
          className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <input
            type="text"
            required
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Quick add a task..."
            className="min-w-[200px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="date"
            value={quickDueDate}
            onChange={(e) => setQuickDueDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Task
          </button>
        </form>
      )}

      {sections.dailyProgress && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="font-semibold">Daily Progress</h2>
            <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
              {dailyProgressPct}% ({dailyDoneItems}/{dailyTotalItems})
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${dailyProgressPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {sections.upcomingDeadlines && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold">
                <Calendar className="h-4 w-4 text-indigo-600" />
                Upcoming Deadlines
              </h2>
              <Link to="/tasks" className="text-xs font-semibold text-indigo-600 hover:underline">
                View all
              </Link>
            </div>
            {loading ? (
              <p className="text-sm text-slate-500">Loading...</p>
            ) : upcomingDeadlines.length === 0 ? (
              <p className="text-sm text-slate-500">No upcoming deadlines.</p>
            ) : (
              <ul className="space-y-2">
                {upcomingDeadlines.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm dark:bg-slate-800/60"
                  >
                    <span className="truncate font-medium">{t.title}</span>
                    <span
                      className={`shrink-0 text-xs font-semibold ${
                        (t.due_date ?? '') < today
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {formatReadableDate(t.due_date)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {sections.habitOverview && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold">
                <Flame className="h-4 w-4 text-amber-500" />
                Today&apos;s Habits ({habitsDoneToday}/{scheduledHabitsToday.length})
              </h2>
              <Link to="/habits" className="text-xs font-semibold text-indigo-600 hover:underline">
                Manage
              </Link>
            </div>
            {scheduledHabitsToday.length === 0 ? (
              <p className="text-sm text-slate-500">No habits scheduled for today.</p>
            ) : (
              <ul className="space-y-2">
                {scheduledHabitsToday.map((h) => {
                  const done = completedTodaySet.has(h.id);
                  return (
                    <li key={h.id}>
                      <button
                        type="button"
                        onClick={() => void handleQuickHabitToggle(h.id)}
                        className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-left text-sm transition hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800"
                      >
                        <span className={done ? 'text-slate-400 line-through' : 'font-medium'}>
                          {h.title}
                        </span>
                        <CheckCircle2
                          className={`h-4 w-4 ${done ? 'text-emerald-600' : 'text-slate-300'}`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>

      {sections.goalProgress && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold">
              <Target className="h-4 w-4 text-emerald-600" />
              Goal Progress
            </h2>
            <Link to="/goals" className="text-xs font-semibold text-indigo-600 hover:underline">
              All goals
            </Link>
          </div>
          {activeGoals.length === 0 ? (
            <p className="text-sm text-slate-500">No active goals yet.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {activeGoals.map((g) => (
                <div key={g.id} className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="truncate font-medium">{g.title}</span>
                    <span className="font-semibold">{g.progress_percent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${g.progress_percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  accent: 'indigo' | 'emerald' | 'amber';
}) {
  const colors = {
    indigo: 'text-indigo-600 dark:text-indigo-400',
    emerald: 'text-emerald-600 dark:text-emerald-400',
    amber: 'text-amber-600 dark:text-amber-400',
  };
  return (
    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className={`mt-1 text-3xl font-bold ${colors[accent]}`}>{value}</p>
      </div>
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-50 dark:bg-slate-800">
        {icon}
      </div>
    </div>
  );
}
