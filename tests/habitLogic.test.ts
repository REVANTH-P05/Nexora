import { describe, expect, it } from 'vitest';
import {
  calculateHabitConsistencyRate,
  calculateHabitStreaks,
  isHabitScheduledOnDate,
} from '../src/services/habitLogic';
import type { Habit, HabitCompletion } from '../src/types/domain';

const dailyHabit: Habit = {
  id: 'h1',
  user_id: 'u1',
  category_id: null,
  title: 'Drink Water',
  schedule_type: 'daily',
  schedule_days: [0, 1, 2, 3, 4, 5, 6],
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

describe('Habit Logic', () => {
  it('checks scheduled days accurately', () => {
    const monWedHabit: Habit = {
      ...dailyHabit,
      schedule_type: 'weekly_days',
      schedule_days: [1, 3],
    };
    // 2026-11-30 is Monday (1)
    expect(isHabitScheduledOnDate(monWedHabit, '2026-11-30')).toBe(true);
    // 2026-12-01 is Tuesday (2)
    expect(isHabitScheduledOnDate(monWedHabit, '2026-12-01')).toBe(false);
  });

  it('calculates current and best streaks', () => {
    const completions: HabitCompletion[] = [
      { id: 'c1', user_id: 'u1', habit_id: 'h1', completion_date: '2026-11-30', created_at: '' },
      { id: 'c2', user_id: 'u1', habit_id: 'h1', completion_date: '2026-11-29', created_at: '' },
      { id: 'c3', user_id: 'u1', habit_id: 'h1', completion_date: '2026-11-28', created_at: '' },
    ];
    const streaks = calculateHabitStreaks(dailyHabit, completions, '2026-11-30');
    expect(streaks.currentStreak).toBe(3);
    expect(streaks.bestStreak).toBe(3);
    expect(streaks.totalCompletions).toBe(3);
  });

  it('calculates 30-day consistency rate', () => {
    const completions: HabitCompletion[] = [
      { id: 'c1', user_id: 'u1', habit_id: 'h1', completion_date: '2026-11-30', created_at: '' },
      { id: 'c2', user_id: 'u1', habit_id: 'h1', completion_date: '2026-11-29', created_at: '' },
      { id: 'c3', user_id: 'u1', habit_id: 'h1', completion_date: '2026-11-28', created_at: '' },
    ];
    expect(calculateHabitConsistencyRate(dailyHabit, completions, 30, '2026-11-30')).toBe(10);
  });
});
