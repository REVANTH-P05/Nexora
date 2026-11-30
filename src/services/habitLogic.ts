import type { Habit, HabitCompletion } from '../types/domain';
import { addDays, parseLocalDate, toLocalDateString } from '../utils/dates';

export function isHabitScheduledOnDate(habit: Habit, dateStr: string): boolean {
  if (habit.schedule_type === 'daily') return true;
  const dayOfWeek = parseLocalDate(dateStr).getDay(); // 0 = Sun .. 6 = Sat
  return habit.schedule_days.includes(dayOfWeek);
}

/**
 * Calculates current streak and best streak for a habit based on its schedule
 * and completion records up to referenceDate (defaults to today).
 */
export function calculateHabitStreaks(
  habit: Habit,
  completions: HabitCompletion[],
  referenceDate: string = toLocalDateString(),
): { currentStreak: number; bestStreak: number; totalCompletions: number } {
  const completedDates = new Set(
    completions.filter((c) => c.habit_id === habit.id).map((c) => c.completion_date),
  );

  let currentStreak = 0;
  let cursor = referenceDate;

  // If today is scheduled and not yet completed, start streak check from yesterday
  if (isHabitScheduledOnDate(habit, cursor) && !completedDates.has(cursor)) {
    cursor = addDays(cursor, -1);
  }

  for (let i = 0; i < 365; i += 1) {
    if (isHabitScheduledOnDate(habit, cursor)) {
      if (completedDates.has(cursor)) {
        currentStreak += 1;
      } else {
        break;
      }
    }
    cursor = addDays(cursor, -1);
  }

  // Best streak over the last 365 days
  let bestStreak = currentStreak;
  let running = 0;
  for (let i = 364; i >= 0; i -= 1) {
    const day = addDays(referenceDate, -i);
    if (isHabitScheduledOnDate(habit, day)) {
      if (completedDates.has(day)) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    }
  }

  return {
    currentStreak,
    bestStreak,
    totalCompletions: completedDates.size,
  };
}

/**
 * Computes completion percentage over the last N days (default 30) for scheduled days.
 */
export function calculateHabitConsistencyRate(
  habit: Habit,
  completions: HabitCompletion[],
  days = 30,
  referenceDate: string = toLocalDateString(),
): number {
  const completedDates = new Set(
    completions.filter((c) => c.habit_id === habit.id).map((c) => c.completion_date),
  );
  let scheduledCount = 0;
  let completedCount = 0;

  for (let i = 0; i < days; i += 1) {
    const day = addDays(referenceDate, -i);
    if (isHabitScheduledOnDate(habit, day)) {
      scheduledCount += 1;
      if (completedDates.has(day)) completedCount += 1;
    }
  }

  if (scheduledCount === 0) return 0;
  return Math.round((completedCount / scheduledCount) * 100);
}
