/**
 * @file AdminVerificationPanel.tsx
 * @description Admin Verification Center accessible strictly to authorized WorkLink
 * administrators (`isAdmin === true`). Provides proof-image review inspection, approve/reject
 * moderation with mandatory rejection reasons, and pending account verification approvals.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Star,
  UserCheck,
  X,
  XCircle,
  ImageOff,
} from 'lucide-react';
import { useWorkLink } from '../../context/WorkLinkContext';
import type { ProofReview, ReviewVerificationStatus, UserAccount } from '../../types';

export const AdminVerificationPanel: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const {
    isAdmin,
    reviews,
    moderateProofReview,
    fetchPendingVerificationUsers,
    moderateUserVerification,
    showToast,
  } = useWorkLink();

  const [activeTab, setActiveTab] = useState<'reviews' | 'accounts'>('reviews');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>(
    'pending'
  );
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [brokenProofKeys, setBrokenProofKeys] = useState<Record<string, boolean>>({});

  const [pendingUsers, setPendingUsers] = useState<UserAccount[]>([]);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(false);
  const [busyUserUid, setBusyUserUid] = useState<string | null>(null);

  const loadPendingUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    try {
      const users = await fetchPendingVerificationUsers();
      setPendingUsers(users);
    } catch {
      showToast('Failed to load pending user verification requests.', 'error');
    } finally {
      setLoadingUsers(false);
    }
  }, [isAdmin, fetchPendingVerificationUsers, showToast]);

  useEffect(() => {
    if (isOpen && isAdmin && activeTab === 'accounts') {
      void loadPendingUsers();
    }
  }, [isOpen, isAdmin, activeTab, loadPendingUsers]);

  if (!isOpen || !isAdmin) return null;

  const counts = {
    pending: reviews.filter((r) => r.verificationStatus === 'pending').length,
    approved: reviews.filter((r) => r.verificationStatus === 'approved').length,
    rejected: reviews.filter((r) => r.verificationStatus === 'rejected').length,
    all: reviews.length,
  };

  const filteredReviews =
    statusFilter === 'all'
      ? reviews
      : reviews.filter((r) => r.verificationStatus === statusFilter);

  const handleDecision = async (
    review: ProofReview,
    decision: 'approved' | 'rejected'
  ) => {
    if (decision === 'rejected' && rejectionReason.trim().length < 3) {
      showToast('Please enter a rejection reason (at least 3 characters).', 'warning');
      return;
    }

    setBusyReviewId(review.id);
    try {
      await moderateProofReview(
        review,
        decision,
        decision === 'rejected' ? rejectionReason.trim() : undefined
      );
      setRejectingId(null);
      setRejectionReason('');
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Moderation request failed.',
        'error'
      );
    } finally {
      setBusyReviewId(null);
    }
  };

  const handleUserDecision = async (uid: string, approve: boolean) => {
    setBusyUserUid(uid);
    try {
      await moderateUserVerification(uid, approve);
      setPendingUsers((prev) => prev.filter((u) => u.uid !== uid));
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update account verification.',
        'error'
      );
    } finally {
      setBusyUserUid(null);
    }
  };

  const statusBadgeClass = (status: ReviewVerificationStatus) => {
    if (status === 'approved') {
      return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
    }
    if (status === 'rejected') {
      return 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30';
    }
    return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-5 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Admin Verification Center</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Inspect shift proof photos before ratings go live and review account badge requests.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin panel"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Section Switcher */}
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`flex-1 py-2 px-3 rounded-lg transition-all ${
              activeTab === 'reviews'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Proof Reviews ({counts.pending} pending)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('accounts')}
            className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'accounts'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Account Verifications</span>
          </button>
        </div>

        {activeTab === 'reviews' ? (
          <div className="space-y-4">
            {/* Status Filter Segmented Control */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg font-semibold capitalize border transition-colors ${
                    statusFilter === status
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {status} ({counts[status]})
                </button>
              ))}
            </div>

            {filteredReviews.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No {statusFilter === 'all' ? '' : statusFilter} proof reviews found right now.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredReviews.map((review) => {
                  const isBusy = busyReviewId === review.id;
                  const isRejecting = rejectingId === review.id;
                  return (
                    <div
                      key={review.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <span>{review.jobTitle}</span>
                            <span className="font-mono text-amber-500 flex items-center gap-0.5">
                              {review.rating} <Star className="w-3.5 h-3.5 fill-current" />
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            By <strong className="text-slate-700 dark:text-slate-200">{review.reviewerName}</strong> ({review.reviewerRole}) · About{' '}
                            <strong className="text-slate-700 dark:text-slate-200">{review.revieweeName}</strong>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${statusBadgeClass(
                            review.verificationStatus
                          )}`}
                        >
                          {review.verificationStatus}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200/70 dark:border-slate-800">
                        “{review.comment}”
                      </p>

                      {review.rejectionReason && (
                        <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                          Rejection reason: {review.rejectionReason}
                        </div>
                      )}

                      {/* Proof Images */}
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                          Submitted Proof Photos ({review.proofImages.length})
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {review.proofImages.map((img) => {
                            const key = img.storagePath || img.url;
                            const isBroken = Boolean(brokenProofKeys[key]);
                            return (
                              <button
                                key={key}
                                type="button"
                                disabled={isBroken}
                                onClick={() => {
                                  if (!isBroken) setLightboxUrl(img.url);
                                }}
                                className="relative group w-20 h-20 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900"
                                title={`Inspect ${img.fileName}`}
                              >
                                {isBroken ? (
                                  <span className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-[10px] gap-1">
                                    <ImageOff className="w-4 h-4" />
                                    <span>Unavailable</span>
                                  </span>
                                ) : (
                                  <>
                                    <img
                                      src={img.url}
                                      alt={img.fileName}
                                      referrerPolicy="no-referrer"
                                      onError={() =>
                                        setBrokenProofKeys((prev) => ({ ...prev, [key]: true }))
                                      }
                                      className="w-full h-full object-cover group-hover:opacity-80 transition-opacity"
                                    />
                                    <span className="absolute bottom-1 right-1 p-1 rounded bg-slate-950/75 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                      <Eye className="w-3 h-3" />
                                    </span>
                                  </>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Moderation Controls */}
                      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                        {isRejecting ? (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={rejectionReason}
                              onChange={(e) => setRejectionReason(e.target.value)}
                              placeholder="Enter clear reason (e.g. Blurry photo / unrelated image)..."
                              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingId(null);
                                  setRejectionReason('');
                                }}
                                className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDecision(review, 'rejected')}
                                className="px-3 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-lg flex items-center gap-1"
                              >
                                {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                                <span>Confirm Reject</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {review.verificationStatus !== 'rejected' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectingId(review.id);
                                  setRejectionReason('');
                                }}
                                className="px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg flex items-center gap-1.5"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject Proof</span>
                              </button>
                            )}
                            {review.verificationStatus !== 'approved' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDecision(review, 'approved')}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg flex items-center gap-1.5"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                                <span>Approve &amp; Publish Rating</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Users awaiting verification badge review ({pendingUsers.length})
              </span>
              <button
                type="button"
                onClick={() => void loadPendingUsers()}
                disabled={loadingUsers}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {loadingUsers ? (
              <div className="py-8 flex items-center justify-center text-xs text-slate-400 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                <span>Loading verification queue...</span>
              </div>
            ) : pendingUsers.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No pending account verification requests.
              </div>
            ) : (
              pendingUsers.map((u) => {
                const isBusy = busyUserUid === u.uid;
                return (
                  <div
                    key={u.uid}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {u.name} <span className="font-mono text-[10px] text-slate-400">({u.role})</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {u.phone || u.email || u.uid} · {u.locationCity}
                      </div>
                      {u.verificationRef && (
                        <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                          Reference: {u.verificationRef}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUserDecision(u.uid, false)}
                        className="px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg"
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUserDecision(u.uid, true)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg flex items-center gap-1"
                      >
                        {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Approve Badge</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Proof Image Zoom Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[70] bg-slate-950/90 flex flex-col items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close proof image"
            className="mb-3 self-end px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700 flex items-center gap-1"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
          <img
            src={lightboxUrl}
            alt="Full proof image"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-xl border border-slate-700 shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
