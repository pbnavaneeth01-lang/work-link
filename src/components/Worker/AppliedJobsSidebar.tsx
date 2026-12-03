import React from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { DEFAULT_AVATAR_URL } from '../../lib/avatarUtils';
import {
  Clock,
  Play,
  Star,
  Briefcase,
  Zap,
  Wrench,
} from 'lucide-react';

export const AppliedJobsSidebar: React.FC<{ onOpenEditProfileModal?: () => void }> = ({
  onOpenEditProfileModal,
}) => {
  const { applications, startShiftCheckIn, cancelApplication, currentUser, workerProfile } =
    useWorkLink();
  const { t } = useLanguage();

  const totalEarnedInr = applications
    .filter((a) => a.status === 'shift_completed')
    .reduce((acc, curr) => acc + (curr.amountEarnedInr || 0), 0);

  const userSkills =
    currentUser?.skills && currentUser.skills.length > 0
      ? currentUser.skills
      : workerProfile.skills || [];

  const formatAppStatus = (status: string) => {
    const key = `status_${status}`;
    const resolved = t(key);
    return resolved !== key ? resolved : status.replace('_', ' ').toUpperCase();
  };

  return (
    <aside className="w-full lg:w-80 xl:w-96 shrink-0 space-y-4">
      {/* Sidebar Box Container */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4 sticky top-20">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{t('appliedJobsSidebarTitle')}</span>
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {t('appliedJobsSidebarSub')}
            </p>
          </div>

          <div className="text-right">
            <span className="text-[10px] uppercase font-mono text-slate-400 block">{t('totalEarned')}</span>
            <span className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400">
              ₹{totalEarnedInr.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Active Worker Identity & Quick Edit Photo */}
        {currentUser && (
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={currentUser.avatar || DEFAULT_AVATAR_URL}
                alt={currentUser.name}
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_AVATAR_URL;
                }}
                className="w-10 h-10 rounded-full object-cover border-2 border-emerald-600 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {currentUser.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  <TranslatedText text={currentUser.locationCity || workerProfile.city} />
                </div>
              </div>
            </div>

            {onOpenEditProfileModal && (
              <button
                type="button"
                onClick={onOpenEditProfileModal}
                className="px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-lg transition-colors shrink-0"
              >
                {t('editPhotoBtn')}
              </button>
            )}
          </div>
        )}

        {/* Worker Profile Skills Badge Box */}
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('myProfileSkills')}</span>
            </span>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono font-bold">
              {userSkills.length} {t('activeLabel')}
            </span>
          </div>

          <div className="flex flex-wrap gap-1">
            {userSkills.length > 0 ? (
              userSkills.map((sk) => (
                <span
                  key={sk}
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40"
                >
                  <TranslatedText text={sk} />
                </span>
              ))
            ) : (
              <span className="text-[11px] text-slate-400 italic">{t('noSkillsAdded')}</span>
            )}
          </div>
        </div>

        {/* Applied Jobs List */}
        <div className="space-y-3 max-h-[calc(100vh-220px)] overflow-y-auto pr-1 no-scrollbar">
          {applications.length === 0 ? (
            <div className="text-center py-8 p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
              <Clock className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t('noAppliedJobs')}
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {t('noAppliedJobsSub')}
              </p>
            </div>
          ) : (
            applications.map((app) => (
              <div
                key={app.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-emerald-500/30 transition-all space-y-2.5"
              >
                {/* Title & Status */}
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                    <TranslatedText text={app.jobTitle} />
                  </h3>
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded shrink-0 whitespace-nowrap ${
                      app.status === 'shift_completed'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : app.status === 'shift_started'
                        ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 animate-pulse'
                        : app.status === 'approved'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : app.status === 'cancelled' || app.status === 'rejected'
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {formatAppStatus(app.status)}
                  </span>
                </div>

                {/* Employer & PROMINENT WAGE / COST DISPLAY */}
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400 font-mono uppercase">{t('employerLabel')}</div>
                    <div className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[130px]">
                      <TranslatedText text={app.employerName} />
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] text-slate-400 font-mono uppercase">{t('shiftWageCost')}</div>
                    <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                      ₹{app.amountEarnedInr}
                    </div>
                  </div>
                </div>

                {/* Shift Check-In Button or Verified Timestamp */}
                {app.status === 'approved' && (
                  <button
                    onClick={() => startShiftCheckIn(app.id)}
                    className="w-full py-1.5 px-3 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{t('startCheckIn')}</span>
                  </button>
                )}

                {(app.status === 'pending' || app.status === 'approved') && (
                  <button
                    type="button"
                    onClick={() => cancelApplication(app.id)}
                    className="w-full py-1 px-3 text-[10px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 rounded-lg border border-rose-200/70 dark:border-rose-800/40 transition-colors"
                  >
                    {t('cancelApplicationBtn')}
                  </button>
                )}

                {app.status === 'shift_started' && app.checkInTime && (
                  <div className="p-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-[10px] text-indigo-700 dark:text-indigo-300 font-mono flex items-center justify-between">
                    <span>{t('checkInVerified')}</span>
                    <span className="font-bold">{app.checkInTime}</span>
                  </div>
                )}

                {app.reviewComment && (
                  <div className="p-2 rounded-md bg-emerald-50 dark:bg-emerald-950/30 text-[10px] text-emerald-800 dark:text-emerald-300 space-y-0.5">
                    <div className="flex items-center gap-1 font-bold">
                      <Star className="w-3 h-3 fill-current text-amber-400" />
                      <span>{t('ratingPrefix')}: {app.ratingGiven}★</span>
                    </div>
                    <p className="italic text-[10px] line-clamp-2">
                      &ldquo;<TranslatedText text={app.reviewComment} />&rdquo;
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer info */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 font-mono flex items-center justify-between">
          <span className="flex items-center gap-1">
            <Zap className="w-3 h-3 text-emerald-500" /> {t('demoPayoutLedger')}
          </span>
          <span>
            {currentUser?.aadhaarVerified
              ? t('aadhaarVerified')
              : currentUser?.verificationStatus === 'pending_review'
              ? t('pendingReviewLabel')
              : t('unverifiedLabel')}
          </span>
        </div>

      </div>
    </aside>
  );
};
