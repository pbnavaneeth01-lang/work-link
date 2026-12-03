/**
 * @file LoginPage.tsx
 * @description Passwordless Firebase Authentication (Google Sign-In) with role selection
 * and an explicit offline-only Demo Mode that never touches Firestore.
 */

import React, { useState } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageSelector } from '../Navigation/LanguageSelector';
import {
  Briefcase,
  Building2,
  ShieldCheck,
  Moon,
  Sun,
  Leaf,
  AlertCircle,
  PlayCircle,
  Loader2,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { loginWithGoogle, enterDemoMode, darkMode, toggleDarkMode } = useWorkLink();
  const { t } = useLanguage();

  const [selectedRole, setSelectedRole] = useState<'worker' | 'employer'>('worker');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setIsSubmitting(true);
    try {
      await loginWithGoogle(selectedRole);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : t('googleSignInFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedRoleLabel =
    selectedRole === 'worker' ? t('workerRoleTitle') : t('employerRoleTitle');

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-50 via-emerald-50/20 to-stone-100 text-stone-900 flex flex-col justify-between selection:bg-emerald-600 selection:text-white font-sans transition-colors dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-stone-100">
      {/* Top Header Bar */}
      <header className="border-b border-stone-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md px-6 py-4 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white font-black text-lg shadow-md shadow-emerald-700/20">
            W
          </div>
          <div>
            <div className="text-base font-bold font-display tracking-tight text-emerald-950 dark:text-white flex items-center gap-2">
              WorkLink
            </div>
            <p className="text-[11px] text-stone-500 dark:text-slate-400 font-mono">
              {t('appTagline')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <LanguageSelector />
          <button
            onClick={toggleDarkMode}
            aria-label={t('toggleColorTheme')}
            className="p-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-200 dark:hover:bg-slate-700 transition-colors"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-stone-700" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Column: Spotlight Banner */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100/80 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold shadow-xs">
            <Leaf className="w-3.5 h-3.5 text-emerald-600" />
            <span>{t('loginBadge')}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold font-display tracking-tight text-stone-900 dark:text-white leading-tight">
            {t('loginHeroHeadline')}
          </h1>
          <p className="text-sm text-stone-600 dark:text-slate-400 max-w-lg">
            {t('loginHeroDesc')}
          </p>
        </div>

        {/* Right Column: Passwordless Sign-In Card */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
          <div>
            <h2 className="text-xl font-bold font-display text-stone-900 dark:text-white">
              {t('signInTitle')}
            </h2>
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-1">
              {t('signInSub')}
            </p>
          </div>

          {/* Account Role Selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-stone-700 dark:text-slate-300 block">
              {t('chooseStartingRole')}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedRole('worker')}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  selectedRole === 'worker'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 text-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-500/20 font-bold'
                    : 'bg-stone-50 dark:bg-slate-950/40 border-stone-200 dark:border-slate-800 text-stone-600 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Briefcase className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs">{t('workerRoleTitle')}</span>
                </div>
                <div className="text-[10px] text-stone-500 dark:text-slate-400">
                  {t('workerCardSub')}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedRole('employer')}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  selectedRole === 'employer'
                    ? 'bg-emerald-50 dark:bg-indigo-950/60 border-teal-600 text-teal-950 dark:text-indigo-200 ring-2 ring-teal-500/20 font-bold'
                    : 'bg-stone-50 dark:bg-slate-950/40 border-stone-200 dark:border-slate-800 text-stone-600 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Building2 className="w-4 h-4 text-teal-700 dark:text-indigo-400" />
                  <span className="text-xs">{t('employerRoleTitle')}</span>
                </div>
                <div className="text-[10px] text-stone-500 dark:text-slate-400">
                  {t('employerCardSub')}
                </div>
              </button>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs">
              <div className="flex items-start gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <span>{authError}</span>
              </div>
            </div>
          )}

          {/* Google Sign-In & Explicit Offline Demo Mode */}
          <div className="space-y-3 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleGoogleLogin()}
              className="w-full min-h-[48px] py-3 px-4 rounded-xl border border-stone-200 dark:border-slate-700 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-xs font-bold text-white transition-colors flex items-center justify-center gap-2.5 shadow-md whitespace-nowrap"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.23 0-5.97-2.18-6.95-5.12H1.05v3.14C3.08 21.22 7.24 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.05 14.05c-.25-.74-.39-1.54-.39-2.35s.14-1.61.39-2.35V6.21H1.05C.38 7.55 0 9.05 0 11.7s.38 4.15 1.05 5.49l4-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.24 0 3.08 2.78 1.05 6.81l4 3.14c.98-2.94 3.72-5.2 6.95-5.2Z"
                      />
                    </svg>
                  </span>
                  <span>
                    {t('continueGoogleRole', { role: selectedRoleLabel })}
                  </span>
                </>
              )}
            </button>

            <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/50 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                <span className="flex items-center gap-1.5">
                  <PlayCircle className="w-3.5 h-3.5" />
                  <span>{t('tryDemoTitle')}</span>
                </span>
                <span className="font-mono text-[10px] opacity-80">{t('localSeedTag')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => enterDemoMode('worker')}
                  className="py-2 px-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-300/70 dark:border-amber-700/60 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 text-xs font-semibold text-stone-800 dark:text-slate-100 transition-colors"
                >
                  {t('workerDemoBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => enterDemoMode('employer')}
                  className="py-2 px-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-300/70 dark:border-amber-700/60 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 text-xs font-semibold text-stone-800 dark:text-slate-100 transition-colors"
                >
                  {t('employerDemoBtn')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer info */}
      <footer className="border-t border-stone-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 px-6 py-4 text-center text-xs text-stone-500 dark:text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2 max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>{t('loginFooterTrust')}</span>
        </div>
        <div>{t('copyrightLine')}</div>
      </footer>
    </div>
  );
};
