import { z } from 'zod';

const trimmedNonEmpty = (min: number, max: number, label: string) =>
  z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length >= min, `${label} is required`)
    .refine((v) => v.length <= max, `${label} must be at most ${max} characters`);

export const taskStatusSchema = z.enum(['Not Started', 'In Progress', 'Completed']);
export const goalStatusSchema = z.enum(['Not Started', 'In Progress', 'Completed']);

export const taskInputSchema = z.object({
  title: trimmedNonEmpty(1, 200, 'Task title'),
  notes: z.string().max(2000, 'Notes must be at most 2000 characters').default(''),
  status: taskStatusSchema.default('Not Started'),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)')
    .nullable()
    .optional(),
  category_id: z.string().uuid().nullable().optional(),
});

export const habitInputSchema = z
  .object({
    title: trimmedNonEmpty(1, 120, 'Habit title'),
    category_id: z.string().uuid().nullable().optional(),
    schedule_type: z.enum(['daily', 'weekly_days']).default('daily'),
    schedule_days: z.array(z.number().int().min(0).max(6)).min(1, 'Select at least one day'),
  })
  .transform((val) => ({
    ...val,
    schedule_days: val.schedule_type === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : [...new Set(val.schedule_days)].sort(),
  }));

export const goalInputSchema = z.object({
  title: trimmedNonEmpty(1, 160, 'Goal title'),
  description: z.string().max(2000, 'Description must be at most 2000 characters').default(''),
  status: goalStatusSchema.default('Not Started'),
  progress_percent: z.number().int().min(0).max(100).default(0),
  target_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)')
    .nullable()
    .optional(),
  category_id: z.string().uuid().nullable().optional(),
});

export const profileUpdateSchema = z.object({
  username: trimmedNonEmpty(2, 50, 'Username'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  username: trimmedNonEmpty(2, 50, 'Username'),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const categoryInputSchema = z.object({
  name: trimmedNonEmpty(1, 40, 'Category name'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color').default('#6366f1'),
});

export const ALLOWED_AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export function validateAvatarFile(file: File): string | null {
  if (!ALLOWED_AVATAR_MIME_TYPES.includes(file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number])) {
    return 'Profile picture must be a JPG, PNG, or WebP image.';
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return 'Profile picture must be 2 MB or smaller.';
  }
  return null;
}
