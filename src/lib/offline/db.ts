import Dexie, { type Table } from 'dexie';
import type {
  Category,
  Goal,
  Habit,
  HabitCompletion,
  SyncQueueItem,
  Task,
} from '../../types/domain';

export class SmartLifeDexie extends Dexie {
  tasks!: Table<Task, string>;
  habits!: Table<Habit, string>;
  habit_completions!: Table<HabitCompletion, string>;
  goals!: Table<Goal, string>;
  task_categories!: Table<Category, string>;
  habit_categories!: Table<Category, string>;
  goal_categories!: Table<Category, string>;
  sync_queue!: Table<SyncQueueItem, number>;

  constructor() {
    super('smartlife_offline_db');
    this.version(1).stores({
      tasks: 'id, user_id, status, due_date, updated_at',
      habits: 'id, user_id, updated_at',
      habit_completions: 'id, user_id, habit_id, completion_date, [habit_id+completion_date]',
      goals: 'id, user_id, status, target_date, updated_at',
      task_categories: 'id, user_id',
      habit_categories: 'id, user_id',
      goal_categories: 'id, user_id',
      sync_queue: '++id, user_id, operation, entity_id, created_at',
    });
  }
}

export const offlineDb = new SmartLifeDexie();

export async function clearUserOfflineCache(userId: string): Promise<void> {
  await Promise.all([
    offlineDb.tasks.where('user_id').equals(userId).delete(),
    offlineDb.habits.where('user_id').equals(userId).delete(),
    offlineDb.habit_completions.where('user_id').equals(userId).delete(),
    offlineDb.goals.where('user_id').equals(userId).delete(),
    offlineDb.task_categories.where('user_id').equals(userId).delete(),
    offlineDb.habit_categories.where('user_id').equals(userId).delete(),
    offlineDb.goal_categories.where('user_id').equals(userId).delete(),
    offlineDb.sync_queue.where('user_id').equals(userId).delete(),
  ]);
}
