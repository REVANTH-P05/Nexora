import { beforeEach, describe, expect, it } from 'vitest';
import { clearUserOfflineCache, offlineDb } from '../src/lib/offline/db';
import { enqueueSyncOperation, getPendingSyncCount } from '../src/lib/offline/syncCoordinator';

describe('Offline Dexie Queue', () => {
  beforeEach(async () => {
    await clearUserOfflineCache('user-1');
  });

  it('persists queued offline task operations and counts them', async () => {
    await enqueueSyncOperation({
      user_id: 'user-1',
      operation: 'task_create',
      entity_id: 'task-1',
      payload: { id: 'task-1', title: 'Offline Task' },
    });

    await enqueueSyncOperation({
      user_id: 'user-1',
      operation: 'habit_complete',
      entity_id: 'habit-1',
      payload: { habit_id: 'habit-1', completion_date: '2026-11-30' },
    });

    const count = await getPendingSyncCount('user-1');
    expect(count).toBe(2);

    const items = await offlineDb.sync_queue.where('user_id').equals('user-1').toArray();
    expect(items.map((i) => i.operation)).toEqual(['task_create', 'habit_complete']);
  });
});
