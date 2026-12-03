/**
 * @file AadhaarAutoVerifyModal.tsx
 * @description Honest Verification Request (Demo) workflow. Does not collect real Aadhaar
 * numbers or simulate UIDAI verification; sets `verificationStatus: 'pending_review'` only.
 */

import React, { useState } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage } from '../../context/LanguageContext';
import { ShieldCheck, X, CheckCircle2, Info, ArrowRight, Loader2 } from 'lucide-react';

export const AadhaarAutoVerifyModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const { currentUser, submitVerificationRequest, showToast } = useWorkLink();
  const { t } = useLanguage();
  const [refLabel, setRefLabel] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !currentUser) return null;

  const isPendingReview = currentUser.verificationStatus === 'pending_review';
  const isVerified = currentUser.aadhaarVerified || currentUser.verificationStatus === 'verified';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = refLabel.trim();
    if (clean.length < 3) {
      showToast('Please enter a short non-sensitive reference note (at least 3 chars).', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      await submitVerificationRequest(clean);
      setRefLabel('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 relative">
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-700 dark:text-amber-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold font-display text-stone-900 dark:text-white">
                {t('verifyModalTitle')}
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-slate-400">
                {t('verifyModalSub')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={t('closeLabel')}
            className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-slate-200 rounded-lg hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">{t('verifyDemoWarnTitle')}</span>
            {t('verifyDemoWarnBody')}
          </div>
        </div>

        {isVerified ? (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{t('alreadyVerifiedMsg')}</span>
          </div>
        ) : isPendingReview ? (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-white">
              {t('statusPendingAdminDemo')}
            </div>
            {currentUser.verificationRef && (
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {t('referencePrefix')}: {currentUser.verificationRef}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-stone-700 dark:text-slate-300 block mb-1">
                {t('nonSensitiveRefLabel')} *
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={refLabel}
                onChange={(e) => setRefLabel(e.target.value)}
                placeholder={t('nonSensitiveRefPlaceholder')}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{t('submitVerificationDemoBtn')}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
