import React, { useState, useEffect, useRef } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalVoiceAgent } from '../../context/VoiceAgentContext';
import { JobCategory, JobListing, PayType, PayoutSchedule } from '../../types';
import { Plus, X, MapPin, Pencil } from 'lucide-react';

export const PostJobModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  editingJob?: JobListing | null;
}> = ({ isOpen, onClose, editingJob = null }) => {
  const { postNewJob, updateEmployerJob } = useWorkLink();
  const { t } = useLanguage();
  const voiceAgent = useOptionalVoiceAgent();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<JobCategory>('Construction');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('Plot 42, Andheri-Kurla Road, Marol');
  const [neighborhood, setNeighborhood] = useState('Andheri East');
  const [city, setCity] = useState('Mumbai');
  const [payRateInr, setPayRateInr] = useState(850);
  const [payType, setPayType] = useState<PayType>('daily');
  const [payoutSchedule, setPayoutSchedule] = useState<PayoutSchedule>('Instant UPI (GPay/PhonePe)');
  const [spotsTotal, setSpotsTotal] = useState(4);
  const [startTime, setStartTime] = useState('Tomorrow, 8:00 AM');
  const [duration, setDuration] = useState('8 Hours');
  const [gearText, setGearText] = useState('Hard Hat Provided, Safety Boots Required');
  const [siteLat, setSiteLat] = useState<number | null>(null);
  const [siteLng, setSiteLng] = useState<number | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setGpsNotice(null);
    if (editingJob) {
      setTitle(editingJob.title || '');
      setCategory(editingJob.category || 'Construction');
      setDescription(editingJob.description || '');
      setAddress(editingJob.address || '');
      setNeighborhood(editingJob.neighborhood || '');
      setCity(editingJob.city || 'Mumbai');
      setPayRateInr(editingJob.payRateInr ?? 850);
      setPayType(editingJob.payType || 'daily');
      setPayoutSchedule(editingJob.payoutSchedule || 'Instant UPI (GPay/PhonePe)');
      setSpotsTotal(editingJob.spotsTotal ?? 1);
      setStartTime(editingJob.startTime || 'Tomorrow, 8:00 AM');
      setDuration(editingJob.duration || '8 Hours');
      setGearText((editingJob.requiredGear || []).join(', '));
      setSiteLat(
        typeof editingJob.coordinates?.lat === 'number' ? editingJob.coordinates.lat : null
      );
      setSiteLng(
        typeof editingJob.coordinates?.lng === 'number' ? editingJob.coordinates.lng : null
      );
    }
  }, [isOpen, editingJob]);

  const isEditing = Boolean(editingJob);

  const handleUseCurrentSiteGps = () => {
    setGpsNotice(null);
    if (!navigator.geolocation) {
      setGpsNotice('GPS unavailable in this browser; city center coordinates will be used.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSiteLat(Number(pos.coords.latitude.toFixed(5)));
        setSiteLng(Number(pos.coords.longitude.toFixed(5)));
      },
      () => {
        setGpsNotice('Location permission denied; approximate city center will be used.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPayRateInr(850);
    setSpotsTotal(4);
    setSiteLat(null);
    setSiteLng(null);
    setGpsNotice(null);
    setFormError(null);
  };

  const executeJobSubmit = async (): Promise<boolean> => {
    setFormError(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const parsedPay = Number(payRateInr);
    const parsedSpots = Number(spotsTotal);
    const cleanedGear = gearText
      .split(',')
      .map((g) => g.trim())
      .filter((g) => g.length > 0);

    if (trimmedTitle.length < 5 || trimmedTitle.length > 150) {
      setFormError('Job title must be between 5 and 150 characters.');
      return false;
    }
    if (trimmedDesc.length < 1 || trimmedDesc.length > 2000) {
      setFormError('Job description must be between 1 and 2000 characters.');
      return false;
    }
    if (!Number.isFinite(parsedPay) || parsedPay < 0 || parsedPay > 100000) {
      setFormError('Pay rate must be between ₹0 and ₹1,00,000.');
      return false;
    }
    if (!Number.isInteger(parsedSpots) || parsedSpots < 1 || parsedSpots > 500) {
      setFormError('Open spots must be a whole number between 1 and 500.');
      return false;
    }
    if (editingJob && parsedSpots < editingJob.spotsFilled) {
      setFormError(
        `Open spots (${parsedSpots}) cannot be lower than already filled spots (${editingJob.spotsFilled}).`
      );
      return false;
    }

    const payload = {
      title: trimmedTitle,
      category,
      description: trimmedDesc,
      address: address.trim(),
      neighborhood: neighborhood.trim() || city,
      city,
      coordinates:
        siteLat !== null && siteLng !== null
          ? { x: 50, y: 50, lat: siteLat, lng: siteLng }
          : { x: 50, y: 50 },
      payRateInr: parsedPay,
      payType,
      payoutSchedule,
      spotsTotal: parsedSpots,
      startTime: startTime.trim() || 'Tomorrow, 8:00 AM',
      duration: duration.trim() || '8 Hours',
      requiredGear: cleanedGear,
    };

    setIsSubmitting(true);
    try {
      const ok = editingJob
        ? await updateEmployerJob(editingJob.id, payload)
        : await postNewJob(payload);

      if (ok) {
        if (!editingJob) resetForm();
        voiceAgent?.endFormSession();
        onClose();
        return true;
      } else {
        setFormError(
          editingJob
            ? 'Could not save shift changes. Please check your permissions and try again.'
            : 'Could not publish shift. Please check your connection and try again.'
        );
        return false;
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const executeJobSubmitRef = useRef(executeJobSubmit);
  executeJobSubmitRef.current = executeJobSubmit;

  const snapshotRef = useRef<() => Record<string, unknown>>(() => ({}));
  snapshotRef.current = () => ({
    title,
    category,
    description,
    address,
    neighborhood,
    city,
    payRateInr,
    payType,
    payoutSchedule,
    spotsTotal,
    startTime,
    duration,
    requiredGear: gearText,
  });

  useEffect(() => {
    if (!isOpen || !voiceAgent) return;
    voiceAgent.registerFormBridge('post_job', {
      applyFields: (fields) => {
        if (typeof fields.title === 'string') setTitle(fields.title);
        if (typeof fields.category === 'string') setCategory(fields.category as JobCategory);
        if (typeof fields.description === 'string') setDescription(fields.description);
        if (typeof fields.address === 'string') setAddress(fields.address);
        if (typeof fields.neighborhood === 'string') setNeighborhood(fields.neighborhood);
        if (typeof fields.city === 'string') setCity(fields.city);
        if (typeof fields.payRateInr === 'number') setPayRateInr(fields.payRateInr);
        if (typeof fields.payType === 'string') setPayType(fields.payType as PayType);
        if (typeof fields.payoutSchedule === 'string') {
          setPayoutSchedule(fields.payoutSchedule as PayoutSchedule);
        }
        if (typeof fields.spotsTotal === 'number') setSpotsTotal(fields.spotsTotal);
        if (typeof fields.startTime === 'string') setStartTime(fields.startTime);
        if (typeof fields.duration === 'string') setDuration(fields.duration);
        if (typeof fields.requiredGear === 'string') setGearText(fields.requiredGear);
      },
      submitForm: () => executeJobSubmitRef.current(),
      getSnapshot: () => snapshotRef.current(),
    });
    return () => {
      voiceAgent.registerFormBridge('post_job', null);
    };
  }, [isOpen, voiceAgent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeJobSubmit();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              {isEditing ? (
                <Pencil className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              )}
              <span>{isEditing ? 'Edit Shift Opportunity' : t('postJobModalTitle')}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isEditing
                ? 'Update shift schedule, pay rate, or open worker spots.'
                : 'Instantly connect with nearby unskilled and semi-skilled workers across India.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close job form"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {formError && (
          <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
            {formError}
          </div>
        )}

        {/* Inputs */}
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              {t('jobTitleField')} <span className="text-[10px] font-normal text-slate-400">(5–150 chars)</span>
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={150}
              placeholder="e.g. Commercial Construction Helper & Material Handler"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                {t('categoryField')}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as JobCategory)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="Construction">Construction</option>
                <option value="Warehouse">Warehouse</option>
                <option value="Hospitality">Hospitality</option>
                <option value="Cleaning">Cleaning</option>
                <option value="Retail">Retail</option>
                <option value="Domestic">Domestic</option>
                <option value="Delivery">Delivery</option>
                <option value="Events">Events</option>
                <option value="Security">Security</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                {t('spotsField')}
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={spotsTotal}
                onChange={(e) => setSpotsTotal(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              {t('jobDescField')}
            </label>
            <textarea
              rows={3}
              required
              maxLength={2000}
              placeholder="Describe work expectations, site location details, and task assistance required..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          {/* Pay Rate & Schedule */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                {t('payRateField')}
              </label>
              <input
                type="number"
                required
                min={0}
                max={100000}
                value={payRateInr}
                onChange={(e) => setPayRateInr(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                {t('payTypeField')}
              </label>
              <select
                value={payType}
                onChange={(e) => setPayType(e.target.value as PayType)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="daily">Per Day (₹/day)</option>
                <option value="hourly">Per Hour (₹/hr)</option>
                <option value="project">Per Project (₹)</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                {t('payoutSchedField')}
              </label>
              <select
                value={payoutSchedule}
                onChange={(e) => setPayoutSchedule(e.target.value as PayoutSchedule)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="Instant UPI (GPay/PhonePe)">Instant UPI (GPay/PhonePe)</option>
                <option value="Same-Day Cash">Same-Day Cash</option>
                <option value="Next-Day Bank Transfer">Next-Day Bank Transfer</option>
              </select>
            </div>
          </div>

          {/* Location & Time */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">
                  {t('siteAddressField')}
                </label>
                <button
                  type="button"
                  onClick={handleUseCurrentSiteGps}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3" />
                  <span>
                    {siteLat !== null && siteLng !== null ? `${siteLat}, ${siteLng}` : 'Pin Current GPS'}
                  </span>
                </button>
              </div>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
              {gpsNotice && (
                <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">{gpsNotice}</p>
              )}
            </div>

            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                {t('metroCityField')}
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="Mumbai">Mumbai</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Delhi NCR">Delhi NCR</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="Chennai">Chennai</option>
                <option value="Pune">Pune</option>
                <option value="Kolkata">Kolkata</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                {t('areaField')}
              </label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Worksite Pin
              </label>
              <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/60 text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                {siteLat !== null && siteLng !== null
                  ? `GPS: ${siteLat}, ${siteLng}`
                  : `City center (${city})`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                {t('shiftStartTimeField')}
              </label>
              <input
                type="text"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                {t('shiftDurationField')}
              </label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              {t('requiredGearField')}
            </label>
            <input
              type="text"
              placeholder="e.g. Hard Hat Provided, Safety Shoes Required"
              value={gearText}
              onChange={(e) => setGearText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
          >
            {t('cancelBtn')}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl shadow-xs"
          >
            {isSubmitting
              ? 'Saving...'
              : isEditing
                ? 'Save Shift Changes'
                : t('publishJobBtn')}
          </button>
        </div>
      </form>
    </div>
  );
};

