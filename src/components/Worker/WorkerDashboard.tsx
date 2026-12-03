import React, { useState, useEffect } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { JobCategory, JobListing } from '../../types';
import { JobListCard } from './JobListCard';
import { JobMapView } from './JobMapView';
import { AppliedJobsSidebar } from './AppliedJobsSidebar';
import { LocationPermissionModal } from '../UI/LocationPermissionModal';
import { UserReviewsModal } from '../Reviews/UserReviewsModal';
import { WorkReviewsCorner } from '../Reviews/WorkReviewsCorner';
import worklinkHeroBanner from '../../assets/images/worklink_hero_banner_1793498548581.webp';
import {
  INDIAN_CITY_COORDS,
  computeDistanceKm,
  getDefaultCityCoords,
  reverseGeocodeCoords,
} from '../../lib/geoUtils';
import { getAuthIdToken } from '../../lib/firebase';
import {
  Search,
  MapPin,
  Map,
  List,
  ShieldCheck,
  Zap,
  TrendingUp,
  Briefcase,
  Star,
  Navigation,
} from 'lucide-react';

export const WorkerDashboard: React.FC<{ onOpenEditProfileModal?: () => void }> = ({
  onOpenEditProfileModal,
}) => {
  const {
    jobs,
    selectedCategory,
    setSelectedCategory,
    selectedRadius,
    setSelectedRadius,
    minWageFilter,
    setMinWageFilter,
    minRatingFilter,
    setMinRatingFilter,
    sortBy,
    setSortBy,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    detectLocationNonce,
    selectedCity,
    setSelectedCity,
    userCoords,
    setUserCoords,
    applyToJob,
    applications,
    currentUser,
    pinnedJobIds,
    togglePinShiftOffline,
    showToast,
  } = useWorkLink();

  const { t } = useLanguage();

  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);
  const [reviewsTarget, setReviewsTarget] = useState<{
    uid: string;
    name: string;
    role: 'worker' | 'employer';
  } | null>(null);

  const handleSelectCity = (city: string) => {
    setSelectedCity(city);
    const coords = getDefaultCityCoords(city);
    setUserCoords({
      lat: coords.lat,
      lng: coords.lng,
      isGeo: false,
      addressName: city,
    });
    setLocationError(null);
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      const cityCenter = getDefaultCityCoords(selectedCity);
      setUserCoords({
        lat: cityCenter.lat,
        lng: cityCenter.lng,
        isGeo: false,
        addressName: selectedCity,
      });
      setLocationError(t('geoUnsupportedError'));
      showToast(t('geoUnavailableToast', { city: t(selectedCity) }), 'warning');
      return;
    }
    setIsLocating(true);
    setLocationError(null);
    const safetyTimer = window.setTimeout(() => {
      setIsLocating(false);
    }, 9000);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        window.clearTimeout(safetyTimer);
        const { latitude, longitude } = position.coords;
        let placeName = `GPS: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

        try {
          const idToken = await getAuthIdToken();
          const resolvedPlace = await reverseGeocodeCoords(latitude, longitude, idToken);
          if (resolvedPlace) {
            placeName = resolvedPlace;
          }
        } catch {
          // Fallback to coordinates display
        } finally {
          setUserCoords({
            lat: latitude,
            lng: longitude,
            isGeo: true,
            addressName: placeName,
          });
          setIsLocating(false);
        }
        showToast(t('geoAcquiredToast', { place: placeName }), 'success');
      },
      () => {
        window.clearTimeout(safetyTimer);
        setIsLocating(false);
        const cityCenter = getDefaultCityCoords(selectedCity);
        setUserCoords({
          lat: cityCenter.lat,
          lng: cityCenter.lng,
          isGeo: false,
          addressName: selectedCity,
        });
        setLocationError(t('geoDeniedError', { city: t(selectedCity) }));
        showToast(t('geoUnavailableToast', { city: t(selectedCity) }), 'warning');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  // Detect geolocation only when explicitly triggered (e.g. button or voice command), never silently on mount
  useEffect(() => {
    if (detectLocationNonce > 0) {
      handleDetectLocation();
    }
  }, [detectLocationNonce]);

  const categories: JobCategory[] = [
    'All',
    'Construction',
    'Warehouse',
    'Hospitality',
    'Cleaning',
    'Retail',
    'Domestic',
    'Delivery',
    'Events',
    'Security',
  ];

  const wageTiers = [
    { label: t('allWages'), value: 0 },
    { label: `₹500+${t('perDayShort')}`, value: 500 },
    { label: `₹750+${t('perDayShort')}`, value: 750 },
    { label: `₹1,000+${t('perDayShort')}`, value: 1000 },
    { label: `₹1,500+${t('perDayShort')}`, value: 1500 },
  ];

  const ratingTiers = [
    { label: t('allRatings'), value: 0 },
    { label: '4.5+ ★', value: 4.5 },
    { label: '4.0+ ★', value: 4.0 },
    { label: '3.5+ ★', value: 3.5 },
  ];

  const getDailyWage = (job: JobListing) =>
    job.payType === 'hourly' ? job.payRateInr * 8 : job.payRateInr;

  const searchTokens = (searchQuery ?? '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const activeOrigin = userCoords
    ? { lat: userCoords.lat, lng: userCoords.lng }
    : getDefaultCityCoords(selectedCity);

  const baseMatchingJobs = jobs
    .filter((job) => {
      const matchesCategory =
        selectedCategory === 'All' || job.category === selectedCategory;
      const searchableText = [
        job.title ?? '',
        job.description ?? '',
        job.neighborhood ?? '',
        job.city ?? '',
        job.category ?? '',
      ]
        .join(' ')
        .toLowerCase();
      const matchesSearch =
        searchTokens.length === 0 ||
        searchTokens.every((token) => searchableText.includes(token));
      const matchesWage = minWageFilter === 0 || getDailyWage(job) >= minWageFilter;
      const matchesRating =
        minRatingFilter === 0 || (job.employer?.rating ?? 0) >= minRatingFilter;
      return matchesCategory && matchesSearch && matchesWage && matchesRating;
    })
    .map((job) => {
      const hasCoords =
        typeof job.coordinates?.lat === 'number' &&
        Number.isFinite(job.coordinates.lat) &&
        typeof job.coordinates?.lng === 'number' &&
        Number.isFinite(job.coordinates.lng);
      const computedDistanceKm = hasCoords
        ? computeDistanceKm(activeOrigin, {
            lat: job.coordinates!.lat as number,
            lng: job.coordinates!.lng as number,
          })
        : null;
      return { job, computedDistanceKm };
    });

  const sortJobEntries = (
    list: Array<{ job: JobListing; computedDistanceKm: number | null }>
  ) =>
    [...list].sort((a, b) => {
      if (sortBy === 'wage_desc') return getDailyWage(b.job) - getDailyWage(a.job);
      if (sortBy === 'wage_asc') return getDailyWage(a.job) - getDailyWage(b.job);
      if (sortBy === 'distance') {
        const da = a.computedDistanceKm ?? Number.POSITIVE_INFINITY;
        const db = b.computedDistanceKm ?? Number.POSITIVE_INFINITY;
        return da - db;
      }
      if (sortBy === 'newest')
        return new Date(b.job.createdAt || 0).getTime() - new Date(a.job.createdAt || 0).getTime();
      return 0;
    });

  const filteredJobs = sortJobEntries(
    baseMatchingJobs.filter(
      (entry) => entry.computedDistanceKm !== null && entry.computedDistanceKm <= selectedRadius
    )
  );
  const ungeocodedJobs = sortJobEntries(
    baseMatchingJobs.filter((entry) => entry.computedDistanceKm === null)
  );
  const mapJobs = [...filteredJobs, ...ungeocodedJobs].map((entry) => entry.job);

  const appliedJobIds = applications.map((a) => a.jobId);
  const displayCenterName = userCoords?.addressName || selectedCity;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Hero Spotlight Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 text-white shadow-xl">
        <img
          src={worklinkHeroBanner}
          alt={t('heroTitle')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-transparent" />

        <div className="relative z-10 p-6 md:p-8 max-w-2xl">
          {/* Zero-Pill Unboxed Metadata */}
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 mb-2 flex-wrap">
            <span>{t('verifiedDailyShifts')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('upfrontDailyWages')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('aadhaarVerified')}</span>
          </div>

          <h1 className="text-2xl md:text-3xl font-bold font-display tracking-tight text-white mb-2 text-wrap balance">
            {t('heroTitle')}
          </h1>

          <p className="text-xs md:text-sm text-slate-300 leading-relaxed mb-6">
            {t('heroSubtitle')}
          </p>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
            <div className="flex items-center gap-1.5 text-emerald-400">
              <Zap className="w-4 h-4 fill-current" />
              <span>{t('instantUpi')}</span>
            </div>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <div className="flex items-center gap-1.5 text-indigo-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>{t('aadhaarVerified')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Layout with Applied Jobs Sidebar */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        
        {/* Main Column: Controls & Job Listings / Map */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          
          {/* Geolocation Proximity Status Bar */}
          <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="relative flex items-center justify-center shrink-0">
                <div className={`w-3 h-3 rounded-full ${userCoords?.isGeo ? 'bg-emerald-500 ring-4 ring-emerald-500/20 animate-pulse' : 'bg-blue-500'}`} />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {userCoords?.isGeo ? t('locationActive') : t('proximitySearchCenter')}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
                    <TranslatedText text={displayCenterName} /> ({t('kmRadiusSummary', { radius: selectedRadius })})
                  </span>
                </div>
                {locationError && (
                  <span className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                    {locationError}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <select
                aria-label={t('selectCityAria')}
                value={selectedCity}
                onChange={(e) => handleSelectCity(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                {Object.keys(INDIAN_CITY_COORDS).map((city) => (
                  <option key={city} value={city}>
                    {t(city)}
                  </option>
                ))}
              </select>

              <button
                onClick={handleDetectLocation}
                disabled={isLocating}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-600/30 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 shrink-0 shadow-xs active:scale-95"
              >
                <Navigation className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
                <span>{isLocating ? t('locating') : t('detectLocation')}</span>
              </button>
            </div>
          </div>

          {/* Controls Bar */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4">
            
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              
              {/* Location Search Bar */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={t('searchPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>

              {/* Location Distance Radius Slider */}
              <div className="flex items-center gap-3 text-xs shrink-0">
                <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-500" /> {t('radiusLabel')}
                </span>
                <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg font-mono font-medium">
                  {[1, 5, 10, 25].map((rad) => (
                    <button
                      key={rad}
                      onClick={() => setSelectedRadius(rad)}
                      className={`px-2.5 py-1 rounded-md transition-all ${
                        selectedRadius === rad
                          ? 'bg-emerald-600 text-white font-bold shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {rad} {t('kmUnit')}
                    </button>
                  ))}
                </div>
              </div>

              {/* List vs Map View Switcher */}
              <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-semibold shrink-0">
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                    viewMode === 'list'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>{t('listView')} ({filteredJobs.length})</span>
                </button>

                <button
                  onClick={() => setViewMode('map')}
                  className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                    viewMode === 'map'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Map className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{t('mapView')}</span>
                </button>
              </div>

            </div>

            {/* Category Filter Buttons */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 no-scrollbar">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs rounded-lg font-medium whitespace-nowrap shrink-0 transition-all ${
                    selectedCategory === cat
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {t(cat)}
                </button>
              ))}
            </div>

            {/* Wage & Rating Range Filters & Sort Options */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-3 text-xs">
              
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Daily Wage Range Pills */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 shrink-0 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    {t('minWageLabel')}
                  </span>
                  <div className="flex items-center gap-1.5 font-mono">
                    {wageTiers.map((tier) => (
                      <button
                        key={tier.value}
                        onClick={() => setMinWageFilter(tier.value)}
                        className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-all shrink-0 ${
                          minWageFilter === tier.value
                            ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-bold shadow-2xs'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Min Employer Rating Pills */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 shrink-0 flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    {t('minRatingLabel')}
                  </span>
                  <div className="flex items-center gap-1.5 font-mono">
                    {ratingTiers.map((tier) => (
                      <button
                        key={tier.value}
                        onClick={() => setMinRatingFilter(tier.value)}
                        className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-all shrink-0 ${
                          minRatingFilter === tier.value
                            ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 font-bold shadow-2xs'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sort By Dropdown Selector */}
                <div className="flex items-center gap-2 shrink-0 self-end lg:self-auto">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t('sortByLabel')}
                  </span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  >
                    <option value="wage_desc">₹ {t('highestPay')}</option>
                    <option value="wage_asc">₹ {t('lowestPay')}</option>
                    <option value="distance">{t('closest')}</option>
                    <option value="newest">{t('newest')}</option>
                  </select>
                </div>

              </div>

            </div>

          </div>

          {/* Main Viewport Content: List or Interactive Map */}
          {viewMode === 'map' ? (
            <JobMapView
              jobs={mapJobs}
              radiusMiles={selectedRadius}
              onApply={applyToJob}
              userCoords={userCoords ?? { ...activeOrigin, isGeo: false, addressName: selectedCity }}
              onDetectLocation={handleDetectLocation}
              isLocating={isLocating}
              onViewEmployerReviews={(uid, name) =>
                setReviewsTarget({ uid, name, role: 'employer' })
              }
            />
          ) : (
            <div className="space-y-6">
              {filteredJobs.length === 0 ? (
                <div className="text-center py-12 p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <Briefcase className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {t('noJobsFoundInRadius', {
                      radius: selectedRadius,
                      location: t(displayCenterName),
                      category: t(selectedCategory),
                    })}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {t('tryExpandRadius')}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredJobs.map(({ job, computedDistanceKm }) => (
                    <JobListCard
                      key={job.id}
                      job={job}
                      computedDistanceKm={computedDistanceKm}
                      onApply={applyToJob}
                      isApplied={appliedJobIds.includes(job.id)}
                      isSavedOffline={pinnedJobIds.includes(job.id)}
                      onToggleSaveOffline={togglePinShiftOffline}
                      onViewEmployerReviews={(uid, name) =>
                        setReviewsTarget({ uid, name, role: 'employer' })
                      }
                    />
                  ))}
                </div>
              )}

              {ungeocodedJobs.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {t('jobsWithoutGps')} ({ungeocodedJobs.length})
                    </span>
                    <span>{t('cityAndAreaOnCard')}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {ungeocodedJobs.map(({ job }) => (
                      <JobListCard
                        key={job.id}
                        job={job}
                        computedDistanceKm={null}
                        onApply={applyToJob}
                        isApplied={appliedJobIds.includes(job.id)}
                        isSavedOffline={pinnedJobIds.includes(job.id)}
                        onToggleSaveOffline={togglePinShiftOffline}
                        onViewEmployerReviews={(uid, name) =>
                          setReviewsTarget({ uid, name, role: 'employer' })
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Verified Work Reviews Corner */}
          <WorkReviewsCorner
            portal="worker"
            onOpenMyReviews={
              currentUser?.uid
                ? () =>
                    setReviewsTarget({
                      uid: currentUser.uid,
                      name: currentUser.name,
                      role: 'worker',
                    })
                : undefined
            }
          />

        </div>

        {/* Persistent Applied Jobs Sidebar Column */}
        <AppliedJobsSidebar onOpenEditProfileModal={onOpenEditProfileModal} />

      </div>

      <LocationPermissionModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onAllowLocation={handleDetectLocation}
        addressName={userCoords?.addressName}
        isLocating={isLocating}
      />

      <UserReviewsModal
        isOpen={Boolean(reviewsTarget)}
        onClose={() => setReviewsTarget(null)}
        targetUid={reviewsTarget?.uid || ''}
        targetName={reviewsTarget?.name || ''}
        targetRole={reviewsTarget?.role || 'employer'}
      />

    </div>
  );
};
