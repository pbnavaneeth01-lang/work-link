import React, { useState, useEffect } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { useOptionalVoiceAgent } from '../../context/VoiceAgentContext';
import { ProofReview, WorkerApplication } from '../../types';
import type { SavedShiftSnapshot } from '../../lib/offlineShiftCache';
import { ProofReviewModal } from '../Reviews/ProofReviewModal';
import { ProofImageGallery, UserReviewsModal } from '../Reviews/UserReviewsModal';
import {
  Clock,
  X,
  Star,
  Download,
  ShieldCheck,
  Play,
  MapPin,
  Wrench,
  Wallet,
  WifiOff,
  HardDrive,
  BookmarkCheck,
  Trash2,
  Camera,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

const WorkerProofReviewBox: React.FC<{
  app: WorkerApplication;
  existingReview?: ProofReview;
  receivedReview?: ProofReview;
  onOpenProofModal: (app: WorkerApplication) => void;
}> = ({ app, existingReview, receivedReview, onOpenProofModal }) => {
  const { t } = useLanguage();

  return (
    <div className="mt-2.5 space-y-2">
      {existingReview ? (
        <div
          className={`p-3 rounded-xl border text-xs space-y-1.5 ${
            existingReview.verificationStatus === 'approved'
              ? 'bg-emerald-500/10 border-emerald-500/25'
              : existingReview.verificationStatus === 'rejected'
                ? 'bg-rose-500/10 border-rose-500/25'
                : 'bg-amber-500/10 border-amber-500/25'
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span className="flex items-center gap-1.5 text-slate-900 dark:text-white">
              {existingReview.verificationStatus === 'approved' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : existingReview.verificationStatus === 'rejected' ? (
                <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              )}
              <span>
                {existingReview.verificationStatus === 'approved'
                  ? t('verifiedEmployerReview')
                  : existingReview.verificationStatus === 'rejected'
                    ? t('proofReviewRejected')
                    : t('pendingAdminVerification')}
              </span>
            </span>
            <span className="font-bold font-mono text-amber-600 dark:text-amber-400">
              {existingReview.rating} ★
            </span>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-300 italic">
            &ldquo;<TranslatedText text={existingReview.comment} />&rdquo;
          </p>

          {existingReview.rejectionReason && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
              {t('reasonPrefix')}: <TranslatedText text={existingReview.rejectionReason} />
            </p>
          )}

          {existingReview.proofImages.length > 0 && (
            <div className="pt-1">
              <ProofImageGallery images={existingReview.proofImages} compact />
            </div>
          )}

          {existingReview.verificationStatus === 'rejected' && (
            <button
              type="button"
              onClick={() => onOpenProofModal(app)}
              className="w-full mt-1 py-1.5 text-[11px] font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg flex items-center justify-center gap-1.5"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{t('resubmitProofBtn')}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs space-y-2">
          <div className="font-semibold text-slate-900 dark:text-white">
            {t('rateEmployerTitle')} (<TranslatedText text={app.employerName} />)
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            {t('uploadProofHint')}
          </p>
          <button
            type="button"
            onClick={() => onOpenProofModal(app)}
            className="w-full py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-xs"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{t('uploadProofRateBtn')}</span>
          </button>
        </div>
      )}

      {receivedReview &&
        (receivedReview.verificationStatus === 'approved' ||
          receivedReview.verificationStatus === 'pending') && (
          <div
            className={`p-3 rounded-xl border text-xs space-y-1.5 ${
              receivedReview.verificationStatus === 'approved'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 font-bold text-[11px]">
              <span className="flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-current text-amber-400" />
                <span>
                  {receivedReview.verificationStatus === 'approved'
                    ? t('verifiedEmployerRatingReceived')
                    : t('employerFeedbackOnShift')}{' '}
                  ({receivedReview.rating}★)
                </span>
              </span>
              <span className="text-[10px] font-medium opacity-85">
                {receivedReview.verificationStatus === 'approved'
                  ? t('verifiedProofBadge')
                  : t('pendingAdminVerification')}
              </span>
            </div>
            <p className="text-[11px] italic">
              &ldquo;<TranslatedText text={receivedReview.comment} />&rdquo;
            </p>
            {receivedReview.proofImages.length > 0 && (
              <div className="pt-1">
                <ProofImageGallery images={receivedReview.proofImages} compact />
              </div>
            )}
          </div>
        )}
    </div>
  );
};

const CachedShiftDetailsBlock: React.FC<{ snapshot?: SavedShiftSnapshot }> = ({ snapshot }) => {
  const { t } = useLanguage();
  if (!snapshot) return null;

  return (
    <div className="mt-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
      <div className="flex items-start gap-1.5">
        <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <span>
          <strong className="text-slate-800 dark:text-slate-200">
            <TranslatedText text={snapshot.neighborhood} />, <TranslatedText text={snapshot.city} />
          </strong>
          {snapshot.address && snapshot.address !== `${snapshot.neighborhood}, ${snapshot.city}`
            ? (
              <>
                {' — '}
                <TranslatedText text={snapshot.address} />
              </>
            )
            : ''}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-1 font-mono">
          <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
          <TranslatedText text={snapshot.startTime} /> (<TranslatedText text={snapshot.duration} />)
        </span>
        <span className="flex items-center gap-1">
          <Wallet className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
          <TranslatedText text={snapshot.payoutSchedule} />
        </span>
      </div>

      {snapshot.requiredGear.length > 0 && (
        <div className="flex items-start gap-1.5">
          <Wrench className="w-3 h-3 text-slate-500 shrink-0 mt-0.5" />
          <span>
            {t('gearPrefix')}:{' '}
            {snapshot.requiredGear.map((g, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && ', '}
                <TranslatedText text={g} />
              </React.Fragment>
            ))}
          </span>
        </div>
      )}

      {snapshot.description && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-200/60 dark:border-slate-800">
          <TranslatedText text={snapshot.description} />
        </p>
      )}
    </div>
  );
};

export const WorkerShiftsTracker: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const {
    currentUser,
    applications,
    reviews,
    workerProfile,
    startShiftCheckIn,
    cancelApplication,
    showToast,
    isOnline,
    savedShifts,
    pendingSyncCount,
    lastCachedAt,
    togglePinShiftOffline,
  } = useWorkLink();
  const { t } = useLanguage();
  const voiceAgent = useOptionalVoiceAgent();
  const [localTab, setLocalTab] = useState<'shifts' | 'cached'>('shifts');
  const activeTab = voiceAgent ? voiceAgent.shiftsActiveTab : localTab;
  const setActiveTab = (tab: 'shifts' | 'cached') => {
    if (voiceAgent) voiceAgent.setShiftsActiveTab(tab);
    else setLocalTab(tab);
  };
  const [reviewingApp, setReviewingApp] = useState<WorkerApplication | null>(null);
  const [showMyReviewsModal, setShowMyReviewsModal] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || !voiceAgent) return;
    if (voiceAgent.formSession?.formType === 'proof_review' && !reviewingApp) {
      const eligible = applications.find(
        (a) =>
          a.status === 'shift_completed' &&
          !reviews.some(
            (r) =>
              r.applicationId === a.id &&
              r.reviewerUid === currentUser?.uid &&
              r.verificationStatus !== 'rejected'
          )
      );
      if (eligible) setReviewingApp(eligible);
    }
  }, [isOpen, voiceAgent?.formSession?.formType, applications, reviews, currentUser?.uid, reviewingApp]);

  if (!isOpen) return null;

  const totalEarned = applications
    .filter((a) => a.status === 'shift_completed')
    .reduce((acc, curr) => acc + (curr.amountEarnedInr || 0), 0);

  const completedCount = applications.filter((a) => a.status === 'shift_completed').length;

  const snapshotByJobId = new Map<string, SavedShiftSnapshot>();
  for (const snap of savedShifts) {
    snapshotByJobId.set(snap.jobId, snap);
  }

  const cachedTimeLabel = lastCachedAt
    ? new Date(lastCachedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : t('justNow');

  const formatAppStatus = (status: string) => {
    const key = `status_${status}`;
    const resolved = t(key);
    return resolved !== key ? resolved : status.replace('_', ' ').toUpperCase();
  };

  const handleExportEarningsReport = () => {
    const lines = [
      'Job Title,Employer,Applied Date,Status,Estimated Pay (INR ₹),Payout Status',
      ...applications.map(
        (a) =>
          `"${a.jobTitle}","${a.employerName}",${a.appliedAt},${a.status},₹${a.amountEarnedInr || 0},${a.payoutStatus || 'pending'}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `worklink_earnings_report_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    showToast(t('earningsExportedToast'));
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 max-w-md w-full h-full p-6 shadow-2xl overflow-y-auto flex flex-col justify-between space-y-6">
        {/* Header */}
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>{t('shiftsTrackerTitle')}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('shiftsTrackerSub')}
              </p>
            </div>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label={t('closeLabel')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Offline Vault Status Strip */}
          <div
            className={`mt-4 p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              !isOnline
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {!isOnline ? (
                <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <HardDrive className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-semibold truncate">
                  {!isOnline
                    ? t('offlineModeViewingCache')
                    : `${t('offlineVaultReady')} · ${t('shiftsCachedCount', { count: savedShifts.length })}`}
                </div>
                <div className="text-[10px] opacity-80 font-mono">
                  {t('lastSnapshotLabel')}: {cachedTimeLabel}
                  {pendingSyncCount > 0 ? ` · ${pendingSyncCount} ${t('pendingSyncLabel')}` : ''}
                </div>
              </div>
            </div>
          </div>

          {/* Earnings Stats Cards */}
          <div className="grid grid-cols-2 gap-3 my-5">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-emerald-50/50 dark:bg-slate-800/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">{t('totalEarned')}</div>
              <div className="text-2xl font-bold font-display text-slate-900 dark:text-white tabular-nums mt-1 flex items-center">
                ₹{totalEarned.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono mt-1 font-semibold">
                {t('demoLedgerNote')}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">{t('shiftsCompleted')}</div>
              <div className="text-2xl font-bold font-display text-slate-900 dark:text-white tabular-nums mt-1">
                {completedCount}
              </div>
              <div className="text-[10px] text-amber-500 font-mono mt-1 font-semibold">
                {workerProfile.rating > 0
                  ? `${workerProfile.rating.toFixed(1)} ★ ${t('workerRatingLabel')}`
                  : t('noRatingsYet')}
              </div>
              {currentUser?.uid && (
                <button
                  type="button"
                  onClick={() => setShowMyReviewsModal(true)}
                  className="mt-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <Camera className="w-3 h-3" />
                  <span>{t('myProofReviewsBtn')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Tab Switcher: My Shifts vs Saved Offline Vault */}
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold mb-4">
            <button
              type="button"
              onClick={() => setActiveTab('shifts')}
              className={`flex-1 py-1.5 px-3 rounded-lg transition-all ${
                activeTab === 'shifts'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t('shiftLogHeader')} ({applications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cached')}
              className={`flex-1 py-1.5 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'cached'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('savedOfflineTab')} ({savedShifts.length})</span>
            </button>
          </div>

          {/* Tab 1: Applications & Shifts Stack (with Full Cached Shift Details) */}
          {activeTab === 'shifts' ? (
            <div className="space-y-4">
              {applications.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">{t('noShiftApps')}</div>
              ) : (
                applications.map((app) => {
                  const snapshot = snapshotByJobId.get(app.jobId);
                  const authoredReview = reviews.find(
                    (r) => r.applicationId === app.id && r.reviewerUid === currentUser?.uid
                  );
                  const receivedReview = reviews.find(
                    (r) =>
                      r.applicationId === app.id &&
                      r.revieweeUid === currentUser?.uid &&
                      r.verificationStatus !== 'rejected'
                  );
                  return (
                    <div
                      key={app.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-900 dark:text-white">
                          <TranslatedText text={app.jobTitle} />
                        </span>
                        <span
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded shrink-0 ${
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

                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="truncate">
                            <TranslatedText text={app.employerName} />
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                            ₹{app.amountEarnedInr}
                          </span>
                        </div>
                        {app.payoutStatus === 'released_demo' ? (
                          <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                            {t('demoPayoutReleased')}
                          </span>
                        ) : snapshot ? (
                          <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                            {t('cachedLabel')}
                          </span>
                        ) : null}
                      </div>

                      {/* Full Offline Shift Details (Address, Start Time, Gear, Payout) */}
                      <CachedShiftDetailsBlock snapshot={snapshot} />

                      {/* Worker Shift Start / Check-In Button */}
                      {app.status === 'approved' && (
                        <button
                          onClick={() => void startShiftCheckIn(app.id)}
                          className="w-full mt-2 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>
                            {isOnline ? t('startCheckInBtn') : `${t('startCheckInBtn')} (${t('offlineWord')})`}
                          </span>
                        </button>
                      )}

                      {(app.status === 'pending' || app.status === 'approved') && (
                        <button
                          type="button"
                          onClick={() => void cancelApplication(app.id)}
                          className="w-full py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 border border-rose-200 dark:border-rose-800/50 rounded-xl transition-colors"
                        >
                          {t('cancelApplicationBtn')}
                        </button>
                      )}

                      {app.status === 'shift_started' && app.checkInTime && (
                        <div className="mt-2 p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-[11px] text-indigo-700 dark:text-indigo-300 font-mono flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-indigo-500" /> {t('checkInVerified')}
                          </span>
                          <span className="font-bold">{app.checkInTime}</span>
                        </div>
                      )}

                      {/* Proof-Image Employer Review section when shift is completed */}
                      {app.status === 'shift_completed' && (
                        <WorkerProofReviewBox
                          app={app}
                          existingReview={authoredReview}
                          receivedReview={receivedReview}
                          onOpenProofModal={(targetApp) => setReviewingApp(targetApp)}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* Tab 2: Complete Offline Shift Vault (Applied + Pinned Shifts) */
            <div className="space-y-4">
              {savedShifts.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  {t('savedOfflineEmptyHint')}
                </div>
              ) : (
                savedShifts.map((snap) => (
                  <div
                    key={snap.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          <TranslatedText text={snap.title} />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <TranslatedText text={snap.employerCompany} /> · ₹{snap.payRateInr}{' '}
                          {snap.payType === 'daily'
                            ? t('perDaySlash')
                            : snap.payType === 'hourly'
                              ? t('perHrSlash')
                              : t('perFlatSlash')}
                        </div>
                      </div>

                      {snap.isPinned && !snap.applicationStatus && (
                        <button
                          type="button"
                          onClick={() => togglePinShiftOffline(snap.jobId)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title={t('removeOfflineBookmark')}
                          aria-label={t('removeOfflineBookmark')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <CachedShiftDetailsBlock snapshot={snap} />
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={handleExportEarningsReport}
            className="w-full py-2.5 text-xs font-semibold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t('downloadEarningsCsv')}</span>
          </button>
        </div>
      </div>

      <ProofReviewModal
        isOpen={Boolean(reviewingApp)}
        application={reviewingApp}
        onClose={() => setReviewingApp(null)}
      />

      <UserReviewsModal
        isOpen={showMyReviewsModal && Boolean(currentUser?.uid)}
        onClose={() => setShowMyReviewsModal(false)}
        targetUid={currentUser?.uid || ''}
        targetName={currentUser?.name || ''}
        targetRole="worker"
      />
    </div>
  );
};
