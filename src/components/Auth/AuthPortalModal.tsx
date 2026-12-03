/**
 * @file AuthPortalModal.tsx
 * @description Passwordless account switcher modal supporting Google Sign-In
 * and explicit Offline Demo Mode without password forms or fake user fabrication.
 */

import React, { useState } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Briefcase,
  ShieldCheck,
  X,
  Building2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export const AuthPortalModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const { loginWithGoogle, enterDemoMode } = useWorkLink();
  const { t } = useLanguage();

  const [selectedRole, setSelectedRole] = useState<'worker' | 'employer'>('worker');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleGoogle = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await loginWithGoogle(selectedRole);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : t('googleSignInFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedRoleLabel =
    selectedRole === 'worker' ? t('workerRoleTitle') : t('employerRoleTitle');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          aria-label={t('closeLabel')}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold text-xs shadow-xs">
              W
            </div>
            <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white">
              {t('authTitle')}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('authModalSub')}
          </p>
        </div>

        {/* Role Selector */}
        <div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
            {t('selectRoleLabel')}
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSelectedRole('worker')}
              className={`p-3 rounded-2xl border text-left transition-all ${
                selectedRole === 'worker'
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20 font-semibold'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Briefcase className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold">{t('workerRoleTitle')}</span>
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('workerRoleSub')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('employer')}
              className={`p-3 rounded-2xl border text-left transition-all ${
                selectedRole === 'employer'
                  ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-500 text-indigo-900 dark:text-indigo-200 ring-2 ring-indigo-500/20 font-semibold'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span className="text-xs font-bold">{t('employerRoleTitle')}</span>
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('employerRoleSub')}
              </div>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs">
            <div className="flex items-start gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          </div>
        )}

        <div className="space-y-3 pt-1">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleGoogle()}
            className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-bold text-white transition-colors flex items-center justify-center gap-2 shadow-xs whitespace-nowrap"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <span>{t('continueGoogleRole', { role: selectedRoleLabel })}</span>
            )}
          </button>

          <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/50 space-y-1.5">
            <div className="text-[10px] font-semibold text-amber-900 dark:text-amber-300 text-center">
              {t('tryDemoTitle')}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  enterDemoMode('worker');
                  onClose();
                }}
                className="py-1.5 text-[11px] font-semibold rounded-lg bg-white dark:bg-slate-900 border border-amber-300/70 dark:border-amber-700 text-slate-800 dark:text-slate-100"
              >
                {t('workerDemoBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  enterDemoMode('employer');
                  onClose();
                }}
                className="py-1.5 text-[11px] font-semibold rounded-lg bg-white dark:bg-slate-900 border border-amber-300/70 dark:border-amber-700 text-slate-800 dark:text-slate-100"
              >
                {t('employerDemoBtn')}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> {t('passwordlessAuthBadge')}
          </span>
          <span>WorkLink</span>
        </div>
      </div>
    </div>
  );
};
