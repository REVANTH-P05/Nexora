import { offlineDb } from '../lib/offline/db';
import { isSupabaseConfigured, supabase } from '../lib/supabase/client';
import { categoryInputSchema, goalInputSchema } from '../lib/validation/schemas';
import type { Category, Goal } from '../types/domain';
import { toLocalDateString } from '../utils/dates';
import { triggerCelebration } from './gamificationLogic';
import { awardLocalXp } from './localDemoStore';

function isOnline(): boolean {
  return isSupabaseConfigured && (typeof navigator === 'undefined' ? true : navigator.onLine);
}

export async function listGoals(userId: string): Promise<Goal[]> {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('goals')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (!error && data) {
      await offlineDb.goals.where('user_id').equals(userId).delete();
      await offlineDb.goals.bulkPut(data as Goal[]);
      return data as Goal[];
    }
  }
  const cached = await offlineDb.goals.where('user_id').equals(userId).toArray();
  return cached.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function listGoalCategories(userId: string): Promise<Category[]> {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('goal_categories')
      .select('*')
      .eq('user_id', userId)
      .order('name');
    if (!error && data) {
      await offlineDb.goal_categories.where('user_id').equals(userId).delete();
      await offlineDb.goal_categories.bulkPut(data as Category[]);
      return data as Category[];
    }
  }
  const cached = await offlineDb.goal_categories.where('user_id').equals(userId).toArray();
  if (cached.length === 0 && !isSupabaseConfigured) {
    const now = new Date().toISOString();
    const defaults: Category[] = [
      { id: crypto.randomUUID(), user_id: userId, name: 'Career', color: '#6366f1', created_at: now },
      { id: crypto.randomUUID(), user_id: userId, name: 'Fitness', color: '#10b981', created_at: now },
      { id: crypto.randomUUID(), user_id: userId, name: 'Personal Growth', color: '#f43f5e', created_at: now },
    ];
    await offlineDb.goal_categories.bulkPut(defaults);
    return defaults;
  }
  return cached.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createGoalCategory(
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
    await offlineDb.goal_categories.put(localCat);
    return localCat;
  }
  const { data, error } = await supabase
    .from('goal_categories')
    .insert({ user_id: userId, name: parsed.name, color: parsed.color })
    .select()
    .single();
  if (error) throw error;
  await offlineDb.goal_categories.put(data as Category);
  return data as Category;
}

export async function updateGoalCategory(
  userId: string,
  categoryId: string,
  input: { name: string; color?: string },
): Promise<Category> {
  const parsed = categoryInputSchema.parse(input);
  if (!isSupabaseConfigured) {
    const existing = await offlineDb.goal_categories.get(categoryId);
    const updated: Category = {
      id: categoryId,
      user_id: userId,
      name: parsed.name,
      color: parsed.color,
      created_at: existing?.created_at ?? new Date().toISOString(),
    };
    await offlineDb.goal_categories.put(updated);
    return updated;
  }
  const { data, error } = await supabase
    .from('goal_categories')
    .update({ name: parsed.name, color: parsed.color })
    .eq('id', categoryId)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw error;
  await offlineDb.goal_categories.put(data as Category);
  return data as Category;
}

export async function deleteGoalCategory(userId: string, categoryId: string): Promise<void> {
  if (isSupabaseConfigured) {
    const { error } = await supabase
      .from('goal_categories')
      .delete()
      .eq('id', categoryId)
      .eq('user_id', userId);
    if (error) throw error;
  }
  await offlineDb.goal_categories.delete(categoryId);
  await offlineDb.goals
    .where('user_id')
    .equals(userId)
    .filter((g) => g.category_id === categoryId)
    .modify({ category_id: null });
}

export async function createGoal(
  userId: string,
  input: {
    title: string;
    description?: string;
    status?: Goal['status'];
    progress_percent?: number;
    target_date?: string | null;
    category_id?: string | null;
  },
): Promise<{ goal: Goal; newlyUnlockedBadges: string[] }> {
  const parsed = goalInputSchema.parse(input);
  const status = parsed.status;
  const progress = status === 'Completed' ? 100 : parsed.progress_percent;
  const now = new Date().toISOString();

  if (!isSupabaseConfigured) {
    const goal: Goal = {
      id: crypto.randomUUID(),
      user_id: userId,
      title: parsed.title,
      description: parsed.description,
      status,
      progress_percent: progress,
      target_date: parsed.target_date ?? null,
      category_id: parsed.category_id ?? null,
      completed_at: status === 'Completed' ? now : null,
      created_at: now,
      updated_at: now,
    };
    await offlineDb.goals.put(goal);
    const newlyUnlockedBadges =
      goal.status === 'Completed'
        ? (triggerCelebration(), awardLocalXp('goal_completed', goal.id, toLocalDateString()))
        : [];
    return { goal, newlyUnlockedBadges };
  }

  const { data, error } = await supabase
    .from('goals')
    .insert({
      user_id: userId,
      title: parsed.title,
      description: parsed.description,
      status,
      progress_percent: progress,
      target_date: parsed.target_date ?? null,
      category_id: parsed.category_id ?? null,
      completed_at: status === 'Completed' ? now : null,
    })
    .select()
    .single();
  if (error) throw error;

  const goal = data as Goal;
  await offlineDb.goals.put(goal);

  let newlyUnlockedBadges: string[] = [];
  if (goal.status === 'Completed') {
    triggerCelebration();
    const { data: rpc } = await supabase.rpc('award_xp_and_check_badges', {
      p_event_type: 'goal_completed',
      p_entity_id: goal.id,
    });
    newlyUnlockedBadges = (rpc?.newly_unlocked_badges as string[]) ?? [];
  }

  return { goal, newlyUnlockedBadges };
}

export async function updateGoal(
  userId: string,
  existing: Goal,
  patch: Partial<{
    title: string;
    description: string;
    status: Goal['status'];
    progress_percent: number;
    target_date: string | null;
    category_id: string | null;
  }>,
): Promise<{ goal: Goal; newlyUnlockedBadges: string[] }> {
  const parsed = goalInputSchema.parse({
    title: patch.title ?? existing.title,
    description: patch.description ?? existing.description,
    status: patch.status ?? existing.status,
    progress_percent: patch.progress_percent ?? existing.progress_percent,
    target_date: patch.target_date !== undefined ? patch.target_date : existing.target_date,
    category_id: patch.category_id !== undefined ? patch.category_id : existing.category_id,
  });

  const becameCompleted = existing.status !== 'Completed' && parsed.status === 'Completed';
  const progress = parsed.status === 'Completed' ? 100 : parsed.progress_percent;
  const completedAt =
    parsed.status === 'Completed' ? (existing.completed_at ?? new Date().toISOString()) : null;

  if (!isSupabaseConfigured) {
    const goal: Goal = {
      ...existing,
      title: parsed.title,
      description: parsed.description,
      status: parsed.status,
      progress_percent: progress,
      target_date: parsed.target_date ?? null,
      category_id: parsed.category_id ?? null,
      completed_at: completedAt,
      updated_at: new Date().toISOString(),
    };
    await offlineDb.goals.put(goal);
    const newlyUnlockedBadges = becameCompleted
      ? (triggerCelebration(), awardLocalXp('goal_completed', goal.id, toLocalDateString()))
      : [];
    return { goal, newlyUnlockedBadges };
  }

  const { data, error } = await supabase
    .from('goals')
    .update({
      title: parsed.title,
      description: parsed.description,
      status: parsed.status,
      progress_percent: progress,
      target_date: parsed.target_date ?? null,
      category_id: parsed.category_id ?? null,
      completed_at: completedAt,
    })
    .eq('id', existing.id)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throw error;

  const goal = data as Goal;
  await offlineDb.goals.put(goal);

  let newlyUnlockedBadges: string[] = [];
  if (becameCompleted) {
    triggerCelebration();
    const { data: rpc } = await supabase.rpc('award_xp_and_check_badges', {
      p_event_type: 'goal_completed',
      p_entity_id: goal.id,
    });
    newlyUnlockedBadges = (rpc?.newly_unlocked_badges as string[]) ?? [];
  }

  return { goal, newlyUnlockedBadges };
}

export async function deleteGoal(userId: string, goalId: string): Promise<void> {
  if (isSupabaseConfigured) {
    const { error } = await supabase.from('goals').delete().eq('id', goalId).eq('user_id', userId);
    if (error) throw error;
  }
  await offlineDb.goals.delete(goalId);
}
