import { AlertCircle, CheckCircle2, Clock, Compass } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { generatePlanningInsights } from '../../services/planningLogic';
import { listTasks, updateTask } from '../../services/taskService';
import type { Task } from '../../types/domain';
import { formatReadableDate, toLocalDateString } from '../../utils/dates';

export function PlanningPage() {
  const { user, refreshPendingSync, refreshProfile } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const today = toLocalDateString();

  const loadTasks = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setTasks(await listTasks(user.id));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const insights = useMemo(() => generatePlanningInsights(tasks, today), [tasks, today]);

  const handleMarkComplete = async (task: Task) => {
    if (!user) return;
    const res = await updateTask(user.id, task.id, task, { status: 'Completed' });
    setTasks((prev) => prev.map((t) => (t.id === res.task.id ? res.task : t)));
    await refreshPendingSync();
    await refreshProfile();
  };

  const workloadColors = {
    light: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
    balanced: 'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200',
    heavy: 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Smart Planning Assistant</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Deterministic daily planning, deadline monitoring, and workload analysis.
        </p>
      </div>

      {/* Workload Analysis */}
      <div className={`rounded-2xl border p-5 ${workloadColors[insights.workload.level]}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold capitalize">
            <Compass className="h-5 w-5" />
            Workload: {insights.workload.level}
          </h2>
          <div className="flex gap-4 text-xs font-semibold">
            <span>Overdue: {insights.workload.overdueCount}</span>
            <span>Due Today: {insights.workload.todayCount}</span>
            <span>In Progress: {insights.workload.inProgressCount}</span>
          </div>
        </div>
        <p className="mt-2 text-sm">{insights.workload.advice}</p>
      </div>

      {/* Deadline Monitor */}
      <div className="grid gap-4 md:grid-cols-3">
        <MonitorCard
          title="Overdue"
          count={insights.overdueTasks.length}
          tone="rose"
          items={insights.overdueTasks.slice(0, 4)}
        />
        <MonitorCard
          title="Due Today"
          count={insights.dueTodayTasks.length}
          tone="amber"
          items={insights.dueTodayTasks.slice(0, 4)}
        />
        <MonitorCard
          title="Due Next 3 Days"
          count={insights.dueSoonTasks.length}
          tone="indigo"
          items={insights.dueSoonTasks.slice(0, 4)}
        />
      </div>

      {/* Recommended Daily Plan */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-lg font-semibold">Recommended Daily Focus</h2>
        {loading ? (
          <p className="text-sm text-slate-500">Analyzing tasks...</p>
        ) : insights.recommendations.length === 0 ? (
          <p className="text-sm text-slate-500">
            All caught up! Add tasks with due dates to receive daily recommendations.
          </p>
        ) : (
          <div className="space-y-2.5">
            {insights.recommendations.map(({ task, reason, urgency }) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {urgency === 'overdue' ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-indigo-500" />
                    )}
                    <p className="truncate font-medium">{task.title}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{reason}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleMarkComplete(task)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Done
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function MonitorCard({
  title,
  count,
  tone,
  items,
}: {
  title: string;
  count: number;
  tone: 'rose' | 'amber' | 'indigo';
  items: Task[];
}) {
  const badge = {
    rose: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
    amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badge[tone]}`}>{count}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-slate-500">None</p>
      ) : (
        <ul className="space-y-1.5 text-xs">
          {items.map((t) => (
            <li key={t.id} className="flex justify-between gap-2">
              <span className="truncate">{t.title}</span>
              <span className="shrink-0 text-slate-400">{formatReadableDate(t.due_date)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
