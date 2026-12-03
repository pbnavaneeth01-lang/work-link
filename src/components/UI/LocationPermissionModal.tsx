import React from 'react';
import { Navigation, MapPin, CheckCircle2, X } from 'lucide-react';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';

export const LocationPermissionModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onAllowLocation: () => void;
  addressName?: string;
  isLocating?: boolean;
}> = ({ isOpen, onClose, onAllowLocation, addressName, isLocating }) => {
  const { t } = useLanguage();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 relative">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold font-display text-stone-900 dark:text-white">
                {t('locModalTitle')}
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-slate-400">
                {t('locModalSub')}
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

        {/* Permission Request Body */}
        <div className="space-y-3.5 text-xs text-stone-600 dark:text-slate-300">
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
            <MapPin className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-stone-900 dark:text-white block text-xs">
                {t('locAllowHeading')}
              </span>
              <p className="text-[11px] leading-relaxed">
                {t('locAllowBody')}
              </p>
            </div>
          </div>

          {addressName && (
            <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-800 font-mono text-[11px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-semibold text-stone-900 dark:text-white truncate">
                {t('locCurrentPrefix')} <TranslatedText text={addressName} />
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 text-xs font-semibold text-stone-700 dark:text-slate-300 bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 rounded-xl"
          >
            {t('locSkipBtn')}
          </button>

          <button
            type="button"
            onClick={() => {
              onAllowLocation();
              onClose();
            }}
            disabled={isLocating}
            className="flex-1 py-2.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-600 rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
          >
            <Navigation className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
            <span>{isLocating ? t('locAccessingBtn') : t('locAllowBtn')}</span>
          </button>
        </div>

      </div>
    </div>
  );
};
