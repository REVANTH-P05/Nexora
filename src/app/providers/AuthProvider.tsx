import type { Session, User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { clearUserOfflineCache } from '../../lib/offline/db';
import { flushSyncQueue, getPendingSyncCount } from '../../lib/offline/syncCoordinator';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import { fetchProfile, fetchUserSettings } from '../../services/profileSettingsService';
import type { Profile, UserSettings } from '../../types/domain';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  settings: UserSettings | null;
  loading: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  syncNotice: string | null;
  clearSyncNotice: () => void;
  refreshProfile: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  refreshPendingSync: () => Promise<void>;
  triggerSync: () => Promise<void>;
  signOut: () => Promise<void>;
}

/** Returns true only when the Supabase user has a confirmed/verified email address. */
export function isUserEmailVerified(user: User | null | undefined): boolean {
  return Boolean(user && (user.email_confirmed_at || user.confirmed_at));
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
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const user =
    isSupabaseConfigured && session?.user && isUserEmailVerified(session.user)
      ? session.user
      : null;

  const refreshProfile = useCallback(async () => {
    if (!user || !isSupabaseConfigured) return;
    if (!navigator.onLine) return;
    try {
      const p = await fetchProfile(user.id);
      if (p) setProfile(p);
    } catch {
      // Offline or transient error; keep cached profile
    }
  }, [user]);

  const refreshSettings = useCallback(async () => {
    if (!user || !isSupabaseConfigured) return;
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
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('smartlife_local_session');
    }

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    const applySession = (nextSession: Session | null) => {
      if (nextSession && !isUserEmailVerified(nextSession.user)) {
        // Reject unverified sessions so unconfirmed accounts cannot access the app
        setSession(null);
        setProfile(null);
        setSettings(null);
        setPendingSyncCount(0);
        void supabase.auth.signOut();
        return;
      }
      setSession(nextSession);
      if (!nextSession) {
        setProfile(null);
        setSettings(null);
        setPendingSyncCount(0);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      applySession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      applySession(nextSession);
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

  const signOut = async () => {
    if (!isSupabaseConfigured) {
      setSession(null);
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
        isOnline,
        pendingSyncCount,
        isSyncing,
        syncNotice,
        clearSyncNotice: () => setSyncNotice(null),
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
