/**
 * @file WorkReviewsCorner.tsx
 * @description Reusable Proof-Backed Work Reviews Corner displayed in both Worker and Employer portals.
 * Prioritizes live Firestore / current-user reviews first, supplements with verified sample shift reviews
 * cleanly tagged (without altering live rating calculations), and supports category filtering & full-size proof zoom.
 */

import React, { useMemo, useState } from 'react';
import { Star, ShieldCheck, Clock, Filter, ChevronDown, ChevronUp } from 'lucide-react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { INITIAL_DEMO_PROOF_REVIEWS } from '../../data/initialWorkData';
import type { ProofReview } from '../../types';
import { ProofImageGallery, UserReviewsModal } from './UserReviewsModal';

type WorkCategory =
  | 'All'
  | 'Construction'
  | 'Warehouse'
  | 'Hospitality'
  | 'Cleaning'
  | 'Delivery'
  | 'Security';

const WORK_CATEGORIES: WorkCategory[] = [
  'All',
  'Construction',
  'Warehouse',
  'Hospitality',
  'Cleaning',
  'Delivery',
  'Security',
];

function inferWorkCategory(jobTitle: string): Exclude<WorkCategory, 'All'> {
  const lower = jobTitle.toLowerCase();
  if (lower.includes('warehouse') || lower.includes('pallet') || lower.includes('packing')) {
    return 'Warehouse';
  }
  if (lower.includes('catering') || lower.includes('banquet') || lower.includes('server')) {
    return 'Hospitality';
  }
  if (lower.includes('clean')) {
    return 'Cleaning';
  }
  if (lower.includes('delivery') || lower.includes('parcel')) {
    return 'Delivery';
  }
  if (lower.includes('security') || lower.includes('watchman') || lower.includes('guard')) {
    return 'Security';
  }
  return 'Construction';
}

interface CornerReviewItem {
  review: ProofReview;
  isSampleArchive: boolean;
  category: Exclude<WorkCategory, 'All'>;
}

export const WorkReviewsCorner: React.FC<{
  portal: 'worker' | 'employer';
  onOpenMyReviews?: () => void;
}> = ({ portal, onOpenMyReviews }) => {
  const { reviews, currentUser, isDemoMode } = useWorkLink();
  const { t } = useLanguage();

  const [scope, setScope] = useState<'all' | 'my'>('all');
  const [selectedCategory, setSelectedCategory] = useState<WorkCategory>('All');
  const [showAll, setShowAll] = useState<boolean>(false);
  const [inspectTarget, setInspectTarget] = useState<{
    uid: string;
    name: string;
    role: 'worker' | 'employer';
  } | null>(null);

  const personalReviews = useMemo(() => {
    if (!currentUser?.uid) return [];
    return reviews.filter(
      (r) =>
        (r.revieweeUid === currentUser.uid && r.verificationStatus !== 'rejected') ||
        r.reviewerUid === currentUser.uid
    );
  }, [reviews, currentUser?.uid]);

  const combinedReviews = useMemo<CornerReviewItem[]>(() => {
    const items: CornerReviewItem[] = [];
    const seenIds = new Set<string>();

    const pushReview = (review: ProofReview, isSampleArchive: boolean) => {
      if (seenIds.has(review.id)) return;
      seenIds.add(review.id);
      items.push({
        review,
        isSampleArchive,
        category: inferWorkCategory(review.jobTitle),
      });
    };

    // 1. User's own / received reviews first
    personalReviews.forEach((r) => pushReview(r, false));

    // 2. Other approved live/demo reviews
    reviews
      .filter((r) => r.verificationStatus === 'approved')
      .forEach((r) => pushReview(r, false));

    // 3. Supplement with verified sample work reviews across all job categories (honestly tagged in Live mode)
    INITIAL_DEMO_PROOF_REVIEWS.forEach((r) => pushReview(r, !isDemoMode));

    return items;
  }, [personalReviews, reviews, isDemoMode]);

  const filteredItems = useMemo(() => {
    const scoped =
      scope === 'my'
        ? combinedReviews.filter(
            (item) =>
              !item.isSampleArchive &&
              Boolean(currentUser?.uid) &&
              (item.review.revieweeUid === currentUser?.uid ||
                item.review.reviewerUid === currentUser?.uid)
          )
        : combinedReviews;

    if (selectedCategory === 'All') return scoped;
    return scoped.filter((item) => item.category === selectedCategory);
  }, [combinedReviews, scope, selectedCategory, currentUser?.uid]);

  const displayedItems = showAll ? filteredItems : filteredItems.slice(0, 6);
  const headingText =
    portal === 'employer' ? t('mutualReviewsHeading') : t('workReviewsCornerTitle');

  return (
    <section className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
            <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
            <span>{headingText}</span>
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {t('reviewsCornerSub')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentUser?.uid && (
            <button
              type="button"
              onClick={() => {
                if (onOpenMyReviews) {
                  onOpenMyReviews();
                } else {
                  setInspectTarget({
                    uid: currentUser.uid,
                    name: currentUser.name,
                    role: portal,
                  });
                }
              }}
              className="px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-colors"
            >
              {portal === 'employer' ? t('viewAllReviewsBtn') : t('myProofReviewsBtn')} (
              {personalReviews.length})
            </button>
          )}
        </div>
      </div>

      {/* Scope & Work Category Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setScope('all');
              setShowAll(false);
            }}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              scope === 'all'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t('allWorkReviewsTab')} ({combinedReviews.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('my');
              setShowAll(false);
            }}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              scope === 'my'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t('myShiftsReviewsTab')} ({personalReviews.length})
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            aria-label={t('filterAllWorkCategories')}
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value as WorkCategory);
              setShowAll(false);
            }}
            className="px-2.5 py-1.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          >
            {WORK_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? t('filterAllWorkCategories') : t(cat)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {displayedItems.length === 0 ? (
        <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          {t('noReviewsYetForUser')} {t('noReviewsHintForUser')}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedItems.map(({ review: rev, isSampleArchive, category }) => {
              const isReceived = Boolean(currentUser?.uid && rev.revieweeUid === currentUser.uid);
              const isAuthor = Boolean(currentUser?.uid && rev.reviewerUid === currentUser.uid);

              return (
                <div
                  key={rev.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5 text-xs flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {isReceived ? (
                            <>
                              {t('writtenByPrefix')}: <TranslatedText text={rev.reviewerName} />
                            </>
                          ) : isAuthor ? (
                            <>
                              {t('toParticipantPrefix')}: <TranslatedText text={rev.revieweeName} />
                            </>
                          ) : (
                            <>
                              <TranslatedText text={rev.reviewerName} /> →{' '}
                              <TranslatedText text={rev.revieweeName} />
                            </>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {t(category)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">
                            <TranslatedText text={rev.jobTitle} />
                          </span>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono font-bold shrink-0">
                        {rev.rating} ★
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        {rev.reviewerRole === 'employer'
                          ? t('employerReviewForWorker')
                          : t('workerReviewForEmployer')}
                      </span>

                      <div className="flex items-center gap-2 shrink-0">
                        {isSampleArchive && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                            {t('sampleShiftBadge')}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          {rev.verificationStatus === 'approved' ? (
                            <>
                              <ShieldCheck className="w-3 h-3 text-emerald-600" />
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                {t('verifiedProofBadge')}
                              </span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3 text-amber-500" />
                              <span>{t('pendingAdminVerification')}</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 italic leading-relaxed">
                      &ldquo;<TranslatedText text={rev.comment} />&rdquo;
                    </p>
                  </div>

                  <div className="pt-1">
                    <ProofImageGallery images={rev.proofImages} compact />
                  </div>
                </div>
              );
            })}
          </div>

          {filteredItems.length > 6 && (
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-colors flex items-center gap-1.5"
              >
                {showAll ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>{t('showFewerReviewsBtn')}</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>{t('showMoreReviewsBtn', { count: filteredItems.length })}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}

      {inspectTarget && (
        <UserReviewsModal
          isOpen
          onClose={() => setInspectTarget(null)}
          targetUid={inspectTarget.uid}
          targetName={inspectTarget.name}
          targetRole={inspectTarget.role}
        />
      )}
    </section>
  );
};
