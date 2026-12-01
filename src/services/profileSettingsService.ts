import { clearUserOfflineCache, offlineDb } from '../lib/offline/db';
import { isSupabaseConfigured, supabase } from '../lib/supabase/client';
import { profileUpdateSchema, validateAvatarFile } from '../lib/validation/schemas';
import type { ActivityLog, Profile, UserBadge, UserSettings } from '../types/domain';
import {
  LOCAL_DEMO_USER_ID,
  clearLocalDemoStore,
  getLocalActivityLogs,
  getLocalBadges,
  getLocalProfile,
  getLocalSettings,
  saveLocalProfile,
  saveLocalSettings,
} from './localDemoStore';

export async function fetchProfile(userId: string): Promise<Profile | null> {
  if (!isSupabaseConfigured) return getLocalProfile();
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function updateProfileUsername(userId: string, username: string): Promise<Profile> {
  const parsed = profileUpdateSchema.parse({ username });
  if (!isSupabaseConfigured) {
    const p = getLocalProfile();
    p.username = parsed.username;
    p.updated_at = new Date().toISOString();
    saveLocalProfile(p);
    return p;
  }
  const { data, error } = await supabase
    .from('profiles')
    .update({ username: parsed.username })
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data as Profile;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export function getAvatarPublicUrl(avatarPath: string | null): string | null {
  if (!avatarPath) return null;
  if (
    avatarPath.startsWith('data:') ||
    avatarPath.startsWith('blob:') ||
    avatarPath.startsWith('http://') ||
    avatarPath.startsWith('https://')
  ) {
    return avatarPath;
  }
  if (!isSupabaseConfigured) return null;
  const { data } = supabase.storage.from('avatars').getPublicUrl(avatarPath);
  return data.publicUrl;
}

export async function uploadProfileAvatar(
  userId: string,
  file: File,
  previousAvatarPath: string | null,
): Promise<Profile> {
  const validationError = validateAvatarFile(file);
  if (validationError) throw new Error(validationError);

  if (!isSupabaseConfigured || userId === LOCAL_DEMO_USER_ID) {
    const dataUrl = await readFileAsDataUrl(file);
    const p = getLocalProfile();
    p.avatar_path = dataUrl;
    p.updated_at = new Date().toISOString();
    saveLocalProfile(p);
    return p;
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true, contentType: file.type });
  if (uploadError) throw uploadError;

  const { data, error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_path: filePath })
    .eq('id', userId)
    .select()
    .single();
  if (updateError) throw updateError;

  if (previousAvatarPath && previousAvatarPath !== filePath) {
    await supabase.storage.from('avatars').remove([previousAvatarPath]);
  }

  return data as Profile;
}

export async function fetchUserSettings(userId: string): Promise<UserSettings | null> {
  if (!isSupabaseConfigured) return getLocalSettings();
  const { data, error } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as UserSettings | null;
}

export async function updateUserSettings(
  userId: string,
  patch: Partial<Omit<UserSettings, 'user_id' | 'updated_at'>>,
): Promise<UserSettings> {
  if (!isSupabaseConfigured) {
    const updated: UserSettings = {
      ...getLocalSettings(),
      ...patch,
      updated_at: new Date().toISOString(),
    };
    saveLocalSettings(updated);
    return updated;
  }
  const { data, error } = await supabase
    .from('user_settings')
    .update(patch)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw error;
  return data as UserSettings;
}

export async function fetchUnlockedBadges(userId: string): Promise<UserBadge[]> {
  if (!isSupabaseConfigured) return getLocalBadges();
  const { data, error } = await supabase
    .from('user_badges')
    .select('*')
    .eq('user_id', userId)
    .order('unlocked_at', { ascending: false });
  if (error) throw error;
  return (data as UserBadge[]) ?? [];
}

export async function fetchActivityLogs(userId: string, limit = 30): Promise<ActivityLog[]> {
  if (!isSupabaseConfigured) return getLocalActivityLogs().slice(0, limit);
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as ActivityLog[]) ?? [];
}

export async function exportAllUserData(userId: string) {
  if (!isSupabaseConfigured) {
    const [tasks, habits, completions, goals] = await Promise.all([
      offlineDb.tasks.where('user_id').equals(userId).toArray(),
      offlineDb.habits.where('user_id').equals(userId).toArray(),
      offlineDb.habit_completions.where('user_id').equals(userId).toArray(),
      offlineDb.goals.where('user_id').equals(userId).toArray(),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: 1,
      dateConvention: 'Calendar dates are local YYYY-MM-DD; timestamps are ISO-8601 UTC.',
      profile: getLocalProfile(),
      settings: getLocalSettings(),
      tasks,
      habits,
      habit_completions: completions,
      goals,
      user_badges: getLocalBadges(),
    };
  }
  const [profile, tasks, habits, completions, goals, badges, settings] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('tasks').select('*').eq('user_id', userId),
    supabase.from('habits').select('*').eq('user_id', userId),
    supabase.from('habit_completions').select('*').eq('user_id', userId),
    supabase.from('goals').select('*').eq('user_id', userId),
    supabase.from('user_badges').select('*').eq('user_id', userId),
    supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    dateConvention: 'Calendar dates are local YYYY-MM-DD; timestamps are ISO-8601 UTC.',
    profile: profile.data,
    settings: settings.data,
    tasks: tasks.data ?? [],
    habits: habits.data ?? [],
    habit_completions: completions.data ?? [],
    goals: goals.data ?? [],
    user_badges: badges.data ?? [],
  };
}

export async function importUserDataBackup(
  userId: string,
  rawJson: string,
): Promise<{ tasksRestored: number; habitsRestored: number; goalsRestored: number }> {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  if (parsed.schemaVersion !== 1) {
    throw new Error('Unsupported backup file format or schemaVersion.');
  }

  let tasksRestored = 0;
  let habitsRestored = 0;
  let goalsRestored = 0;

  if (Array.isArray(parsed.tasks) && parsed.tasks.length > 0) {
    const rows = parsed.tasks.map((t: Record<string, unknown>) => ({
      id: t.id,
      user_id: userId,
      title: t.title,
      notes: t.notes ?? '',
      status: t.status ?? 'Not Started',
      due_date: t.due_date ?? null,
      completed_at: t.completed_at ?? null,
    }));
    const { error } = await supabase.from('tasks').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
    tasksRestored = rows.length;
  }

  if (Array.isArray(parsed.habits) && parsed.habits.length > 0) {
    const rows = parsed.habits.map((h: Record<string, unknown>) => ({
      id: h.id,
      user_id: userId,
      title: h.title,
      schedule_type: h.schedule_type ?? 'daily',
      schedule_days: h.schedule_days ?? [0, 1, 2, 3, 4, 5, 6],
    }));
    const { error } = await supabase.from('habits').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
    habitsRestored = rows.length;
  }

  if (Array.isArray(parsed.goals) && parsed.goals.length > 0) {
    const rows = parsed.goals.map((g: Record<string, unknown>) => ({
      id: g.id,
      user_id: userId,
      title: g.title,
      description: g.description ?? '',
      status: g.status ?? 'Not Started',
      progress_percent: g.progress_percent ?? 0,
      target_date: g.target_date ?? null,
      completed_at: g.completed_at ?? null,
    }));
    const { error } = await supabase.from('goals').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
    goalsRestored = rows.length;
  }

  return { tasksRestored, habitsRestored, goalsRestored };
}

export async function deleteUserAccount(userId: string, avatarPath: string | null): Promise<void> {
  if (!isSupabaseConfigured) {
    await clearUserOfflineCache(userId);
    clearLocalDemoStore();
    return;
  }
  if (avatarPath) {
    await supabase.storage.from('avatars').remove([avatarPath]);
  }
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await clearUserOfflineCache(userId);
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Session already invalidated after user deletion
  }
}
