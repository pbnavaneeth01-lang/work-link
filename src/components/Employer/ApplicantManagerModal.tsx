import React, { useState } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { useOptionalVoiceAgent } from '../../context/VoiceAgentContext';
import { computeApprovedRatingStats } from '../../services/ReviewService';
import type { WorkerApplication } from '../../types';
import { ProofReviewModal } from '../Reviews/ProofReviewModal';
import { ProofImageGallery, UserReviewsModal } from '../Reviews/UserReviewsModal';
import {
  UserCheck,
  CheckCircle2,
  X,
  Check,
  Clock,
  Camera,
  Star,
  AlertCircle,
  ShieldCheck,
  Search,
} from 'lucide-react';

export const ApplicantManagerModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const {
    currentUser,
    applications,
    reviews,
    approveWorkerApplication,
    rejectWorkerApplication,
    completeWorkerShift,
  } = useWorkLink();
  const { t } = useLanguage();
  const voiceAgent = useOptionalVoiceAgent();

  const [localSearch, setLocalSearch] = useState('');
  const searchTerm = (voiceAgent ? voiceAgent.applicantSearchQuery : localSearch).trim().toLowerCase();
  const setSearchTerm = (val: string) => {
    if (voiceAgent) voiceAgent.setApplicantSearchQuery(val);
    else setLocalSearch(val);
  };

  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [reviewingApp, setReviewingApp] = useState<WorkerApplication | null>(null);
  const [reviewsTarget, setReviewsTarget] = useState<{
    uid: string;
    name: string;
    role: 'worker' | 'employer';
  } | null>(null);

  if (!isOpen) return null;

  const matchesSearch = (a: WorkerApplication) =>
    !searchTerm ||
    a.workerName.toLowerCase().includes(searchTerm) ||
    a.jobTitle.toLowerCase().includes(searchTerm);

  const pendingApps = applications.filter((a) => a.status === 'pending' && matchesSearch(a));
  const approvedApps = applications.filter(
    (a) => (a.status === 'approved' || a.status === 'shift_started') && matchesSearch(a)
  );
  const completedApps = applications.filter((a) => a.status === 'shift_completed' && matchesSearch(a));

  const getWorkerReviewSummary = (workerUid: string) => {
    const stats = computeApprovedRatingStats(reviews, workerUid);
    const visibleCount = reviews.filter(
      (r) =>
        r.revieweeUid === workerUid &&
        (r.verificationStatus === 'approved' || r.reviewerUid === currentUser?.uid)
    ).length;
    return { stats, visibleCount };
  };

  const handleMarkShiftComplete = async (app: WorkerApplication) => {
    setBusyAppId(app.id);
    try {
      const ok = await completeWorkerShift(app.id);
      if (ok) {
        setReviewingApp({ ...app, status: 'shift_completed' });
      }
    } finally {
      setBusyAppId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 max-h-[85vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>{t('applicantManagerTitle')}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Review worker quick-applies, inspect proof-backed worker reviews, complete shifts, and attach proof reviews.
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label={t('closeLabel')}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Applicants */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={voiceAgent ? voiceAgent.applicantSearchQuery : localSearch}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search applicants by worker name or job title..."
            className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Clear applicant search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Pending Applicants Section */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white font-display border-b border-slate-100 dark:border-slate-800 pb-1">
            {t('pendingApplies')} ({pendingApps.length})
          </h3>

          {pendingApps.length === 0 ? (
            <div className="text-xs text-slate-400 py-3 italic">
              {t('noPendingApplies')}
            </div>
          ) : (
            pendingApps.map((app) => {
              const { stats, visibleCount } = getWorkerReviewSummary(app.workerUid);
              return (
                <div
                  key={app.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                      <span>{app.workerName}</span>
                      {app.workerPhone && (
                        <span className="text-[10px] font-mono font-normal text-slate-500 dark:text-slate-400">
                          ({app.workerPhone})
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setReviewsTarget({
                            uid: app.workerUid,
                            name: app.workerName,
                            role: 'worker',
                          })
                        }
                        className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[10px] font-semibold text-amber-700 dark:text-amber-300 hover:underline flex items-center gap-1"
                      >
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>
                          {stats.count > 0
                            ? `${stats.average.toFixed(1)} ★ · ${t('workerPastReviewsBtn')} (${visibleCount})`
                            : `${t('workerPastReviewsBtn')} (${visibleCount})`}
                        </span>
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t('appliedForLabel')}{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {app.jobTitle}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {t('verifiedSkillsLabel')}{' '}
                      {app.workerSkills && app.workerSkills.length > 0
                        ? app.workerSkills.join(', ')
                        : 'Not listed'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void rejectWorkerApplication(app.id)}
                      className="px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 rounded-xl transition-colors"
                    >
                      Decline
                    </button>
                    <button
                      onClick={() => void approveWorkerApplication(app.id)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-xs transition-colors flex items-center gap-1.5 shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('approveWorkerBtn')}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Approved Shifts & Completion Verification */}
        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white font-display border-b border-slate-100 dark:border-slate-800 pb-1">
            {t('activeApprovedShifts')} ({approvedApps.length})
          </h3>

          {approvedApps.length === 0 ? (
            <div className="text-xs text-slate-400 py-3 italic">
              {t('noActiveShifts')}
            </div>
          ) : (
            approvedApps.map((app) => {
              const { stats, visibleCount } = getWorkerReviewSummary(app.workerUid);
              return (
                <div
                  key={app.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                        <span>
                          {app.workerName} ({app.jobTitle})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setReviewsTarget({
                              uid: app.workerUid,
                              name: app.workerName,
                              role: 'worker',
                            })
                          }
                          className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                        >
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>
                            {stats.count > 0
                              ? `${stats.average.toFixed(1)} ★ (${visibleCount})`
                              : `${t('workerPastReviewsBtn')} (${visibleCount})`}
                          </span>
                        </button>
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono mt-0.5 flex items-center gap-2">
                        <span>
                          Status:{' '}
                          {app.status === 'shift_started'
                            ? 'Shift Check-In Active'
                            : 'Shift Approved'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          ₹{app.amountEarnedInr} Demo payout pending
                        </span>
                      </div>
                      {app.checkInTime && (
                        <div className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
                          Worker Check-In Timestamp: {app.checkInTime}
                        </div>
                      )}
                    </div>

                    {app.status === 'shift_started' ? (
                      <button
                        type="button"
                        disabled={busyAppId === app.id}
                        onClick={() => void handleMarkShiftComplete(app)}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {busyAppId === app.id
                            ? 'Completing...'
                            : `${t('verifyWorkReleasePay')} (₹${app.amountEarnedInr})`}
                        </span>
                      </button>
                    ) : (
                      <span className="px-3 py-1.5 text-[11px] font-mono font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg shrink-0 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Awaiting worker check-in</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Verified Completed Shifts */}
        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white font-display border-b border-slate-100 dark:border-slate-800 pb-1">
            {t('verifiedCompletedShifts')} ({completedApps.length})
          </h3>

          {completedApps.length === 0 ? (
            <div className="text-xs text-slate-400 py-2 italic">
              No completed shifts yet.
            </div>
          ) : (
            completedApps.map((app) => {
              const authoredReview = reviews.find(
                (r) => r.applicationId === app.id && r.reviewerUid === currentUser?.uid
              );
              const receivedReview = reviews.find(
                (r) =>
                  r.applicationId === app.id &&
                  r.revieweeUid === currentUser?.uid &&
                  r.verificationStatus !== 'rejected'
              );
              const { visibleCount } = getWorkerReviewSummary(app.workerUid);

              return (
                <div
                  key={app.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 text-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                        <span>
                          {app.workerName} ({app.jobTitle})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setReviewsTarget({
                              uid: app.workerUid,
                              name: app.workerName,
                              role: 'worker',
                            })
                          }
                          className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          {t('workerPastReviewsBtn')} ({visibleCount})
                        </button>
                      </div>
                      <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                        ₹{app.amountEarnedInr} Demo payout released
                      </div>
                    </div>

                    {(!authoredReview || authoredReview.verificationStatus === 'rejected') && (
                      <button
                        type="button"
                        onClick={() => setReviewingApp(app)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg flex items-center gap-1.5 shrink-0"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>
                          {authoredReview?.verificationStatus === 'rejected'
                            ? t('resubmitProofBtn')
                            : 'Upload Proof & Review Worker'}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Employer's own review of Worker + Proof Photos */}
                  {authoredReview && (
                    <div
                      className={`p-3 rounded-xl border space-y-1.5 ${
                        authoredReview.verificationStatus === 'approved'
                          ? 'bg-emerald-500/10 border-emerald-500/25'
                          : authoredReview.verificationStatus === 'rejected'
                            ? 'bg-rose-500/10 border-rose-500/25'
                            : 'bg-amber-500/10 border-amber-500/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-[11px]">
                        <span className="flex items-center gap-1.5 text-slate-900 dark:text-white">
                          <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          <span>{t('employerReviewForWorker')}</span>
                        </span>
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                          {authoredReview.rating} ★ ({authoredReview.verificationStatus})
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-700 dark:text-slate-300 italic">
                        &ldquo;<TranslatedText text={authoredReview.comment} />&rdquo;
                      </p>
                      {authoredReview.rejectionReason && (
                        <div className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {t('reasonPrefix')}: {authoredReview.rejectionReason}
                          </span>
                        </div>
                      )}
                      {authoredReview.proofImages.length > 0 && (
                        <div className="pt-1">
                          <ProofImageGallery images={authoredReview.proofImages} compact />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Worker's review about Employer + Proof Photos */}
                  {receivedReview ? (
                    <div
                      className={`p-3 rounded-xl border space-y-1.5 ${
                        receivedReview.verificationStatus === 'approved'
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                          : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-[11px]">
                        <span className="flex items-center gap-1.5 text-slate-900 dark:text-white">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>{t('workerReviewForEmployer')}</span>
                        </span>
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                          {receivedReview.rating} ★ (
                          {receivedReview.verificationStatus === 'approved'
                            ? t('verifiedProofBadge')
                            : t('pendingAdminVerification')}
                          )
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-700 dark:text-slate-300 italic">
                        &ldquo;<TranslatedText text={receivedReview.comment} />&rdquo;
                      </p>
                      {receivedReview.proofImages.length > 0 && (
                        <div className="pt-1">
                          <ProofImageGallery images={receivedReview.proofImages} compact />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 italic">
                      {t('awaitingWorkerReviewHint')}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <ProofReviewModal
        isOpen={Boolean(reviewingApp)}
        application={reviewingApp}
        onClose={() => setReviewingApp(null)}
      />

      <UserReviewsModal
        isOpen={Boolean(reviewsTarget)}
        onClose={() => setReviewsTarget(null)}
        targetUid={reviewsTarget?.uid || ''}
        targetName={reviewsTarget?.name || ''}
        targetRole={reviewsTarget?.role || 'worker'}
      />
    </div>
  );
};


