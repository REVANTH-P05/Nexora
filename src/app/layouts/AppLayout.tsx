import {
  BarChart3,
  CheckSquare,
  Compass,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Sparkles,
  Target,
  Trophy,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { PwaUpdateBanner } from '../../components/feedback/PwaUpdateBanner';
import { getAvatarPublicUrl } from '../../services/profileSettingsService';
import { useAuth } from '../providers/AuthProvider';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/habits', label: 'Habits', icon: Flame },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/planning', label: 'Planner', icon: Compass },
  { to: '/gamification', label: 'Badges & XP', icon: Trophy },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_TABS = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/habits', label: 'Habits', icon: Flame },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const {
    profile,
    user,
    isOnline,
    isLocalMode,
    pendingSyncCount,
    isSyncing,
    syncNotice,
    clearSyncNotice,
    triggerSync,
    signOut,
  } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const avatarUrl = getAvatarPublicUrl(profile?.avatar_path ?? null);

  return (
    <div className="flex min-h-screen text-slate-900 dark:text-slate-100">
      {/* Floating Left Command Sidebar (Desktop) */}
      <aside className="sticky top-3 m-3 hidden h-[calc(100vh-1.5rem)] w-64 shrink-0 flex-col rounded-3xl bg-slate-900 p-4 text-slate-100 shadow-2xl ring-1 ring-white/10 dark:bg-slate-900/95 md:flex">
        {/* Brand */}
        <Link to="/dashboard" className="mb-5 flex items-center gap-3 px-2 py-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/40">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-extrabold tracking-tight text-white">SmartLife</p>
            <p className="text-[11px] font-medium text-slate-400">Personal Ecosystem</p>
          </div>
        </Link>

        {/* Left Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-110" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Bottom Profile & XP Card */}
        <div className="mt-4 rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10">
          <div className="mb-3 flex items-center gap-3">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={profile?.username ?? 'Avatar'}
                className="h-10 w-10 rounded-full object-cover ring-2 ring-indigo-400/60"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-500/25 text-sm font-bold text-indigo-300 ring-1 ring-indigo-400/40">
                {(profile?.username ?? user?.email ?? 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {profile?.username ?? 'User'}
              </p>
              <p className="text-xs font-bold text-indigo-300">{profile?.xp_total ?? 0} XP</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-rose-500/20 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal Top Status Strip (No Nav Links) */}
        <header className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 backdrop-blur-md md:px-7">
          <div className="flex items-center gap-3 md:hidden">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-base font-extrabold tracking-tight">SmartLife</span>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-slate-200/80 bg-white/75 px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900/75 dark:text-slate-300 md:inline-flex">
            <span className="h-2 w-2 rounded-full bg-indigo-600" />
            Focus on progress, not perfection.
          </div>

          <div className="flex items-center gap-2.5">
            {pendingSyncCount > 0 && (
              <button
                type="button"
                onClick={() => void triggerSync()}
                disabled={!isOnline || isSyncing}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                {pendingSyncCount} pending
              </button>
            )}

            <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 md:hidden">
              {profile?.xp_total ?? 0} XP
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-2xs ${
                isLocalMode
                  ? 'bg-white text-indigo-700 ring-1 ring-indigo-200 dark:bg-slate-900 dark:text-indigo-300 dark:ring-indigo-800'
                  : isOnline
                    ? 'bg-white text-emerald-700 ring-1 ring-emerald-200 dark:bg-slate-900 dark:text-emerald-300 dark:ring-emerald-800'
                    : 'bg-white text-rose-700 ring-1 ring-rose-200 dark:bg-slate-900 dark:text-rose-300 dark:ring-rose-800'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isLocalMode ? 'Local Mode' : isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
        </header>

        {syncNotice && (
          <div className="mx-4 mb-2 flex items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200 md:mx-7">
            <span>{syncNotice}</span>
            <button type="button" onClick={clearSyncNotice} aria-label="Dismiss notice">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-24 md:p-7 md:pt-3 md:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 py-2 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 md:hidden">
        {MOBILE_TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
                isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-72 flex-col bg-slate-900 p-4 text-slate-100">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Sparkles className="h-4 w-4" />
                </div>
                <span className="font-bold text-white">SmartLife</span>
              </div>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-300 hover:bg-white/10'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => void signOut()}
              className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm text-slate-200"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      <PwaUpdateBanner />
    </div>
  );
}
