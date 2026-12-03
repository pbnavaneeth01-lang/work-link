import React from 'react';
import { JobListing } from '../../types';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import {
  Clock,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
} from 'lucide-react';

export const JobListCard: React.FC<{
  job: JobListing;
  computedDistanceKm?: number | null;
  onApply: (jobId: string) => void;
  isApplied: boolean;
  isSavedOffline?: boolean;
  onToggleSaveOffline?: (jobId: string) => void;
  onViewEmployerReviews?: (employerUid: string, employerName: string) => void;
}> = ({
  job,
  computedDistanceKm,
  onApply,
  isApplied,
  isSavedOffline = false,
  onToggleSaveOffline,
  onViewEmployerReviews,
}) => {
  const { t } = useLanguage();
  const isFull = job.spotsFilled >= job.spotsTotal;
  const effectiveDistance =
    computedDistanceKm !== undefined
      ? computedDistanceKm
      : typeof job.distanceKm === 'number'
      ? job.distanceKm
      : null;
  const distanceLabel =
    effectiveDistance !== null
      ? `${effectiveDistance.toFixed(1)} ${t('kmUnit')}`
      : t('distanceUnknown');
  const paySuffix =
    job.payType === 'daily'
      ? t('perDaySlash')
      : job.payType === 'hourly'
      ? t('perHrSlash')
      : t('perFlatSlash');

  return (
    <div className="p-5 rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:border-emerald-600/40 hover:shadow-md transition-all space-y-4 flex flex-col justify-between group">
      
      <div>
        {/* Zero-Pill Unboxed Metadata Line */}
        <div className="flex items-center justify-between text-xs text-stone-500 dark:text-slate-400 mb-2">
          <div className="flex items-center gap-1.5 truncate">
            <span className="text-emerald-800 dark:text-emerald-400 font-semibold">
              {t(job.category)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{distanceLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">
              <TranslatedText text={job.neighborhood || t('localArea')} />,{' '}
              <TranslatedText text={job.city || t('indiaLabel')} />
            </span>
          </div>

          <span className="text-[11px] font-mono tabular-nums text-stone-400 shrink-0">
            {Math.max(0, job.spotsTotal - job.spotsFilled)} {t('spotsOpen')}
          </span>
        </div>

        {/* Title */}
        <h3 className="text-base font-bold font-display text-stone-900 dark:text-white leading-snug group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
          <TranslatedText text={job.title || t('shiftOpportunity')} />
        </h3>

        {/* Description */}
        <p className="text-xs text-stone-600 dark:text-slate-300 line-clamp-2 mt-1.5 leading-relaxed">
          <TranslatedText text={job.description || ''} />
        </p>

        {/* Required Gear & Start Time List */}
        <div className="mt-3 pt-3 border-t border-stone-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2 text-[11px] text-stone-500 dark:text-slate-400 font-mono">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <TranslatedText text={job.startTime || '09:00 AM'} /> (<TranslatedText text={job.duration || '8 hrs'} />)
          </span>
          {(job.requiredGear?.length ?? 0) > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {(job.requiredGear ?? []).map((gear, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && ' · '}
                    <TranslatedText text={gear} />
                  </React.Fragment>
                ))}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Card Footer: Transparent Daily Pay + Employer Badge + Action Button */}
      <div className="pt-3 border-t border-stone-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        
        {/* Pay & Employer Verification */}
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
            {t('shiftWageCost')}
          </div>
          <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
            <span className="text-xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
              ₹{job.payRateInr ?? 0}
            </span>
            <span className="text-xs font-bold text-stone-800 dark:text-slate-200">
              {paySuffix}
            </span>
            <span className="text-[11px] font-mono font-medium text-stone-500 dark:text-slate-400">
              · <TranslatedText text={job.payoutSchedule || 'Same-Day Cash'} />
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-slate-400 mt-1">
            <ShieldCheck
              className={`w-3.5 h-3.5 shrink-0 ${
                job.employer?.verifiedStatus
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-stone-400 dark:text-slate-500'
              }`}
            />
            <span className="font-medium text-stone-700 dark:text-slate-300 truncate">
              <TranslatedText
                text={job.employer?.companyName || job.employer?.name || t('employerFallback')}
              />
            </span>
            <span aria-hidden="true">·</span>
            {onViewEmployerReviews ? (
              <button
                type="button"
                onClick={() =>
                  onViewEmployerReviews(
                    job.employerId || job.employer?.id,
                    job.employer?.companyName || job.employer?.name || t('employerFallback')
                  )
                }
                className="tabular-nums font-semibold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 shrink-0 focus:outline-none"
                title={t('viewReviewsBtn')}
              >
                <span>
                  {job.employer?.rating && job.employer.rating > 0
                    ? `${job.employer.rating.toFixed(1)} ★`
                    : t('newLabel')}
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  ({job.employer?.reviewCount || 0} {t('reviewsCount')})
                </span>
              </button>
            ) : (
              <span className="tabular-nums font-semibold text-amber-600 flex items-center gap-1 shrink-0">
                <span>
                  {job.employer?.rating && job.employer.rating > 0
                    ? `${job.employer.rating.toFixed(1)} ★`
                    : t('newLabel')}
                </span>
                <span className="text-stone-400 dark:text-slate-500 font-normal">
                  ({job.employer?.reviewCount || 0} {t('reviewsCount')})
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Save Offline & Quick Apply Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {onToggleSaveOffline && !isApplied && (
            <button
              type="button"
              onClick={() => onToggleSaveOffline(job.id)}
              title={
                isSavedOffline ? t('savedOfflineTitle') : t('saveOfflineTitle')
              }
              aria-label={isSavedOffline ? t('removeOfflineAria') : t('saveOfflineAria')}
              className={`p-2 rounded-xl border transition-all ${
                isSavedOffline
                  ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-stone-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300'
              }`}
            >
              {isSavedOffline ? (
                <BookmarkCheck className="w-4 h-4" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
            </button>
          )}

          <button
            onClick={() => onApply(job.id)}
            disabled={isApplied || isFull}
            className={`px-4 py-2 text-xs font-semibold rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
              isApplied
                ? 'bg-stone-200 dark:bg-slate-800 text-stone-500 cursor-default'
                : isFull
                ? 'bg-stone-100 dark:bg-slate-800 text-stone-400 cursor-not-allowed'
                : 'bg-emerald-700 hover:bg-emerald-600 text-white shadow-xs active:scale-[0.98]'
            }`}
          >
            {isApplied ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>{t('applied')}</span>
              </>
            ) : isFull ? (
              <span>{t('spotsFull')}</span>
            ) : (
              <>
                <span>{t('quickApply')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

      </div>

    </div>
  );
};
