import { offlineDb } from '../lib/offline/db';
import { enqueueSyncOperation } from '../lib/offline/syncCoordinator';
import { isSupabaseConfigured, supabase } from '../lib/supabase/client';
import { categoryInputSchema, taskInputSchema } from '../lib/validation/schemas';
import type { Category, Task } from '../types/domain';
import { toLocalDateString } from '../utils/dates';
import { triggerCelebration } from './gamificationLogic';
import { awardLocalXp } from './localDemoStore';

function isOnline(): boolean {
  return isSupabaseConfigured && (typeof navigator === 'undefined' ? true : navigator.onLine);
}

export async function listTasks(userId: string): Promise<Task[]> {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      await offlineDb.tasks.where('user_id').equals(userId).delete();
      await offlineDb.tasks.bulkPut(data as Task[]);
      return data as Task[];
    }
  }
  const cached = await offlineDb.tasks.where('user_id').equals(userId).toArray();
  return cached.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function listTaskCategories(userId: string): Promise<Category[]> {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('task_categories')
      .select('*')
      .eq('user_id', userId)
      .order('name');
    if (!error && data) {
      await offlineDb.task_categories.where('user_id').equals(userId).delete();
      await offlineDb.task_categories.bulkPut(data as Category[]);
      return data as Category[];
    }
  }
  const cached = await offlineDb.task_categories.where('user_id').equals(userId).toArray();
  if (cached.length === 0 && !isSupabaseConfigured) {
    const now = new Date().toISOString();
    const defaults: Category[] = [
      { id: crypto.randomUUID(), user_id: userId, name: 'Work', color: '#6366f1', created_at: now },
      { id: crypto.randomUUID(), user_id: userId, name: 'Personal', color: '#10b981', created_at: now },
      { id: crypto.randomUUID(), user_id: userId, name: 'Errands', color: '#f59e0b', created_at: now },
    ];
    await offlineDb.task_categories.bulkPut(defaults);
    return defaults;
  }
  return cached.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createTaskCategory(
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
    await offlineDb.task_categories.put(localCat);
    return localCat;
  }
  const { data, error } = await supabase
    .from('task_categories')
    .insert({ user_id: userId, name: parsed.name, color: parsed.color })
    .select()
    .single();
  if (error) throw error;
  await offlineDb.task_categories.put(data as Category);
  return data as Category;
}

export async function updateTaskCategory(
  userId: string,
  categoryId: string,
  input: { name: string; color?: string },
): Promise<Category> {
  const parsed = categoryInputSchema.parse(input);
  if (!isSupabaseConfigured) {
    const existing = await offlineDb.task_categories.get(categoryId);
    const updated: Category = {
      id: categoryId,
      user_id: userId,
      name: parsed.name,
      color: parsed.color,
      created_at: existing?.created_at ?? new Date().toISOString(),
    };
    await offlineDb.task_categories.put(updated);
    return updated;
  }
  const { data, error } = await supabase
    .from('task_categories')
    .update({ name: parsed.name, color: parsed.color })
    .eq('id', categoryId)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw error;
  await offlineDb.task_categories.put(data as Category);
  return data as Category;
}

export async function deleteTaskCategory(userId: string, categoryId: string): Promise<void> {
  if (isSupabaseConfigured) {
    const { error } = await supabase
      .from('task_categories')
      .delete()
      .eq('id', categoryId)
      .eq('user_id', userId);
    if (error) throw error;
  }
  await offlineDb.task_categories.delete(categoryId);
  await offlineDb.tasks
    .where('user_id')
    .equals(userId)
    .filter((t) => t.category_id === categoryId)
    .modify({ category_id: null });
}

export async function createTask(
  userId: string,
  input: {
    title: string;
    notes?: string;
    status?: Task['status'];
    due_date?: string | null;
    category_id?: string | null;
  },
): Promise<{ task: Task; offlineQueued: boolean; newlyUnlockedBadges: string[] }> {
  const parsed = taskInputSchema.parse(input);
  const now = new Date().toISOString();
  const id = crypto.randomUUID();

  const newTask: Task = {
    id,
    user_id: userId,
    category_id: parsed.category_id ?? null,
    title: parsed.title,
    notes: parsed.notes ?? '',
    status: parsed.status,
    due_date: parsed.due_date ?? null,
    completed_at: parsed.status === 'Completed' ? now : null,
    created_at: now,
    updated_at: now,
  };

  await offlineDb.tasks.put(newTask);

  if (isOnline()) {
    const { data, error } = await supabase.from('tasks').insert(newTask).select().single();
    if (!error && data) {
      await offlineDb.tasks.put(data as Task);
      let newlyUnlockedBadges: string[] = [];
      if (newTask.status === 'Completed') {
        const { data: rpc } = await supabase.rpc('award_xp_and_check_badges', {
          p_event_type: 'task_completed',
          p_entity_id: id,
        });
        newlyUnlockedBadges = (rpc?.newly_unlocked_badges as string[]) ?? [];
        if (newlyUnlockedBadges.length > 0) triggerCelebration();
      }
      return { task: data as Task, offlineQueued: false, newlyUnlockedBadges };
    }
  }

  if (!isSupabaseConfigured) {
    const newlyUnlockedBadges =
      newTask.status === 'Completed'
        ? awardLocalXp('task_completed', id, toLocalDateString())
        : [];
    return { task: newTask, offlineQueued: false, newlyUnlockedBadges };
  }

  await enqueueSyncOperation({
    user_id: userId,
    operation: 'task_create',
    entity_id: id,
    payload: newTask as unknown as Record<string, unknown>,
  });
  return { task: newTask, offlineQueued: true, newlyUnlockedBadges: [] };
}

export async function updateTask(
  userId: string,
  taskId: string,
  existing: Task,
  patch: Partial<{
    title: string;
    notes: string;
    status: Task['status'];
    due_date: string | null;
    category_id: string | null;
  }>,
): Promise<{ task: Task; offlineQueued: boolean; newlyUnlockedBadges: string[] }> {
  const merged = taskInputSchema.parse({
    title: patch.title ?? existing.title,
    notes: patch.notes ?? existing.notes,
    status: patch.status ?? existing.status,
    due_date: patch.due_date !== undefined ? patch.due_date : existing.due_date,
    category_id: patch.category_id !== undefined ? patch.category_id : existing.category_id,
  });

  const now = new Date().toISOString();
  const becameCompleted = existing.status !== 'Completed' && merged.status === 'Completed';
  const completedAt =
    merged.status === 'Completed' ? (existing.completed_at ?? now) : null;

  const updatedTask: Task = {
    ...existing,
    ...merged,
    due_date: merged.due_date ?? null,
    category_id: merged.category_id ?? null,
    completed_at: completedAt,
    updated_at: now,
  };

  await offlineDb.tasks.put(updatedTask);

  const dbPatch = {
    title: updatedTask.title,
    notes: updatedTask.notes,
    status: updatedTask.status,
    due_date: updatedTask.due_date,
    category_id: updatedTask.category_id,
    completed_at: updatedTask.completed_at,
  };

  if (isOnline()) {
    const { data, error } = await supabase
      .from('tasks')
      .update(dbPatch)
      .eq('id', taskId)
      .eq('user_id', userId)
      .select()
      .single();
    if (!error && data) {
      await offlineDb.tasks.put(data as Task);
      let newlyUnlockedBadges: string[] = [];
      if (becameCompleted) {
        const { data: rpc } = await supabase.rpc('award_xp_and_check_badges', {
          p_event_type: 'task_completed',
          p_entity_id: taskId,
        });
        newlyUnlockedBadges = (rpc?.newly_unlocked_badges as string[]) ?? [];
        if (newlyUnlockedBadges.length > 0) triggerCelebration();
      }
      return { task: data as Task, offlineQueued: false, newlyUnlockedBadges };
    }
  }

  if (!isSupabaseConfigured) {
    const newlyUnlockedBadges = becameCompleted
      ? awardLocalXp('task_completed', taskId, toLocalDateString())
      : [];
    return { task: updatedTask, offlineQueued: false, newlyUnlockedBadges };
  }

  await enqueueSyncOperation({
    user_id: userId,
    operation: 'task_update',
    entity_id: taskId,
    payload: dbPatch,
    base_updated_at: existing.updated_at,
  });
  return { task: updatedTask, offlineQueued: true, newlyUnlockedBadges: [] };
}

export async function deleteTask(userId: string, taskId: string): Promise<{ offlineQueued: boolean }> {
  await offlineDb.tasks.delete(taskId);

  if (!isSupabaseConfigured) {
    return { offlineQueued: false };
  }

  if (isOnline()) {
    const { error } = await supabase.from('tasks').delete().eq('id', taskId).eq('user_id', userId);
    if (!error) return { offlineQueued: false };
  }

  await enqueueSyncOperation({
    user_id: userId,
    operation: 'task_delete',
    entity_id: taskId,
    payload: { id: taskId },
  });
  return { offlineQueued: true };
}
