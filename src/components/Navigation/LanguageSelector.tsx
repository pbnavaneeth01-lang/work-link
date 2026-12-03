import React from 'react';
import { useLanguage, SUPPORTED_LANGUAGES, LanguageCode } from '../../context/LanguageContext';
import { Globe, RefreshCw } from 'lucide-react';

export const LanguageSelector: React.FC<{
  className?: string;
}> = ({ className = '' }) => {
  const { currentLanguage, setLanguage, isTranslating } = useLanguage();

  return (
    <div className={`relative inline-flex items-center gap-1.5 ${className}`}>
      <div className="relative flex items-center">
        <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <select
          value={currentLanguage}
          onChange={(e) => setLanguage(e.target.value as LanguageCode)}
          disabled={isTranslating}
          className="pl-8 pr-7 py-1.5 text-xs font-bold rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-900 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 cursor-pointer shadow-2xs appearance-none"
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.flag} {lang.name} ({lang.nativeName})
            </option>
          ))}
        </select>
        {isTranslating ? (
          <RefreshCw className="w-3.5 h-3.5 text-emerald-600 animate-spin absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        ) : (
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-stone-400 text-[10px]">
            ▼
          </span>
        )}
      </div>
    </div>
  );
};
