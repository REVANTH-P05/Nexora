import { describe, expect, it } from 'vitest';
import { computePeriodReport, computeTaskStatusDistribution } from '../src/services/analyticsLogic';
import { generatePlanningInsights } from '../src/services/planningLogic';
import type { Task } from '../src/types/domain';

const sampleTasks: Task[] = [
  {
    id: 't1',
    user_id: 'u1',
    category_id: null,
    title: 'Overdue Task',
    notes: '',
    status: 'Not Started',
    due_date: '2026-11-28',
    completed_at: null,
    created_at: '2026-11-20T00:00:00Z',
    updated_at: '2026-11-20T00:00:00Z',
  },
  {
    id: 't2',
    user_id: 'u1',
    category_id: null,
    title: 'Today Task',
    notes: '',
    status: 'In Progress',
    due_date: '2026-11-30',
    completed_at: null,
    created_at: '2026-11-29T00:00:00Z',
    updated_at: '2026-11-29T00:00:00Z',
  },
  {
    id: 't3',
    user_id: 'u1',
    category_id: null,
    title: 'Done Today',
    notes: '',
    status: 'Completed',
    due_date: '2026-11-30',
    completed_at: '2026-11-30T10:00:00Z',
    created_at: '2026-11-29T00:00:00Z',
    updated_at: '2026-11-30T10:00:00Z',
  },
];

describe('Planning & Analytics Logic', () => {
  it('prioritizes overdue tasks before due-today tasks without using priority fields', () => {
    const insights = generatePlanningInsights(sampleTasks, '2026-11-30');
    expect(insights.overdueTasks).toHaveLength(1);
    expect(insights.dueTodayTasks).toHaveLength(1);
    expect(insights.recommendations[0].urgency).toBe('overdue');
    expect(insights.workload.level).toBe('light');
  });

  it('computes task status distribution accurately', () => {
    const dist = computeTaskStatusDistribution(sampleTasks);
    expect(dist).toEqual([
      { status: 'Not Started', count: 1 },
      { status: 'In Progress', count: 1 },
      { status: 'Completed', count: 1 },
    ]);
  });

  it('computes daily period report accurately', () => {
    const report = computePeriodReport('daily', sampleTasks, [], [], [], '2026-11-30');
    expect(report.tasksCompleted).toBe(1);
    expect(report.tasksTotal).toBe(2);
    expect(report.taskCompletionRate).toBe(50);
  });
});
