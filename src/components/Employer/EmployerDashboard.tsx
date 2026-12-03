import React, { Suspense, lazy, useState, useRef, useEffect } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { useOptionalVoiceAgent } from '../../context/VoiceAgentContext';
import { UserReviewsModal } from '../Reviews/UserReviewsModal';
import { WorkReviewsCorner } from '../Reviews/WorkReviewsCorner';
import type { JobListing } from '../../types';
import heroBannerImg from '../../assets/images/worklink_hero_banner_1793498548581.webp';
import {
  Plus,
  Briefcase,
  Users,
  Loader2,
  Pencil,
  Trash2,
  PauseCircle,
  PlayCircle,
  Camera,
} from 'lucide-react';

const EmployerPerformanceDashboard = lazy(() =>
  import('./EmployerPerformanceDashboard').then((module) => ({
    default: module.EmployerPerformanceDashboard,
  }))
);

export const EmployerDashboard: React.FC<{
  onOpenPostJob: () => void;
  onOpenApplicantManager: () => void;
  onEditJob?: (job: JobListing) => void;
}> = ({ onOpenPostJob, onOpenApplicantManager, onEditJob }) => {
  const {
    jobs,
    applications,
    reviews,
    currentUser,
    isAdmin,
    updateEmployerJob,
    deleteEmployerJob,
  } = useWorkLink();
  const { t } = useLanguage();
  const voiceAgent = useOptionalVoiceAgent();
  const perfRef = useRef<HTMLDivElement | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showEmployerReviewsModal, setShowEmployerReviewsModal] = useState<boolean>(false);

  useEffect(() => {
    if (voiceAgent && voiceAgent.performanceFocusNonce > 0) {
      perfRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [voiceAgent?.performanceFocusNonce]);

  const pendingApps = applications.filter((a) => a.status === 'pending');

  const receivedFromWorkers = currentUser?.uid
    ? reviews.filter(
        (r) => r.revieweeUid === currentUser.uid && r.verificationStatus !== 'rejected'
      )
    : [];
  const givenToWorkers = currentUser?.uid
    ? reviews.filter((r) => r.reviewerUid === currentUser.uid)
    : [];

  // Show strictly employer's own jobs (or all when Admin views marketplace)
  const myPostedJobs = currentUser?.uid
    ? isAdmin
      ? jobs
      : jobs.filter((j) => j.employerId === currentUser.uid)
    : [];

  const companyTitle = currentUser?.name
    ? currentUser.aadhaarVerified
      ? `${currentUser.name} (${t('aadhaarVerified')})`
      : currentUser.name
    : 'WorkLink Employer';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Employer Spotlight Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-emerald-900/10 dark:border-slate-800 bg-gradient-to-r from-emerald-950 via-teal-950 to-slate-950 text-white shadow-xl">
        <img
          src={heroBannerImg}
          alt="WorkLink Employer Portal"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-slate-950/85 to-transparent" />

        <div className="relative z-10 p-6 md:p-8 max-w-2xl">
          {/* Zero-Pill Unboxed Metadata */}
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 mb-2">
            <span>{t('employerHubTag')}</span>
            <span aria-hidden="true">·</span>
            <span>{currentUser?.aadhaarVerified ? 'Verified Partner' : 'Employer Workspace'}</span>
            <span aria-hidden="true">·</span>
            <span>{companyTitle}</span>
          </div>

          <h1 className="text-2xl md:text-3xl font-bold font-display tracking-tight text-white mb-2 text-wrap balance">
            {t('hireLaborersTitle')}
          </h1>

          <p className="text-xs md:text-sm text-emerald-100/80 leading-relaxed mb-6">
            {t('hireLaborersSub')}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onOpenPostJob}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-600 rounded-xl shadow-md transition-all flex items-center gap-2 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t('postNewOpp')}</span>
            </button>

            <button
              onClick={onOpenApplicantManager}
              className="px-4 py-2.5 text-xs font-semibold text-emerald-100 bg-emerald-900/60 hover:bg-emerald-800/80 border border-emerald-700/60 rounded-xl transition-all flex items-center gap-2 shrink-0"
            >
              <Users className="w-4 h-4 text-emerald-400" />
              <span>
                {t('reviewApplicants')} ({pendingApps.length})
              </span>
            </button>

            {currentUser?.uid && (
              <button
                type="button"
                onClick={() => setShowEmployerReviewsModal(true)}
                className="px-4 py-2.5 text-xs font-semibold text-amber-100 bg-slate-900/70 hover:bg-slate-800/80 border border-amber-500/40 rounded-xl transition-all flex items-center gap-2 shrink-0"
              >
                <Camera className="w-4 h-4 text-amber-400" />
                <span>
                  {t('myProofReviewsBtn')} ({receivedFromWorkers.length + givenToWorkers.length})
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div ref={perfRef}>
        <Suspense
          fallback={
            <div className="h-[400px] w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                <p className="text-sm font-medium text-slate-500">
                  {t('loadingAnalytics') || 'Loading Analytics...'}
                </p>
              </div>
            </div>
          }
        >
          <EmployerPerformanceDashboard onOpenPostJob={onOpenPostJob} />
        </Suspense>
      </div>

      {/* Posted Job Opportunities Table */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-indigo-500" />
            <span>
              {t('myPostedOpps')} ({myPostedJobs.length})
            </span>
          </h2>

          <button
            onClick={onOpenPostJob}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> {t('postJob')}
          </button>
        </div>

        {myPostedJobs.length === 0 ? (
          <div className="text-center py-8 space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              You haven&apos;t posted any job shifts yet from this account.
            </p>
            <button
              type="button"
              onClick={onOpenPostJob}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Post Your First Shift</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {myPostedJobs.map((job) => {
              const jobApplicantsCount = applications.filter((a) => a.jobId === job.id).length;
              const isOpenStatus = job.status === 'open';
              const isConfirmingDelete = confirmDeleteId === job.id;

              return (
                <div
                  key={job.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        {job.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        ₹{job.payRateInr}/
                        {job.payType === 'daily'
                          ? 'day'
                          : job.payType === 'hourly'
                            ? 'hr'
                            : 'flat'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {job.neighborhood}, {job.city}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                          isOpenStatus
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {job.title}
                    </h3>

                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      Spots Filled: {job.spotsFilled}/{job.spotsTotal} · Applications:{' '}
                      {jobApplicantsCount} · Start: {job.startTime} ({job.duration})
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onEditJob && (
                      <button
                        type="button"
                        onClick={() => onEditJob(job)}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1"
                        title="Edit shift details"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        void updateEmployerJob(job.id, {
                          status: isOpenStatus ? 'cancelled' : 'open',
                        })
                      }
                      className="px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 border border-amber-200 dark:border-amber-800/50 rounded-lg transition-colors flex items-center gap-1"
                      title={isOpenStatus ? 'Pause / close shift' : 'Reopen shift'}
                    >
                      {isOpenStatus ? (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Close</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Reopen</span>
                        </>
                      )}
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void deleteEmployerJob(job.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!isAdmin && job.spotsFilled > 0}
                        onClick={() => setConfirmDeleteId(job.id)}
                        title={
                          !isAdmin && job.spotsFilled > 0
                            ? 'Cannot delete after workers have applied; close the shift instead.'
                            : 'Delete shift'
                        }
                        className="p-1.5 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 border border-rose-200 dark:border-rose-800/50 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={onOpenApplicantManager}
                      className="px-3.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      {t('manageApplicantsBtn')} ({jobApplicantsCount})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mutual Proof-Backed Reviews Corner */}
      <WorkReviewsCorner
        portal="employer"
        onOpenMyReviews={() => setShowEmployerReviewsModal(true)}
      />

      <UserReviewsModal
        isOpen={showEmployerReviewsModal && Boolean(currentUser?.uid)}
        onClose={() => setShowEmployerReviewsModal(false)}
        targetUid={currentUser?.uid || ''}
        targetName={currentUser?.name || ''}
        targetRole="employer"
      />
    </div>
  );
};

