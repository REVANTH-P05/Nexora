import type { Task } from '../types/domain';
import { addDays, toLocalDateString } from '../utils/dates';

export interface PlanningRecommendation {
  task: Task;
  reason: string;
  urgency: 'overdue' | 'today' | 'soon' | 'in_progress' | 'backlog';
}

export interface WorkloadSummary {
  level: 'light' | 'balanced' | 'heavy';
  todayCount: number;
  overdueCount: number;
  inProgressCount: number;
  advice: string;
}

export interface PlanningInsights {
  recommendations: PlanningRecommendation[];
  overdueTasks: Task[];
  dueTodayTasks: Task[];
  dueSoonTasks: Task[];
  workload: WorkloadSummary;
}

/**
 * Deterministic, explainable rule-based planning assistant.
 * Uses only approved task fields (due_date, status, created_at) — no priority levels.
 */
export function generatePlanningInsights(
  tasks: Task[],
  today: string = toLocalDateString(),
): PlanningInsights {
  const openTasks = tasks.filter((t) => t.status !== 'Completed');
  const soonCutoff = addDays(today, 3);

  const overdueTasks = openTasks.filter((t) => t.due_date !== null && t.due_date < today);
  const dueTodayTasks = openTasks.filter((t) => t.due_date === today);
  const dueSoonTasks = openTasks.filter(
    (t) => t.due_date !== null && t.due_date > today && t.due_date <= soonCutoff,
  );

  const recommendations: PlanningRecommendation[] = [];
  const seen = new Set<string>();

  for (const task of overdueTasks) {
    seen.add(task.id);
    recommendations.push({
      task,
      urgency: 'overdue',
      reason: `Overdue since ${task.due_date}. Resolve or reschedule first.`,
    });
  }

  for (const task of dueTodayTasks) {
    if (!seen.has(task.id)) {
      seen.add(task.id);
      recommendations.push({
        task,
        urgency: 'today',
        reason: 'Due today — recommended for your daily plan.',
      });
    }
  }

  for (const task of openTasks.filter((t) => t.status === 'In Progress')) {
    if (!seen.has(task.id)) {
      seen.add(task.id);
      recommendations.push({
        task,
        urgency: 'in_progress',
        reason: 'Already in progress — finish this to build momentum.',
      });
    }
  }

  for (const task of dueSoonTasks) {
    if (!seen.has(task.id)) {
      seen.add(task.id);
      recommendations.push({
        task,
        urgency: 'soon',
        reason: `Upcoming deadline on ${task.due_date}.`,
      });
    }
  }

  const activeLoad = overdueTasks.length + dueTodayTasks.length;
  let level: WorkloadSummary['level'] = 'balanced';
  let advice = 'Your workload for today is well-balanced. Focus on completing your scheduled items.';

  if (activeLoad <= 2) {
    level = 'light';
    advice =
      activeLoad === 0
        ? 'No overdue or due-today tasks. Pick 1–2 upcoming or in-progress tasks to move forward.'
        : 'Light workload today — great opportunity to tackle an upcoming deadline early.';
  } else if (activeLoad > 5) {
    level = 'heavy';
    advice = `Heavy workload (${activeLoad} overdue/due-today tasks). Focus on overdue items first and consider moving non-urgent due dates.`;
  }

  return {
    recommendations: recommendations.slice(0, 8),
    overdueTasks,
    dueTodayTasks,
    dueSoonTasks,
    workload: {
      level,
      todayCount: dueTodayTasks.length,
      overdueCount: overdueTasks.length,
      inProgressCount: openTasks.filter((t) => t.status === 'In Progress').length,
      advice,
    },
  };
}
