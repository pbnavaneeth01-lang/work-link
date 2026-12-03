/**
 * @file ProofReviewModal.tsx
 * @description Mandatory Proof-Image Review & Rating Modal for completed shifts.
 * Enforces real Firebase Storage uploads (JPG/PNG/WEBP <= 5 MB, 1-5 images) before
 * submission, shows upload progress, cleans up orphaned files on cancel, and prevents
 * review submission without at least 1 real uploaded proof photo.
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  Star,
  Trash2,
  Upload,
  X,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { useOptionalVoiceAgent } from '../../context/VoiceAgentContext';
import type { ProofImageMeta, WorkerApplication } from '../../types';
import {
  MAX_PROOF_IMAGES_PER_REVIEW,
  cleanupProofImages,
  deleteProofImageFromStorage,
  uploadSingleProofImage,
  verifyRealProofImageFile,
} from '../../services/StorageUploadService';

interface UploadingSlot {
  id: string;
  fileName: string;
  progress: number;
}

export const ProofReviewModal: React.FC<{
  isOpen: boolean;
  application: WorkerApplication | null;
  onClose: () => void;
}> = ({ isOpen, application, onClose }) => {
  const { currentUser, isDemoMode, submitProofReview } = useWorkLink();
  const { t } = useLanguage();
  const voiceAgent = useOptionalVoiceAgent();

  const [rating, setRating] = useState<number>(5);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [comment, setComment] = useState<string>('');
  const [proofImages, setProofImages] = useState<ProofImageMeta[]>([]);
  const [uploadingSlots, setUploadingSlots] = useState<UploadingSlot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const executeReviewSubmit = async (): Promise<boolean> => {
    if (!application) return false;
    setError(null);

    if (proofImages.length < 1) {
      setError(t('proofMandatoryError'));
      return false;
    }
    if (comment.trim().length < 3) {
      setError(t('proofCommentMinError'));
      return false;
    }

    setIsSubmitting(true);
    try {
      await submitProofReview(application.id, rating, comment.trim(), proofImages);
      setProofImages([]);
      setComment('');
      setRating(5);
      setError(null);
      voiceAgent?.endFormSession();
      onClose();
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('proofSubmitFailed'));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const executeReviewSubmitRef = useRef(executeReviewSubmit);
  executeReviewSubmitRef.current = executeReviewSubmit;

  const reviewSnapshotRef = useRef<() => Record<string, unknown>>(() => ({}));
  reviewSnapshotRef.current = () => ({
    rating,
    comment,
    proofImagesCount: proofImages.length,
    uploadingCount: uploadingSlots.length,
  });

  useEffect(() => {
    if (!isOpen || !application || !voiceAgent) return;
    voiceAgent.registerFormBridge('proof_review', {
      applyFields: (fields) => {
        if (typeof fields.rating === 'number' && fields.rating >= 1 && fields.rating <= 5) {
          setRating(Math.round(fields.rating));
        }
        if (typeof fields.comment === 'string') {
          setComment(fields.comment);
        }
      },
      submitForm: () => executeReviewSubmitRef.current(),
      openProofPicker: () => {
        fileInputRef.current?.click();
      },
      getSnapshot: () => reviewSnapshotRef.current(),
    });
    return () => {
      voiceAgent.registerFormBridge('proof_review', null);
    };
  }, [isOpen, application, voiceAgent]);

  if (!isOpen || !application) return null;

  const isWorkerReviewingEmployer = currentUser?.uid === application.workerUid;
  const revieweeLabel = isWorkerReviewingEmployer
    ? application.employerName
    : application.workerName;

  const remainingSlots =
    MAX_PROOF_IMAGES_PER_REVIEW - proofImages.length - uploadingSlots.length;

  const handleCloseSafely = async () => {
    if (isSubmitting) return;
    if (proofImages.length > 0) {
      await cleanupProofImages(proofImages);
    }
    setProofImages([]);
    setUploadingSlots([]);
    setComment('');
    setRating(5);
    setError(null);
    setPreviewUrl(null);
    onClose();
  };

  const handleFilesSelected = async (filesList: FileList | null) => {
    if (!filesList || filesList.length === 0) return;
    setError(null);

    if (isDemoMode || !currentUser?.uid) {
      setError(t('proofDemoNotice'));
      return;
    }

    const files = Array.from(filesList);
    if (files.length > remainingSlots) {
      setError(
        `You can upload at most ${MAX_PROOF_IMAGES_PER_REVIEW} proof photos (${remainingSlots} slot${
          remainingSlots === 1 ? '' : 's'
        } left).`
      );
      return;
    }

    for (const file of files) {
      const { error: validationError } = await verifyRealProofImageFile(file);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    for (const file of files) {
      const slotId = `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setUploadingSlots((prev) => [
        ...prev,
        { id: slotId, fileName: file.name, progress: 0 },
      ]);

      try {
        const uploaded = await uploadSingleProofImage(
          file,
          currentUser.uid,
          application.id,
          (pct) => {
            setUploadingSlots((prev) =>
              prev.map((s) => (s.id === slotId ? { ...s, progress: pct } : s))
            );
          }
        );
        setProofImages((prev) => [...prev, uploaded]);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : `Failed to upload "${file.name}". Please try again.`
        );
      } finally {
        setUploadingSlots((prev) => prev.filter((s) => s.id !== slotId));
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveImage = async (img: ProofImageMeta) => {
    setProofImages((prev) =>
      prev.filter((item) => item.storagePath !== img.storagePath)
    );
    await deleteProofImageFromStorage(img.storagePath);
  };

  const canSubmit =
    !isDemoMode &&
    proofImages.length >= 1 &&
    uploadingSlots.length === 0 &&
    comment.trim().length >= 3 &&
    !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeReviewSubmit();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isWorkerReviewingEmployer
                  ? t('proofModalEmployerTitle')
                  : t('proofModalWorkerTitle')}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('shiftPrefix')}{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                <TranslatedText text={application.jobTitle} />
              </span>{' '}
              · {t('reviewingPrefix')}{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                <TranslatedText text={revieweeLabel} />
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleCloseSafely()}
            disabled={isSubmitting}
            aria-label={t('closeLabel')}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>{t('proofPolicyNote')}</span>
        </div>

        {isDemoMode && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
            {t('proofDemoNotice')}
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span><TranslatedText text={error} /></span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Star Rating */}
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              {t('overallRatingLabel', { rating })}
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = (hoveredRating ?? rating) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={`${star} ★`}
                    onMouseEnter={() => setHoveredRating(star)}
                    onMouseLeave={() => setHoveredRating(null)}
                    onClick={() => setRating(star)}
                    className="p-1 hover:scale-110 transition-transform focus:outline-none"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        active
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Written Review */}
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              {t('shiftReviewFeedbackLabel')} <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              minLength={3}
              maxLength={1000}
              placeholder={
                isWorkerReviewingEmployer
                  ? t('feedbackPlaceholderWorker')
                  : t('feedbackPlaceholderEmployer')
              }
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          {/* Mandatory Proof Image Uploader */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {t('proofPhotosLabel')} <span className="text-rose-500">*</span> ({proofImages.length}/{MAX_PROOF_IMAGES_PER_REVIEW})
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {t('proofFileLimits')}
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              multiple
              disabled={remainingSlots <= 0 || isDemoMode || isSubmitting}
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
              id={`proof-upload-input-${application.id}`}
            />

            <label
              htmlFor={`proof-upload-input-${application.id}`}
              className={`flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl border-2 border-dashed transition-colors ${
                remainingSlots <= 0 || isDemoMode
                  ? 'border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-800/30 text-slate-400 cursor-not-allowed'
                  : 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 cursor-pointer'
              }`}
            >
              <Upload className="w-5 h-5" />
              <span className="text-xs font-semibold">
                {remainingSlots > 0
                  ? t('clickToUploadProof')
                  : t('maxProofPhotosReached')}
              </span>
              <span className="text-[11px] opacity-75">
                {t('storedInFirebaseStorage')}
              </span>
            </label>

            {/* Active Upload Progress */}
            {uploadingSlots.map((slot) => (
              <div
                key={slot.id}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                    {slot.fileName}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-600 font-bold">
                    {slot.progress}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-150"
                    style={{ width: `${slot.progress}%` }}
                  />
                </div>
              </div>
            ))}

            {/* Uploaded Thumbnails */}
            {proofImages.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                {proofImages.map((img) => (
                  <div
                    key={img.storagePath}
                    className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 aspect-square"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewUrl(img.url)}
                      className="w-full h-full block focus:outline-none"
                      title={img.fileName}
                    >
                      <img
                        src={img.url}
                        alt={img.fileName}
                        referrerPolicy="no-referrer"
                        onError={() => setError(`Unable to preview uploaded image "${img.fileName}".`)}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveImage(img)}
                      aria-label={img.fileName}
                      className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-slate-950/75 text-white hover:bg-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <div className="absolute bottom-0 inset-x-0 bg-slate-950/70 text-[10px] text-white px-1.5 py-0.5 truncate flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="truncate">{img.fileName}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {proofImages.length === 0
                ? t('uploadAtLeastOneHint')
                : t('proofPhotosReadyCount', { count: proofImages.length })}
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCloseSafely()}
                disabled={isSubmitting}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                {t('cancelBtn')}
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-xs flex items-center gap-1.5"
              >
                {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{t('submitProofReviewBtn')}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Lightbox Image Preview */}
      {previewUrl && (
        <div
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-[70] bg-slate-950/90 flex items-center justify-center p-4"
        >
          <img
            src={previewUrl}
            alt={t('proofPhotosLabel')}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85vh] rounded-xl border border-slate-700 shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
