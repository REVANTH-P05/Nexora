import { describe, expect, it } from 'vitest';
import type { User } from '@supabase/supabase-js';
import { isUserEmailVerified } from '../src/app/providers/AuthProvider';
import {
  goalInputSchema,
  habitInputSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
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

  it('validates login and register credentials', () => {
    expect(() => loginSchema.parse({ email: 'not-an-email', password: 'secret' })).toThrow();
    expect(() => loginSchema.parse({ email: 'user@example.com', password: '' })).toThrow();
    expect(loginSchema.parse({ email: '  User@Example.COM ', password: 'secret' })).toEqual({
      email: 'user@example.com',
      password: 'secret',
    });

    expect(() =>
      registerSchema.parse({ username: 'Al', email: 'bad-email', password: 'password123' }),
    ).toThrow();
    expect(() =>
      registerSchema.parse({ username: 'Al', email: 'al@example.com', password: '123' }),
    ).toThrow();
    expect(
      registerSchema.parse({ username: '  Alex ', email: 'Alex@Example.com', password: 'password123' }),
    ).toEqual({
      username: 'Alex',
      email: 'alex@example.com',
      password: 'password123',
    });
  });

  it('requires confirmed email for verified user check', () => {
    expect(isUserEmailVerified(null)).toBe(false);
    expect(isUserEmailVerified(undefined)).toBe(false);
    expect(isUserEmailVerified({ id: '1', email: 'a@b.com' } as User)).toBe(false);
    expect(
      isUserEmailVerified({
        id: '1',
        email: 'a@b.com',
        email_confirmed_at: '2026-12-01T10:00:00Z',
      } as User),
    ).toBe(true);
  });
});
