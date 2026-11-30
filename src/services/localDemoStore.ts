import { triggerCelebration } from './gamificationLogic';
import type { ActivityLog, Profile, UserBadge, UserSettings } from '../types/domain';

export const LOCAL_DEMO_USER_ID = '00000000-0000-0000-0000-000000000001';
const STORAGE_KEY_SESSION = 'smartlife_local_session';
const STORAGE_KEY_PROFILE = 'smartlife_local_profile';
const STORAGE_KEY_SETTINGS = 'smartlife_local_settings';
const STORAGE_KEY_BADGES = 'smartlife_local_badges';
const STORAGE_KEY_LOGS = 'smartlife_local_logs';
const STORAGE_KEY_XP_EVENTS = 'smartlife_local_xp_events';

export function isLocalSessionActive(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(STORAGE_KEY_SESSION) === '1';
}

export function setLocalSessionActive(active: boolean): void {
  if (typeof localStorage === 'undefined') return;
  if (active) {
    localStorage.setItem(STORAGE_KEY_SESSION, '1');
  } else {
    localStorage.removeItem(STORAGE_KEY_SESSION);
  }
}

export function clearLocalDemoStore(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY_SESSION);
  localStorage.removeItem(STORAGE_KEY_PROFILE);
  localStorage.removeItem(STORAGE_KEY_SETTINGS);
  localStorage.removeItem(STORAGE_KEY_BADGES);
  localStorage.removeItem(STORAGE_KEY_LOGS);
  localStorage.removeItem(STORAGE_KEY_XP_EVENTS);
}

export function getLocalProfile(): Profile {
  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_PROFILE);
    if (raw) {
      return JSON.parse(raw) as Profile;
    }
  }
  const now = new Date().toISOString();
  const initial: Profile = {
    id: LOCAL_DEMO_USER_ID,
    username: 'Local User',
    avatar_path: null,
    xp_total: 0,
    created_at: now,
    updated_at: now,
  };
  saveLocalProfile(initial);
  return initial;
}

export function saveLocalProfile(profile: Profile): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(profile));
}

export function getLocalSettings(): UserSettings {
  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (raw) {
      return JSON.parse(raw) as UserSettings;
    }
  }
  const initial: UserSettings = {
    user_id: LOCAL_DEMO_USER_ID,
    theme_mode: 'system',
    color_theme: 'indigo',
    font_size: 'md',
    reading_comfortable: false,
    dashboard_sections: {
      todayOverview: true,
      quickAdd: true,
      upcomingDeadlines: true,
      dailyProgress: true,
      habitOverview: true,
      goalProgress: true,
    },
    updated_at: new Date().toISOString(),
  };
  saveLocalSettings(initial);
  return initial;
}

export function saveLocalSettings(settings: UserSettings): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
}

export function getLocalBadges(): UserBadge[] {
  if (typeof localStorage === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY_BADGES);
  return raw ? (JSON.parse(raw) as UserBadge[]) : [];
}

export function getLocalActivityLogs(): ActivityLog[] {
  if (typeof localStorage === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY_LOGS);
  return raw ? (JSON.parse(raw) as ActivityLog[]) : [];
}

export function awardLocalXp(
  eventType: 'task_completed' | 'habit_completed' | 'goal_completed',
  entityId: string,
  eventDate: string,
): string[] {
  if (typeof localStorage === 'undefined') return [];
  const eventsRaw = localStorage.getItem(STORAGE_KEY_XP_EVENTS);
  const events = eventsRaw ? (JSON.parse(eventsRaw) as string[]) : [];
  const key = `${eventType}:${entityId}:${eventDate}`;
  if (events.includes(key)) return [];

  const xpMap = { task_completed: 15, habit_completed: 10, goal_completed: 50 };
  const xp = xpMap[eventType];
  events.push(key);
  localStorage.setItem(STORAGE_KEY_XP_EVENTS, JSON.stringify(events));

  const profile = getLocalProfile();
  profile.xp_total += xp;
  profile.updated_at = new Date().toISOString();
  saveLocalProfile(profile);

  const logs = getLocalActivityLogs();
  logs.unshift({
    id: crypto.randomUUID(),
    user_id: LOCAL_DEMO_USER_ID,
    action: eventType,
    entity_type:
      eventType === 'task_completed' ? 'task' : eventType === 'habit_completed' ? 'habit' : 'goal',
    entity_id: entityId,
    metadata: { xp, event_date: eventDate },
    created_at: new Date().toISOString(),
  });
  localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs.slice(0, 50)));

  const badges = getLocalBadges();
  const existingKeys = new Set(badges.map((b) => b.badge_key));
  const newlyUnlocked: string[] = [];

  const checkAndUnlock = (badgeKey: string, condition: boolean) => {
    if (condition && !existingKeys.has(badgeKey)) {
      existingKeys.add(badgeKey);
      newlyUnlocked.push(badgeKey);
      badges.unshift({
        id: crypto.randomUUID(),
        user_id: LOCAL_DEMO_USER_ID,
        badge_key: badgeKey,
        unlocked_at: new Date().toISOString(),
      });
    }
  };

  const taskCount = events.filter((e) => e.startsWith('task_completed:')).length;
  const habitCount = events.filter((e) => e.startsWith('habit_completed:')).length;
  const goalCount = events.filter((e) => e.startsWith('goal_completed:')).length;

  checkAndUnlock('first_task', taskCount >= 1);
  checkAndUnlock('task_crusher_10', taskCount >= 10);
  checkAndUnlock('habit_starter_3', habitCount >= 3);
  checkAndUnlock('habit_master_21', habitCount >= 21);
  checkAndUnlock('goal_getter_1', goalCount >= 1);
  checkAndUnlock('century_xp_100', profile.xp_total >= 100);
  checkAndUnlock('trailblazer_xp_500', profile.xp_total >= 500);

  if (newlyUnlocked.length > 0) {
    localStorage.setItem(STORAGE_KEY_BADGES, JSON.stringify(badges));
    triggerCelebration();
  }

  return newlyUnlocked;
}
