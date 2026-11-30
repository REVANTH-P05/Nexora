import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../app/providers/AuthProvider';
import {
  computeHabitBreakdown,
  computePeriodReport,
  computeTaskStatusDistribution,
  computeWeeklyTrend,
} from '../../services/analyticsLogic';
import { listGoals } from '../../services/goalService';
import { listHabitCompletions, listHabits } from '../../services/habitService';
import { listTasks } from '../../services/taskService';
import type { Goal, Habit, HabitCompletion, Task } from '../../types/domain';
import { toLocalDateString } from '../../utils/dates';

type PeriodTab = 'daily' | 'weekly' | 'monthly' | 'yearly';

const STATUS_COLORS = ['#94a3b8', '#f59e0b', '#10b981'];

export function AnalyticsPage() {
  const { user } = useAuth();
  const today = toLocalDateString();

  const [period, setPeriod] = useState<PeriodTab>('weekly');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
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
    void loadData();
  }, [loadData]);

  const report = useMemo(
    () => computePeriodReport(period, tasks, habits, completions, goals, today),
    [period, tasks, habits, completions, goals, today],
  );
  const statusData = useMemo(() => computeTaskStatusDistribution(tasks), [tasks]);
  const weeklyTrend = useMemo(() => computeWeeklyTrend(tasks, completions, today), [tasks, completions, today]);
  const habitBreakdown = useMemo(
    () => computeHabitBreakdown(habits, completions, today),
    [habits, completions, today],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Productivity Analytics &amp; Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Daily, weekly, monthly, and yearly summaries derived from your records.
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {(['daily', 'weekly', 'monthly', 'yearly'] as PeriodTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setPeriod(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                period === tab
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Period Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label={`${report.label} — Task Rate`}
          value={`${report.taskCompletionRate}%`}
          sub={`${report.tasksCompleted} of ${report.tasksTotal} tasks`}
        />
        <MetricCard
          label="Habit Consistency"
          value={`${report.habitConsistencyRate}%`}
          sub={`${report.habitCompletions} of ${report.habitScheduled} scheduled`}
        />
        <MetricCard
          label="Goals Completed"
          value={`${report.goalsCompleted}`}
          sub="Completed in selected period"
        />
        <MetricCard
          label="Total Tracked Tasks"
          value={`${tasks.length}`}
          sub={`${tasks.filter((t) => t.status === 'Completed').length} completed overall`}
        />
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading charts...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Weekly Activity Trend */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 font-semibold">This Week&apos;s Completions</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyTrend}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="date" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="tasksCompleted" name="Tasks" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="habitsCompleted" name="Habits" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Task Status Analytics */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 font-semibold">Task Status Analytics</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                  >
                    {statusData.map((entry, idx) => (
                      <Cell key={entry.status} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Habit Consistency Report */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            <h2 className="mb-4 font-semibold">30-Day Habit Consistency Report (%)</h2>
            {habitBreakdown.length === 0 ? (
              <p className="text-sm text-slate-500">Add habits to view consistency analytics.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={habitBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="rate" name="Consistency %" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{sub}</p>
    </div>
  );
}
