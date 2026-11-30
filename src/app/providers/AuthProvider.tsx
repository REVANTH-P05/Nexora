import type { Session, User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { clearUserOfflineCache, offlineDb } from '../../lib/offline/db';
import { flushSyncQueue, getPendingSyncCount } from '../../lib/offline/syncCoordinator';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import {
  getLocalProfile,
  getLocalSettings,
  isLocalSessionActive,
  LOCAL_DEMO_USER_ID,
  setLocalSessionActive,
} from '../../services/localDemoStore';
import { fetchProfile, fetchUserSettings } from '../../services/profileSettingsService';
import type { Profile, UserSettings } from '../../types/domain';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  settings: UserSettings | null;
  loading: boolean;
  isOnline: boolean;
  isLocalMode: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  syncNotice: string | null;
  clearSyncNotice: () => void;
  enterLocalMode: () => void;
  refreshProfile: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  refreshPendingSync: () => Promise<void>;
  triggerSync: () => Promise<void>;
  signOut: () => Promise<void>;
}

const DEFAULT_SETTINGS: UserSettings = {
  user_id: '',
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
  updated_at: '',
};

const LOCAL_DEMO_USER = {
  id: LOCAL_DEMO_USER_ID,
  email: 'local@smartlife.app',
} as User;

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function applyThemeToDocument(settings: UserSettings | null) {
  const s = settings ?? DEFAULT_SETTINGS;
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  const isDark = s.theme_mode === 'dark' || (s.theme_mode === 'system' && prefersDark);

  root.classList.toggle('dark', isDark);
  root.setAttribute('data-theme', s.color_theme);
  root.setAttribute('data-font-size', s.font_size);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [localActive, setLocalActive] = useState<boolean>(() =>
    !isSupabaseConfigured ? isLocalSessionActive() : false,
  );
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const isLocalMode = !isSupabaseConfigured && localActive;
  const user = isSupabaseConfigured ? (session?.user ?? null) : localActive ? LOCAL_DEMO_USER : null;

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    if (!isSupabaseConfigured) {
      setProfile(getLocalProfile());
      return;
    }
    if (!navigator.onLine) return;
    try {
      const p = await fetchProfile(user.id);
      if (p) setProfile(p);
    } catch {
      // Offline or transient error; keep cached profile
    }
  }, [user]);

  const refreshSettings = useCallback(async () => {
    if (!user) return;
    if (!isSupabaseConfigured) {
      const s = getLocalSettings();
      setSettings(s);
      applyThemeToDocument(s);
      return;
    }
    if (!navigator.onLine) return;
    try {
      const s = await fetchUserSettings(user.id);
      if (s) {
        setSettings(s);
        applyThemeToDocument(s);
      }
    } catch {
      // Keep existing settings
    }
  }, [user]);

  const refreshPendingSync = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setPendingSyncCount(0);
      return;
    }
    const count = await getPendingSyncCount(user.id);
    setPendingSyncCount(count);
  }, [user]);

  const triggerSync = useCallback(async () => {
    if (!user || !isSupabaseConfigured || !navigator.onLine) return;
    setIsSyncing(true);
    try {
      const res = await flushSyncQueue(user.id);
      const remaining = await getPendingSyncCount(user.id);
      setPendingSyncCount(remaining);
      if (res.conflicts.length > 0) {
        setSyncNotice(res.conflicts[0]);
      } else if (res.syncedCount > 0) {
        setSyncNotice(`Synced ${res.syncedCount} offline change${res.syncedCount > 1 ? 's' : ''}.`);
      }
      await refreshProfile();
    } finally {
      setIsSyncing(false);
    }
  }, [user, refreshProfile]);

  useEffect(() => {
    applyThemeToDocument(settings);
  }, [settings]);

  useEffect(() => {
    if (!isSupabaseConfigured && typeof localStorage !== 'undefined') {
      if (!localStorage.getItem('smartlife_cats_reset_v1')) {
        void Promise.all([
          offlineDb.task_categories.clear(),
          offlineDb.habit_categories.clear(),
          offlineDb.goal_categories.clear(),
        ]).then(() => {
          localStorage.setItem('smartlife_cats_reset_v1', '1');
        });
      }
      return;
    }
    if (!isSupabaseConfigured) {
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setProfile(null);
        setSettings(null);
        setPendingSyncCount(0);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    void refreshProfile();
    void refreshSettings();
    void refreshPendingSync();
  }, [user, refreshProfile, refreshSettings, refreshPendingSync]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void triggerSync();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [triggerSync]);

  const enterLocalMode = () => {
    setLocalSessionActive(true);
    setLocalActive(true);
    setProfile(getLocalProfile());
    setSettings(getLocalSettings());
  };

  const signOut = async () => {
    if (!isSupabaseConfigured) {
      setLocalSessionActive(false);
      setLocalActive(false);
      setProfile(null);
      setSettings(null);
      return;
    }
    if (user) {
      await clearUserOfflineCache(user.id);
    }
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        settings,
        loading,
        isOnline: isLocalMode ? true : isOnline,
        isLocalMode,
        pendingSyncCount,
        isSyncing,
        syncNotice,
        clearSyncNotice: () => setSyncNotice(null),
        enterLocalMode,
        refreshProfile,
        refreshSettings,
        refreshPendingSync,
        triggerSync,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
