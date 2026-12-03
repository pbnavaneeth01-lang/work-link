import React, { useState, useEffect, useRef } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { useOptionalVoiceAgent } from '../../context/VoiceAgentContext';
import { AadhaarAutoVerifyModal } from '../Auth/AadhaarAutoVerifyModal';
import { UserReviewsModal } from '../Reviews/UserReviewsModal';
import { computeApprovedRatingStats } from '../../services/ReviewService';
import { auth } from '../../lib/firebase';
import {
  PRESET_AVATARS,
  DEFAULT_AVATAR_URL,
  compressAvatarFile,
  isValidAvatarSource,
} from '../../lib/avatarUtils';
import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
  QrCode,
  ShieldCheck,
  Save,
  Briefcase,
  Building2,
  Star,
  LogOut,
  Camera,
  RefreshCw,
  Wrench,
  Plus,
  Check,
  Upload,
  Link2,
  Loader2,
} from 'lucide-react';

const PRESET_SKILLS = [
  'Construction Helper',
  'Masonry',
  'Plumbing',
  'Electrical Work',
  'Carpentry',
  'Painting',
  'Tile Laying',
  'Warehouse Packing',
  'Loading & Unloading',
  'Catering Server',
  'Deep Cleaning',
  'Driver',
  'Security Guard',
  'CCTV Technician',
  'Gardening & Agriculture',
];

export const EditProfileModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onOpenAuthModal?: () => void;
}> = ({ isOpen, onClose, onOpenAuthModal }) => {
  const {
    currentUser,
    portalMode,
    setPortalMode,
    reviews,
    isDemoMode,
    workerProfile,
    updateUserProfile,
    updateProfileAvatar,
    logoutUser,
    showToast,
  } = useWorkLink();
  const { t } = useLanguage();
  const voiceAgent = useOptionalVoiceAgent();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [locationCity, setLocationCity] = useState('Mumbai');
  const [upiId, setUpiId] = useState('');
  const [avatar, setAvatar] = useState('');
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [skills, setSkills] = useState<string[]>([]);
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [bio, setBio] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const [isAadhaarModalOpen, setIsAadhaarModalOpen] = useState(false);
  const [isReviewsModalOpen, setIsReviewsModalOpen] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || '');
      setPhone(currentUser.phone ? currentUser.phone.replace(/^\+91\s*/, '') : '');
      setEmail(currentUser.email || '');
      setLocationCity(currentUser.locationCity || 'Mumbai');
      setUpiId(currentUser.upiId || '');
      setAvatar(currentUser.avatar || DEFAULT_AVATAR_URL);
      setCustomUrlInput('');
      setShowUrlInput(false);
      const initialSkills =
        currentUser.skills && currentUser.skills.length > 0
          ? currentUser.skills
          : workerProfile.skills || [];
      setSkills(initialSkills);
      setBio(currentUser.bio || workerProfile.bio || '');
    }
  }, [currentUser, workerProfile, isOpen]);

  const googlePhotoUrl = auth.currentUser?.photoURL || '';
  const hasUnsavedAvatarChange = Boolean(avatar && currentUser && avatar !== currentUser.avatar);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessingPhoto(true);
    try {
      const compressedDataUrl = await compressAvatarFile(file);
      setAvatar(compressedDataUrl);
      setShowUrlInput(false);
      showToast('Photo ready! Click "Save Photo" or "Save Profile & Skills" to apply.', 'info');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to process image file.';
      showToast(msg, 'warning');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleApplyCustomUrl = () => {
    const trimmed = customUrlInput.trim();
    if (!isValidAvatarSource(trimmed)) {
      showToast('Enter a valid HTTPS/HTTP image URL.', 'warning');
      return;
    }
    setAvatar(trimmed);
    setShowUrlInput(false);
    setCustomUrlInput('');
    showToast('Preview updated! Save to keep this profile photo.', 'info');
  };

  const handleQuickSavePhoto = async () => {
    if (!avatar || !isValidAvatarSource(avatar)) {
      showToast('Please pick a valid photo first.', 'warning');
      return;
    }
    setIsSavingPhoto(true);
    try {
      await updateProfileAvatar(avatar);
    } catch {
      showToast('Could not save profile photo right now.', 'error');
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const togglePresetSkill = (skillName: string) => {
    if (skills.includes(skillName)) {
      setSkills((prev) => prev.filter((s) => s !== skillName));
    } else {
      setSkills((prev) => [...prev, skillName]);
    }
  };

  const handleAddCustomSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customSkillInput.trim();
    if (!trimmed) return;
    if (skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      showToast('Skill already added.', 'info');
      setCustomSkillInput('');
      return;
    }
    setSkills((prev) => [...prev, trimmed]);
    setCustomSkillInput('');
  };

  const removeSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const executeProfileSubmit = async (): Promise<boolean> => {
    if (!currentUser) return false;
    if (name.trim().length < 2) {
      showToast('Full name must be at least 2 characters.', 'warning');
      return false;
    }
    if (phone.trim() && phone.replace(/\D/g, '').length < 10) {
      showToast('Enter a 10-digit mobile number or leave it blank.', 'warning');
      return false;
    }
    if (email.trim() && !email.includes('@')) {
      showToast('Please enter a valid email address or leave it blank.', 'warning');
      return false;
    }

    setIsSaving(true);

    try {
      const cleanDigits = phone.replace(/\D/g, '');
      await updateUserProfile({
        name: name.trim(),
        phone: cleanDigits ? `+91 ${cleanDigits}` : '',
        email: email.trim().toLowerCase(),
        locationCity,
        upiId: upiId.trim(),
        avatar,
        skills,
        bio,
      });

      setIsSaving(false);
      voiceAgent?.endFormSession();
      onClose();
      return true;
    } catch {
      setIsSaving(false);
      showToast('Error updating profile details. Please try again.', 'error');
      return false;
    }
  };

  const executeProfileSubmitRef = useRef(executeProfileSubmit);
  executeProfileSubmitRef.current = executeProfileSubmit;

  const profileSnapshotRef = useRef<() => Record<string, unknown>>(() => ({}));
  profileSnapshotRef.current = () => ({
    name,
    phone,
    email,
    locationCity,
    upiId,
    skills,
    bio,
  });

  useEffect(() => {
    if (!isOpen || !voiceAgent) return;
    voiceAgent.registerFormBridge('edit_profile', {
      applyFields: (fields) => {
        if (typeof fields.name === 'string') setName(fields.name);
        if (typeof fields.phone === 'string') {
          setPhone(fields.phone.replace(/\D/g, '').slice(-10));
        }
        if (typeof fields.email === 'string') setEmail(fields.email);
        if (typeof fields.locationCity === 'string') setLocationCity(fields.locationCity);
        if (typeof fields.city === 'string') setLocationCity(fields.city);
        if (typeof fields.upiId === 'string') setUpiId(fields.upiId);
        if (Array.isArray(fields.skills)) {
          setSkills(fields.skills.map((s) => String(s).trim()).filter(Boolean));
        } else if (typeof fields.skills === 'string') {
          const parsed = fields.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          setSkills(parsed);
        }
        if (typeof fields.bio === 'string') setBio(fields.bio);
      },
      submitForm: () => executeProfileSubmitRef.current(),
      openVerificationDialog: () => setIsAadhaarModalOpen(true),
      getSnapshot: () => profileSnapshotRef.current(),
    });
    return () => {
      voiceAgent.registerFormBridge('edit_profile', null);
    };
  }, [isOpen, voiceAgent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeProfileSubmit();
  };

  if (!isOpen || !currentUser) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
        
        {/* Header with Close */}
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white font-bold shadow-md shadow-emerald-700/20">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-display text-stone-900 dark:text-white">
                {t('editProfileTitleHeading')}
              </h2>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                {t('editProfileSub')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={t('closeLabel')}
            className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-slate-200 rounded-lg hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Card Summary with Click-to-Change Photo */}
        <div className="p-4 rounded-2xl bg-stone-50 dark:bg-slate-800/50 border border-stone-200/80 dark:border-slate-800 flex items-start gap-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessingPhoto}
            title={t('uploadPhotoBtn')}
            className="relative group shrink-0 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
          >
            <img
              src={avatar || DEFAULT_AVATAR_URL}
              alt={name}
              onError={() => {
                if (avatar !== DEFAULT_AVATAR_URL) {
                  setAvatar(DEFAULT_AVATAR_URL);
                  showToast('Image URL could not be loaded; reverted to default photo.', 'warning');
                }
              }}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-600 shadow-xs group-hover:opacity-85 transition-opacity"
            />
            <div className="absolute inset-0 rounded-2xl bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              {isProcessingPhoto ? (
                <Loader2 className="w-4 h-4 text-white animate-spin" />
              ) : (
                <Upload className="w-4 h-4 text-white" />
              )}
            </div>
            <div className="absolute -bottom-1 -right-1 bg-emerald-700 text-white p-1 rounded-full shadow-xs">
              <Camera className="w-3.5 h-3.5" />
            </div>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handlePhotoUpload}
            className="hidden"
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-stone-900 dark:text-white truncate">
                {name}
              </span>
              {currentUser.aadhaarVerified ? (
                <span title={t('verifiedAccount')} className="shrink-0 flex items-center gap-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-800">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 fill-emerald-100 dark:fill-emerald-950" />
                  <span>{t('verifiedBadge')}</span>
                </span>
              ) : currentUser.verificationStatus === 'pending_review' ? (
                <button
                  type="button"
                  onClick={() => setIsAadhaarModalOpen(true)}
                  className="text-[10px] font-bold text-amber-900 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2.5 py-0.5 rounded-lg flex items-center gap-1 transition-all"
                >
                  <ShieldCheck className="w-3 h-3 text-amber-600" />
                  <span>{t('pendingReviewDemo')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAadhaarModalOpen(true)}
                  className="text-[10px] font-bold text-white bg-emerald-700 hover:bg-emerald-600 px-2.5 py-0.5 rounded-lg flex items-center gap-1 transition-all shadow-xs"
                >
                  <ShieldCheck className="w-3 h-3" />
                  <span>{t('requestVerificationDemo')}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-slate-400 mt-1">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400 capitalize">
                {currentUser.role === 'worker' ? t('workerAccountLabel') : t('employerAccountLabel')}
              </span>
              <span aria-hidden="true">·</span>
              {(() => {
                const liveStats = computeApprovedRatingStats(reviews, currentUser.uid);
                const displayRating = isDemoMode
                  ? currentUser.rating
                  : liveStats.count > 0
                    ? liveStats.average
                    : currentUser.rating;
                return (
                  <button
                    type="button"
                    onClick={() => setIsReviewsModalOpen(true)}
                    className="flex items-center gap-1 text-amber-600 font-medium hover:underline"
                    title={t('myProofReviewsBtn')}
                  >
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {displayRating > 0 ? `${displayRating.toFixed(1)} ★` : t('noRatingYet')}
                    </span>
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                      ({t('viewReviewsBtn')})
                    </span>
                  </button>
                );
              })()}
              <span aria-hidden="true">·</span>
              <span>
                {currentUser.completedJobsCount || 0} {t('jobsCountSuffix')}
              </span>
            </div>

            {/* Current Active Skills preview */}
            {skills.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {skills.slice(0, 4).map((sk) => (
                  <span
                    key={sk}
                    className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40"
                  >
                    <TranslatedText text={sk} />
                  </span>
                ))}
                {skills.length > 4 && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 text-stone-500">
                    +{skills.length - 4} {t('moreSuffix')}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Profile Picture Studio: Upload Photo, Custom URL, Google Photo & Presets */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-stone-700 dark:text-slate-300">
              {t('profilePictureLabel')}
            </label>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessingPhoto}
                className="px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg transition-colors flex items-center gap-1"
              >
                {isProcessingPhoto ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Upload className="w-3 h-3" />
                )}
                <span>{t('uploadPhotoBtn')}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowUrlInput((prev) => !prev)}
                className="px-2.5 py-1 text-[11px] font-semibold text-stone-700 dark:text-slate-300 bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 border border-stone-200 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1"
              >
                <Link2 className="w-3 h-3" />
                <span>{t('pasteUrlBtn')}</span>
              </button>

              {googlePhotoUrl && googlePhotoUrl !== avatar && (
                <button
                  type="button"
                  onClick={() => setAvatar(googlePhotoUrl)}
                  className="px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 border border-sky-200 dark:border-sky-800 rounded-lg transition-colors"
                >
                  {t('useGooglePhotoBtn')}
                </button>
              )}

              {hasUnsavedAvatarChange && (
                <button
                  type="button"
                  onClick={handleQuickSavePhoto}
                  disabled={isSavingPhoto}
                  className="px-2.5 py-1 text-[11px] font-bold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                >
                  {isSavingPhoto ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Check className="w-3 h-3" />
                  )}
                  <span>{t('savePhotoBtn')}</span>
                </button>
              )}
            </div>
          </div>

          {showUrlInput && (
            <div className="flex items-center gap-2 p-2 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700">
              <input
                type="url"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyCustomUrl();
                  }
                }}
                placeholder="https://example.com/my-photo.jpg"
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
              <button
                type="button"
                onClick={handleApplyCustomUrl}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors shrink-0"
              >
                {t('applyBtn')}
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {PRESET_AVATARS.map((imgUrl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setAvatar(imgUrl)}
                className={`w-12 h-12 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
                  avatar === imgUrl
                    ? 'border-emerald-600 ring-2 ring-emerald-600/30 scale-105'
                    : 'border-stone-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                }`}
              >
                <img src={imgUrl} alt={`Avatar ${idx + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {/* Edit Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          <div>
            <label className="text-xs font-semibold text-stone-700 dark:text-slate-300 block mb-1">
              {t('fullNameLabel')} *
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Vikram Singh"
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 dark:text-slate-300 block mb-1">
                {t('emailOptionalLabel')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 dark:text-slate-300 block mb-1">
                {t('mobileOptionalLabel')}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 dark:text-slate-300 block mb-1">
                {t('cityLabel')}
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={locationCity}
                  onChange={(e) => setLocationCity(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                >
                  <option value="Mumbai">{t('Mumbai')}</option>
                  <option value="Delhi NCR">{t('Delhi NCR')}</option>
                  <option value="Bengaluru">{t('Bengaluru')}</option>
                  <option value="Hyderabad">{t('Hyderabad')}</option>
                  <option value="Chennai">{t('Chennai')}</option>
                  <option value="Pune">{t('Pune')}</option>
                  <option value="Kolkata">{t('Kolkata')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 dark:text-slate-300 block mb-1">
                {t('upiEarningsLabel')}
              </label>
              <div className="relative">
                <QrCode className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="mobile@paytm / name@okicici"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </div>
            </div>
          </div>

          {/* DEDICATED SECTION: Worker Skills & Specializations */}
          <div className="p-4 rounded-2xl bg-stone-50 dark:bg-slate-800/40 border border-stone-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-900 dark:text-white flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{t('skillsSpecHeading')}</span>
              </label>
              <span className="text-[10px] text-stone-500 font-mono">
                {t('skillsSelectedCount', { count: skills.length })}
              </span>
            </div>

            {/* Active Selected Skills Tags */}
            {skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 p-2 bg-white dark:bg-slate-900 rounded-xl border border-stone-200/60 dark:border-slate-800 min-h-[42px] items-center">
                {skills.map((sk) => (
                  <span
                    key={sk}
                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-700 text-white shadow-2xs"
                  >
                    <span><TranslatedText text={sk} /></span>
                    <button
                      type="button"
                      onClick={() => removeSkill(sk)}
                      className="hover:bg-emerald-800 rounded p-0.5 transition-colors"
                      aria-label={sk}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="p-2.5 text-center text-xs text-stone-400 italic bg-white dark:bg-slate-900 rounded-xl border border-dashed border-stone-200 dark:border-slate-800">
                {t('noSkillsSelectedHint')}
              </div>
            )}

            {/* Custom Skill Input */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder={t('customSkillPlaceholder')}
                value={customSkillInput}
                onChange={(e) => setCustomSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleAddCustomSkill(e);
                  }
                }}
                className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
              <button
                type="button"
                onClick={handleAddCustomSkill}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-xl transition-all flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('addBtn')}</span>
              </button>
            </div>

            {/* Popular Preset Skill Pills */}
            <div>
              <span className="text-[11px] font-semibold text-stone-600 dark:text-slate-400 block mb-1.5">
                {t('popularSkillsHeading')}
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1 no-scrollbar">
                {PRESET_SKILLS.map((preset) => {
                  const isSelected = skills.includes(preset);
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => togglePresetSkill(preset)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 ${
                        isSelected
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-200 border border-emerald-500 font-bold'
                          : 'bg-white dark:bg-slate-900 text-stone-600 dark:text-slate-400 border border-stone-200 dark:border-slate-800 hover:bg-stone-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-emerald-600 shrink-0" />}
                      <span><TranslatedText text={preset} /></span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bio / Work Summary */}
          <div>
            <label className="text-xs font-semibold text-stone-700 dark:text-slate-300 block mb-1">
              {t('workBioLabel')}
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={t('workBioPlaceholder')}
              className="w-full p-3 text-xs rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 resize-none"
            />
          </div>

          <div className="p-3.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-stone-800 dark:text-slate-200">
              {portalMode === 'worker' ? (
                <Briefcase className="w-4 h-4 text-emerald-600" />
              ) : (
                <Building2 className="w-4 h-4 text-teal-700 dark:text-indigo-400" />
              )}
              <div>
                <div>
                  {t('activePortalLabel')}{' '}
                  {portalMode === 'worker' ? t('workerRoleTitle') : t('employerRoleTitle')}
                </div>
                <div className="text-[11px] font-normal text-stone-500 dark:text-slate-400">
                  {t('switchPortalSub')}
                </div>
              </div>
            </div>
            <div
              role="group"
              aria-label={t('switchPortalAria')}
              className="grid grid-cols-2 gap-1 p-1 bg-stone-200/70 dark:bg-slate-800 rounded-xl shrink-0"
            >
              <button
                type="button"
                onClick={() => setPortalMode('worker')}
                aria-pressed={portalMode === 'worker'}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1 ${
                  portalMode === 'worker'
                    ? 'bg-white dark:bg-slate-700 text-emerald-900 dark:text-white shadow-xs font-bold'
                    : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t('workerRoleTitle')}</span>
              </button>
              <button
                type="button"
                onClick={() => setPortalMode('employer')}
                aria-pressed={portalMode === 'employer'}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1 ${
                  portalMode === 'employer'
                    ? 'bg-white dark:bg-slate-700 text-teal-900 dark:text-white shadow-xs font-bold'
                    : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 text-teal-700 dark:text-indigo-400" />
                <span>{t('employerRoleTitle')}</span>
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 border-t border-stone-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {onOpenAuthModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuthModal();
                  }}
                  className="px-3 py-2 text-xs font-semibold text-stone-600 dark:text-slate-300 bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 rounded-xl transition-colors flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('switchLoginMethod')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  logoutUser();
                  onClose();
                }}
                className="px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 rounded-xl transition-colors flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('signOut')}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-slate-400 bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                {t('cancelBtn')}
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-600 rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? t('savingBtn') : t('saveProfileSkillsBtn')}</span>
              </button>
            </div>
          </div>

        </form>

        <AadhaarAutoVerifyModal
          isOpen={isAadhaarModalOpen}
          onClose={() => setIsAadhaarModalOpen(false)}
        />

        <UserReviewsModal
          isOpen={isReviewsModalOpen}
          onClose={() => setIsReviewsModalOpen(false)}
          targetUid={currentUser.uid}
          targetName={currentUser.name}
          targetRole={portalMode}
        />

      </div>
    </div>
  );
};
