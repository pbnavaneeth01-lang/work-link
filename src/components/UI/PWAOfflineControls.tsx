import React, { useState } from 'react';
import { Download, WifiOff, RefreshCw, BookmarkCheck, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage } from '../../context/LanguageContext';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useLanguage();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="px-2.5 py-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-100/80 dark:bg-emerald-950/70 hover:bg-emerald-200/80 dark:hover:bg-emerald-900/70 border border-emerald-300/70 dark:border-emerald-800 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
        title={t('installAppTitle')}
      >
        <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
        <span className="hidden md:inline">{t('installApp')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="px-2.5 py-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-100/80 dark:bg-emerald-950/70 hover:bg-emerald-200/80 dark:hover:bg-emerald-900/70 border border-emerald-300/70 dark:border-emerald-800 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
          title={t('installAppTitle')}
        >
          <Smartphone className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
          <span className="hidden sm:inline">{t('installApp')}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">
                    {t('installIOSHeading')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('installIOSSub')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label={t('closeLabel')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-decimal list-inside bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <li>{t('iosStep1')}</li>
                <li>{t('iosStep2')}</li>
                <li>{t('iosStep3')}</li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-xs font-semibold rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white transition-colors"
              >
                {t('gotIt')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicatorBanner: React.FC<{
  onOpenSavedShifts?: () => void;
}> = ({ onOpenSavedShifts }) => {
  const { isOnline, savedShifts, pendingSyncCount, lastCachedAt, syncOfflineQueueNow } =
    useWorkLink();
  const { t } = useLanguage();

  if (isOnline && pendingSyncCount === 0) {
    return null;
  }

  const formattedTime = lastCachedAt
    ? new Date(lastCachedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`border-b px-4 py-2 text-xs transition-colors ${
        !isOnline
          ? 'bg-amber-500/15 border-amber-500/35 text-amber-950 dark:text-amber-100'
          : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-950 dark:text-emerald-100'
      }`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {!isOnline ? (
            <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          ) : (
            <RefreshCw className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-spin shrink-0" />
          )}
          <span className="font-medium">
            {!isOnline ? (
              <>
                <strong>{t('offlineModePrefix')}</strong>{' '}
                {t('offlineShowingCached', { count: savedShifts.length })}
                {formattedTime ? ` (${formattedTime})` : ''}.
              </>
            ) : (
              <>
                <strong>{t('backOnlinePrefix')}</strong>{' '}
                {t('backOnlineQueued', { count: pendingSyncCount })}
              </>
            )}
          </span>
          {!isOnline && pendingSyncCount > 0 && (
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-amber-500/20 text-amber-900 dark:text-amber-200">
              {pendingSyncCount} {t('pendingSyncLabel')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isOnline && pendingSyncCount > 0 && (
            <button
              type="button"
              onClick={() => void syncOfflineQueueNow()}
              className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold flex items-center gap-1 transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t('syncNow')}</span>
            </button>
          )}
          {onOpenSavedShifts && (
            <button
              type="button"
              onClick={onOpenSavedShifts}
              className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-amber-500/30 dark:border-amber-700/50 text-slate-900 dark:text-white font-semibold hover:bg-white dark:hover:bg-slate-900 flex items-center gap-1 transition-colors"
            >
              <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('viewSavedShifts')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
