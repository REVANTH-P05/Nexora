import { offlineDb } from '../lib/offline/db';
import { enqueueSyncOperation } from '../lib/offline/syncCoordinator';
import { isSupabaseConfigured, supabase } from '../lib/supabase/client';
import { categoryInputSchema, habitInputSchema } from '../lib/validation/schemas';
import type { Category, Habit, HabitCompletion } from '../types/domain';
import { toLocalDateString } from '../utils/dates';
import { triggerCelebration } from './gamificationLogic';
import { awardLocalXp } from './localDemoStore';

function isOnline(): boolean {
  return isSupabaseConfigured && (typeof navigator === 'undefined' ? true : navigator.onLine);
}

export async function listHabits(userId: string): Promise<Habit[]> {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('habits')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    if (!error && data) {
      await offlineDb.habits.where('user_id').equals(userId).delete();
      await offlineDb.habits.bulkPut(data as Habit[]);
      return data as Habit[];
    }
  }
  return offlineDb.habits.where('user_id').equals(userId).toArray();
}

export async function listHabitCompletions(userId: string): Promise<HabitCompletion[]> {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('habit_completions')
      .select('*')
      .eq('user_id', userId)
      .order('completion_date', { ascending: false });
    if (!error && data) {
      await offlineDb.habit_completions.where('user_id').equals(userId).delete();
      await offlineDb.habit_completions.bulkPut(data as HabitCompletion[]);
      return data as HabitCompletion[];
    }
  }
  return offlineDb.habit_completions.where('user_id').equals(userId).toArray();
}

export async function listHabitCategories(userId: string): Promise<Category[]> {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('habit_categories')
      .select('*')
      .eq('user_id', userId)
      .order('name');
    if (!error && data) {
      await offlineDb.habit_categories.where('user_id').equals(userId).delete();
      await offlineDb.habit_categories.bulkPut(data as Category[]);
      return data as Category[];
    }
  }
  const cached = await offlineDb.habit_categories.where('user_id').equals(userId).toArray();
  if (cached.length === 0 && !isSupabaseConfigured) {
    const now = new Date().toISOString();
    const defaults: Category[] = [
      { id: crypto.randomUUID(), user_id: userId, name: 'Health', color: '#10b981', created_at: now },
      { id: crypto.randomUUID(), user_id: userId, name: 'Mindfulness', color: '#0ea5e9', created_at: now },
      { id: crypto.randomUUID(), user_id: userId, name: 'Learning', color: '#6366f1', created_at: now },
    ];
    await offlineDb.habit_categories.bulkPut(defaults);
    return defaults;
  }
  return cached.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createHabitCategory(
  userId: string,
  input: { name: string; color?: string },
): Promise<Category> {
  const parsed = categoryInputSchema.parse(input);
  if (!isSupabaseConfigured) {
    const localCat: Category = {
      id: crypto.randomUUID(),
      user_id: userId,
      name: parsed.name,
      color: parsed.color,
      created_at: new Date().toISOString(),
    };
    await offlineDb.habit_categories.put(localCat);
    return localCat;
  }
  const { data, error } = await supabase
    .from('habit_categories')
    .insert({ user_id: userId, name: parsed.name, color: parsed.color })
    .select()
    .single();
  if (error) throw error;
  await offlineDb.habit_categories.put(data as Category);
  return data as Category;
}

export async function updateHabitCategory(
  userId: string,
  categoryId: string,
  input: { name: string; color?: string },
): Promise<Category> {
  const parsed = categoryInputSchema.parse(input);
  if (!isSupabaseConfigured) {
    const existing = await offlineDb.habit_categories.get(categoryId);
    const updated: Category = {
      id: categoryId,
      user_id: userId,
      name: parsed.name,
      color: parsed.color,
      created_at: existing?.created_at ?? new Date().toISOString(),
    };
    await offlineDb.habit_categories.put(updated);
    return updated;
  }
  const { data, error } = await supabase
    .from('habit_categories')
    .update({ name: parsed.name, color: parsed.color })
    .eq('id', categoryId)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw error;
  await offlineDb.habit_categories.put(data as Category);
  return data as Category;
}

export async function deleteHabitCategory(userId: string, categoryId: string): Promise<void> {
  if (isSupabaseConfigured) {
    const { error } = await supabase
      .from('habit_categories')
      .delete()
      .eq('id', categoryId)
      .eq('user_id', userId);
    if (error) throw error;
  }
  await offlineDb.habit_categories.delete(categoryId);
  await offlineDb.habits
    .where('user_id')
    .equals(userId)
    .filter((h) => h.category_id === categoryId)
    .modify({ category_id: null });
}

export async function updateHabit(
  userId: string,
  existing: Habit,
  patch: Partial<{
    title: string;
    category_id: string | null;
    schedule_type: Habit['schedule_type'];
    schedule_days: number[];
  }>,
): Promise<Habit> {
  const parsed = habitInputSchema.parse({
    title: patch.title ?? existing.title,
    category_id: patch.category_id !== undefined ? patch.category_id : existing.category_id,
    schedule_type: patch.schedule_type ?? existing.schedule_type,
    schedule_days: patch.schedule_days ?? existing.schedule_days,
  });

  if (!isSupabaseConfigured) {
    const updated: Habit = {
      ...existing,
      title: parsed.title,
      category_id: parsed.category_id ?? null,
      schedule_type: parsed.schedule_type,
      schedule_days: parsed.schedule_days,
      updated_at: new Date().toISOString(),
    };
    await offlineDb.habits.put(updated);
    return updated;
  }

  const { data, error } = await supabase
    .from('habits')
    .update({
      title: parsed.title,
      category_id: parsed.category_id ?? null,
      schedule_type: parsed.schedule_type,
      schedule_days: parsed.schedule_days,
    })
    .eq('id', existing.id)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw error;
  await offlineDb.habits.put(data as Habit);
  return data as Habit;
}

export async function createHabit(
  userId: string,
  input: {
    title: string;
    category_id?: string | null;
    schedule_type?: Habit['schedule_type'];
    schedule_days?: number[];
  },
): Promise<Habit> {
  const parsed = habitInputSchema.parse({
    title: input.title,
    category_id: input.category_id ?? null,
    schedule_type: input.schedule_type ?? 'daily',
    schedule_days: input.schedule_days ?? [0, 1, 2, 3, 4, 5, 6],
  });

  if (!isSupabaseConfigured) {
    const localHabit: Habit = {
      id: crypto.randomUUID(),
      user_id: userId,
      title: parsed.title,
      category_id: parsed.category_id ?? null,
      schedule_type: parsed.schedule_type,
      schedule_days: parsed.schedule_days,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    await offlineDb.habits.put(localHabit);
    return localHabit;
  }

  const { data, error } = await supabase
    .from('habits')
    .insert({
      user_id: userId,
      title: parsed.title,
      category_id: parsed.category_id ?? null,
      schedule_type: parsed.schedule_type,
      schedule_days: parsed.schedule_days,
    })
    .select()
    .single();
  if (error) throw error;
  await offlineDb.habits.put(data as Habit);
  return data as Habit;
}

export async function deleteHabit(userId: string, habitId: string): Promise<void> {
  if (isSupabaseConfigured) {
    const { error } = await supabase.from('habits').delete().eq('id', habitId).eq('user_id', userId);
    if (error) throw error;
  }
  await offlineDb.habits.delete(habitId);
  await offlineDb.habit_completions.where('habit_id').equals(habitId).delete();
}

export async function toggleHabitCompletion(
  userId: string,
  habitId: string,
  completionDate: string = toLocalDateString(),
): Promise<{ completed: boolean; offlineQueued: boolean; newlyUnlockedBadges: string[] }> {
  const existing = await offlineDb.habit_completions
    .where('[habit_id+completion_date]')
    .equals([habitId, completionDate])
    .first();

  if (existing) {
    await offlineDb.habit_completions.delete(existing.id);
    if (!isSupabaseConfigured) {
      return { completed: false, offlineQueued: false, newlyUnlockedBadges: [] };
    }
    if (isOnline()) {
      const { error } = await supabase
        .from('habit_completions')
        .delete()
        .eq('habit_id', habitId)
        .eq('completion_date', completionDate)
        .eq('user_id', userId);
      if (!error) return { completed: false, offlineQueued: false, newlyUnlockedBadges: [] };
    }
    await enqueueSyncOperation({
      user_id: userId,
      operation: 'habit_uncomplete',
      entity_id: habitId,
      payload: { habit_id: habitId, completion_date: completionDate },
    });
    return { completed: false, offlineQueued: true, newlyUnlockedBadges: [] };
  }

  const newRecord: HabitCompletion = {
    id: crypto.randomUUID(),
    user_id: userId,
    habit_id: habitId,
    completion_date: completionDate,
    created_at: new Date().toISOString(),
  };

  await offlineDb.habit_completions.put(newRecord);

  if (isOnline()) {
    const { data, error } = await supabase
      .from('habit_completions')
      .upsert(newRecord, { onConflict: 'habit_id,completion_date' })
      .select()
      .single();
    if (!error && data) {
      await offlineDb.habit_completions.put(data as HabitCompletion);
      const { data: rpc } = await supabase.rpc('award_xp_and_check_badges', {
        p_event_type: 'habit_completed',
        p_entity_id: habitId,
        p_event_date: completionDate,
      });
      const newlyUnlockedBadges = (rpc?.newly_unlocked_badges as string[]) ?? [];
      if (newlyUnlockedBadges.length > 0) triggerCelebration();
      return { completed: true, offlineQueued: false, newlyUnlockedBadges };
    }
  }

  if (!isSupabaseConfigured) {
    const newlyUnlockedBadges = awardLocalXp('habit_completed', habitId, completionDate);
    return { completed: true, offlineQueued: false, newlyUnlockedBadges };
  }

  await enqueueSyncOperation({
    user_id: userId,
    operation: 'habit_complete',
    entity_id: habitId,
    payload: newRecord as unknown as Record<string, unknown>,
  });
  return { completed: true, offlineQueued: true, newlyUnlockedBadges: [] };
}
