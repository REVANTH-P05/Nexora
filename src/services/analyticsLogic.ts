import type { Goal, Habit, HabitCompletion, Task } from '../types/domain';
import { addDays, getMonthPrefix, getWeekStart, getYearPrefix, toLocalDateString } from '../utils/dates';
import { calculateHabitConsistencyRate, isHabitScheduledOnDate } from './habitLogic';

export interface PeriodReport {
  label: string;
  tasksCompleted: number;
  tasksTotal: number;
  taskCompletionRate: number;
  habitCompletions: number;
  habitScheduled: number;
  habitConsistencyRate: number;
  goalsCompleted: number;
}

export interface TaskStatusDistribution {
  status: string;
  count: number;
}

export function computeTaskStatusDistribution(tasks: Task[]): TaskStatusDistribution[] {
  const counts = { 'Not Started': 0, 'In Progress': 0, Completed: 0 };
  for (const t of tasks) {
    counts[t.status] += 1;
  }
  return [
    { status: 'Not Started', count: counts['Not Started'] },
    { status: 'In Progress', count: counts['In Progress'] },
    { status: 'Completed', count: counts.Completed },
  ];
}

function getTaskLocalDate(task: Task): string {
  if (task.completed_at) {
    return toLocalDateString(new Date(task.completed_at));
  }
  if (task.due_date) return task.due_date;
  return toLocalDateString(new Date(task.created_at));
}

export function computePeriodReport(
  period: 'daily' | 'weekly' | 'monthly' | 'yearly',
  tasks: Task[],
  habits: Habit[],
  completions: HabitCompletion[],
  goals: Goal[],
  referenceDate: string = toLocalDateString(),
): PeriodReport {
  const weekStart = getWeekStart(referenceDate);
  const weekEnd = addDays(weekStart, 6);
  const monthPrefix = getMonthPrefix(referenceDate);
  const yearPrefix = getYearPrefix(referenceDate);

  const inPeriod = (dateStr: string): boolean => {
    if (period === 'daily') return dateStr === referenceDate;
    if (period === 'weekly') return dateStr >= weekStart && dateStr <= weekEnd;
    if (period === 'monthly') return dateStr.startsWith(monthPrefix);
    return dateStr.startsWith(yearPrefix);
  };

  const periodTasks = tasks.filter((t) => inPeriod(getTaskLocalDate(t)));
  const tasksCompleted = periodTasks.filter((t) => t.status === 'Completed').length;
  const tasksTotal = periodTasks.length;
  const taskCompletionRate = tasksTotal === 0 ? 0 : Math.round((tasksCompleted / tasksTotal) * 100);

  const periodCompletions = completions.filter((c) => inPeriod(c.completion_date)).length;
  const daysInPeriod =
    period === 'daily' ? 1 : period === 'weekly' ? 7 : period === 'monthly' ? 30 : 365;

  let habitScheduled = 0;
  for (let i = 0; i < daysInPeriod; i += 1) {
    const d = addDays(referenceDate, -i);
    if (inPeriod(d)) {
      for (const h of habits) {
        if (isHabitScheduledOnDate(h, d)) habitScheduled += 1;
      }
    }
  }
  const habitConsistencyRate =
    habitScheduled === 0 ? 0 : Math.min(100, Math.round((periodCompletions / habitScheduled) * 100));

  const goalsCompleted = goals.filter(
    (g) => g.status === 'Completed' && g.completed_at && inPeriod(toLocalDateString(new Date(g.completed_at))),
  ).length;

  const labelMap = {
    daily: `Today (${referenceDate})`,
    weekly: `Week of ${weekStart}`,
    monthly: `Month (${monthPrefix})`,
    yearly: `Year (${yearPrefix})`,
  };

  return {
    label: labelMap[period],
    tasksCompleted,
    tasksTotal,
    taskCompletionRate,
    habitCompletions: periodCompletions,
    habitScheduled,
    habitConsistencyRate,
    goalsCompleted,
  };
}

export function computeWeeklyTrend(
  tasks: Task[],
  completions: HabitCompletion[],
  referenceDate: string = toLocalDateString(),
): Array<{ date: string; tasksCompleted: number; habitsCompleted: number }> {
  const weekStart = getWeekStart(referenceDate);
  const result: Array<{ date: string; tasksCompleted: number; habitsCompleted: number }> = [];

  for (let i = 0; i < 7; i += 1) {
    const day = addDays(weekStart, i);
    const tasksCompleted = tasks.filter(
      (t) => t.status === 'Completed' && t.completed_at && toLocalDateString(new Date(t.completed_at)) === day,
    ).length;
    const habitsCompleted = completions.filter((c) => c.completion_date === day).length;
    result.push({ date: day.slice(5), tasksCompleted, habitsCompleted });
  }

  return result;
}

export function computeHabitBreakdown(
  habits: Habit[],
  completions: HabitCompletion[],
  referenceDate: string = toLocalDateString(),
): Array<{ name: string; rate: number }> {
  return habits.map((h) => ({
    name: h.title,
    rate: calculateHabitConsistencyRate(h, completions, 30, referenceDate),
  }));
}
