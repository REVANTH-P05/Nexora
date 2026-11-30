import { describe, expect, it } from 'vitest';
import {
  goalInputSchema,
  habitInputSchema,
  profileUpdateSchema,
  taskInputSchema,
  validateAvatarFile,
} from '../src/lib/validation/schemas';

describe('Validation Schemas', () => {
  it('trims and validates valid task input', () => {
    const parsed = taskInputSchema.parse({
      title: '  Finish report  ',
      status: 'In Progress',
      due_date: '2026-12-01',
    });
    expect(parsed.title).toBe('Finish report');
    expect(parsed.status).toBe('In Progress');
  });

  it('rejects whitespace-only task title', () => {
    expect(() => taskInputSchema.parse({ title: '   ' })).toThrow();
  });

  it('validates habit schedule days and deduplicates', () => {
    const parsed = habitInputSchema.parse({
      title: 'Meditate',
      schedule_type: 'weekly_days',
      schedule_days: [3, 1, 3],
    });
    expect(parsed.schedule_days).toEqual([1, 3]);
  });

  it('rejects out-of-range goal progress', () => {
    expect(() => goalInputSchema.parse({ title: 'Run 5k', progress_percent: 120 })).toThrow();
  });

  it('validates username length', () => {
    expect(() => profileUpdateSchema.parse({ username: 'A' })).toThrow();
    expect(profileUpdateSchema.parse({ username: 'Alex' }).username).toBe('Alex');
  });

  it('validates avatar MIME type and file size', () => {
    const validFile = new File(['abc'], 'avatar.png', { type: 'image/png' });
    expect(validateAvatarFile(validFile)).toBeNull();

    const invalidType = new File(['abc'], 'doc.pdf', { type: 'application/pdf' });
    expect(validateAvatarFile(invalidType)).not.toBeNull();
  });
});
