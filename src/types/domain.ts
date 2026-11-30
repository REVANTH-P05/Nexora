export type TaskStatus = 'Not Started' | 'In Progress' | 'Completed';
export type GoalStatus = 'Not Started' | 'In Progress' | 'Completed';
export type HabitScheduleType = 'daily' | 'weekly_days';
export type ThemeMode = 'light' | 'dark' | 'system';
export type ColorTheme = 'indigo' | 'emerald' | 'rose' | 'amber' | 'sky';
export type FontSize = 'sm' | 'md' | 'lg';

export interface DashboardSectionPreferences {
  todayOverview: boolean;
  quickAdd: boolean;
  upcomingDeadlines: boolean;
  dailyProgress: boolean;
  habitOverview: boolean;
  goalProgress: boolean;
}

export interface Profile {
  id: string;
  username: string;
  avatar_path: string | null;
  xp_total: number;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  notes: string;
  status: TaskStatus;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  schedule_type: HabitScheduleType;
  schedule_days: number[];
  created_at: string;
  updated_at: string;
}

export interface HabitCompletion {
  id: string;
  user_id: string;
  habit_id: string;
  completion_date: string;
  created_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  description: string;
  status: GoalStatus;
  progress_percent: number;
  target_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserBadge {
  id: string;
  user_id: string;
  badge_key: string;
  unlocked_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: 'task' | 'habit' | 'goal' | 'badge' | 'profile' | 'system';
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface UserSettings {
  user_id: string;
  theme_mode: ThemeMode;
  color_theme: ColorTheme;
  font_size: FontSize;
  reading_comfortable: boolean;
  dashboard_sections: DashboardSectionPreferences;
  updated_at: string;
}

export type SyncOperationType =
  | 'task_create'
  | 'task_update'
  | 'task_delete'
  | 'habit_complete'
  | 'habit_uncomplete';

export interface SyncQueueItem {
  id?: number;
  user_id: string;
  operation: SyncOperationType;
  entity_id: string;
  payload: Record<string, unknown>;
  base_updated_at?: string | null;
  created_at: string;
  retry_count: number;
  last_error?: string;
}

export interface SyncResult {
  syncedCount: number;
  failedCount: number;
  conflicts: string[];
}

export interface BadgeDefinition {
  key: string;
  title: string;
  description: string;
  icon: string;
}
