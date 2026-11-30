import confetti from 'canvas-confetti';
import type { BadgeDefinition } from '../types/domain';

export const XP_RULES = {
  task_completed: 15,
  habit_completed: 10,
  goal_completed: 50,
} as const;

export const BADGE_CATALOG: Record<string, BadgeDefinition> = {
  first_task: {
    key: 'first_task',
    title: 'First Step',
    description: 'Completed your very first task.',
    icon: 'CheckCircle2',
  },
  task_crusher_10: {
    key: 'task_crusher_10',
    title: 'Task Crusher',
    description: 'Completed 10 tasks.',
    icon: 'ListChecks',
  },
  habit_starter_3: {
    key: 'habit_starter_3',
    title: 'Habit Starter',
    description: 'Logged 3 habit completions.',
    icon: 'Flame',
  },
  habit_master_21: {
    key: 'habit_master_21',
    title: 'Consistency Pro',
    description: 'Logged 21 habit completions.',
    icon: 'Award',
  },
  goal_getter_1: {
    key: 'goal_getter_1',
    title: 'Goal Getter',
    description: 'Completed your first personal goal.',
    icon: 'Target',
  },
  century_xp_100: {
    key: 'century_xp_100',
    title: 'Century Club',
    description: 'Earned 100 total XP.',
    icon: 'Sparkles',
  },
  trailblazer_xp_500: {
    key: 'trailblazer_xp_500',
    title: 'Trailblazer',
    description: 'Earned 500 total XP.',
    icon: 'Trophy',
  },
};

export function triggerCelebration(): void {
  if (typeof window === 'undefined') return;
  try {
    confetti({
      particleCount: 70,
      spread: 65,
      origin: { y: 0.7 },
    });
  } catch {
    // Ignore in headless/test environments without canvas context
  }
}
