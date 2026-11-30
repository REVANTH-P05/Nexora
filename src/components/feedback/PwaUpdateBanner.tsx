import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function PwaUpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-indigo-200 bg-white p-4 shadow-lg dark:border-indigo-800 dark:bg-slate-800 md:bottom-6"
    >
      <RefreshCw className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
      <div className="flex-1 text-sm">
        <p className="font-semibold text-slate-900 dark:text-white">Update available</p>
        <p className="text-slate-600 dark:text-slate-300">
          Your offline data is preserved. Reload to apply the latest version.
        </p>
      </div>
      <button
        type="button"
        onClick={() => updateServiceWorker(true)}
        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
      >
        Update
      </button>
      <button
        type="button"
        aria-label="Dismiss update notification"
        onClick={() => setNeedRefresh(false)}
        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
