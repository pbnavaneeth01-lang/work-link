/**
 * @file UserReviewsModal.tsx
 * @description Mutual proof-backed review viewer allowing both Workers and Employers
 * to inspect star ratings, written feedback, verification status, and click-to-zoom
 * proof images uploaded for completed shifts.
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Star,
  ShieldCheck,
  Clock,
  Camera,
  ZoomIn,
  AlertCircle,
  MessageSquare,
  ImageOff,
} from 'lucide-react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { computeApprovedRatingStats } from '../../services/ReviewService';
import type { ProofImageMeta, ProofReview } from '../../types';

export const ProofImageGallery: React.FC<{
  images: ProofImageMeta[];
  compact?: boolean;
}> = ({ images, compact = false }) => {
  const { t } = useLanguage();
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);
  const [zoomName, setZoomName] = useState<string>('');
  const [brokenKeys, setBrokenKeys] = useState<Record<string, boolean>>({});

  if (!images || images.length === 0) return null;

  return (
    <>
      <div className="space-y-1">
        <div className="flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
          <Camera className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            {t('proofAttachedLabel')} ({images.length}) · {t('tapPhotoToZoom')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {images.map((img) => {
            const key = img.storagePath || img.url;
            const isBroken = Boolean(brokenKeys[key]);
            return (
              <button
                key={key}
                type="button"
                disabled={isBroken}
                onClick={() => {
                  if (isBroken) return;
                  setZoomUrl(img.url);
                  setZoomName(img.fileName || t('proofAttachedLabel'));
                }}
                title={img.fileName || t('tapPhotoToZoom')}
                aria-label={`${t('proofAttachedLabel')}: ${img.fileName || 'proof'}`}
                className={`relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                  compact ? 'w-12 h-12' : 'w-16 h-16'
                }`}
              >
                {isBroken ? (
                  <span className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-1">
                    <ImageOff className="w-4 h-4" />
                  </span>
                ) : (
                  <>
                    <img
                      src={img.url}
                      alt={img.fileName || t('proofAttachedLabel')}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenKeys((prev) => ({ ...prev, [key]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute inset-0 bg-slate-950/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <ZoomIn className="w-4 h-4 text-white" />
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {zoomUrl && (
        <div
          onClick={() => setZoomUrl(null)}
          className="fixed inset-0 z-[80] bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setZoomUrl(null)}
            aria-label={t('closeLabel')}
            className="mb-3 self-end px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700 flex items-center gap-1"
          >
            <X className="w-4 h-4" />
            <span>{t('closeLabel')}</span>
          </button>
          <img
            src={zoomUrl}
            alt={zoomName}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[82vh] rounded-xl border border-slate-700 shadow-2xl object-contain bg-white"
          />
          {zoomName && (
            <span className="mt-2 text-xs text-slate-300 font-mono">{zoomName}</span>
          )}
        </div>
      )}
    </>
  );
};

export const UserReviewsModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  targetUid: string;
  targetName: string;
  targetRole?: 'worker' | 'employer';
  initialTab?: 'received' | 'given';
}> = ({
  isOpen,
  onClose,
  targetUid,
  targetName,
  targetRole = 'employer',
  initialTab = 'received',
}) => {
  const { reviews, currentUser, isAdmin } = useWorkLink();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'received' | 'given'>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab, targetUid]);

  if (!isOpen || !targetUid) return null;

  const isSelf = Boolean(currentUser?.uid && currentUser.uid === targetUid);
  const stats = computeApprovedRatingStats(reviews, targetUid);

  const receivedReviews: ProofReview[] = reviews.filter((r) => {
    if (r.revieweeUid !== targetUid) return false;
    if (r.verificationStatus === 'approved') return true;
    if (r.verificationStatus === 'pending' && (isSelf || isAdmin || r.reviewerUid === currentUser?.uid)) {
      return true;
    }
    if (r.verificationStatus === 'rejected' && isAdmin) return true;
    return false;
  });

  const givenReviews: ProofReview[] = reviews.filter((r) => {
    if (r.reviewerUid !== targetUid) return false;
    if (r.verificationStatus === 'approved') return true;
    return isSelf || isAdmin;
  });

  const visibleReviews = activeTab === 'received' ? receivedReviews : givenReviews;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
              <span className="truncate">
                <TranslatedText text={targetName || t('employerFallback')} />
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('reviewsAndProofsTitle')} ·{' '}
              {targetRole === 'worker' ? t('workerRoleTitle') : t('employerRoleTitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeLabel')}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Verified Rating Summary */}
        <div className="p-3.5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/50 bg-emerald-50/70 dark:bg-emerald-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 font-mono font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{stats.count > 0 ? `${stats.average.toFixed(1)}` : t('newLabel')}</span>
            </div>
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-100">
                {t('verifiedReviewsSummary', { count: stats.count })}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                {t('allShiftsProofPolicy')}
              </div>
            </div>
          </div>
        </div>

        {/* Switch Received vs Given when viewing own profile or when target has given reviews */}
        {(isSelf || givenReviews.length > 0) && (
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('received')}
              className={`flex-1 py-1.5 px-3 rounded-lg transition-all ${
                activeTab === 'received'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t('receivedReviewsTab')} ({receivedReviews.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('given')}
              className={`flex-1 py-1.5 px-3 rounded-lg transition-all ${
                activeTab === 'given'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t('givenReviewsTab')} ({givenReviews.length})
            </button>
          </div>
        )}

        {/* Review Cards */}
        {visibleReviews.length === 0 ? (
          <div className="text-center py-8 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 space-y-1.5">
            <MessageSquare className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t('noReviewsYetForUser')}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {t('noReviewsHintForUser')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleReviews.map((review) => {
              const statusColor =
                review.verificationStatus === 'approved'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                  : review.verificationStatus === 'rejected'
                    ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25';

              return (
                <div
                  key={review.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                        <span>
                          {activeTab === 'received' ? (
                            <>
                              {t('writtenByPrefix')}:{' '}
                              <TranslatedText text={review.reviewerName} />
                            </>
                          ) : (
                            <>
                              {t('toParticipantPrefix')}:{' '}
                              <TranslatedText text={review.revieweeName} />
                            </>
                          )}
                        </span>
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                          {review.reviewerRole === 'employer'
                            ? t('employerRoleTitle')
                            : t('workerRoleTitle')}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('fromShiftPrefix')}: <TranslatedText text={review.jobTitle} /> ·{' '}
                        {new Date(review.createdAt).toLocaleDateString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono font-bold">
                        {review.rating} ★
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold flex items-center gap-1 ${statusColor}`}
                      >
                        {review.verificationStatus === 'approved' ? (
                          <>
                            <ShieldCheck className="w-3 h-3" />
                            <span>{t('verifiedProofBadge')}</span>
                          </>
                        ) : review.verificationStatus === 'rejected' ? (
                          <>
                            <AlertCircle className="w-3 h-3" />
                            <span>{t('proofReviewRejected')}</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>{t('pendingAdminVerification')}</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed italic">
                    &ldquo;<TranslatedText text={review.comment} />&rdquo;
                  </p>

                  {review.rejectionReason && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                      {t('reasonPrefix')}: <TranslatedText text={review.rejectionReason} />
                    </p>
                  )}

                  <ProofImageGallery images={review.proofImages} />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
