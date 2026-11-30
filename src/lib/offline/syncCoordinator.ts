import { isSupabaseConfigured, supabase } from '../supabase/client';
import type { SyncQueueItem, SyncResult } from '../../types/domain';
import { offlineDb } from './db';

export async function enqueueSyncOperation(
  item: Omit<SyncQueueItem, 'id' | 'created_at' | 'retry_count'>,
): Promise<void> {
  await offlineDb.sync_queue.add({
    ...item,
    created_at: new Date().toISOString(),
    retry_count: 0,
  });
}

export async function getPendingSyncCount(userId: string): Promise<number> {
  return offlineDb.sync_queue.where('user_id').equals(userId).count();
}

export async function flushSyncQueue(userId: string): Promise<SyncResult> {
  if (!isSupabaseConfigured || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return { syncedCount: 0, failedCount: 0, conflicts: [] };
  }

  const pending = await offlineDb.sync_queue.where('user_id').equals(userId).sortBy('id');
  let syncedCount = 0;
  let failedCount = 0;
  const conflicts: string[] = [];

  for (const item of pending) {
    try {
      if (item.operation === 'task_create') {
        const { error } = await supabase.from('tasks').upsert(item.payload, { onConflict: 'id' });
        if (error) throw error;
        if (item.payload.status === 'Completed') {
          await supabase.rpc('award_xp_and_check_badges', {
            p_event_type: 'task_completed',
            p_entity_id: item.entity_id,
          });
        }
      } else if (item.operation === 'task_update') {
        if (item.base_updated_at) {
          const { data: existing } = await supabase
            .from('tasks')
            .select('updated_at, title')
            .eq('id', item.entity_id)
            .maybeSingle();

          if (existing && existing.updated_at > item.base_updated_at) {
            conflicts.push(
              `Task "${existing.title}" had a newer server version; applied your latest edit (Last-Write-Wins).`,
            );
          }
        }
        const { error } = await supabase
          .from('tasks')
          .update(item.payload)
          .eq('id', item.entity_id)
          .eq('user_id', userId);
        if (error) throw error;

        if (item.payload.status === 'Completed') {
          await supabase.rpc('award_xp_and_check_badges', {
            p_event_type: 'task_completed',
            p_entity_id: item.entity_id,
          });
        }
      } else if (item.operation === 'task_delete') {
        const { error } = await supabase
          .from('tasks')
          .delete()
          .eq('id', item.entity_id)
          .eq('user_id', userId);
        if (error) throw error;
      } else if (item.operation === 'habit_complete') {
        const { error } = await supabase
          .from('habit_completions')
          .upsert(item.payload, { onConflict: 'habit_id,completion_date', ignoreDuplicates: true });
        if (error) throw error;

        await supabase.rpc('award_xp_and_check_badges', {
          p_event_type: 'habit_completed',
          p_entity_id: item.payload.habit_id as string,
          p_event_date: item.payload.completion_date as string,
        });
      } else if (item.operation === 'habit_uncomplete') {
        const { error } = await supabase
          .from('habit_completions')
          .delete()
          .eq('habit_id', item.payload.habit_id as string)
          .eq('completion_date', item.payload.completion_date as string)
          .eq('user_id', userId);
        if (error) throw error;
      }

      if (item.id !== undefined) {
        await offlineDb.sync_queue.delete(item.id);
      }
      syncedCount += 1;
    } catch (err) {
      failedCount += 1;
      if (item.id !== undefined) {
        await offlineDb.sync_queue.update(item.id, {
          retry_count: item.retry_count + 1,
          last_error: err instanceof Error ? err.message : 'Sync failed',
        });
      }
    }
  }

  return { syncedCount, failedCount, conflicts };
}
