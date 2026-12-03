/**
 * @file JobMapView.tsx
 * @description Interactive Google Maps Platform job explorer with:
 *  - @vis.gl/react-google-maps <Map> with DEMO_MAP_ID & attribution ID
 *  - AdvancedMarker + Pin + InfoWindow (via useAdvancedMarkerRef)
 *  - Modern Places Autocomplete (AutocompleteSuggestion + AutocompleteSessionToken + Place.fetchFields)
 *  - In-map Routes API navigation (Route.computeRoutes + createPolylines + fitBounds)
 *  - Gemini Google Maps Grounding panel (/api/ai/maps-grounding) + Firestore Saved Places
 */

import React, { useState, useEffect, useRef } from 'react';
import { JobListing, MapsGroundingSource } from '../../types';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import { useWorkLink } from '../../context/WorkLinkContext';
import { auth, getAuthIdToken, savePlaceToFirestore } from '../../lib/firebase';
import { computeDistanceKm, getDefaultCityCoords } from '../../lib/geoUtils';
import worklinkMapPreview from '../../assets/images/worklink_map_preview_1793498548348.webp';
import {
  APIProvider,
  Map as GoogleMapCanvas,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import {
  MapPin,
  ShieldCheck,
  ArrowRight,
  Navigation,
  ExternalLink,
  Search,
  Route as RouteIcon,
  Compass,
  Bookmark,
  Loader2,
  X,
} from 'lucide-react';

type TravelModeKey = 'DRIVING' | 'TWO_WHEELER' | 'TRANSIT' | 'WALKING';

interface RouteSummary {
  distanceText: string;
  durationText: string;
  mode: TravelModeKey;
}

interface MapsPolylineHandle {
  setMap: (map: unknown) => void;
}

interface MapsPlaceResult {
  location?: { lat: () => number; lng: () => number };
  formattedAddress?: string;
  displayName?: string;
}

interface MapsPlacePrediction {
  text?: { text?: string };
  toPlace: () => {
    fetchFields: (opts: { fields: string[] }) => Promise<void>;
  } & MapsPlaceResult;
}

interface MapsAutocompleteSuggestion {
  placePrediction?: MapsPlacePrediction;
}

function hasApproximateCoords(job: JobListing): boolean {
  return (
    typeof job.coordinates?.lat !== 'number' ||
    !Number.isFinite(job.coordinates.lat) ||
    typeof job.coordinates?.lng !== 'number' ||
    !Number.isFinite(job.coordinates.lng)
  );
}

function getJobCoords(
  job: JobListing,
  origin: { lat: number; lng: number }
): { lat: number; lng: number } {
  if (!hasApproximateCoords(job)) {
    return { lat: job.coordinates!.lat as number, lng: job.coordinates!.lng as number };
  }
  const latOffset = ((job.coordinates?.y || 50) - 50) * 0.003;
  const lngOffset = ((job.coordinates?.x || 50) - 50) * 0.003;
  return { lat: origin.lat + latOffset, lng: origin.lng + lngOffset };
}

function formatDistanceMeters(meters?: number | null): string {
  if (!meters || meters <= 0) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDurationMs(ms?: number | null): string {
  if (!ms || ms <= 0) return '—';
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

/**
 * Inner Google Maps child component having access to useMap() and useMapsLibrary().
 */
const InnerJobMapController: React.FC<{
  jobs: JobListing[];
  originCenter: { lat: number; lng: number };
  selectedJob: JobListing | undefined;
  onSelectJob: (id: string) => void;
  travelMode: TravelModeKey;
  routeTriggerNonce: number;
  onRouteComputed: (summary: RouteSummary | null) => void;
  onRouteError: (msg: string) => void;
  onAreaSearchCenter: (pos: { lat: number; lng: number; addressName: string }) => void;
}> = ({
  jobs,
  originCenter,
  selectedJob,
  onSelectJob,
  travelMode,
  routeTriggerNonce,
  onRouteComputed,
  onRouteError,
  onAreaSearchCenter,
}) => {
  const { t } = useLanguage();
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const placesLib = useMapsLibrary('places');

  const [selectedMarkerRef, selectedMarker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(false);

  // Places Autocomplete state
  const [placeInput, setPlaceInput] = useState('');
  const [suggestions, setSuggestions] = useState<
    Array<{ label: string; placePrediction: MapsPlacePrediction }>
  >([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const sessionTokenRef = useRef<unknown>(null);

  // Active polylines ref for clean removal
  const activePolylinesRef = useRef<MapsPolylineHandle[]>([]);

  const clearPolylines = () => {
    activePolylinesRef.current.forEach((poly) => poly.setMap(null));
    activePolylinesRef.current = [];
  };

  useEffect(() => {
    return () => clearPolylines();
  }, []);

  // Re-compute in-map route whenever user clicks "Route" or changes mode
  useEffect(() => {
    if (routeTriggerNonce === 0 || !selectedJob || !map || !routesLib) return;

    let cancelled = false;
    const dest = getJobCoords(selectedJob, originCenter);

    const compute = async () => {
      try {
        clearPolylines();
        const RouteCtor = (routesLib as unknown as {
          Route: {
            computeRoutes: (req: Record<string, unknown>) => Promise<{
              routes?: Array<{
                distanceMeters?: number;
                durationMillis?: number;
                viewport?: unknown;
                createPolylines: (opts?: Record<string, unknown>) => MapsPolylineHandle[];
              }>;
            }>;
          };
        }).Route;

        const { routes } = await RouteCtor.computeRoutes({
          origin: originCenter,
          destination: dest,
          travelMode,
          fields: ['path', 'viewport', 'distanceMeters', 'durationMillis'],
        });

        if (cancelled) return;
        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onRouteComputed(null);
          onRouteError(t('noRouteForMode'));
          return;
        }

        const polylines = primaryRoute.createPolylines({
          polylineOptions: {
            strokeColor: '#10b981',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          },
        });
        polylines.forEach((poly) => poly.setMap(map));
        activePolylinesRef.current = polylines;

        if (primaryRoute.viewport) {
          (map as unknown as { fitBounds: (bounds: unknown, padding?: number) => void }).fitBounds(
            primaryRoute.viewport,
            60
          );
        }

        onRouteComputed({
          distanceText: formatDistanceMeters(primaryRoute.distanceMeters),
          durationText: formatDurationMs(primaryRoute.durationMillis),
          mode: travelMode,
        });
        setInfoOpen(true);
      } catch (err) {
        if (!cancelled) {
          onRouteComputed(null);
          onRouteError(t('inMapRoutingUnavailable'));
          console.warn('Routes API computeRoutes fallback:', err);
        }
      }
    };

    void compute();
    return () => {
      cancelled = true;
    };
  }, [routeTriggerNonce, travelMode, selectedJob?.id]);

  // Places Autocomplete fetcher
  useEffect(() => {
    const queryText = placeInput.trim();
    if (!placesLib || queryText.length < 3) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        setIsSearchingPlaces(true);
        const placesAny = placesLib as unknown as {
          AutocompleteSessionToken: new () => unknown;
          AutocompleteSuggestion: {
            fetchAutocompleteSuggestions: (req: Record<string, unknown>) => Promise<{
              suggestions?: MapsAutocompleteSuggestion[];
            }>;
          };
        };
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesAny.AutocompleteSessionToken();
        }
        const { suggestions: raw } =
          await placesAny.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: queryText,
            sessionToken: sessionTokenRef.current,
            includedRegionCodes: ['in'],
            locationBias: {
              center: originCenter,
              radius: 35000,
            },
          });

        const parsed = (raw || [])
          .filter((item): item is { placePrediction: MapsPlacePrediction } =>
            Boolean(item.placePrediction)
          )
          .slice(0, 5)
          .map((item) => ({
            label: item.placePrediction.text?.text || 'Selected Location',
            placePrediction: item.placePrediction,
          }));
        setSuggestions(parsed);
      } catch (err) {
        console.warn('Places Autocomplete error:', err);
        setSuggestions([]);
      } finally {
        setIsSearchingPlaces(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [placeInput, placesLib]);

  const handlePickSuggestion = async (item: {
    label: string;
    placePrediction: MapsPlacePrediction;
  }) => {
    try {
      const place = item.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['location', 'formattedAddress', 'displayName'],
      });
      const placesAny = placesLib as unknown as {
        AutocompleteSessionToken?: new () => unknown;
      } | null;
      sessionTokenRef.current = placesAny?.AutocompleteSessionToken
        ? new placesAny.AutocompleteSessionToken()
        : null;

      if (place.location) {
        const nextPos = {
          lat: place.location.lat(),
          lng: place.location.lng(),
          addressName: place.displayName || place.formattedAddress || item.label,
        };
        onAreaSearchCenter(nextPos);
        map?.panTo({ lat: nextPos.lat, lng: nextPos.lng });
        map?.setZoom(13);
      }
      setPlaceInput('');
      setSuggestions([]);
    } catch (err) {
      console.warn('Place fetchFields error:', err);
    }
  };

  return (
    <>
      {/* Places Autocomplete Overlay Search Bar */}
      <div className="absolute top-14 left-4 right-4 sm:right-auto sm:w-80 z-20">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={placeInput}
            onChange={(e) => setPlaceInput(e.target.value)}
            placeholder={t('mapSearchPlaceholder')}
            className="w-full pl-8 pr-8 py-2 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 shadow-lg"
          />
          {placeInput && (
            <button
              type="button"
              onClick={() => {
                setPlaceInput('');
                setSuggestions([]);
              }}
              aria-label={t('clearPlaceSearch')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              {isSearchingPlaces ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <X className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="mt-1.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden divide-y divide-slate-800">
            {suggestions.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => void handlePickSuggestion(s)}
                className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-emerald-600/20 flex items-center gap-2"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{s.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* User Geolocation Marker */}
      <AdvancedMarker position={originCenter} title={t('userLocationLabel')}>
        <div className="relative flex items-center justify-center">
          <div className="w-6 h-6 rounded-full bg-blue-500/40 ring-8 ring-blue-500/20 animate-ping absolute" />
          <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-lg relative z-10" />
        </div>
      </AdvancedMarker>

      {/* Job Opportunity Pins */}
      {jobs.map((job) => {
        const pos = getJobCoords(job, originCenter);
        const isSelected = selectedJob?.id === job.id;

        return (
          <AdvancedMarker
            key={job.id}
            ref={isSelected ? selectedMarkerRef : undefined}
            position={pos}
            onClick={() => {
              onSelectJob(job.id);
              setInfoOpen(true);
            }}
          >
            <Pin
              background={isSelected ? '#10b981' : '#6366f1'}
              borderColor="#ffffff"
              glyphColor="#ffffff"
            />
          </AdvancedMarker>
        );
      })}

      {/* Anchored InfoWindow for Selected Job */}
      {selectedJob && infoOpen && selectedMarker && (
        <InfoWindow
          anchor={selectedMarker}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="text-slate-900 p-1 max-w-[220px] space-y-1">
            <div className="text-[11px] font-bold text-emerald-700 uppercase">
              {t(selectedJob.category)}
            </div>
            <div className="text-xs font-bold leading-snug">
              <TranslatedText text={selectedJob.title} />
            </div>
            <div className="text-xs font-mono font-bold text-slate-800">
              ₹{selectedJob.payRateInr}{' '}
              {selectedJob.payType === 'daily'
                ? t('perDaySlash')
                : selectedJob.payType === 'hourly'
                  ? t('perHrSlash')
                  : t('perFlatSlash')}
            </div>
            <div className="text-[11px] text-slate-600">
              <TranslatedText text={selectedJob.neighborhood} />, <TranslatedText text={selectedJob.city} />
              {hasApproximateCoords(selectedJob) ? ` ${t('approxPinNote')}` : ''}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const JobMapView: React.FC<{
  jobs: JobListing[];
  radiusMiles: number;
  onApply: (jobId: string) => void;
  userCoords?: { lat: number; lng: number; isGeo?: boolean; addressName?: string } | null;
  onDetectLocation?: () => void;
  isLocating?: boolean;
  onViewEmployerReviews?: (employerUid: string, employerName: string) => void;
}> = ({
  jobs,
  radiusMiles,
  onApply,
  userCoords,
  onDetectLocation,
  isLocating,
  onViewEmployerReviews,
}) => {
  const { t } = useLanguage();
  const { showToast, selectedCity } = useWorkLink();
  const [selectedJobId, setSelectedJobId] = useState<string | null>(jobs[0]?.id || null);

  // Resolve Maps API key from Vite env or runtime /api/config/public
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [mapCenterOverride, setMapCenterOverride] = useState<{
    lat: number;
    lng: number;
    addressName: string;
  } | null>(null);

  const [travelMode, setTravelMode] = useState<TravelModeKey>('TWO_WHEELER');
  const [routeTriggerNonce, setRouteTriggerNonce] = useState(0);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);

  // Maps Grounding drawer state
  const [showAreaInsights, setShowAreaInsights] = useState(false);
  const [insightsQuery, setInsightsQuery] = useState(
    'nearest metro stations, bus stops, hardware safety gear shops, and hospitals'
  );
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsText, setInsightsText] = useState('');
  const [insightsPlaces, setInsightsPlaces] = useState<MapsGroundingSource[]>([]);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insightsModelUsed, setInsightsModelUsed] = useState<string>('');

  useEffect(() => {
    if (mapsApiKey) return;
    fetch('/api/config/public')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { googleMapsApiKey?: string } | null) => {
        if (data?.googleMapsApiKey) {
          setMapsApiKey(data.googleMapsApiKey);
        }
      })
      .catch(() => {});
  }, [mapsApiKey]);

  const selectedJob = jobs.find((j) => j.id === selectedJobId) || jobs[0];

  const defaultCityCoords = getDefaultCityCoords(selectedCity);
  const center = mapCenterOverride || {
    lat: userCoords?.lat ?? defaultCityCoords.lat,
    lng: userCoords?.lng ?? defaultCityCoords.lng,
    addressName: userCoords?.addressName || selectedCity || 'Mumbai',
  };

  const handleGetDirectionsExternal = (job: JobListing) => {
    const dest = getJobCoords(job, center);
    const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}&travelmode=transit`;
    window.open(directionsUrl, '_blank', 'noopener,noreferrer');
  };

  const handleFetchMapsInsights = async (customQuery?: string) => {
    const q = (customQuery || insightsQuery).trim();
    if (!q) return;

    const idToken = await getAuthIdToken();
    if (!idToken) {
      setShowAreaInsights(true);
      const msg = t('signInMapsGrounding');
      setInsightsError(msg);
      showToast(msg, 'warning');
      return;
    }

    const targetCoords = selectedJob ? getJobCoords(selectedJob, center) : center;
    const areaLabel = selectedJob
      ? `${selectedJob.neighborhood}, ${selectedJob.city}`
      : center.addressName;

    setShowAreaInsights(true);
    setInsightsLoading(true);
    setInsightsError(null);
    try {
      const res = await fetch('/api/ai/maps-grounding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          query: q,
          lat: targetCoords.lat,
          lng: targetCoords.lng,
          areaLabel,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { details?: string; error?: string };
        throw new Error(errData.details || errData.error || 'Maps insights temporarily unavailable');
      }
      const data = (await res.json()) as {
        text: string;
        modelUsed?: string;
        mapSources?: MapsGroundingSource[];
      };
      setInsightsText(data.text || '');
      setInsightsPlaces(data.mapSources || []);
      setInsightsModelUsed(data.modelUsed || '');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch nearby insights';
      setInsightsError(msg);
      showToast(msg, 'warning');
    } finally {
      setInsightsLoading(false);
    }
  };

  const handleSavePlace = async (place: MapsGroundingSource) => {
    if (!auth.currentUser) {
      showToast(t('signInSavePlaces'), 'info');
      return;
    }
    try {
      await savePlaceToFirestore({
        id: `place_${Date.now()}`,
        uid: auth.currentUser.uid,
        title: place.title,
        uri: place.uri,
        note: selectedJob ? `Near ${selectedJob.title}` : 'Saved worksite landmark',
        createdAt: new Date().toISOString(),
      });
      showToast(t('savedPlaceToast', { place: place.title }), 'success');
    } catch {
      showToast(t('savePlaceError'), 'error');
    }
  };

  const insightPresets = [
    { key: 'presetTransit', english: 'Nearest metro or suburban railway stations' },
    { key: 'presetHardware', english: 'Hardware stores & safety gear shops nearby' },
    { key: 'presetHospitals', english: '24/7 hospitals, clinics & police stations' },
    { key: 'presetCanteens', english: 'Affordable tiffin / worker canteens nearby' },
  ];

  const getModeLabel = (mode: TravelModeKey) => {
    switch (mode) {
      case 'TWO_WHEELER':
        return t('modeTwoWheeler');
      case 'DRIVING':
        return t('modeDriving');
      case 'TRANSIT':
        return t('modeTransit');
      case 'WALKING':
        return t('modeWalking');
    }
  };

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 text-white min-h-[560px] flex flex-col justify-between shadow-xl">
      {/* Background Interactive Map Canvas */}
      <div className="absolute inset-0 z-0 bg-slate-950">
        {mapsApiKey ? (
          <APIProvider
            apiKey={mapsApiKey}
            onError={() =>
              window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: 'api_error' }))
            }
          >
            <GoogleMapCanvas
              defaultCenter={{ lat: center.lat, lng: center.lng }}
              defaultZoom={12}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              className="w-full h-full"
            >
              <InnerJobMapController
                jobs={jobs}
                originCenter={{ lat: center.lat, lng: center.lng }}
                selectedJob={selectedJob}
                onSelectJob={(id) => {
                  setSelectedJobId(id);
                  setRouteSummary(null);
                }}
                travelMode={travelMode}
                routeTriggerNonce={routeTriggerNonce}
                onRouteComputed={setRouteSummary}
                onRouteError={(msg) => showToast(msg, 'info')}
                onAreaSearchCenter={(pos) => setMapCenterOverride(pos)}
              />
            </GoogleMapCanvas>
          </APIProvider>
        ) : (
          /* Interactive Fallback Map View when API Key is unavailable */
          <div className="relative w-full h-full">
            <img
              src={worklinkMapPreview}
              alt={t('mapView')}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-45 mix-blend-luminosity"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />

            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] rounded-full border border-emerald-500/30 bg-emerald-500/5 animate-pulse pointer-events-none flex items-center justify-center">
              <span className="text-[10px] font-mono text-emerald-400/90 bg-slate-950/90 px-2 py-0.5 rounded border border-emerald-500/30">
                {radiusMiles} {t('kmUnit')} {t('locationRadiusSuffix')}
              </span>
            </div>

            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
              <div className="relative flex items-center justify-center">
                <div className="w-5 h-5 rounded-full bg-blue-500 shadow-lg shadow-blue-500/50 ring-4 ring-white/20 animate-ping absolute" />
                <div className="w-4 h-4 rounded-full bg-blue-600 shadow-lg border-2 border-white relative z-10" />
              </div>
            </div>

            {jobs.map((job) => {
              const isSelected = selectedJobId === job.id;
              const leftPercent = `${job.coordinates?.x || 50}%`;
              const topPercent = `${job.coordinates?.y || 50}%`;

              return (
                <button
                  key={job.id}
                  onClick={() => setSelectedJobId(job.id)}
                  style={{ left: leftPercent, top: topPercent }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 group transition-all transform hover:scale-110 focus:outline-none ${
                    isSelected ? 'scale-110 z-30' : ''
                  }`}
                >
                  <div
                    className={`px-2.5 py-1 rounded-full shadow-lg border text-xs font-mono font-bold flex items-center gap-1 transition-all ${
                      isSelected
                        ? 'bg-emerald-500 text-slate-950 border-white ring-4 ring-emerald-500/30'
                        : 'bg-slate-900/90 text-white border-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    <MapPin className="w-3 h-3 fill-current text-emerald-400" />
                    <span>
                      ₹{job.payRateInr}{' '}
                      {job.payType === 'daily'
                        ? t('perDaySlash')
                        : job.payType === 'hourly'
                          ? t('perHrSlash')
                          : t('perFlatSlash')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Top Map Header & Controls Bar */}
      <div className="relative z-10 p-4 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-slate-900/92 px-3 py-1.5 rounded-xl border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>
            {t('jobsNearMapSummary', {
              count: jobs.length,
              location: t(center.addressName || 'currentLocationLabel'),
              radius: radiusMiles,
            })}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleFetchMapsInsights()}
            className="bg-slate-900/92 hover:bg-slate-800 px-3 py-1.5 rounded-xl border border-indigo-500/40 text-xs font-semibold text-indigo-300 transition-all flex items-center gap-1.5 shadow-md"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{t('nearbyAreaInsights')}</span>
          </button>

          {onDetectLocation && (
            <button
              onClick={() => {
                setMapCenterOverride(null);
                onDetectLocation();
              }}
              disabled={isLocating}
              className="bg-slate-900/92 hover:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700 text-xs font-semibold text-emerald-400 transition-all flex items-center gap-1.5 shadow-md active:scale-95"
            >
              <Navigation className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
              <span>{isLocating ? t('locating') : t('detectLocation')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Google Maps Grounding Drawer */}
      {showAreaInsights && (
        <div className="relative z-20 mx-4 mb-2 p-4 rounded-2xl bg-slate-900/95 border border-indigo-500/40 shadow-2xl space-y-3 max-h-64 overflow-y-auto">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-300">
              <Compass className="w-4 h-4" />
              <span>
                {t('mapsGroundingNear')}{' '}
                <TranslatedText text={selectedJob ? selectedJob.neighborhood : center.addressName} />
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAreaInsights(false)}
              aria-label={t('closeLabel')}
              className="text-slate-400 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {insightPresets.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => {
                  setInsightsQuery(preset.english);
                  void handleFetchMapsInsights(preset.english);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 border border-slate-700"
              >
                {t(preset.key)}
              </button>
            ))}
          </div>

          {insightsLoading ? (
            <div className="flex items-center gap-2 text-xs text-slate-300 py-3">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
              <span>{t('queryingMapsGrounding')}</span>
            </div>
          ) : insightsError ? (
            <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span><TranslatedText text={insightsError} /></span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleFetchMapsInsights()}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400"
                >
                  {t('retryLabel')}
                </button>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(insightsQuery)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 inline-flex items-center gap-1"
                >
                  <span>{t('openMapsLabel')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {insightsModelUsed === 'google-places-api-new' && (
                <p className="text-[11px] text-indigo-300/90">
                  {t('livePlacesResults')}
                </p>
              )}
              {insightsText && (
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                  {insightsText}
                </p>
              )}
              {insightsPlaces.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {insightsPlaces.map((p, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <a
                          href={p.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold text-emerald-400 hover:underline flex items-center gap-1 truncate"
                        >
                          <span className="truncate">{p.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                        {p.reviewSnippets?.[0] && (
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                            “{p.reviewSnippets[0]}”
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleSavePlace(p)}
                        title={t('savePlaceTitle')}
                        aria-label={t('savePlaceTitle')}
                        className="p-1.5 rounded-lg bg-slate-700 hover:bg-emerald-600 text-slate-200 shrink-0"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bottom Floating Job Drawer Card with In-Map Routing */}
      {selectedJob && (
        <div className="relative z-10 p-4 sm:p-5 bg-slate-900/95 border-t border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="text-emerald-400 font-semibold">
                  {t(selectedJob.category)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {!hasApproximateCoords(selectedJob)
                    ? `${computeDistanceKm(center, {
                        lat: selectedJob.coordinates!.lat as number,
                        lng: selectedJob.coordinates!.lng as number,
                      })} ${t('kmUnit')}`
                    : t('distanceUnknown')}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <TranslatedText text={selectedJob.neighborhood || t('localArea')} />,{' '}
                  <TranslatedText text={selectedJob.city || t('indiaLabel')} />
                </span>
              </div>

              <h3 className="text-base font-bold font-display text-white">
                <TranslatedText text={selectedJob.title || t('shiftOpportunity')} />
              </h3>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-1">
                <span className="text-emerald-400 font-mono font-bold text-sm tabular-nums">
                  ₹{selectedJob.payRateInr || 0}{' '}
                  {selectedJob.payType === 'daily'
                    ? t('perDaySlash')
                    : selectedJob.payType === 'hourly'
                      ? t('perHrSlash')
                      : t('perFlatSlash')}
                </span>
                <span className="text-xs font-mono text-slate-400 px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                  <TranslatedText text={selectedJob.payoutSchedule || 'Instant UPI (GPay/PhonePe)'} />
                </span>
                <span className="text-slate-400 flex items-center gap-1.5 flex-wrap">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
                  <TranslatedText text={selectedJob.employer?.companyName || t('employerFallback')} />
                  {onViewEmployerReviews ? (
                    <button
                      type="button"
                      onClick={() =>
                        onViewEmployerReviews(
                          selectedJob.employerId || selectedJob.employer?.id,
                          selectedJob.employer?.companyName ||
                            selectedJob.employer?.name ||
                            t('employerFallback')
                        )
                      }
                      className="text-emerald-400 hover:underline font-semibold"
                    >
                      {selectedJob.employer?.rating > 0
                        ? `(${selectedJob.employer.rating} ★ · ${selectedJob.employer.reviewCount} ${t('reviewsCount')})`
                        : `(${t('viewReviewsBtn')})`}
                    </button>
                  ) : selectedJob.employer?.rating > 0 ? (
                    ` (${selectedJob.employer.rating} ★ · ${selectedJob.employer.reviewCount} ${t('reviewsCount')})`
                  ) : (
                    ''
                  )}
                </span>
              </div>

              {routeSummary && (
                <div className="pt-1.5 flex items-center gap-2 text-xs font-mono text-emerald-300">
                  <RouteIcon className="w-3.5 h-3.5" />
                  <span>
                    {t('routeLabel')} ({getModeLabel(routeSummary.mode)}): {routeSummary.distanceText} ·{' '}
                    {routeSummary.durationText}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {mapsApiKey && (
                <div className="flex items-center rounded-xl bg-slate-800 border border-slate-700 p-0.5 text-[11px]">
                  <select
                    aria-label={t('routeTravelModeAria')}
                    value={travelMode}
                    onChange={(e) => setTravelMode(e.target.value as TravelModeKey)}
                    className="bg-transparent text-slate-200 px-2 py-1.5 focus:outline-none"
                  >
                    <option value="TWO_WHEELER" className="bg-slate-900">
                      {t('modeTwoWheeler')}
                    </option>
                    <option value="DRIVING" className="bg-slate-900">
                      {t('modeDriving')}
                    </option>
                    <option value="TRANSIT" className="bg-slate-900">
                      {t('modeTransit')}
                    </option>
                    <option value="WALKING" className="bg-slate-900">
                      {t('modeWalking')}
                    </option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setRouteTriggerNonce((n) => n + 1)}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center gap-1"
                  >
                    <RouteIcon className="w-3.5 h-3.5" />
                    <span>{t('showRouteBtn')}</span>
                  </button>
                </div>
              )}

              <button
                onClick={() => handleGetDirectionsExternal(selectedJob)}
                className="px-3.5 py-2.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
                title={t('openMapsDirectionsTitle')}
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t('getDirections')}</span>
              </button>

              <button
                onClick={() => onApply(selectedJob.id)}
                className="px-4 py-2.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <span>{t('quickApply')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
