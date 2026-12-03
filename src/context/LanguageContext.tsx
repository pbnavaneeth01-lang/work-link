import React, { createContext, useContext, useState, useEffect } from 'react';
import { getAuthIdToken } from '../lib/firebase';

export type LanguageCode =
  | 'en'
  | 'kn'
  | 'hi'
  | 'mr'
  | 'bn'
  | 'ta'
  | 'te'
  | 'gu'
  | 'pa'
  | 'ml';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  flag: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', flag: '🇮🇳' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिंदी', flag: '🇮🇳' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', flag: '🇮🇳' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', flag: '🇮🇳' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', flag: '🇮🇳' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', flag: '🇮🇳' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', flag: '🇮🇳' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', flag: '🇮🇳' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', flag: '🇮🇳' },
];

export const ENGLISH_DICTIONARY: Record<string, string> = {
  brandSubtitle: 'India Jobs & Wage Portal',
  workerPortal: 'Worker Portal',
  employerPortal: 'Employer Portal',
  loginPortal: 'Login Portal',
  myShifts: 'My Shifts & Earnings',
  postJob: 'Post Job',
  heroTitle: 'Nearby Daily Jobs & Immediate Shifts Across India',
  heroSubtitle:
    'Connect with verified employers for construction assistance, warehouse packing, catering, office cleaning, and e-commerce delivery within your local kilometer radius. Instant UPI wage payouts via Google Pay, PhonePe, or Paytm.',
  verifiedDailyShifts: 'Verified Daily Shifts',
  upfrontDailyWages: 'Upfront Daily Wages (₹)',
  radiusLabel: 'Radius:',
  searchPlaceholder:
    'Search job titles, skills, or area (e.g. Andheri, Whitefield, Okhla)...',
  listView: 'List',
  mapView: 'Map View',
  spotsOpen: 'spots open',
  shiftWageCost: 'Shift Wage / Cost',
  quickApply: 'Quick Apply',
  applied: 'Applied',
  spotsFull: 'Spots Full',
  appliedJobsSidebarTitle: 'Applied Jobs & Shifts',
  appliedJobsSidebarSub: 'Track wage costs, check-in status, and payouts.',
  totalEarned: 'Total Earned',
  noAppliedJobs: 'No Applied Jobs Yet',
  noAppliedJobsSub:
    'Click "Quick Apply" on any nearby gig to track your shift costs, arrival check-in, and instant UPI earnings here!',
  startCheckIn: 'Start Shift Check-In',
  startCheckInBtn: 'Start Shift Check-In',
  checkInVerified: 'Check-In Verified:',
  aadhaarVerified: 'Aadhaar Verified',
  instantUpi: 'Instant UPI Payout',
  minWageLabel: 'Min Daily Wage:',
  allWages: 'All Wages',
  minRatingLabel: 'Min Employer Rating:',
  allRatings: 'All Ratings',
  sortByLabel: 'Sort By:',
  highestPay: 'Highest Paying',
  lowestPay: 'Lowest Paying',
  closest: 'Closest Distance',
  newest: 'Newest Jobs',
  shiftsTrackerTitle: 'My Shifts & Earnings Log',
  shiftsCompleted: 'Shifts Completed',
  workerRatingLabel: 'Worker Rating',
  shiftLogHeader: 'Shift Logs',
  noShiftApps: 'No active shift applications yet.',
  downloadEarningsCsv: 'Download Wage Statement (CSV)',
  rateEmployerTitle: 'Rate Employer',
  submitRatingBtn: 'Submit Rating',
  authTitle: 'WorkLink Login & Portal Access',
  authSubtitle:
    'Sign in to access daily nearby jobs, active shift check-ins, and instant UPI payouts.',
  selectRoleLabel: '1. Select Portal Account Role',
  workerRoleTitle: 'Worker',
  workerRoleSub: 'Daily labor, warehousing, catering, drivers.',
  employerRoleTitle: 'Employer',
  employerRoleSub: 'Post jobs, hire crews & issue UPI payouts.',
  chooseLoginOption: '2. Choose Login Option',
  oneClickDemo: '1-Click Demo',
  mobileOtpTab: 'Mobile OTP (+91)',
  googleTab: 'Google',
  signInAsWorker: 'Sign in as Worker',
  signInAsEmployer: 'Sign in as Employer',
  indianMobileLabel: 'Indian Mobile Number (+91)',
  upiIdLabel: 'UPI VPA ID (For Instant Wage Payouts)',
  getSmsOtp: 'Get SMS OTP',
  enterOtpLabel: '6-Digit OTP Code',
  backBtn: 'Back',
  verifySignInBtn: 'Verify & Sign In',
  continueWithGoogle: 'Continue with Google Account',
  ekycCompliant: 'Aadhaar eKYC Compliant',
  reviewsCount: 'reviews',
  detectLocation: 'Detect My Location',
  locating: 'Locating...',
  locationActive: 'GPS Location Active',
  getDirections: 'Get Directions',
  userLocationLabel: 'Your Current Location',
  registerTab: 'First Time Registration',
  signInTab: 'Sign In (Existing User)',
  fullNameLabel: 'Full Name',
  emailAddressLabel: 'Email ID / Gmail Address',
  cityLabel: 'City / Location',
  skillCategoryLabel: 'Primary Work Skill',
  companyNameLabel: 'Company / Business Name',
  sendOtpBtn: 'Send Email OTP',
  otpSentNotice: 'OTP verification code sent to',
  verifyRegisterBtn: 'Verify OTP & Complete Sign Up',
  autoVerifyAadhaar: 'Auto-Verify Aadhaar eKYC from Web',
  proximitySearchCenter: 'Proximity Search Center',

  // LoginPage
  appTagline: 'India Nearby Daily Jobs & Wage Portal',
  loginBadge: 'Nearby Shift Matching · Real Distance & Cloud Sync',
  loginHeroHeadline: 'Connect directly with daily shifts across India.',
  loginHeroDesc:
    'Continue in one tap with your Google account—no passwords needed—or explore the platform immediately in Offline Demo Mode.',
  signInTitle: 'Sign In to WorkLink',
  signInSub: 'Passwordless Google Sign-In saves your profile automatically.',
  chooseStartingRole: 'Choose Starting Role (switch anytime):',
  workerCardSub: 'Daily labor, warehousing, catering.',
  employerCardSub: 'Post shifts & manage crew applications.',
  continueGoogleRole: 'Continue with Google ({role})',
  tryDemoTitle: 'Try demo (offline, no data saved)',
  localSeedTag: 'Local seed',
  workerDemoBtn: 'Worker Demo',
  employerDemoBtn: 'Employer Demo',
  loginFooterTrust:
    'Passwordless Firebase Auth & Firestore Rules Protected · Optional Offline Demo',
  copyrightLine: 'WorkLink Platform © 2026',
  toggleColorTheme: 'Toggle color theme',
  googleSignInFailed: 'Google sign-in failed.',

  // Navbar & PWA
  demoBadge: 'DEMO',
  threeDSite: '3D Site',
  aiHub: 'AI Hub',
  adminLabel: 'Admin',
  shiftsShort: 'Shifts',
  switchPortalAria: 'Switch between Worker and Employer portal',
  switchToWorkerTitle: 'Switch to Worker Portal',
  switchToEmployerTitle: 'Switch to Employer Portal',
  open3DTitle: 'Open 3D Worksite Explorer',
  openAIHubTitle:
    'Open WorkLink Gemini AI Hub (Chat, Live Voice, Grounding, Transcribe)',
  openAdminTitle: 'Open Admin Proof-Review Verification Center',
  notificationsTitle: 'Notifications',
  editProfileTitle: 'Click to view and edit profile details',
  verifiedAccount: 'Verified Account',
  signOut: 'Sign Out',
  switchToLight: 'Switch to Light Theme',
  switchToDark: 'Switch to Dark Theme',
  installApp: 'Install App',
  installAppTitle: 'Install WorkLink for faster offline shift access',
  installIOSHeading: 'Install WorkLink on iOS',
  installIOSSub: 'Access saved shift details anytime, even offline.',
  gotIt: 'Got it',
  offlineModePrefix: 'Offline Mode:',
  backOnlinePrefix: 'Back Online:',
  syncNow: 'Sync Now',
  viewSavedShifts: 'View Saved Shifts',
  pendingSyncLabel: 'pending sync',
  offlineShowingCached: 'Showing cached listings & {count} saved shifts',
  backOnlineQueued: '{count} offline shift updates queued to sync.',

  // WorkerDashboard & Geo
  perDayShort: '/day',
  kmUnit: 'km',
  kmRadiusSummary: '{radius} km radius',
  selectCityAria: 'Select city search center',
  noJobsFoundInRadius:
    'No geocoded jobs found within {radius} km of {location} for category "{category}".',
  tryExpandRadius:
    'Try expanding your distance radius slider to 25 km, switching city, or choosing "All" categories.',
  jobsWithoutGps: 'Jobs without exact GPS pin',
  cityAndAreaOnCard: 'City & area listed on card',
  geoUnsupportedError: 'Geolocation unsupported — using selected city center.',
  geoDeniedError: 'Location permission denied — showing {city}.',
  geoUnavailableToast: 'Location unavailable — showing jobs near {city}.',
  geoAcquiredToast: 'Live GPS Location acquired: {place}',

  // JobListCard
  distanceUnknown: 'Distance unknown',
  perDaySlash: '/ day',
  perHrSlash: '/ hr',
  perFlatSlash: '/ flat',
  hrsUnit: 'hrs',
  employerFallback: 'Employer',
  shiftOpportunity: 'Shift Opportunity',
  newLabel: 'New',
  savedOfflineTitle:
    'Shift details cached for offline access (click to remove)',
  saveOfflineTitle: 'Save full shift details for offline access',
  removeOfflineAria: 'Remove offline saved shift',
  saveOfflineAria: 'Save shift offline',
  localArea: 'Local Area',
  indiaLabel: 'India',

  // JobMapView
  mapSearchPlaceholder: 'Jump map to locality, station, hub...',
  clearPlaceSearch: 'Clear place search',
  approxPinNote: '(approx. pin)',
  locationRadiusSuffix: 'Location Radius',
  jobsNearMapSummary: '{count} jobs near {location} ({radius} km)',
  currentLocationLabel: 'Current Location',
  nearbyAreaInsights: 'Nearby Area Insights',
  mapsGroundingNear: 'Google Maps Grounding · Near',
  presetTransit: 'Nearest metro or suburban railway stations',
  presetHardware: 'Hardware stores & safety gear shops nearby',
  presetHospitals: '24/7 hospitals, clinics & police stations',
  presetCanteens: 'Affordable tiffin / worker canteens nearby',
  queryingMapsGrounding: 'Querying live Google Maps grounding...',
  retryLabel: 'Retry',
  openMapsLabel: 'Open Maps',
  livePlacesResults: 'Live Google Places results near this worksite:',
  savePlaceTitle: 'Save place to Firestore profile',
  routeLabel: 'Route',
  routeTravelModeAria: 'Route travel mode',
  modeTwoWheeler: 'Two-Wheeler',
  modeDriving: 'Driving',
  modeTransit: 'Transit',
  modeWalking: 'Walking',
  showRouteBtn: 'Show Route',
  openMapsDirectionsTitle: 'Open Google Maps Directions',

  // AppliedJobsSidebar & WorkerShiftsTracker
  editPhotoBtn: 'Edit Photo',
  myProfileSkills: 'My Profile Skills',
  activeLabel: 'Active',
  noSkillsAdded: 'No skills added yet',
  status_pending: 'PENDING',
  status_approved: 'APPROVED',
  status_shift_started: 'CHECKED-IN',
  status_shift_completed: 'SHIFT COMPLETED',
  status_cancelled: 'CANCELLED',
  status_rejected: 'REJECTED',
  employerLabel: 'Employer',
  cancelApplicationBtn: 'Cancel Application',
  ratingPrefix: 'Rating',
  demoPayoutLedger: 'Demo Payout Ledger',
  pendingReviewLabel: 'Pending Review',
  unverifiedLabel: 'Unverified',
  verifiedEmployerReview: 'Verified Employer Review',
  proofReviewRejected: 'Proof Review Rejected',
  pendingAdminVerification: 'Pending Admin Verification',
  reasonPrefix: 'Reason',
  resubmitProofBtn: 'Resubmit with New Proof Photo',
  uploadProofHint:
    'Upload at least 1 shift/worksite proof photo to submit a verified review.',
  uploadProofRateBtn: 'Upload Proof & Rate Employer',
  verifiedEmployerRatingReceived: 'Verified Employer Rating Received',
  gearPrefix: 'Gear',
  justNow: 'Just now',
  shiftsTrackerSub:
    'Offline-ready shift site details, check-ins, and demo payout ledger.',
  closeLabel: 'Close',
  offlineModeViewingCache: 'Offline Mode — Viewing IndexedDB Cache',
  offlineVaultReady: 'Offline Vault Ready',
  shiftsCachedCount: '{count} Shifts Cached',
  lastSnapshotLabel: 'Last snapshot',
  demoLedgerNote: 'Demo ledger (no real payment)',
  noRatingsYet: 'No ratings yet',
  savedOfflineTab: 'Saved Offline',
  demoPayoutReleased: 'Demo payout released',
  cachedLabel: 'Cached',
  offlineWord: 'Offline',
  savedOfflineEmptyHint:
    'Bookmark any shift or apply to a job to keep its full site details cached offline.',
  removeOfflineBookmark: 'Remove offline bookmark',
  earningsExportedToast: 'WorkLink INR earnings statement exported!',

  // LocationPermissionModal
  locModalTitle: 'Live Location Access Request',
  locModalSub: 'WorkLink Proximity GPS Permission',
  locAllowHeading: 'Allow Live Geolocation Access',
  locAllowBody:
    'WorkLink requires your live GPS location permission to locate nearby daily job opportunities within 1km to 25km of your exact street location.',
  locCurrentPrefix: 'Current Location:',
  locSkipBtn: 'Skip for Now',
  locAccessingBtn: 'Accessing GPS...',
  locAllowBtn: 'Allow Live Location',

  // NotificationsModal
  notificationsEmpty:
    'No notifications yet. Activity updates appear here automatically.',
  notificationsSub:
    'Shift approvals, check-in alerts, and proof review updates.',
  markAllRead: 'Mark All Read',
  tapToMarkRead: 'Tap to mark read',

  // ProofReviewModal
  proofModalEmployerTitle: 'Proof-Verified Employer Review',
  proofModalWorkerTitle: 'Proof-Verified Worker Review',
  shiftPrefix: 'Shift:',
  reviewingPrefix: 'Reviewing',
  proofPolicyNote:
    'To prevent fake ratings, upload at least 1 work-completion or payment proof photo (JPG, PNG, or WEBP, max 5 MB). Ratings appear publicly only after Admin verification.',
  proofDemoNotice:
    'Offline Demo Mode cannot upload files to Firebase Storage. Sign in with Google to submit real proof reviews.',
  overallRatingLabel: 'Overall Rating ({rating}/5)',
  shiftReviewFeedbackLabel: 'Shift Review Feedback',
  feedbackPlaceholderWorker:
    'Describe site safety, clarity of work, and wage payout timeliness...',
  feedbackPlaceholderEmployer:
    'Describe punctuality, teamwork, safety compliance, and work quality...',
  proofPhotosLabel: 'Proof Photos',
  proofFileLimits: 'JPG / PNG / WEBP · Max 5 MB each',
  clickToUploadProof: 'Click to upload work / site / payout proof photo(s)',
  maxProofPhotosReached: 'Maximum 5 proof photos attached',
  storedInFirebaseStorage:
    'Stored securely in Firebase Cloud Storage for admin inspection',
  uploadAtLeastOneHint: 'Upload at least 1 proof photo to enable submission.',
  proofPhotosReadyCount: '{count} proof photo(s) ready.',
  cancelBtn: 'Cancel',
  submitProofReviewBtn: 'Submit Proof Review',

  // EditProfileModal & AadhaarAutoVerifyModal & AuthPortalModal
  editProfileTitleHeading: 'Edit Profile & Skills',
  editProfileSub:
    'Update account details, payout UPI VPA, and worker skills.',
  verifiedBadge: 'Verified',
  pendingReviewDemo: 'Pending Review (Demo)',
  requestVerificationDemo: 'Request Verification (Demo)',
  workerAccountLabel: 'Worker Account',
  employerAccountLabel: 'Employer Account',
  noRatingYet: 'No rating yet',
  jobsCountSuffix: 'jobs',
  moreSuffix: 'more',
  profilePictureLabel: 'Profile Picture',
  uploadPhotoBtn: 'Upload Photo',
  pasteUrlBtn: 'Paste URL',
  useGooglePhotoBtn: 'Use Google Photo',
  savePhotoBtn: 'Save Photo',
  applyBtn: 'Apply',
  emailOptionalLabel: 'Email Address (optional)',
  mobileOptionalLabel: 'Mobile Number (+91, optional)',
  upiEarningsLabel: 'UPI VPA ID (For Instant Earnings)',
  skillsSpecHeading: 'Skills & Specializations',
  skillsSelectedCount: '{count} skills selected',
  noSkillsSelectedHint:
    'No skills selected yet. Choose from popular skills below or type a custom skill.',
  customSkillPlaceholder: 'Add custom skill (e.g. Scaffolding, Bar Bending)...',
  addBtn: 'Add',
  popularSkillsHeading: 'Popular Daily Skills:',
  workBioLabel: 'Short Work Bio / Experience Summary',
  workBioPlaceholder:
    'e.g. 3+ years experience in commercial build sites, warehouse loading, and logistics.',
  activePortalLabel: 'Active Portal:',
  switchPortalSub:
    'Switch anytime between finding shifts and hiring workers',
  switchLoginMethod: 'Switch Login Method',
  savingBtn: 'Saving...',
  saveProfileSkillsBtn: 'Save Profile & Skills',
  verifyModalTitle: 'Verification Request (Demo)',
  verifyModalSub: 'Demo identity badge workflow — admin approval required',
  verifyDemoWarnTitle:
    'Demo Mode — Do NOT enter real Aadhaar/government IDs',
  verifyDemoWarnBody:
    'This project never stores national ID numbers. Submitting sets your account to pending_review; only an admin action can grant a verified badge.',
  alreadyVerifiedMsg: 'Your account has already been verified.',
  statusPendingAdminDemo: 'Status: Pending Admin Review (Demo)',
  referencePrefix: 'Reference',
  nonSensitiveRefLabel: 'Non-Sensitive Reference Label',
  nonSensitiveRefPlaceholder:
    'e.g. College Guild Ref / Contractor Reference',
  submitVerificationDemoBtn: 'Submit Verification Request (Demo)',
  authModalSub:
    'Continue passwordlessly with Google or switch to Offline Demo Mode.',
  passwordlessAuthBadge: 'Passwordless Auth',

  // VoiceAssistant UI
  universalAssistantTitle: 'WorkLink Universal Assistant',
  youLabel: 'You:',
  confirmBtn: 'Confirm',
  typeCommandPlaceholder: 'Type any sentence or command...',
  assistantTryHint:
    'Try: "Warehouse jobs in Bengaluru above ₹700", "Open 3D view", "Switch to employer", or ask anything.',
  micLanguageHeading: 'Microphone Language (10 Supported)',
  listeningAllLangs: 'Listening in all 10 languages...',
  typeCommandTitle: 'Type any command or question',
  openCommandInputAria: 'Open Assistant command input',
  muteVoiceTitle: 'Mute spoken voice feedback',
  unmuteVoiceTitle: 'Unmute spoken voice feedback',
  chooseMicLangTitle: 'Choose microphone recognition language',
  voiceAssistantModeTitle: 'Voice Assistant ({mode})',
  openAssistantTitle: 'Open WorkLink Assistant',
  stopVoiceAria: 'Stop voice assistant',
  startVoiceAria: 'Start voice assistant',
  iosStep1: "Tap the Share icon in Safari's toolbar.",
  iosStep2: 'Scroll down and tap Add to Home Screen.',
  iosStep3: 'Tap Add to install WorkLink.',
  noRouteForMode: 'No route found for this travel mode. Try Driving or Walking.',
  inMapRoutingUnavailable:
    'In-map routing unavailable for this area; use External Directions.',
  signInMapsGrounding: 'Sign in with Google to query live Google Maps grounding.',
  signInSavePlaces: 'Sign in with Google to save places to your cloud profile.',
  savedPlaceToast: 'Saved "{place}" to your profile!',
  savePlaceError: 'Could not save landmark right now.',
  proofMandatoryError: 'At least 1 real proof-of-work photo is mandatory before submitting.',
  proofCommentMinError: 'Please write a brief review comment (at least 3 characters).',
  proofSubmitFailed: 'Could not submit proof review.',

  // Categories
  All: 'All',
  Construction: 'Construction',
  Warehouse: 'Warehouse',
  Hospitality: 'Hospitality',
  Cleaning: 'Cleaning',
  Retail: 'Retail',
  Domestic: 'Domestic',
  Delivery: 'Delivery',
  Events: 'Events',
  Security: 'Security',

  // Job Titles
  'Construction Site Helper & Material Handler':
    'Construction Site Helper & Material Handler',
  'Jobsite Materials Handler & Cleanup Crew':
    'Jobsite Materials Handler & Cleanup Crew',
  'Warehouse Pallet Stacker & Packing Assistant':
    'Warehouse Pallet Stacker & Packing Assistant',
  'Pallet Stacker & Shipping Box Picker':
    'Pallet Stacker & Shipping Box Picker',
  'Wedding Banquet Catering Server & Helper':
    'Wedding Banquet Catering Server & Helper',
  'Event Catering Server & Kitchen Assistant':
    'Event Catering Server & Kitchen Assistant',
  'Commercial Office Post-Renovation Deep Cleaner':
    'Commercial Office Post-Renovation Deep Cleaner',
  'E-Commerce Delivery Partner (Two-Wheeler / E-Rickshaw)':
    'E-Commerce Delivery Partner (Two-Wheeler / E-Rickshaw)',
  'Night Watchman & Gate Security Guard':
    'Night Watchman & Gate Security Guard',

  // Job Descriptions
  'Assist mason and site engineer with carrying cement bags, organizing steel rebar staging, and clearing debris on active commercial build site.':
    'Assist mason and site engineer with carrying cement bags, organizing steel rebar staging, and clearing debris on active commercial build site.',
  'Assist general contractors with clearing lumber debris, organizing staging materials, and sweeping safety...':
    'Assist general contractors with clearing lumber debris, organizing staging materials, and sweeping safety...',
  'Load outgoing courier boxes, scan barcode labels, and organize e-commerce package bins for evening dispatch.':
    'Load outgoing courier boxes, scan barcode labels, and organize e-commerce package bins for evening dispatch.',
  'Load outgoing freight pallets, scan item barcodes, and organize distribution staging bins for e-commerce...':
    'Load outgoing freight pallets, scan item barcodes, and organize distribution staging bins for e-commerce...',
  'Assist head chef with buffet food plating, tray service during dinner reception, and post-event kitchen cleaning.':
    'Assist head chef with buffet food plating, tray service during dinner reception, and post-event kitchen cleaning.',
  'Assist head chef with plate preparation, tray service during dinner hour, and post-event kitchen dishwashin...':
    'Assist head chef with plate preparation, tray service during dinner hour, and post-event kitchen dishwashin...',
  'Perform floor scrubbing, glass polishing, dust removal, and trash disposal for newly opened IT office premises.':
    'Perform floor scrubbing, glass polishing, dust removal, and trash disposal for newly opened IT office premises.',
  'Pick up parcel bags from local hub and deliver customer packages within a 3km neighborhood radius.':
    'Pick up parcel bags from local hub and deliver customer packages within a 3km neighborhood radius.',
  'Manage visitor entry register, monitor CCTV screens, and perform hourly perimeter security rounds at residential society gate.':
    'Manage visitor entry register, monitor CCTV screens, and perform hourly perimeter security rounds at residential society gate.',

  // Company Names
  'Apex Infrastructure Pvt Ltd': 'Apex Infrastructure Pvt Ltd',
  'Apex Commercial Builders': 'Apex Commercial Builders',
  'Vortex Express Supply Chain': 'Vortex Express Supply Chain',
  'Vortex Global Fulfillment': 'Vortex Global Fulfillment',
  'Mehta Caterers & Event Mgmt': 'Mehta Caterers & Event Mgmt',
  'CleanSpaces Facility Management': 'CleanSpaces Facility Management',
  'FastTrack LastMile Delivery': 'FastTrack LastMile Delivery',
  'Sun City Apartments Association': 'Sun City Apartments Association',
  'Orchid Home Care': 'Orchid Home Care',

  // Gear & Individual Notes
  'Hard Hat Provided': 'Hard Hat Provided',
  'Safety Shoes Required': 'Safety Shoes Required',
  'Gloves Provided': 'Gloves Provided',
  'Steel-Toe Boots Required': 'Steel-Toe Boots Required',
  'Work Gloves': 'Work Gloves',
  'High-Vis Vest Provided': 'High-Vis Vest Provided',
  'Closed Shoes Required': 'Closed Shoes Required',
  'Safety Vest Provided': 'Safety Vest Provided',
  'Closed-Toe Shoes Required': 'Closed-Toe Shoes Required',
  'White Shirt & Black Trousers Required':
    'White Shirt & Black Trousers Required',
  'All Cleaning Gear & PPE Provided': 'All Cleaning Gear & PPE Provided',
  'Valid Driving License & Helmet Required':
    'Valid Driving License & Helmet Required',
  'Guard Uniform & Torch Provided': 'Guard Uniform & Torch Provided',
  'Back Support Belt Provided': 'Back Support Belt Provided',

  // Times & Duration
  Today: 'Today',
  Tomorrow: 'Tomorrow',
  Tonight: 'Tonight',
  Monday: 'Monday',
  '09:00 AM': '09:00 AM',
  'Tomorrow, 7:30 AM': 'Tomorrow, 7:30 AM',
  'Tomorrow, 8:00 AM': 'Tomorrow, 8:00 AM',
  'Tonight, 8:00 PM': 'Tonight, 8:00 PM',
  'Today, 4:00 PM': 'Today, 4:00 PM',
  'Tomorrow, 9:00 AM': 'Tomorrow, 9:00 AM',
  '8 Hours': '8 Hours',
  '7 Hours': '7 Hours',
  '6 Hours': '6 Hours',
  '5 Hours': '5 Hours',
  '12 Hours': '12 Hours',
  '8 hrs': '8 hrs',
  '7 hrs': '7 hrs',
  '6 hrs': '6 hrs',
  '5 hrs': '5 hrs',
  '12 hrs': '12 hrs',

  // Locations & Neighborhoods
  'Andheri East': 'Andheri East',
  'Navi Mumbai Hub': 'Navi Mumbai Hub',
  'Bandra West': 'Bandra West',
  'Whitefield IT Zone': 'Whitefield IT Zone',
  'Okhla Phase III': 'Okhla Phase III',
  'HITEC City Phase 2': 'HITEC City Phase 2',
  'South Airport Freight': 'South Airport Freight',
  'South Airport Freight Hub': 'South Airport Freight Hub',
  'Civic Center District': 'Civic Center District',
  'Downtown Industrial Area': 'Downtown Industrial Area',
  Mumbai: 'Mumbai',
  Bengaluru: 'Bengaluru',
  'Delhi NCR': 'Delhi NCR',
  Hyderabad: 'Hyderabad',
  Chennai: 'Chennai',
  Pune: 'Pune',
  Kolkata: 'Kolkata',

  // Pay Units & Schedules
  'Instant UPI (GPay/PhonePe)': 'Instant UPI (GPay/PhonePe)',
  'Same-Day Cash': 'Same-Day Cash',
  'Same-Day Pay': 'Same-Day Pay',
  'Next-Day Bank Transfer': 'Next-Day Bank Transfer',
  '/ day': '/ day',
  '/ hr': '/ hr',
  '/ flat': '/ flat',
  'per day': 'per day',
  'per hr': 'per hr',

  // Skills
  'Construction Helper': 'Construction Helper',
  Masonry: 'Masonry',
  Plumbing: 'Plumbing',
  'Electrical Work': 'Electrical Work',
  Carpentry: 'Carpentry',
  Painting: 'Painting',
  'Tile Laying': 'Tile Laying',
  'Warehouse Packing': 'Warehouse Packing',
  'Loading & Unloading': 'Loading & Unloading',
  'Loading/Unloading': 'Loading/Unloading',
  'Catering Server': 'Catering Server',
  'Deep Cleaning': 'Deep Cleaning',
  Driver: 'Driver',
  'Security Guard': 'Security Guard',
  'CCTV Technician': 'CCTV Technician',
  'Gardening & Agriculture': 'Gardening & Agriculture',
  'Equipment Operation': 'Equipment Operation',
  employerPerformanceTitle: 'Posting Performance & Hiring Analytics',
  totalApplicants: 'Total Applicants',
  hiringConversion: 'Hiring Conversion Rate',
  avgRating: 'Avg. Rating',
  applicantsPerJob: 'Applicants per Job Post',
  applicationStatusBreakdown: 'Application Status Breakdown',
  vsLastMonth: 'vs last month',
  industryAverage: 'Industry average: 65%',
  topEmployerBadge: 'Top 10% Employer',
  listeningMsg: 'Listening...',
  processingMsg: 'Processing...',
  voiceErrorMsg: 'Failed to understand command.',
  voiceApplyGuide: 'Please select a job from the list to apply.',

  // Mutual Proof-Backed Reviews
  viewReviewsBtn: 'View Reviews',
  reviewsAndProofsTitle: 'Proof-Backed Reviews & Photos',
  receivedReviewsTab: 'Reviews Received',
  givenReviewsTab: 'Reviews Given',
  verifiedReviewsSummary: '{count} verified proof review(s)',
  noReviewsYetForUser: 'No proof-verified reviews yet.',
  noReviewsHintForUser:
    'Once a completed shift is reviewed with an uploaded proof photo and approved, it will appear here.',
  verifiedProofBadge: 'Verified Proof',
  employerReviewForWorker: 'Employer Review of Worker',
  workerReviewForEmployer: 'Worker Review of Employer',
  proofAttachedLabel: 'Proof Photos',
  tapPhotoToZoom: 'Click a proof photo to inspect full size',
  awaitingWorkerReviewHint: 'Worker has not submitted a proof review yet.',
  myProofReviewsBtn: 'My Proof Reviews',
  workerPastReviewsBtn: 'Worker Reviews',
  newWorkerBadge: 'New Worker',
  fromShiftPrefix: 'Shift',
  writtenByPrefix: 'By',
  toParticipantPrefix: 'For',
  employerFeedbackOnShift: 'Employer Review About You',
  pendingReviewEmployerNote: 'Submitted by employer · awaiting admin proof check',
  allShiftsProofPolicy:
    'Every review requires 1–5 real proof photos uploaded before submission.',
  mutualReviewsHeading: 'Mutual Proof-Backed Reviews',
  viewAllReviewsBtn: 'View All Reviews',
  workReviewsCornerTitle: 'Verified Work Reviews Corner',
  reviewsCornerSub: 'Browse real shift ratings and uploaded photo proofs across WorkLink categories.',
  allWorkReviewsTab: 'All Work Reviews',
  myShiftsReviewsTab: 'My Shift Reviews',
  sampleShiftBadge: 'Sample Shift',
  showMoreReviewsBtn: 'Show All ({count})',
  showFewerReviewsBtn: 'Show Fewer',
  filterAllWorkCategories: 'All Work Types',

  // Voice Agent Extended Controls
  wakeWordLabel: '"Hey WorkLink" Wake Word',
  wakeWordTitle: 'Toggle hands-free "Hey WorkLink" wake-word listening',
  pauseListeningBtn: 'Pause',
  resumeListeningBtn: 'Resume',
  repeatLastBtn: 'Repeat',
  micStatusStandby: 'Standby ("Hey WorkLink")',
  micStatusPaused: 'Paused',
  micStatusExecuting: 'Executing...',
  micStatusSpeaking: 'Speaking...',
  formActiveBanner: 'Voice Form: {form}',
  formControlsHint: 'Say "previous field", "clear field", or "submit form"',
  postJobModalTitle: 'Post Shift Opportunity',
};

export const KANNADA_DICTIONARY: Record<string, string> = {
  brandSubtitle: 'ಭಾರತದ ಉದ್ಯೋಗಗಳು ಮತ್ತು ವೇತನ ಪೋರ್ಟಲ್',
  workerPortal: 'ಕಾರ್ಮಿಕ ಪೋರ್ಟಲ್',
  employerPortal: 'ಉದ್ಯೋಗದಾತ ಪೋರ್ಟಲ್',
  loginPortal: 'ಲಾಗಿನ್ ಪೋರ್ಟಲ್',
  myShifts: 'ನನ್ನ ಶಿಫ್ಟ್‌ಗಳು ಮತ್ತು ಗಳಿಕೆಗಳು',
  postJob: 'ಕೆಲಸವನ್ನು ಪೋಸ್ಟ್ ಮಾಡಿ',
  heroTitle: 'ಭಾರತದಾದ್ಯಂತ ಸಮೀಪದ ದೈನಂದಿನ ಕೆಲಸಗಳು ಮತ್ತು ಶಿಫ್ಟ್‌ಗಳು',
  heroSubtitle:
    'ನಿರ್ಮಾಣ, ಗೋದಾಮು ಪ್ಯಾಕಿಂಗ್, ಕ್ಯಾಟರಿಂಗ್, ಸ್ವಚ್ಛಗೊಳಿಸುವಿಕೆ ಮತ್ತು ವಿತರಣೆಗಾಗಿ ಪರಿಶೀಲಿಸಿದ ಉದ್ಯೋಗದಾತರೊಂದಿಗೆ ಸಂಪರ್ಕ ಸಾಧಿಸಿ. ಗೂಗಲ್ ಪೇ, ಫೋನ್ ಪೇ ಅಥವಾ ಪೇಟಿಎಂ ಮೂಲಕ ತ್ವರಿತ ಯುಪಿಐ ಪಾವತಿಗಳು.',
  verifiedDailyShifts: 'ಪರಿಶೀಲಿಸಿದ ದೈನಂದಿನ ಶಿಫ್ಟ್‌ಗಳು',
  upfrontDailyWages: 'ಮುಂಗಡ ದೈನಂದಿನ ವೇತನ (₹)',
  radiusLabel: 'ತ್ರಿಜ್ಯ:',
  searchPlaceholder: 'ಉದ್ಯೋಗ ಶೀರ್ಷಿಕೆಗಳು, ಕೌಶಲ್ಯಗಳು ಅಥವಾ ಪ್ರದೇಶವನ್ನು ಹುಡುಕಿ...',
  listView: 'ಪಟ್ಟಿ',
  mapView: 'ನಕ್ಷೆ ನೋಟ',
  spotsOpen: 'ಸ್ಥಾನಗಳು ತೆರೆದಿವೆ',
  shiftWageCost: 'ಶಿಫ್ಟ್ ವೇತನ / ವೆಚ್ಚ',
  quickApply: 'ತ್ವರಿತವಾಗಿ ಅನ್ವಯಿಸಿ',
  applied: 'ಅನ್ವಯಿಸಲಾಗಿದೆ',
  spotsFull: 'ಸ್ಥಾನಗಳು ಭರ್ತಿಯಾಗಿವೆ',
  appliedJobsSidebarTitle: 'ಅನ್ವಯಿಸಲಾದ ಕೆಲಸಗಳು ಮತ್ತು ಶಿಫ್ಟ್‌ಗಳು',
  appliedJobsSidebarSub: 'ವೇತನ ವೆಚ್ಚಗಳು ಮತ್ತು ಚೆಕ್-ಇನ್ ಸ್ಥಿತಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.',
  totalEarned: 'ಒಟ್ಟು ಗಳಿಕೆ',
  noAppliedJobs: 'ಇನ್ನೂ ಯಾವುದೇ ಕೆಲಸಗಳಿಗೆ ಅನ್ವಯಿಸಿಲ್ಲ',
  noAppliedJobsSub:
    'ನಿಮ್ಮ ಶಿಫ್ಟ್ ವೆಚ್ಚಗಳು ಮತ್ತು ತ್ವರಿತ ಯುಪಿಐ ಗಳಿಕೆಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಸಮೀಪದ ಕೆಲಸಕ್ಕೆ "ತ್ವರಿತವಾಗಿ ಅನ್ವಯಿಸಿ" ಕ್ಲಿಕ್ ಮಾಡಿ!',
  startCheckIn: 'ಶಿಫ್ಟ್ ಚೆಕ್-ಇನ್ ಪ್ರಾರಂಭಿಸಿ',
  startCheckInBtn: 'ಶಿಫ್ಟ್ ಚೆಕ್-ಇನ್ ಪ್ರಾರಂಭಿಸಿ',
  checkInVerified: 'ಚೆಕ್-ಇನ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ:',
  aadhaarVerified: 'ಆಧಾರ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  instantUpi: 'ತ್ವರಿತ ಯುಪಿಐ ಪಾವತಿ',
  minWageLabel: 'ಕನಿಷ್ಠ ದಿನಗೂಲಿ:',
  allWages: 'ಎಲ್ಲಾ ವೇತನಗಳು',
  minRatingLabel: 'ಕನಿಷ್ಠ ರೇಟಿಂಗ್:',
  allRatings: 'ಎಲ್ಲಾ ರೇಟಿಂಗ್‌ಗಳು',
  sortByLabel: 'ವಿಂಗಡಿಸಿ:',
  highestPay: 'ಹೆಚ್ಚಿನ ವೇತನ',
  lowestPay: 'ಕಡಿಮೆ ವೇತನ',
  closest: 'ಹತ್ತಿರದ ದೂರ',
  newest: 'ಹೊಸ ಕೆಲಸಗಳು',
  shiftsTrackerTitle: 'ನನ್ನ ಶಿಫ್ಟ್‌ಗಳು ಮತ್ತು ಗಳಿಕೆಯ ಮಾಹಿತಿ',
  shiftsCompleted: 'ಪೂರ್ಣಗೊಂಡ ಶಿಫ್ಟ್‌ಗಳು',
  workerRatingLabel: 'ಕಾರ್ಮಿಕ ರೇಟಿಂಗ್',
  shiftLogHeader: 'ಶಿಫ್ಟ್ ದಾಖಲೆಗಳು',
  noShiftApps: 'ಯಾವುದೇ ಸಕ್ರಿಯ ಶಿಫ್ಟ್ ಅಪ್ಲಿಕೇಶನ್‌ಗಳಿಲ್ಲ.',
  downloadEarningsCsv: 'ವೇತನ ಹೇಳಿಕೆಯನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ (CSV)',
  rateEmployerTitle: 'ಉದ್ಯೋಗದಾತರಿಗೆ ರೇಟಿಂಗ್ ನೀಡಿ',
  submitRatingBtn: 'ರೇಟಿಂಗ್ ಸಲ್ಲಿಸಿ',
  authTitle: 'ವರ್ಕ್‌ಲಿಂಕ್ ಲಾಗಿನ್ ಮತ್ತು ಪೋರ್ಟಲ್ ಪ್ರವೇಶ',
  authSubtitle:
    'ದೈನಂದಿನ ಸಮೀಪದ ಕೆಲಸಗಳು ಮತ್ತು ತ್ವರಿತ ಯುಪಿಐ ಪಾವತಿಗಳನ್ನು ಪ್ರವೇಶಿಸಲು ಲಾಗಿನ್ ಮಾಡಿ.',
  selectRoleLabel: '೧. ಪೋರ್ಟಲ್ ಖಾತೆ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ',
  workerRoleTitle: 'ಕಾರ್ಮಿಕ',
  workerRoleSub: 'ದೈನಂದಿನ ಶ್ರಮ, ಗೋದಾಮು, ಕ್ಯಾಟರಿಂಗ್, ಚಾಲಕರು.',
  employerRoleTitle: 'ಉದ್ಯೋಗದಾತ',
  employerRoleSub: 'ಕೆಲಸಗಳನ್ನು ಪೋಸ್ಟ್ ಮಾಡಿ, ತಂಡಗಳನ್ನು ನೇಮಿಸಿ ಮತ್ತು ಪಾವತಿಸಿ.',
  chooseLoginOption: '೨. ಲಾಗಿನ್ ಆಯ್ಕೆಯನ್ನು ಆರಿಸಿ',
  oneClickDemo: '೧-ಕ್ಲಿಕ್ ಡೆಮೊ',
  mobileOtpTab: 'ಮೊಬೈಲ್ ಒಟಿಪಿ (+೯೧)',
  googleTab: 'ಗೂಗಲ್',
  signInAsWorker: 'ಕಾರ್ಮಿಕರಾಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ',
  signInAsEmployer: 'ಉದ್ಯೋಗದಾತರಾಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ',
  indianMobileLabel: 'ಭಾರತೀಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (+೯೧)',
  upiIdLabel: 'ಯುಪಿಐ ವಿಪಿಎ ಐಡಿ',
  getSmsOtp: 'ಎಸ್ಎಮ್ಎಸ್ ಒಟಿಪಿ ಪಡೆಯಿರಿ',
  enterOtpLabel: '೬-ಅಂಕಿಯ ಒಟಿಪಿ ಕೋಡ್',
  backBtn: 'ಹಿಂತಿರುಗಿ',
  verifySignInBtn: 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸೈನ್ ಇನ್ ಮಾಡಿ',
  continueWithGoogle: 'ಗೂಗಲ್ ಖಾತೆಯೊಂದಿಗೆ ಮುಂದುವರಿಯಿರಿ',
  ekycCompliant: 'ಆಧಾರ್ ಇ-ಕೆವೈಸಿ ಕಂಪ್ಲೈಯಂಟ್',
  reviewsCount: 'ವಿಮರ್ಶೆಗಳು',
  detectLocation: 'ನನ್ನ ಸ್ಥಳವನ್ನು ಪತ್ತೆ ಮಾಡಿ',
  locating: 'ಸ್ಥಳ ಪತ್ತೆ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  locationActive: 'ಜಿಪಿಎಸ್ ಸ್ಥಳ ಸಕ್ರಿಯವಾಗಿದೆ',
  getDirections: 'ದಿಕ್ಕುಗಳನ್ನು ಪಡೆಯಿರಿ',
  userLocationLabel: 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳ',
  registerTab: 'ಮೊದಲ ಬಾರಿಯ ನೋಂದಣಿ',
  signInTab: 'ಸೈನ್ ಇನ್ (ಅಸ್ತಿತ್ವದಲ್ಲಿರುವ ಬಳಕೆದಾರ)',
  fullNameLabel: 'ಪೂರ್ಣ ಹೆಸರು',
  emailAddressLabel: 'ಇಮೇಲ್ ಐಡಿ / ಜಿಮೇಲ್ ವಿಳಾಸ',
  cityLabel: 'ನಗರ / ಸ್ಥಳ',
  skillCategoryLabel: 'ಪ್ರಾಥಮಿಕ ಕೆಲಸದ ಕೌಶಲ್ಯ',
  companyNameLabel: 'ಸಂಸ್ಥೆ / ವ್ಯಾಪಾರದ ಹೆಸರು',
  sendOtpBtn: 'ಇಮೇಲ್ ಒಟಿಪಿ ಕಳುಹಿಸಿ',
  otpSentNotice: 'ಒಟಿಪಿ ಪರಿಶೀಲನಾ ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ',
  verifyRegisterBtn: 'ಒಟಿಪಿ ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸೈನ್ ಅಪ್ ಪೂರ್ಣಗೊಳಿಸಿ',
  autoVerifyAadhaar: 'ವೆಬ್‌ನಿಂದ ಆಧಾರ್ ಇ-ಕೆವೈಸಿ ಸ್ವಯಂ-ಪರಿಶೀಲಿಸಿ',
  proximitySearchCenter: 'ಸಮೀಪದ ಸ್ಥಳ ಹುಡುಕಾಟ ಕೇಂದ್ರ',

  // LoginPage
  appTagline: 'ಭಾರತದ ಸಮೀಪದ ದೈನಂದಿನ ಕೆಲಸಗಳು ಮತ್ತು ವೇತನ ಪೋರ್ಟಲ್',
  loginBadge: 'ಸಮೀಪದ ಶಿಫ್ಟ್ ಹೊಂದಾಣಿಕೆ · ನಿಖರ ದೂರ ಮತ್ತು ಕ್ಲೌಡ್ ಸಿಂಕ್',
  loginHeroHeadline: 'ಭಾರತದಾದ್ಯಂತ ದೈನಂದಿನ ಶಿಫ್ಟ್‌ಗಳೊಂದಿಗೆ ನೇರವಾಗಿ ಸಂಪರ್ಕ ಸಾಧಿಸಿ.',
  loginHeroDesc:
    'ಪಾಸ್‌ವರ್ಡ್‌ಗಳಿಲ್ಲದೆ ನಿಮ್ಮ ಗೂಗಲ್ ಖಾತೆಯೊಂದಿಗೆ ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಮುಂದುವರಿಯಿರಿ ಅಥವಾ ಆಫ್‌ಲೈನ್ ಡೆಮೊ ಮೋಡ್‌ನಲ್ಲಿ ವೇದಿಕೆಯನ್ನು ತಕ್ಷಣ ಅನ್ವೇಷಿಸಿ.',
  signInTitle: 'ವರ್ಕ್‌ಲಿಂಕ್‌ಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ',
  signInSub: 'ಪಾಸ್‌ವರ್ಡ್‌ರಹಿತ ಗೂಗಲ್ ಸೈನ್-ಇನ್ ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಉಳಿಸುತ್ತದೆ.',
  chooseStartingRole: 'ಆರಂಭಿಕ ಪಾತ್ರವನ್ನು ಆರಿಸಿ (ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಾಯಿಸಿ):',
  workerCardSub: 'ದೈನಂದಿನ ಶ್ರಮ, ಗೋದಾಮು, ಕ್ಯಾಟರಿಂಗ್.',
  employerCardSub: 'ಶಿಫ್ಟ್‌ಗಳನ್ನು ಪೋಸ್ಟ್ ಮಾಡಿ ಮತ್ತು ಅರ್ಜಿಗಳನ್ನು ನಿರ್ವಹಿಸಿ.',
  continueGoogleRole: 'ಗೂಗಲ್‌ನೊಂದಿಗೆ ಮುಂದುವರಿಯಿರಿ ({role})',
  tryDemoTitle: 'ಡೆಮೊ ಪ್ರಯತ್ನಿಸಿ (ಆಫ್‌ಲೈನ್, ಡೇಟಾ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ)',
  localSeedTag: 'ಸ್ಥಳೀಯ ಡೇಟಾ',
  workerDemoBtn: 'ಕಾರ್ಮಿಕ ಡೆಮೊ',
  employerDemoBtn: 'ಉದ್ಯೋಗದಾತ ಡೆಮೊ',
  loginFooterTrust:
    'ಪಾಸ್‌ವರ್ಡ್‌ರಹಿತ ಫೈರ್‌ಬೇಸ್ ದೃಢೀಕರಣ ಮತ್ತು ನಿಯಮಗಳ ರಕ್ಷಣೆ · ಐಚ್ಛಿಕ ಆಫ್‌ಲೈನ್ ಡೆಮೊ',
  copyrightLine: 'ವರ್ಕ್‌ಲಿಂಕ್ ವೇದಿಕೆ © ೨೦೨೬',
  toggleColorTheme: 'ಬಣ್ಣದ ಥೀಮ್ ಬದಲಾಯಿಸಿ',
  googleSignInFailed: 'ಗೂಗಲ್ ಸೈನ್-ಇನ್ ವಿಫಲವಾಗಿದೆ.',

  // Navbar & PWA
  demoBadge: 'ಡೆಮೊ',
  threeDSite: '3D ಸ್ಥಳ',
  aiHub: 'AI ಹಬ್',
  adminLabel: 'ನಿರ್ವಾಹಕ',
  shiftsShort: 'ಶಿಫ್ಟ್‌ಗಳು',
  switchPortalAria: 'ಕಾರ್ಮಿಕ ಮತ್ತು ಉದ್ಯೋಗದಾತ ಪೋರ್ಟಲ್ ನಡುವೆ ಬದಲಾಯಿಸಿ',
  switchToWorkerTitle: 'ಕಾರ್ಮಿಕ ಪೋರ್ಟಲ್‌ಗೆ ಬದಲಾಯಿಸಿ',
  switchToEmployerTitle: 'ಉದ್ಯೋಗದಾತ ಪೋರ್ಟಲ್‌ಗೆ ಬದಲಾಯಿಸಿ',
  open3DTitle: '3D ಕೆಲಸದ ಸ್ಥಳ ಎಕ್ಸ್‌ಪ್ಲೋರರ್ ತೆರೆಯಿರಿ',
  openAIHubTitle: 'ವರ್ಕ್‌ಲಿಂಕ್ ಜೆಮಿನಿ AI ಹಬ್ ತೆರೆಯಿರಿ',
  openAdminTitle: 'ನಿರ್ವಾಹಕ ಪರಿಶೀಲನಾ ಕೇಂದ್ರ ತೆರೆಯಿರಿ',
  notificationsTitle: 'ಅಧಿಸೂಚನೆಗಳು',
  editProfileTitle: 'ಪ್ರೊಫೈಲ್ ವಿವರಗಳನ್ನು ವೀಕ್ಷಿಸಲು ಮತ್ತು ಸಂಪಾದಿಸಲು ಕ್ಲಿಕ್ ಮಾಡಿ',
  verifiedAccount: 'ಪರಿಶೀಲಿಸಿದ ಖಾತೆ',
  signOut: 'ಸೈನ್ ಔಟ್',
  switchToLight: 'ಲೈಟ್ ಥೀಮ್‌ಗೆ ಬದಲಾಯಿಸಿ',
  switchToDark: 'ಡಾರ್ಕ್ ಥೀಮ್‌ಗೆ ಬದಲಾಯಿಸಿ',
  installApp: 'ಆ್ಯಪ್ ಸ್ಥಾಪಿಸಿ',
  installAppTitle: 'ವೇಗದ ಆಫ್‌ಲೈನ್ ಶಿಫ್ಟ್ ಪ್ರವೇಶಕ್ಕಾಗಿ ವರ್ಕ್‌ಲಿಂಕ್ ಸ್ಥಾಪಿಸಿ',
  installIOSHeading: 'iOS ನಲ್ಲಿ ವರ್ಕ್‌ಲಿಂಕ್ ಸ್ಥಾಪಿಸಿ',
  installIOSSub: 'ಆಫ್‌ಲೈನ್‌ನಲ್ಲೂ ಉಳಿಸಿದ ಶಿಫ್ಟ್ ವಿವರಗಳನ್ನು ಪಡೆಯಿರಿ.',
  gotIt: 'ಸರಿ',
  offlineModePrefix: 'ಆಫ್‌ಲೈನ್ ಮೋಡ್:',
  backOnlinePrefix: 'ಮರಳಿ ಆನ್‌ಲೈನ್:',
  syncNow: 'ಈಗ ಸಿಂಕ್ ಮಾಡಿ',
  viewSavedShifts: 'ಉಳಿಸಿದ ಶಿಫ್ಟ್‌ಗಳನ್ನು ನೋಡಿ',
  pendingSyncLabel: 'ಸಿಂಕ್ ಬಾಕಿ ಇದೆ',
  offlineShowingCached: 'ಕ್ಯಾಶ್ ಮಾಡಿದ ಪಟ್ಟಿಗಳು ಮತ್ತು {count} ಉಳಿಸಿದ ಶಿಫ್ಟ್‌ಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ',
  backOnlineQueued: '{count} ಆಫ್‌ಲೈನ್ ಶಿಫ್ಟ್ ನವೀಕರಣಗಳು ಸಿಂಕ್‌ಗಾಗಿ ಸರದಿಯಲ್ಲಿವೆ.',

  // WorkerDashboard & Geo
  perDayShort: '/ದಿನ',
  kmUnit: 'ಕಿ.ಮೀ',
  kmRadiusSummary: '{radius} ಕಿ.ಮೀ ತ್ರಿಜ್ಯ',
  selectCityAria: 'ನಗರ ಹುಡುಕಾಟ ಕೇಂದ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ',
  noJobsFoundInRadius:
    '"{category}" ವರ್ಗಕ್ಕೆ {location} ಸುತ್ತಲಿನ {radius} ಕಿ.ಮೀ ಒಳಗೆ ಯಾವುದೇ ಕೆಲಸಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
  tryExpandRadius:
    'ದೂರದ ತ್ರಿಜ್ಯವನ್ನು 25 ಕಿ.ಮೀ ಗೆ ವಿಸ್ತರಿಸಲು, ನಗರವನ್ನು ಬದಲಾಯಿಸಲು ಅಥವಾ "ಎಲ್ಲವೂ" ವರ್ಗವನ್ನು ಆಯ್ಕೆ ಮಾಡಲು ಪ್ರಯತ್ನಿಸಿ.',
  jobsWithoutGps: 'ನಿಖರ ಜಿಪಿಎಸ್ ಪಿನ್ ಇಲ್ಲದ ಕೆಲಸಗಳು',
  cityAndAreaOnCard: 'ನಗರ ಮತ್ತು ಪ್ರದೇಶ ಕಾರ್ಡ್‌ನಲ್ಲಿ ತೋರಿಸಲಾಗಿದೆ',
  geoUnsupportedError: 'ಜಿಯೋಲೊಕೇಶನ್ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ — ಆಯ್ಕೆಮಾಡಿದ ನಗರ ಕೇಂದ್ರವನ್ನು ಬಳಸಲಾಗುತ್ತಿದೆ.',
  geoDeniedError: 'ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ — {city} ತೋರಿಸಲಾಗುತ್ತಿದೆ.',
  geoUnavailableToast: 'ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ — {city} ಸಮೀಪದ ಕೆಲಸಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ.',
  geoAcquiredToast: 'ಲೈವ್ ಜಿಪಿಎಸ್ ಸ್ಥಳ ಪತ್ತೆಯಾಗಿದೆ: {place}',

  // JobListCard
  distanceUnknown: 'ದೂರ ತಿಳಿದಿಲ್ಲ',
  perDaySlash: '/ ದಿನ',
  perHrSlash: '/ ಗಂಟೆ',
  perFlatSlash: '/ ಫ್ಲಾಟ್',
  hrsUnit: 'ಗಂಟೆಗಳು',
  employerFallback: 'ಉದ್ಯೋಗದಾತ',
  shiftOpportunity: 'ಶಿಫ್ಟ್ ಅವಕಾಶ',
  newLabel: 'ಹೊಸದು',
  savedOfflineTitle: 'ಆಫ್‌ಲೈನ್ ಪ್ರವೇಶಕ್ಕಾಗಿ ಶಿಫ್ಟ್ ವಿವರಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ (ತೆಗೆದುಹಾಕಲು ಕ್ಲಿಕ್ ಮಾಡಿ)',
  saveOfflineTitle: 'ಆಫ್‌ಲೈನ್ ಪ್ರವೇಶಕ್ಕಾಗಿ ಪೂರ್ಣ ಶಿಫ್ಟ್ ವಿವರಗಳನ್ನು ಉಳಿಸಿ',
  removeOfflineAria: 'ಆಫ್‌ಲೈನ್ ಉಳಿಸಿದ ಶಿಫ್ಟ್ ತೆಗೆದುಹಾಕಿ',
  saveOfflineAria: 'ಶಿಫ್ಟ್ ಅನ್ನು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಿ',
  localArea: 'ಸ್ಥಳೀಯ ಪ್ರದೇಶ',
  indiaLabel: 'ಭಾರತ',

  // JobMapView
  mapSearchPlaceholder: 'ಪ್ರದೇಶ, ನಿಲ್ದಾಣ, ಹಬ್‌ಗೆ ನಕ್ಷೆಯನ್ನು ಸರಿಸಿ...',
  clearPlaceSearch: 'ಸ್ಥಳ ಹುಡುಕಾಟವನ್ನು ತೆರವುಗೊಳಿಸಿ',
  approxPinNote: '(ಅಂದಾಜು ಪಿನ್)',
  locationRadiusSuffix: 'ಸ್ಥಳದ ತ್ರಿಜ್ಯ',
  jobsNearMapSummary: '{location} ಸಮೀಪ {count} ಕೆಲಸಗಳು ({radius} ಕಿ.ಮೀ)',
  currentLocationLabel: 'ಪ್ರಸ್ತುತ ಸ್ಥಳ',
  nearbyAreaInsights: 'ಸಮೀಪದ ಪ್ರದೇಶದ ಮಾಹಿತಿ',
  mapsGroundingNear: 'ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್ ಮಾಹಿತಿ · ಸಮೀಪ',
  presetTransit: 'ಹತ್ತಿರದ ಮೆಟ್ರೋ ಅಥವಾ ರೈಲು ನಿಲ್ದಾಣಗಳು',
  presetHardware: 'ಸಮೀಪದ ಹಾರ್ಡ್‌ವೇರ್ ಮತ್ತು ಸುರಕ್ಷತಾ ಸಲಕರಣೆ ಅಂಗಡಿಗಳು',
  presetHospitals: '24/7 ಆಸ್ಪತ್ರೆಗಳು, ಚಿಕಿತ್ಸಾಲಯಗಳು ಮತ್ತು ಪೊಲೀಸ್ ಠಾಣೆಗಳು',
  presetCanteens: 'ಸಮೀಪದ ಕೈಗೆಟುಕುವ ಟಿಫಿನ್ / ಕಾರ್ಮಿಕ ಕ್ಯಾಂಟೀನ್‌ಗಳು',
  queryingMapsGrounding: 'ಲೈವ್ ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್ ಮಾಹಿತಿ ಪಡೆಯಲಾಗುತ್ತಿದೆ...',
  retryLabel: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  openMapsLabel: 'ಮ್ಯಾಪ್ಸ್ ತೆರೆಯಿರಿ',
  livePlacesResults: 'ಈ ಕೆಲಸದ ಸ್ಥಳದ ಸಮೀಪದ ಲೈವ್ ಗೂಗಲ್ ಸ್ಥಳಗಳು:',
  savePlaceTitle: 'ಪ್ರೊಫೈಲ್‌ಗೆ ಸ್ಥಳವನ್ನು ಉಳಿಸಿ',
  routeLabel: 'ಮಾರ್ಗ',
  routeTravelModeAria: 'ಪ್ರಯಾಣದ ವಿಧಾನ',
  modeTwoWheeler: 'ದ್ವಿಚಕ್ರ ವಾಹನ',
  modeDriving: 'ಕಾರು / ಚಾಲನೆ',
  modeTransit: 'ಸಾರ್ವಜನಿಕ ಸಾರಿಗೆ',
  modeWalking: 'ನಡಿಗೆ',
  showRouteBtn: 'ಮಾರ್ಗ ತೋರಿಸಿ',
  openMapsDirectionsTitle: 'ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್ ದಿಕ್ಕುಗಳನ್ನು ತೆರೆಯಿರಿ',

  // AppliedJobsSidebar & WorkerShiftsTracker
  editPhotoBtn: 'ಫೋಟೋ ಬದಲಿಸಿ',
  myProfileSkills: 'ನನ್ನ ಪ್ರೊಫೈಲ್ ಕೌಶಲ್ಯಗಳು',
  activeLabel: 'ಸಕ್ರಿಯ',
  noSkillsAdded: 'ಇನ್ನೂ ಯಾವುದೇ ಕೌಶಲ್ಯಗಳನ್ನು ಸೇರಿಸಲಾಗಿಲ್ಲ',
  status_pending: 'ಬಾಕಿ ಇದೆ',
  status_approved: 'ಅನುಮೋದಿಸಲಾಗಿದೆ',
  status_shift_started: 'ಚೆಕ್-ಇನ್ ಆಗಿದೆ',
  status_shift_completed: 'ಶಿಫ್ಟ್ ಪೂರ್ಣಗೊಂಡಿದೆ',
  status_cancelled: 'ರದ್ದುಗೊಂಡಿದೆ',
  status_rejected: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
  employerLabel: 'ಉದ್ಯೋಗದಾತ',
  cancelApplicationBtn: 'ಅರ್ಜಿಯನ್ನು ರದ್ದುಗೊಳಿಸಿ',
  ratingPrefix: 'ರೇಟಿಂಗ್',
  demoPayoutLedger: 'ಡೆಮೊ ಪಾವತಿ ಲೆಡ್ಜರ್',
  pendingReviewLabel: 'ಪರಿಶೀಲನೆ ಬಾಕಿ',
  unverifiedLabel: 'ಪರಿಶೀಲಿಸದ',
  verifiedEmployerReview: 'ಪರಿಶೀಲಿಸಿದ ಉದ್ಯೋಗದಾತ ವಿಮರ್ಶೆ',
  proofReviewRejected: 'ಪುರಾವೆ ವಿಮರ್ಶೆ ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
  pendingAdminVerification: 'ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆಗೆ ಬಾಕಿ ಇದೆ',
  reasonPrefix: 'ಕಾರಣ',
  resubmitProofBtn: 'ಹೊಸ ಪುರಾವೆ ಫೋಟೋದೊಂದಿಗೆ ಮರುಸಲ್ಲಿಸಿ',
  uploadProofHint:
    'ಪರಿಶೀಲಿಸಿದ ವಿಮರ್ಶೆಯನ್ನು ಸಲ್ಲಿಸಲು ಕನಿಷ್ಠ ೧ ಶಿಫ್ಟ್/ಕೆಲಸದ ಸ್ಥಳದ ಪುರಾವೆ ಫೋಟೋವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
  uploadProofRateBtn: 'ಪುರಾವೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಮತ್ತು ರೇಟ್ ಮಾಡಿ',
  verifiedEmployerRatingReceived: 'ಪರಿಶೀಲಿಸಿದ ಉದ್ಯೋಗದಾತ ರೇಟಿಂಗ್ ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
  gearPrefix: 'ಸಲಕರಣೆಗಳು',
  justNow: 'ಈಗಷ್ಟೇ',
  shiftsTrackerSub:
    'ಆಫ್‌ಲೈನ್-ಸಿದ್ಧ ಶಿಫ್ಟ್ ವಿವರಗಳು, ಚೆಕ್-ಇನ್‌ಗಳು ಮತ್ತು ಡೆಮೊ ಪಾವತಿ ದಾಖಲೆ.',
  closeLabel: 'ಮುಚ್ಚಿ',
  offlineModeViewingCache: 'ಆಫ್‌ಲೈನ್ ಮೋಡ್ — ಉಳಿಸಿದ ಸಂಗ್ರಹವನ್ನು ನೋಡಲಾಗುತ್ತಿದೆ',
  offlineVaultReady: 'ಆಫ್‌ಲೈನ್ ವಾಲ್ಟ್ ಸಿದ್ಧವಾಗಿದೆ',
  shiftsCachedCount: '{count} ಶಿಫ್ಟ್‌ಗಳು ಉಳಿಸಲಾಗಿದೆ',
  lastSnapshotLabel: 'ಕೊನೆಯ ನವೀಕರಣ',
  demoLedgerNote: 'ಡೆಮೊ ದಾಖಲೆ (ನಿಜವಾದ ಪಾವತಿ ಅಲ್ಲ)',
  noRatingsYet: 'ಇನ್ನೂ ರೇಟಿಂಗ್‌ಗಳಿಲ್ಲ',
  savedOfflineTab: 'ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಿದವು',
  demoPayoutReleased: 'ಡೆಮೊ ಪಾವತಿ ಬಿಡುಗಡೆಯಾಗಿದೆ',
  cachedLabel: 'ಉಳಿಸಲಾಗಿದೆ',
  offlineWord: 'ಆಫ್‌ಲೈನ್',
  savedOfflineEmptyHint:
    'ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಪೂರ್ಣ ವಿವರಗಳನ್ನು ಉಳಿಸಲು ಯಾವುದೇ ಶಿಫ್ಟ್ ಅನ್ನು ಬುಕ್‌ಮಾರ್ಕ್ ಮಾಡಿ ಅಥವಾ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.',
  removeOfflineBookmark: 'ಆಫ್‌ಲೈನ್ ಬುಕ್‌ಮಾರ್ಕ್ ತೆಗೆದುಹಾಕಿ',
  earningsExportedToast: 'ವರ್ಕ್‌ಲಿಂಕ್ ಗಳಿಕೆಯ ವಿವರ ರಫ್ತು ಮಾಡಲಾಗಿದೆ!',

  // LocationPermissionModal
  locModalTitle: 'ಲೈವ್ ಸ್ಥಳ ಪ್ರವೇಶ ವಿನಂತಿ',
  locModalSub: 'ವರ್ಕ್‌ಲಿಂಕ್ ಸಮೀಪದ ಜಿಪಿಎಸ್ ಅನುಮತಿ',
  locAllowHeading: 'ಲೈವ್ ಜಿಯೋಲೊಕೇಶನ್ ಪ್ರವೇಶವನ್ನು ಅನುಮತಿಸಿ',
  locAllowBody:
    'ನಿಮ್ಮ ನಿಖರ ಸ್ಥಳದಿಂದ ೧ ಕಿ.ಮೀ ನಿಂದ ೨೫ ಕಿ.ಮೀ ಒಳಗಿನ ದೈನಂದಿನ ಕೆಲಸಗಳನ್ನು ಹುಡುಕಲು ವರ್ಕ್‌ಲಿಂಕ್‌ಗೆ ನಿಮ್ಮ ಲೈವ್ ಜಿಪಿಎಸ್ ಸ್ಥಳದ ಅನುಮತಿ ಅಗತ್ಯವಿದೆ.',
  locCurrentPrefix: 'ಪ್ರಸ್ತುತ ಸ್ಥಳ:',
  locSkipBtn: 'ಈಗ ಬಿಟ್ಟುಬಿಡಿ',
  locAccessingBtn: 'ಜಿಪಿಎಸ್ ಪಡೆಯಲಾಗುತ್ತಿದೆ...',
  locAllowBtn: 'ಲೈವ್ ಸ್ಥಳವನ್ನು ಅನುಮತಿಸಿ',

  // NotificationsModal
  notificationsEmpty: 'ಇನ್ನೂ ಯಾವುದೇ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ. ಚಟುವಟಿಕೆಯ ಅಪ್‌ಡೇಟ್‌ಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
  notificationsSub: 'ಶಿಫ್ಟ್ ಅನುಮೋದನೆಗಳು, ಚೆಕ್-ಇನ್ ಎಚ್ಚರಿಕೆಗಳು ಮತ್ತು ವಿಮರ್ಶೆ ನವೀಕರಣಗಳು.',
  markAllRead: 'ಎಲ್ಲವನ್ನೂ ಓದಿದಂತೆ ಗುರುತಿಸಿ',
  tapToMarkRead: 'ಓದಿದಂತೆ ಗುರುತಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ',

  // ProofReviewModal
  proofModalEmployerTitle: 'ಪುರಾವೆ-ಪರಿಶೀಲಿಸಿದ ಉದ್ಯೋಗದಾತ ವಿಮರ್ಶೆ',
  proofModalWorkerTitle: 'ಪುರಾವೆ-ಪರಿಶೀಲಿಸಿದ ಕಾರ್ಮಿಕ ವಿಮರ್ಶೆ',
  shiftPrefix: 'ಶಿಫ್ಟ್:',
  reviewingPrefix: 'ವಿಮರ್ಶಿಸಲಾಗುತ್ತಿದೆ',
  proofPolicyNote:
    'ನಕಲಿ ರೇಟಿಂಗ್‌ಗಳನ್ನು ತಡೆಯಲು, ಕನಿಷ್ಠ ೧ ಕೆಲಸ ಪೂರ್ಣಗೊಂಡ ಅಥವಾ ಪಾವತಿ ಪುರಾವೆ ಫೋಟೋ (JPG, PNG, WEBP, ಗರಿಷ್ಠ 5 MB) ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆಯ ನಂತರ ರೇಟಿಂಗ್‌ಗಳು ಕಾಣಿಸುತ್ತವೆ.',
  proofDemoNotice:
    'ಆಫ್‌ಲೈನ್ ಡೆಮೊ ಮೋಡ್ ಫೈರ್‌ಬೇಸ್ ಸ್ಟೋರೇಜ್‌ಗೆ ಫೈಲ್‌ಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ. ನಿಜವಾದ ಪುರಾವೆ ವಿಮರ್ಶೆ ಸಲ್ಲಿಸಲು ಗೂಗಲ್‌ನೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  overallRatingLabel: 'ಒಟ್ಟು ರೇಟಿಂಗ್ ({rating}/5)',
  shiftReviewFeedbackLabel: 'ಶಿಫ್ಟ್ ವಿಮರ್ಶೆ ಅಭಿಪ್ರಾಯ',
  feedbackPlaceholderWorker:
    'ಸ್ಥಳದ ಸುರಕ್ಷತೆ, ಕೆಲಸದ ಸ್ಪಷ್ಟತೆ ಮತ್ತು ವೇತನ ಪಾವತಿಯ ಸಮಯಪಾಲನೆಯನ್ನು ವಿವರಿಸಿ...',
  feedbackPlaceholderEmployer:
    'ಸಮಯಪಾಲನೆ, ತಂಡದ ಕೆಲಸ, ಸುರಕ್ಷತೆ ಮತ್ತು ಕೆಲಸದ ಗುಣಮಟ್ಟವನ್ನು ವಿವರಿಸಿ...',
  proofPhotosLabel: 'ಪುರಾವೆ ಫೋಟೋಗಳು',
  proofFileLimits: 'JPG / PNG / WEBP · ತಲಾ ಗರಿಷ್ಠ 5 MB',
  clickToUploadProof: 'ಕೆಲಸ / ಸ್ಥಳ / ಪಾವತಿ ಪುರಾವೆ ಫೋಟೋಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲು ಕ್ಲಿಕ್ ಮಾಡಿ',
  maxProofPhotosReached: 'ಗರಿಷ್ಠ ೫ ಪುರಾವೆ ಫೋಟೋಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿದೆ',
  storedInFirebaseStorage:
    'ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆಗಾಗಿ ಫೈರ್‌ಬೇಸ್ ಕ್ಲೌಡ್ ಸ್ಟೋರೇಜ್‌ನಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಸಂಗ್ರಹಿಸಲಾಗಿದೆ',
  uploadAtLeastOneHint: 'ಸಲ್ಲಿಸಲು ಕನಿಷ್ಠ ೧ ಪುರಾವೆ ಫೋಟೋವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
  proofPhotosReadyCount: '{count} ಪುರಾವೆ ಫೋಟೋ(ಗಳು) ಸಿದ್ಧವಾಗಿವೆ.',
  cancelBtn: 'ರದ್ದುಮಾಡಿ',
  submitProofReviewBtn: 'ಪುರಾವೆ ವಿಮರ್ಶೆ ಸಲ್ಲಿಸಿ',

  // EditProfileModal & AadhaarAutoVerifyModal & AuthPortalModal
  editProfileTitleHeading: 'ಪ್ರೊಫೈಲ್ ಮತ್ತು ಕೌಶಲ್ಯಗಳನ್ನು ಸಂಪಾದಿಸಿ',
  editProfileSub: 'ಖಾತೆ ವಿವರಗಳು, ಯುಪಿಐ ಐಡಿ ಮತ್ತು ಕಾರ್ಮಿಕ ಕೌಶಲ್ಯಗಳನ್ನು ನವೀಕರಿಸಿ.',
  verifiedBadge: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  pendingReviewDemo: 'ಪರಿಶೀಲನೆ ಬಾಕಿ (ಡೆಮೊ)',
  requestVerificationDemo: 'ಪರಿಶೀಲನೆಗೆ ವಿನಂತಿಸಿ (ಡೆಮೊ)',
  workerAccountLabel: 'ಕಾರ್ಮಿಕ ಖಾತೆ',
  employerAccountLabel: 'ಉದ್ಯೋಗದಾತ ಖಾತೆ',
  noRatingYet: 'ಇನ್ನೂ ರೇಟಿಂಗ್ ಇಲ್ಲ',
  jobsCountSuffix: 'ಕೆಲಸಗಳು',
  moreSuffix: 'ಹೆಚ್ಚು',
  profilePictureLabel: 'ಪ್ರೊಫೈಲ್ ಚಿತ್ರ',
  uploadPhotoBtn: 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್',
  pasteUrlBtn: 'URL ಅಂಟಿಸಿ',
  useGooglePhotoBtn: 'ಗೂಗಲ್ ಫೋಟೋ ಬಳಸಿ',
  savePhotoBtn: 'ಫೋಟೋ ಉಳಿಸಿ',
  applyBtn: 'ಅನ್ವಯಿಸಿ',
  emailOptionalLabel: 'ಇಮೇಲ್ ವಿಳಾಸ (ಐಚ್ಛಿಕ)',
  mobileOptionalLabel: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (+91, ಐಚ್ಛಿಕ)',
  upiEarningsLabel: 'ಯುಪಿಐ ವಿಪಿಎ ಐಡಿ (ತ್ವರಿತ ಗಳಿಕೆಗಾಗಿ)',
  skillsSpecHeading: 'ಕೌಶಲ್ಯಗಳು ಮತ್ತು ವಿಶೇಷತೆಗಳು',
  skillsSelectedCount: '{count} ಕೌಶಲ್ಯಗಳನ್ನು ಆಯ್ಕೆಮಾಡಲಾಗಿದೆ',
  noSkillsSelectedHint:
    'ಇನ್ನೂ ಯಾವುದೇ ಕೌಶಲ್ಯಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿಲ್ಲ. ಕೆಳಗಿನ ಜನಪ್ರಿಯ ಕೌಶಲ್ಯಗಳಿಂದ ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಹೊಸದನ್ನು ಸೇರಿಸಿ.',
  customSkillPlaceholder: 'ಹೊಸ ಕೌಶಲ್ಯವನ್ನು ಸೇರಿಸಿ...',
  addBtn: 'ಸೇರಿಸಿ',
  popularSkillsHeading: 'ಜನಪ್ರಿಯ ದೈನಂದಿನ ಕೌಶಲ್ಯಗಳು:',
  workBioLabel: 'ಸಂಕ್ಷಿಪ್ತ ಕೆಲಸದ ವಿವರ / ಅನುಭವ',
  workBioPlaceholder: 'ಉದಾ: ಕಟ್ಟಡ ನಿರ್ಮಾಣ ಮತ್ತು ಗೋದಾಮು ಲೋಡಿಂಗ್‌ನಲ್ಲಿ ೩+ ವರ್ಷಗಳ ಅನುಭವ.',
  activePortalLabel: 'ಸಕ್ರಿಯ ಪೋರ್ಟಲ್:',
  switchPortalSub: 'ಕೆಲಸ ಹುಡುಕುವುದು ಮತ್ತು ನೇಮಕಾತಿ ನಡುವೆ ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಾಯಿಸಿ',
  switchLoginMethod: 'ಲಾಗಿನ್ ವಿಧಾನ ಬದಲಾಯಿಸಿ',
  savingBtn: 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...',
  saveProfileSkillsBtn: 'ಪ್ರೊಫೈಲ್ ಮತ್ತು ಕೌಶಲ್ಯಗಳನ್ನು ಉಳಿಸಿ',
  verifyModalTitle: 'ಪರಿಶೀಲನಾ ವಿನಂತಿ (ಡೆಮೊ)',
  verifyModalSub: 'ಡೆಮೊ ಗುರುತಿನ ಬ್ಯಾಡ್ಜ್ ಪ್ರಕ್ರಿಯೆ — ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆ ಅಗತ್ಯವಿದೆ',
  verifyDemoWarnTitle: 'ಡೆಮೊ ಮೋಡ್ — ನಿಜವಾದ ಆಧಾರ್/ಸರ್ಕಾರಿ ಐಡಿಗಳನ್ನು ನಮೂದಿಸಬೇಡಿ',
  verifyDemoWarnBody:
    'ಈ ಯೋಜನೆಯು ರಾಷ್ಟ್ರೀಯ ಗುರುತಿನ ಸಂಖ್ಯೆಗಳನ್ನು ಸಂಗ್ರಹಿಸುವುದಿಲ್ಲ. ಸಲ್ಲಿಸುವುದರಿಂದ ನಿಮ್ಮ ಖಾತೆಯು ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆಗೆ ಹೋಗುತ್ತದೆ.',
  alreadyVerifiedMsg: 'ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಈಗಾಗಲೇ ಪರಿಶೀಲಿಸಲಾಗಿದೆ.',
  statusPendingAdminDemo: 'ಸ್ಥಿತಿ: ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ (ಡೆಮೊ)',
  referencePrefix: 'ಉಲ್ಲೇಖ',
  nonSensitiveRefLabel: 'ಸೂಕ್ಷ್ಮವಲ್ಲದ ಉಲ್ಲೇಖ ಹೆಸರು',
  nonSensitiveRefPlaceholder: 'ಉದಾ: ಕಾಲೇಜು ಗುಂಪು ಉಲ್ಲೇಖ / ಗುತ್ತಿಗೆದಾರರ ಉಲ್ಲೇಖ',
  submitVerificationDemoBtn: 'ಪರಿಶೀಲನಾ ವಿನಂತಿ ಸಲ್ಲಿಸಿ (ಡೆಮೊ)',
  authModalSub: 'ಗೂಗಲ್‌ನೊಂದಿಗೆ ಪಾಸ್‌ವರ್ಡ್ ಇಲ್ಲದೆ ಮುಂದುವರಿಯಿರಿ ಅಥವಾ ಆಫ್‌ಲೈನ್ ಡೆಮೊ ಮೋಡ್ ಬಳಸಿ.',
  passwordlessAuthBadge: 'ಪಾಸ್‌ವರ್ಡ್‌ರಹಿತ ದೃಢೀಕರಣ',

  // VoiceAssistant UI
  universalAssistantTitle: 'ವರ್ಕ್‌ಲಿಂಕ್ ಸಾರ್ವತ್ರಿಕ ಸಹಾಯಕ',
  youLabel: 'ನೀವು:',
  confirmBtn: 'ದೃಢೀಕರಿಸಿ',
  typeCommandPlaceholder: 'ಯಾವುದೇ ವಾಕ್ಯ ಅಥವಾ ಆಜ್ಞೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ...',
  assistantTryHint:
    'ಪ್ರಯತ್ನಿಸಿ: "ಬೆಂಗಳೂರಿನಲ್ಲಿ ₹700 ಮೇಲ್ಪಟ್ಟ ಗೋದಾಮು ಕೆಲಸಗಳು" ಅಥವಾ ಏನಾದರೂ ಕೇಳಿ.',
  micLanguageHeading: 'ಮೈಕ್ರೊಫೋನ್ ಭಾಷೆ (೧೦ ಬೆಂಬಲಿತ)',
  listeningAllLangs: 'ಎಲ್ಲಾ ೧೦ ಭಾಷೆಗಳಲ್ಲಿ ಆಲಿಸಲಾಗುತ್ತಿದೆ...',
  typeCommandTitle: 'ಯಾವುದೇ ಆಜ್ಞೆ ಅಥವಾ ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ',
  openCommandInputAria: 'ಸಹಾಯಕ ಆಜ್ಞಾ ಇನ್‌ಪುಟ್ ತೆರೆಯಿರಿ',
  muteVoiceTitle: 'ಧ್ವನಿ ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಮ್ಯೂಟ್ ಮಾಡಿ',
  unmuteVoiceTitle: 'ಧ್ವನಿ ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಅನ್‌ಮ್ಯೂಟ್ ಮಾಡಿ',
  chooseMicLangTitle: 'ಮೈಕ್ರೊಫೋನ್ ಗುರುತಿಸುವಿಕೆ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
  voiceAssistantModeTitle: 'ಧ್ವನಿ ಸಹಾಯಕ ({mode})',
  openAssistantTitle: 'ವರ್ಕ್‌ಲಿಂಕ್ ಸಹಾಯಕ ತೆರೆಯಿರಿ',
  stopVoiceAria: 'ಧ್ವನಿ ಸಹಾಯಕ ನಿಲ್ಲಿಸಿ',
  startVoiceAria: 'ಧ್ವನಿ ಸಹಾಯಕ ಪ್ರಾರಂಭಿಸಿ',
  iosStep1: 'ಸಫಾರಿ ಟೂಲ್‌ಬಾರ್‌ನಲ್ಲಿ Share ಐಕಾನ್ ಟ್ಯಾಪ್ ಮಾಡಿ.',
  iosStep2: 'ಕೆಳಗೆ ಸ್ಕ್ರಾಲ್ ಮಾಡಿ Add to Home Screen ಟ್ಯಾಪ್ ಮಾಡಿ.',
  iosStep3: 'ವರ್ಕ್‌ಲಿಂಕ್ ಸ್ಥಾಪಿಸಲು Add ಟ್ಯಾಪ್ ಮಾಡಿ.',
  noRouteForMode: 'ಈ ಪ್ರಯಾಣದ ವಿಧಾನಕ್ಕೆ ಯಾವುದೇ ಮಾರ್ಗ ಕಂಡುಬಂದಿಲ್ಲ.',
  inMapRoutingUnavailable: 'ಈ ಪ್ರದೇಶಕ್ಕೆ ನಕ್ಷೆ ಮಾರ್ಗ ಲಭ್ಯವಿಲ್ಲ; ಹೊರಗಿನ ದಿಕ್ಕುಗಳನ್ನು ಬಳಸಿ.',
  signInMapsGrounding: 'ಲೈವ್ ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್ ಮಾಹಿತಿಗಾಗಿ ಗೂಗಲ್‌ನೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  signInSavePlaces: 'ನಿಮ್ಮ ಪ್ರೊಫೈಲ್‌ಗೆ ಸ್ಥಳಗಳನ್ನು ಉಳಿಸಲು ಗೂಗಲ್‌ನೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  savedPlaceToast: '"{place}" ನಿಮ್ಮ ಪ್ರೊಫೈಲ್‌ಗೆ ಉಳಿಸಲಾಗಿದೆ!',
  savePlaceError: 'ಈಗ ಸ್ಥಳವನ್ನು ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  proofMandatoryError: 'ಸಲ್ಲಿಸುವ ಮೊದಲು ಕನಿಷ್ಠ ೧ ನಿಜವಾದ ಪುರಾವೆ ಫೋಟೋ ಕಡ್ಡಾಯವಾಗಿದೆ.',
  proofCommentMinError: 'ದಯವಿಟ್ಟು ಕನಿಷ್ಠ ೩ ಅಕ್ಷರಗಳ ವಿಮರ್ಶೆಯನ್ನು ಬರೆಯಿರಿ.',
  proofSubmitFailed: 'ಪುರಾವೆ ವಿಮರ್ಶೆಯನ್ನು ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',

  // Categories
  All: 'ಎಲ್ಲವೂ',
  Construction: 'ನಿರ್ಮಾಣ',
  Warehouse: 'ಗೋದಾಮು',
  Hospitality: 'ಆತಿಥ್ಯ',
  Cleaning: 'ಸ್ವಚ್ಛಗೊಳಿಸುವಿಕೆ',
  Retail: 'ಚಿಲ್ಲರೆ',
  Domestic: 'ಗೃಹಕೃತ್ಯ',
  Delivery: 'ವಿತರಣೆ',
  Events: 'ಕಾರ್ಯಕ್ರಮಗಳು',
  Security: 'ಭದ್ರತೆ',

  // Job Titles
  'Construction Site Helper & Material Handler':
    'ನಿರ್ಮಾಣ ಸ್ಥಳದ ಸಹಾಯಕ ಮತ್ತು ಸಾಮಗ್ರಿ ನಿರ್ವಹಣೆ',
  'Jobsite Materials Handler & Cleanup Crew':
    'ಉದ್ಯೋಗ ಸ್ಥಳದ ಸಾಮಗ್ರಿ ನಿರ್ವಹಣೆ ಮತ್ತು ಸ್ವಚ್ಛಗೊಳಿಸುವ ತಂಡ',
  'Warehouse Pallet Stacker & Packing Assistant':
    'ಗೋದಾಮು ಪ್ಯಾಲೆಟ್ ಸ್ಟ್ಯಾಕರ್ ಮತ್ತು ಪ್ಯಾಕಿಂಗ್ ಸಹಾಯಕ',
  'Pallet Stacker & Shipping Box Picker':
    'ಪ್ಯಾಲೆಟ್ ಸ್ಟ್ಯಾಕರ್ ಮತ್ತು ಶಿಪ್ಪಿಂಗ್ ಬಾಕ್ಸ್ ಪಿಕರ್',
  'Wedding Banquet Catering Server & Helper':
    'ಮದುವೆ ಬ್ಯಾಂಕ್ವೆಟ್ ಕ್ಯಾಟರಿಂಗ್ ಸರ್ವರ್ ಮತ್ತು ಸಹಾಯಕ',
  'Event Catering Server & Kitchen Assistant':
    'ಕಾರ್ಯಕ್ರಮ ಕ್ಯಾಟರಿಂಗ್ ಸರ್ವರ್ ಮತ್ತು ಅಡುಗೆ ಮನೆ ಸಹಾಯಕ',
  'Commercial Office Post-Renovation Deep Cleaner':
    'ವಾಣಿಜ್ಯ ಕಚೇರಿ ನವೀಕರಣದ ನಂತರದ ಸ್ವಚ್ಛಗೊಳಿಸುವವರು',
  'E-Commerce Delivery Partner (Two-Wheeler / E-Rickshaw)':
    'ಇ-ಕಾಮರ್ಸ್ ವಿತರಣಾ ಪಾಲುದಾರ (ದ್ವಿಚಕ್ರ / ಇ-ರಿಕ್ಷಾ)',
  'Night Watchman & Gate Security Guard':
    'ರಾತ್ರಿ ಕಾವಲುಗಾರ ಮತ್ತು ಗೇಟ್ ಭದ್ರತಾ ಸಿಬ್ಬಂದಿ',

  // Descriptions
  'Assist mason and site engineer with carrying cement bags, organizing steel rebar staging, and clearing debris on active commercial build site.':
    'ಸಿಮೆಂಟ್ ಚೀಲಗಳನ್ನು ಹೊರಲು, ಸ್ಟೀಲ್ ರಾಡ್‌ಗಳನ್ನು ಜೋಡಿಸಲು ಮತ್ತು ಕಟ್ಟಡ ನಿರ್ಮಾಣ ಸ್ಥಳದಲ್ಲಿ ಶಿಲಾಖಂಡರಾಶಿಗಳನ್ನು ಸ್ವಚ್ಛಗೊಳಿಸಲು ಸಹಾಯ ಮಾಡಿ.',
  'Assist general contractors with clearing lumber debris, organizing staging materials, and sweeping safety...':
    'ಮರದ ತ್ಯಾಜ್ಯವನ್ನು ತೆರವುಗೊಳಿಸಲು, ಸಾಮಗ್ರಿಗಳನ್ನು ಜೋಡಿಸಲು ಮತ್ತು ಸುರಕ್ಷತೆಯನ್ನು ಕಾಪಾಡಲು ಸಹಾಯ ಮಾಡಿ...',
  'Load outgoing courier boxes, scan barcode labels, and organize e-commerce package bins for evening dispatch.':
    'ಕೊರಿಯರ್ ಬಾಕ್ಸ್‌ಗಳನ್ನು ಲೋಡ್ ಮಾಡಿ, ಬಾರ್‌ಕೋಡ್ ಲೇಬಲ್‌ಗಳನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಮತ್ತು ಪ್ಯಾಕೇಜ್‌ಗಳನ್ನು ಜೋಡಿಸಿ.',
  'Load outgoing freight pallets, scan item barcodes, and organize distribution staging bins for e-commerce...':
    'ಸರಕು ಪ್ಯಾಲೆಟ್‌ಗಳನ್ನು ಲೋಡ್ ಮಾಡಿ, ಬಾರ್‌ಕೋಡ್‌ಗಳನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಮತ್ತು ವಿತರಣಾ ಬಿನ್‌ಗಳನ್ನು ಜೋಡಿಸಿ...',
  'Assist head chef with buffet food plating, tray service during dinner reception, and post-event kitchen cleaning.':
    'ಬಫೆ ಆಹಾರ ಬಡಿಸಲು, ಊಟದ ಸಮಯದಲ್ಲಿ ಟ್ರೇ ಸೇವೆ ಮತ್ತು ಅಡುಗೆ ಮನೆ ಸ್ವಚ್ಛಗೊಳಿಸಲು ಸಹಾಯ ಮಾಡಿ.',
  'Assist head chef with plate preparation, tray service during dinner hour, and post-event kitchen dishwashin...':
    'ಪ್ಲೇಟ್ ತಯಾರಿಕೆ, ಟ್ರೇ ಸೇವೆ ಮತ್ತು ಪಾತ್ರೆ ತೊಳೆಯಲು ಮುಖ್ಯ ಅಡುಗೆಯವರಿಗೆ ನೆರವಾಗಿ...',
  'Perform floor scrubbing, glass polishing, dust removal, and trash disposal for newly opened IT office premises.':
    'ಐಟಿ ಕಚೇರಿಯ ನೆಲ ಸ್ವಚ್ಛಗೊಳಿಸುವಿಕೆ, ಗ್ಲಾಸ್ ಪಾಲಿಶ್ ಮತ್ತು ಕಸ ವಿಲೇವಾರಿ ಮಾಡಿ.',
  'Pick up parcel bags from local hub and deliver customer packages within a 3km neighborhood radius.':
    'ಸ್ಥಳೀಯ ಹಬ್‌ನಿಂದ ಪಾರ್ಸೆಲ್ ಬ್ಯಾಗ್‌ಗಳನ್ನು ಪಡೆದು 3 ಕಿಮೀ ತ್ರಿಜ್ಯದಲ್ಲಿ ಗ್ರಾಹಕರಿಗೆ ತಲುಪಿಸಿ.',
  'Manage visitor entry register, monitor CCTV screens, and perform hourly perimeter security rounds at residential society gate.':
    'ಸಂದರ್ಶಕರ ರಿಜಿಸ್ಟರ್ ನಿರ್ವಹಿಸಿ, ಸಿಸಿಟಿವಿ ವೀಕ್ಷಿಸಿ ಮತ್ತು ಸೆಕ್ಯುರಿಟಿ ರೌಂಡ್ಸ್ ಮಾಡಿ.',

  // Company Names
  'Apex Infrastructure Pvt Ltd': 'ಎಪೆಕ್ಸ್ ಇನ್ಫ್ರಾಸ್ಟ್ರಕ್ಚರ್ ಲಿಮಿಟೆಡ್',
  'Apex Commercial Builders': 'ಎಪೆಕ್ಸ್ ಕಮರ್ಷಿಯಲ್ ಬಿಲ್ಡರ್ಸ್',
  'Vortex Express Supply Chain': 'ವರ್ಟೆಕ್ಸ್ ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಸಪ್ಲೈ ಚೈನ್',
  'Vortex Global Fulfillment': 'ವರ್ಟೆಕ್ಸ್ ಗ್ಲೋಬಲ್ ಫುಲ್ಫಿಲ್ಮೆಂಟ್',
  'Mehta Caterers & Event Mgmt': 'ಮೆಹ್ತಾ ಕ್ಯಾಟರರ್ಸ್ ಮತ್ತು ಈವೆಂಟ್ ಮೇನೇಜ್‌ಮೆಂಟ್',
  'CleanSpaces Facility Management': 'ಕ್ಲೀನ್‌ಸ್ಪೇಸಸ್ ಫೆಸಿಲಿಟಿ ಮೇನೇಜ್‌ಮೆಂಟ್',
  'FastTrack LastMile Delivery': 'ಫಾಸ್ಟ್‌ಟ್ರ್ಯಾಕ್ ಲಾಸ್ಟ್‌ಮೈಲ್ ಡೆಲಿವರಿ',
  'Sun City Apartments Association': 'ಸನ್ ಸಿಟಿ ಅಪಾರ್ಟ್‌ಮೆಂಟ್ಸ್ ಅಸೋಸಿಯೇಷನ್',
  'Orchid Home Care': 'ಆರ್ಕಿಡ್ ಹೋಮ್ ಕೇರ್',

  // Gear & Individual Items
  'Hard Hat Provided': 'ಸುರಕ್ಷತಾ ಹೆಲ್ಮೆಟ್ ಒದಗಿಸಲಾಗಿದೆ',
  'Safety Shoes Required': 'ಸುರಕ್ಷತಾ ಶೂ ಅಗತ್ಯವಿದೆ',
  'Gloves Provided': 'ಗ್ಲೌಸ್‌ಗಳು ಒದಗಿಸಲಾಗಿದೆ',
  'Steel-Toe Boots Required': 'ಸ್ಟೀಲ್-ಟೋ ಬೂಟ್‌ಗಳು ಅಗತ್ಯವಿದೆ',
  'Work Gloves': 'ಕೆಲಸದ ಗ್ಲೌಸ್‌ಗಳು',
  'High-Vis Vest Provided': 'ಹೈ-ವಿಸ್ ವೆಸ್ಟ್ ಒದಗಿಸಲಾಗಿದೆ',
  'Closed Shoes Required': 'ಮುಚ್ಚಿದ ಶೂಗಳು ಅಗತ್ಯವಿದೆ',
  'Safety Vest Provided': 'ಸುರಕ್ಷತಾ ವೆಸ್ಟ್ ಒದಗಿಸಲಾಗಿದೆ',
  'Closed-Toe Shoes Required': 'ಮುಚ್ಚಿದ ಶೂಗಳು ಅಗತ್ಯವಿದೆ',
  'White Shirt & Black Trousers Required':
    'ಬಿಳಿ ಶರ್ಟ್ ಮತ್ತು ಕಪ್ಪು ಪ್ಯಾಂಟ್ ಅಗತ್ಯವಿದೆ',
  'All Cleaning Gear & PPE Provided': 'ಎಲ್ಲಾ ಸ್ವಚ್ಛಗೊಳಿಸುವ ಉಪಕರಣಗಳು ಒದಗಿಸಲಾಗಿದೆ',
  'Valid Driving License & Helmet Required':
    'ಚಾಲನಾ ಪರವಾನಗಿ ಮತ್ತು ಹೆಲ್ಮೆಟ್ ಅಗತ್ಯವಿದೆ',
  'Guard Uniform & Torch Provided':
    'ಕಾವಲುಗಾರ ಸಮವಸ್ತ್ರ ಮತ್ತು ಟಾರ್ಚ್ ಒದಗಿಸಲಾಗಿದೆ',
  'Back Support Belt Provided': 'ಬ್ಯಾಕ್ ಸಪೋರ್ಟ್ ಬೆಲ್ಟ್ ಒದಗಿಸಲಾಗಿದೆ',

  // Times & Duration
  Today: 'ಇಂದು',
  Tomorrow: 'ನಾಳೆ',
  Tonight: 'ಇಂದು ರಾತ್ರಿ',
  Monday: 'ಸೋಮವಾರ',
  '09:00 AM': 'ಬೆಳಿಗ್ಗೆ ೦೯:೦೦',
  'Tomorrow, 7:30 AM': 'ನಾಳೆ, ಬೆಳಿಗ್ಗೆ 7:30',
  'Tomorrow, 8:00 AM': 'ನಾಳೆ, ಬೆಳಿಗ್ಗೆ 8:00',
  'Tonight, 8:00 PM': 'ಇಂದು ರಾತ್ರಿ, 8:00',
  'Today, 4:00 PM': 'ಇಂದು, ಸಂಜೆ 4:00',
  'Tomorrow, 9:00 AM': 'ನಾಳೆ, ಬೆಳಿಗ್ಗೆ 9:00',
  '8 Hours': '8 ಗಂಟೆಗಳು',
  '7 Hours': '7 ಗಂಟೆಗಳು',
  '6 Hours': '6 ಗಂಟೆಗಳು',
  '5 Hours': '5 ಗಂಟೆಗಳು',
  '12 Hours': '12 ಗಂಟೆಗಳು',
  '8 hrs': '8 ಗಂಟೆಗಳು',
  '7 hrs': '7 ಗಂಟೆಗಳು',
  '6 hrs': '6 ಗಂಟೆಗಳು',
  '5 hrs': '5 ಗಂಟೆಗಳು',
  '12 hrs': '12 ಗಂಟೆಗಳು',

  // Locations & Neighborhoods
  'Andheri East': 'ಅಂಧೇರಿ ಈಸ್ಟ್',
  'Navi Mumbai Hub': 'ನವಿ ಮುಂಬೈ ಹಬ್',
  'Bandra West': 'ಬಾಂದ್ರಾ ವೆಸ್ಟ್',
  'Whitefield IT Zone': 'ವೈಟ್‌ಫೀಲ್ಡ್ ಐಟಿ ಝೋನ್',
  'Okhla Phase III': 'ಓಖ್ಲಾ ಫೇಸ್ III',
  'HITEC City Phase 2': 'ಹೈಟೆಕ್ ಸಿಟಿ ಫೇಸ್ 2',
  'South Airport Freight': 'ದಕ್ಷಿಣ ವಿಮಾನ ನಿಲ್ದಾಣ ಸರಕು',
  'South Airport Freight Hub': 'ದಕ್ಷಿಣ ವಿಮಾನ ನಿಲ್ದಾಣ ಸರಕು ಹಬ್',
  'Civic Center District': 'ಸಿವಿಕ್ ಸೆಂಟರ್ ಜಿಲ್ಲೆ',
  'Downtown Industrial Area': 'ಡೌನ್‌ಟೌನ್ ಕೈಗಾರಿಕಾ ಪ್ರದೇಶ',
  Mumbai: 'ಮುಂಬೈ',
  Bengaluru: 'ಬೆಂಗಳೂರು',
  'Delhi NCR': 'ದೆಹಲಿ ಎನ್‌ಸಿಆರ್‌',
  Hyderabad: 'ಹೈದರಾಬಾದ್',
  Chennai: 'ಚೆನ್ನೈ',
  Pune: 'ಪುಣೆ',
  Kolkata: 'ಕೋಲ್ಕತ್ತಾ',

  // Pay Units & Schedules
  'Instant UPI (GPay/PhonePe)': 'ತ್ವರಿತ ಯುಪಿಐ (GPay/PhonePe)',
  'Same-Day Cash': 'ಅಂದೇ ದಿನದ ನಗದು',
  'Same-Day Pay': 'ಅಂದೇ ದಿನದ ವೇತನ',
  'Next-Day Bank Transfer': 'ಮಾರನೇ ದಿನದ ಬ್ಯಾಂಕ್ ವರ್ಗಾವಣೆ',
  '/ day': '/ ದಿನ',
  '/ hr': '/ ಗಂಟೆ',
  '/ flat': '/ ಫ್ಲಾಟ್',
  'per day': 'ದಿನಕ್ಕೆ',
  'per hr': 'ಗಂಟೆಗೆ',

  // Skills
  'Construction Helper': 'ನಿರ್ಮಾಣ ಸಹಾಯಕ',
  Masonry: 'ರಾಜಮೇಸ್ತ್ರಿ ಕೆಲಸ',
  Plumbing: 'ಪ್ಲಂಬಿಂಗ್',
  'Electrical Work': 'ವಿದ್ಯುತ್ ಕೆಲಸ',
  Carpentry: 'ಮರಗೆಲಸ',
  Painting: 'ಪೇಂಟಿಂಗ್',
  'Tile Laying': 'ಟೈಲ್ಸ್ ಅಳವಡಿಕೆ',
  'Warehouse Packing': 'ಗೋದಾಮು ಪ್ಯಾಕಿಂಗ್',
  'Loading & Unloading': 'ಲೋಡಿಂಗ್ ಮತ್ತು ಅನ್‌ಲೋಡಿಂಗ್',
  'Loading/Unloading': 'ಲೋಡಿಂಗ್ ಮತ್ತು ಅನ್‌ಲೋಡಿಂಗ್',
  'Catering Server': 'ಕ್ಯಾಟರಿಂಗ್ ಸರ್ವರ್',
  'Deep Cleaning': 'ಆಳವಾದ ಸ್ವಚ್ಛಗೊಳಿಸುವಿಕೆ',
  Driver: 'ಚಾಲಕ',
  'Security Guard': 'ಸೆಕ್ಯುರಿಟಿ ಗಾರ್ಡ್',
  'CCTV Technician': 'ಸಿಸಿಟಿವಿ ತಂತ್ರಜ್ಞ',
  'Gardening & Agriculture': 'ತೋಟಗಾರಿಕೆ ಮತ್ತು ಕೃಷಿ',
  'Equipment Operation': 'ಉಪಕರಣಗಳ ನಿರ್ವಹಣೆ',
  employerPerformanceTitle: 'ಪೋಸ್ಟ್ ಮಾಡುವಿಕೆ ಕಾರ್ಯಕ್ಷಮತೆ ಮತ್ತು ನೇಮಕಾತಿ ವಿಶ್ಲೇಷಣೆ',
  totalApplicants: 'ಒಟ್ಟು ಅರ್ಜಿದಾರರು',
  hiringConversion: 'ನೇಮಕಾತಿ ಪರಿವರ್ತನೆ ದರ',
  avgRating: 'ಸರಾಸರಿ ರೇಟಿಂಗ್',
  applicantsPerJob: 'ಪ್ರತಿ ಕೆಲಸದ ಪೋಸ್ಟ್‌ಗೆ ಅರ್ಜಿದಾರರು',
  applicationStatusBreakdown: 'ಅರ್ಜಿ ಸ್ಥಿತಿ ವಿಭಜನೆ',
  vsLastMonth: 'ಕಳೆದ ತಿಂಗಳಿಗೆ ಹೋಲಿಸಿದರೆ',
  industryAverage: 'ಉದ್ಯಮದ ಸರಾಸರಿ: ೬೫%',
  topEmployerBadge: 'ಟಾಪ್ ೧೦% ಉದ್ಯೋಗದಾತ',
  listeningMsg: 'ಆಲಿಸಲಾಗುತ್ತಿದೆ...',
  processingMsg: 'ಸಂಸ್ಕರಿಸಲಾಗುತ್ತಿದೆ...',
  voiceErrorMsg: 'ಆಜ್ಞೆಯನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  voiceApplyGuide: 'ಅನ್ವಯಿಸಲು ದಯವಿಟ್ಟು ಪಟ್ಟಿಯಿಂದ ಕೆಲಸವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',

  // Mutual Proof-Backed Reviews
  viewReviewsBtn: 'ವಿಮರ್ಶೆಗಳನ್ನು ನೋಡಿ',
  reviewsAndProofsTitle: 'ಪುರಾವೆ-ಸಹಿತ ವಿಮರ್ಶೆಗಳು ಮತ್ತು ಫೋಟೋಗಳು',
  receivedReviewsTab: 'ಸ್ವೀಕರಿಸಿದ ವಿಮರ್ಶೆಗಳು',
  givenReviewsTab: 'ನೀಡಿದ ವಿಮರ್ಶೆಗಳು',
  verifiedReviewsSummary: '{count} ಪರಿಶೀಲಿಸಿದ ಪುರಾವೆ ವಿಮರ್ಶೆ(ಗಳು)',
  noReviewsYetForUser: 'ಇನ್ನೂ ಯಾವುದೇ ಪುರಾವೆ-ಪರಿಶೀಲಿಸಿದ ವಿಮರ್ಶೆಗಳಿಲ್ಲ.',
  noReviewsHintForUser:
    'ಪೂರ್ಣಗೊಂಡ ಶಿಫ್ಟ್‌ಗೆ ಪುರಾವೆ ಫೋಟೋದೊಂದಿಗೆ ವಿಮರ್ಶೆ ಸಲ್ಲಿಸಿ ಅನುಮೋದನೆ ಪಡೆದ ನಂತರ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.',
  verifiedProofBadge: 'ಪರಿಶೀಲಿಸಿದ ಪುರಾವೆ',
  employerReviewForWorker: 'ಕಾರ್ಮಿಕರ ಕುರಿತು ಉದ್ಯೋಗದಾತರ ವಿಮರ್ಶೆ',
  workerReviewForEmployer: 'ಉದ್ಯೋಗದಾತರ ಕುರಿತು ಕಾರ್ಮಿಕರ ವಿಮರ್ಶೆ',
  proofAttachedLabel: 'ಪುರಾವೆ ಫೋಟೋಗಳು',
  tapPhotoToZoom: 'ಪೂರ್ಣ ಗಾತ್ರದಲ್ಲಿ ನೋಡಲು ಪುರಾವೆ ಫೋಟೋವನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ',
  awaitingWorkerReviewHint: 'ಕಾರ್ಮಿಕರು ಇನ್ನೂ ಪುರಾವೆ ವಿಮರ್ಶೆಯನ್ನು ಸಲ್ಲಿಸಿಲ್ಲ.',
  myProofReviewsBtn: 'ನನ್ನ ಪುರಾವೆ ವಿಮರ್ಶೆಗಳು',
  workerPastReviewsBtn: 'ಕಾರ್ಮಿಕರ ವಿಮರ್ಶೆಗಳು',
  newWorkerBadge: 'ಹೊಸ ಕಾರ್ಮಿಕ',
  fromShiftPrefix: 'ಶಿಫ್ಟ್',
  writtenByPrefix: 'ಬರೆದವರು',
  toParticipantPrefix: 'ಇವರಿಗೆ',
  employerFeedbackOnShift: 'ನಿಮ್ಮ ಕುರಿತು ಉದ್ಯೋಗದಾತರ ವಿಮರ್ಶೆ',
  pendingReviewEmployerNote: 'ಉದ್ಯೋಗದಾತರು ಸಲ್ಲಿಸಿದ್ದಾರೆ · ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆಗೆ ಬಾಕಿ',
  allShiftsProofPolicy:
    'ಪ್ರತಿ ವಿಮರ್ಶೆಯನ್ನು ಸಲ್ಲಿಸುವ ಮೊದಲು ೧–೫ ನಿಜವಾದ ಪುರಾವೆ ಫೋಟೋಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡುವುದು ಕಡ್ಡಾಯವಾಗಿದೆ.',
  mutualReviewsHeading: 'ಪರಸ್ಪರ ಪುರಾವೆ-ಸಹಿತ ವಿಮರ್ಶೆಗಳು',
  viewAllReviewsBtn: 'ಎಲ್ಲಾ ವಿಮರ್ಶೆಗಳನ್ನು ನೋಡಿ',
  workReviewsCornerTitle: 'ಪರಿಶೀಲಿಸಿದ ಕೆಲಸದ ವಿಮರ್ಶೆಗಳ ವಿಭಾಗ',
  reviewsCornerSub: 'ವರ್ಕ್‌ಲಿಂಕ್ ವಿಭಾಗಗಳಲ್ಲಿ ನಿಜವಾದ ಶಿಫ್ಟ್ ರೇಟಿಂಗ್‌ಗಳು ಮತ್ತು ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಫೋಟೋ ಪುರಾವೆಗಳನ್ನು ನೋಡಿ.',
  allWorkReviewsTab: 'ಎಲ್ಲಾ ಕೆಲಸದ ವಿಮರ್ಶೆಗಳು',
  myShiftsReviewsTab: 'ನನ್ನ ಶಿಫ್ಟ್ ವಿಮರ್ಶೆಗಳು',
  sampleShiftBadge: 'ಮಾದರಿ ಕೆಲಸ',
  showMoreReviewsBtn: 'ಎಲ್ಲವನ್ನು ತೋರಿಸಿ ({count})',
  showFewerReviewsBtn: 'ಕಡಿಮೆ ತೋರಿಸಿ',
  filterAllWorkCategories: 'ಎಲ್ಲಾ ಕೆಲಸದ ವಿಧಗಳು',

  // Voice Agent Extended Controls
  wakeWordLabel: '"ಹೇ ವರ್ಕ್‌ಲಿಂಕ್" ವೇಕ್ ವರ್ಡ್',
  wakeWordTitle: 'ಹ್ಯಾಂಡ್ಸ್-ಫ್ರೀ "ಹೇ ವರ್ಕ್‌ಲಿಂಕ್" ವೇಕ್ ವರ್ಡ್ ಟಾಗಲ್ ಮಾಡಿ',
  pauseListeningBtn: 'ವಿರಾಮ',
  resumeListeningBtn: 'ಮುಂದುವರಿಸಿ',
  repeatLastBtn: 'ಮರುಕಳಿಸಿ',
  micStatusStandby: 'ಸ್ಟ್ಯಾಂಡ್‌ಬೈ ("ಹೇ ವರ್ಕ್‌ಲಿಂಕ್")',
  micStatusPaused: 'ವಿರಾಮಗೊಳಿಸಲಾಗಿದೆ',
  micStatusExecuting: 'ಕಾರ್ಯಗತಗೊಳಿಸಲಾಗುತ್ತಿದೆ...',
  micStatusSpeaking: 'ಮಾತನಾಡುತ್ತಿದೆ...',
  formActiveBanner: 'ಧ್ವನಿ ಫಾರ್ಮ್: {form}',
  formControlsHint: '"previous field", "clear field", ಅಥವಾ "submit form" ಎಂದು ಹೇಳಿ',
  postJobModalTitle: 'ಶಿಫ್ಟ್ ಅವಕಾಶವನ್ನು ಪೋಸ್ಟ್ ಮಾಡಿ',
};

export const HINDI_DICTIONARY: Record<string, string> = {
  brandSubtitle: 'भारत जॉब्स एवं दैनिक वेतन पोर्टल',
  workerPortal: 'श्रमिक पोर्टल',
  employerPortal: 'नियोक्ता पोर्टल',
  loginPortal: 'लॉगिन पोर्टल',
  myShifts: 'मेरी शिफ्ट्स एवं कमाई',
  postJob: 'जॉब पोस्ट करें',
  heroTitle: 'भारत भर में नजदीकी दैनिक नौकरियां एवं तत्काल शिफ्ट्स',
  heroSubtitle:
    'निर्माण कार्य, गोदाम पैकिंग, कैटरिंग, ऑफिस सफाई और डिलीवरी के लिए सत्यापित नियोक्ताओं से सीधे जुड़ें। गूगल पे, फोनपे या पेटीएम के जरिए तुरंत यूपीआई भुगतान।',
  verifiedDailyShifts: 'सत्यापित दैनिक शिफ्ट्स',
  upfrontDailyWages: 'अग्रिम दैनिक वेतन (₹)',
  radiusLabel: 'त्रिज्या:',
  searchPlaceholder: 'जॉब टाइटल, कौशल या क्षेत्र खोजें...',
  listView: 'सूची',
  mapView: 'मानचित्र देखें',
  spotsOpen: 'स्थान खाली हैं',
  shiftWageCost: 'शिफ्ट वेतन / लागत',
  quickApply: 'तुरंत आवेदन करें',
  applied: 'आवेदित',
  spotsFull: 'स्थान भर गए हैं',
  appliedJobsSidebarTitle: 'आवेदित नौकरियां एवं शिफ्ट्स',
  appliedJobsSidebarSub: 'वेतन लागत और चेक-इन स्थिति को ट्रैक करें।',
  totalEarned: 'कुल कमाई',
  noAppliedJobs: 'अभी तक कोई नौकरी नहीं चुनी गई',
  noAppliedJobsSub:
    'अपनी शिफ्ट लागत और तुरंत यूपीआई कमाई को ट्रैक करने के लिए नजदीकी काम पर "तुरंत आवेदन करें" पर क्लिक करें!',
  startCheckIn: 'शिफ्ट चेक-इन शुरू करें',
  startCheckInBtn: 'शिफ्ट चेक-इन शुरू करें',
  checkInVerified: 'चेक-इन सत्यापित:',
  aadhaarVerified: 'आधार सत्यापित',
  instantUpi: 'तुरंत यूपीआई भुगतान',
  minWageLabel: 'न्यूनतम दैनिक वेतन:',
  allWages: 'सभी वेतन',
  minRatingLabel: 'न्यूनतम रेटिंग:',
  allRatings: 'सभी रेटिंग',
  sortByLabel: 'क्रमानुसार:',
  highestPay: 'उच्चतम वेतन',
  lowestPay: 'न्यूनतम वेतन',
  closest: 'नजदीकी दूरी',
  newest: 'नवीनतम नौकरियां',
  shiftsTrackerTitle: 'मेरी शिफ्ट्स एवं कमाई विवरण',
  shiftsCompleted: 'पूर्ण शिफ्ट्स',
  workerRatingLabel: 'श्रमिक रेटिंग',
  shiftLogHeader: 'शिफ्ट रिकॉर्ड्स',
  noShiftApps: 'कोई सक्रिय शिफ्ट आवेदन नहीं।',
  downloadEarningsCsv: 'कमाई का विवरण डाउनलोड करें (CSV)',
  rateEmployerTitle: 'नियोक्ता को रेटिंग दें',
  submitRatingBtn: 'रेटिंग जमा करें',
  authTitle: 'वर्कलिंक लॉगिन एवं पोर्टल एक्सेस',
  authSubtitle:
    'दैनिक नजदीकी नौकरियों और तुरंत यूपीआई भुगतान के लिए लॉगिन करें।',
  selectRoleLabel: '१. पोर्टल खाता भूमिका चुनें',
  workerRoleTitle: 'श्रमिक',
  workerRoleSub: 'दैनिक श्रम, गोदाम, कैटरिंग, ड्राइवर।',
  employerRoleTitle: 'नियोक्ता',
  employerRoleSub: 'जॉब पोस्ट करें, टीम हायर करें और भुगतान करें।',
  chooseLoginOption: '२. लॉगिन विकल्प चुनें',
  oneClickDemo: '१-क्लिक डेमो',
  mobileOtpTab: 'मोबाइल ओटीपी (+९१)',
  googleTab: 'गूगल',
  signInAsWorker: 'श्रमिक के रूप में साइन इन करें',
  signInAsEmployer: 'नियोक्ता के रूप में साइन इन करें',
  indianMobileLabel: 'भारतीय मोबाइल नंबर (+९१)',
  upiIdLabel: 'यूपीआई वीपीए आईडी',
  getSmsOtp: 'एसएमएस ओटीपी प्राप्त करें',
  enterOtpLabel: '६-अंकों का ओटीपी कोड',
  backBtn: 'वापस',
  verifySignInBtn: 'सत्यापित करें और साइन इन करें',
  continueWithGoogle: 'गूगल खाते के साथ आगे बढ़ें',
  ekycCompliant: 'आधार ई-केवाईसी अनुपालित',
  reviewsCount: 'समीक्षाएं',
  detectLocation: 'मेरा स्थान खोजें',
  locating: 'स्थान खोजा जा रहा है...',
  locationActive: 'जीपीएस स्थान सक्रिय है',
  getDirections: 'दिशा-निर्देश प्राप्त करें',
  userLocationLabel: 'आपका वर्तमान स्थान',
  registerTab: 'पहली बार पंजीकरण',
  signInTab: 'साइन इन (मौजूदा उपयोगकर्ता)',
  fullNameLabel: 'पूरा नाम',
  emailAddressLabel: 'ईमेल आईडी / जीमेल पता',
  cityLabel: 'शहर / स्थान',
  skillCategoryLabel: 'प्राथमिक कार्य कौशल',
  companyNameLabel: 'कंपनी / व्यवसाय का नाम',
  sendOtpBtn: 'ईमेल ओटीपी भेजें',
  otpSentNotice: 'ओटीपी सत्यापन कोड भेजा गया है',
  verifyRegisterBtn: 'ओटीपी सत्यापित करें और साइन अप पूरा करें',
  autoVerifyAadhaar: 'वेब से आधार ई-केवाईसी स्वचालित सत्यापित करें',
  proximitySearchCenter: 'नजदीकी स्थान खोज केंद्र',

  // LoginPage
  appTagline: 'भारत नजदीकी दैनिक नौकरियां एवं वेतन पोर्टल',
  loginBadge: 'नजदीकी शिफ्ट मिलान · सटीक दूरी और क्लाउड सिंक',
  loginHeroHeadline: 'भारत भर में दैनिक शिफ्ट्स से सीधे जुड़ें।',
  loginHeroDesc:
    'बिना किसी पासवर्ड के अपने गूगल खाते से एक टैप में आगे बढ़ें, या ऑफलाइन डेमो मोड में प्लेटफॉर्म तुरंत देखें।',
  signInTitle: 'वर्कलिंक में साइन इन करें',
  signInSub: 'पासवर्ड-रहित गूगल साइन-इन आपकी प्रोफ़ाइल स्वतः सहेजता है।',
  chooseStartingRole: 'प्रारंभिक भूमिका चुनें (कभी भी बदलें):',
  workerCardSub: 'दैनिक श्रम, गोदाम, कैटरिंग।',
  employerCardSub: 'शिफ्ट पोस्ट करें और आवेदनों का प्रबंधन करें।',
  continueGoogleRole: 'गूगल के साथ आगे बढ़ें ({role})',
  tryDemoTitle: 'डेमो आज़माएं (ऑफलाइन, डेटा सहेजा नहीं जाएगा)',
  localSeedTag: 'स्थानीय डेटा',
  workerDemoBtn: 'श्रमिक डेमो',
  employerDemoBtn: 'नियोक्ता डेमो',
  loginFooterTrust:
    'पासवर्ड-रहित फ़ायरबेस ऑथ और नियमों द्वारा सुरक्षित · वैकल्पिक ऑफलाइन डेमो',
  copyrightLine: 'वर्कलिंक प्लेटफॉर्म © २०२६',
  toggleColorTheme: 'रंग थीम बदलें',
  googleSignInFailed: 'गूगल साइन-इन विफल रहा।',

  // Navbar & PWA
  demoBadge: 'डेमो',
  threeDSite: '3D साइट',
  aiHub: 'AI हब',
  adminLabel: 'एडमिन',
  shiftsShort: 'शिफ्ट्स',
  switchPortalAria: 'श्रमिक और नियोक्ता पोर्टल के बीच बदलें',
  switchToWorkerTitle: 'श्रमिक पोर्टल पर जाएं',
  switchToEmployerTitle: 'नियोक्ता पोर्टल पर जाएं',
  open3DTitle: '3D कार्यस्थल एक्सप्लोरर खोलें',
  openAIHubTitle: 'वर्कलिंक जेमिनी AI हब खोलें',
  openAdminTitle: 'एडमिन सत्यापन केंद्र खोलें',
  notificationsTitle: 'सूचनाएं',
  editProfileTitle: 'प्रोफ़ाइल विवरण देखने और संपादित करने के लिए क्लिक करें',
  verifiedAccount: 'सत्यापित खाता',
  signOut: 'साइन आउट',
  switchToLight: 'लाइट थीम पर जाएं',
  switchToDark: 'डार्क थीम पर जाएं',
  installApp: 'ऐप इंस्टॉल करें',
  installAppTitle: 'तेज़ ऑफलाइन शिफ्ट एक्सेस के लिए वर्कलिंक इंस्टॉल करें',
  installIOSHeading: 'iOS पर वर्कलिंक इंस्टॉल करें',
  installIOSSub: 'ऑफलाइन होने पर भी सहेजी गई शिफ्ट का विवरण देखें।',
  gotIt: 'समझ गया',
  offlineModePrefix: 'ऑफलाइन मोड:',
  backOnlinePrefix: 'फिर से ऑनलाइन:',
  syncNow: 'अभी सिंक करें',
  viewSavedShifts: 'सहेजी गई शिफ्ट्स देखें',
  pendingSyncLabel: 'सिंक लंबित',
  offlineShowingCached: 'सहेजी गई सूची और {count} शिफ्ट्स दिखाई जा रही हैं',
  backOnlineQueued: '{count} ऑफलाइन शिफ्ट अपडेट सिंक के लिए कतार में हैं।',

  // WorkerDashboard & Geo
  perDayShort: '/दिन',
  kmUnit: 'किमी',
  kmRadiusSummary: '{radius} किमी दायरा',
  selectCityAria: 'शहर खोज केंद्र चुनें',
  noJobsFoundInRadius:
    '"{category}" श्रेणी के लिए {location} के {radius} किमी दायरे में कोई नौकरी नहीं मिली।',
  tryExpandRadius:
    'दूरी दायरे को 25 किमी तक बढ़ाने, शहर बदलने या "सभी" श्रेणियां चुनने का प्रयास करें।',
  jobsWithoutGps: 'सटीक जीपीएस पिन के बिना नौकरियां',
  cityAndAreaOnCard: 'कार्ड पर शहर और क्षेत्र सूचीबद्ध है',
  geoUnsupportedError: 'जियोलोकेशन समर्थित नहीं है — चयनित शहर केंद्र का उपयोग किया जा रहा है।',
  geoDeniedError: 'स्थान अनुमति अस्वीकृत — {city} दिखाया जा रहा है।',
  geoUnavailableToast: 'स्थान अनुपलब्ध — {city} के पास की नौकरियां दिखाई जा रही हैं।',
  geoAcquiredToast: 'लाइव जीपीएस स्थान प्राप्त हुआ: {place}',

  // JobListCard
  distanceUnknown: 'दूरी अज्ञात',
  perDaySlash: '/ दिन',
  perHrSlash: '/ घंटा',
  perFlatSlash: '/ फ्लैट',
  hrsUnit: 'घंटे',
  employerFallback: 'नियोक्ता',
  shiftOpportunity: 'शिफ्ट अवसर',
  newLabel: 'नया',
  savedOfflineTitle: 'ऑफलाइन एक्सेस के लिए सहेजा गया (हटाने के लिए क्लिक करें)',
  saveOfflineTitle: 'ऑफलाइन एक्सेस के लिए पूरा विवरण सहेजें',
  removeOfflineAria: 'ऑफलाइन सहेजी गई शिफ्ट हटाएं',
  saveOfflineAria: 'शिफ्ट ऑफलाइन सहेजें',
  localArea: 'स्थानीय क्षेत्र',
  indiaLabel: 'भारत',

  // JobMapView
  mapSearchPlaceholder: 'मानचित्र को क्षेत्र, स्टेशन, हब पर ले जाएं...',
  clearPlaceSearch: 'स्थान खोज साफ़ करें',
  approxPinNote: '(अनुमानित पिन)',
  locationRadiusSuffix: 'स्थान दायरा',
  jobsNearMapSummary: '{location} के पास {count} नौकरियां ({radius} किमी)',
  currentLocationLabel: 'वर्तमान स्थान',
  nearbyAreaInsights: 'आसपास के क्षेत्र की जानकारी',
  mapsGroundingNear: 'गूगल मैप्स जानकारी · पास',
  presetTransit: 'नजदीकी मेट्रो या रेलवे स्टेशन',
  presetHardware: 'पास की हार्डवेयर और सुरक्षा गियर दुकानें',
  presetHospitals: '24/7 अस्पताल, क्लिनिक और पुलिस स्टेशन',
  presetCanteens: 'पास के किफायती टिफिन / श्रमिक कैंटीन',
  queryingMapsGrounding: 'लाइव गूगल मैप्स जानकारी प्राप्त की जा रही है...',
  retryLabel: 'पुनः प्रयास करें',
  openMapsLabel: 'मैप्स खोलें',
  livePlacesResults: 'इस कार्यस्थल के पास लाइव गूगल स्थान:',
  savePlaceTitle: 'प्रोफ़ाइल में स्थान सहेजें',
  routeLabel: 'मार्ग',
  routeTravelModeAria: 'यात्रा का माध्यम',
  modeTwoWheeler: 'दोपहिया वाहन',
  modeDriving: 'कार / ड्राइविंग',
  modeTransit: 'सार्वजनिक परिवहन',
  modeWalking: 'पैदल',
  showRouteBtn: 'मार्ग दिखाएं',
  openMapsDirectionsTitle: 'गूगल मैप्स दिशा-निर्देश खोलें',

  // AppliedJobsSidebar & WorkerShiftsTracker
  editPhotoBtn: 'फोटो बदलें',
  myProfileSkills: 'मेरी प्रोफ़ाइल कौशल',
  activeLabel: 'सक्रिय',
  noSkillsAdded: 'अभी तक कोई कौशल नहीं जोड़ा गया',
  status_pending: 'लंबित',
  status_approved: 'स्वीकृत',
  status_shift_started: 'चेक-इन पूरा',
  status_shift_completed: 'शिफ्ट पूर्ण',
  status_cancelled: 'रद्द',
  status_rejected: 'अस्वीकृत',
  employerLabel: 'नियोक्ता',
  cancelApplicationBtn: 'आवेदन रद्द करें',
  ratingPrefix: 'रेटिंग',
  demoPayoutLedger: 'डेमो भुगतान बहीखाता',
  pendingReviewLabel: 'समीक्षा लंबित',
  unverifiedLabel: 'असत्यापित',
  verifiedEmployerReview: 'सत्यापित नियोक्ता समीक्षा',
  proofReviewRejected: 'प्रमाण समीक्षा अस्वीकृत',
  pendingAdminVerification: 'एडमिन सत्यापन लंबित',
  reasonPrefix: 'कारण',
  resubmitProofBtn: 'नए प्रमाण फोटो के साथ पुनः जमा करें',
  uploadProofHint:
    'सत्यापित समीक्षा जमा करने के लिए कम से कम १ कार्य/शिफ्ट प्रमाण फोटो अपलोड करें।',
  uploadProofRateBtn: 'प्रमाण अपलोड करें और रेटिंग दें',
  verifiedEmployerRatingReceived: 'सत्यापित नियोक्ता रेटिंग प्राप्त हुई',
  gearPrefix: 'सुरक्षा सामग्री',
  justNow: 'अभी-अभी',
  shiftsTrackerSub:
    'ऑफलाइन-तैयार शिफ्ट विवरण, चेक-इन और डेमो भुगतान बहीखाता।',
  closeLabel: 'बंद करें',
  offlineModeViewingCache: 'ऑफलाइन मोड — सहेजा गया कैश देखा जा रहा है',
  offlineVaultReady: 'ऑफलाइन वॉल्ट तैयार',
  shiftsCachedCount: '{count} शिफ्ट्स सहेजी गईं',
  lastSnapshotLabel: 'अंतिम स्नैपशॉट',
  demoLedgerNote: 'डेमो बहीखाता (वास्तविक भुगतान नहीं)',
  noRatingsYet: 'अभी तक कोई रेटिंग नहीं',
  savedOfflineTab: 'ऑफलाइन सहेजा गया',
  demoPayoutReleased: 'डेमो भुगतान जारी',
  cachedLabel: 'सहेजा गया',
  offlineWord: 'ऑफलाइन',
  savedOfflineEmptyHint:
    'पूर्ण विवरण ऑफलाइन रखने के लिए किसी भी शिफ्ट को बुकमार्क करें या आवेदन करें।',
  removeOfflineBookmark: 'ऑफलाइन बुकमार्क हटाएं',
  earningsExportedToast: 'वर्कलिंक कमाई विवरण निर्यात किया गया!',

  // LocationPermissionModal
  locModalTitle: 'लाइव स्थान अनुमति अनुरोध',
  locModalSub: 'वर्कलिंक नजदीकी जीपीएस अनुमति',
  locAllowHeading: 'लाइव जियोलोकेशन एक्सेस की अनुमति दें',
  locAllowBody:
    'आपके सटीक स्थान से १ किमी से २५ किमी के भीतर दैनिक नौकरियां खोजने के लिए वर्कलिंक को आपकी लाइव जीपीएस अनुमति की आवश्यकता है।',
  locCurrentPrefix: 'वर्तमान स्थान:',
  locSkipBtn: 'अभी छोड़ें',
  locAccessingBtn: 'जीपीएस प्राप्त हो रहा है...',
  locAllowBtn: 'लाइव स्थान की अनुमति दें',

  // NotificationsModal
  notificationsEmpty:
    'अभी तक कोई सूचना नहीं। गतिविधि अपडेट यहां स्वतः दिखाई देंगे।',
  notificationsSub:
    'शिफ्ट स्वीकृतियां, चेक-इन अलर्ट और प्रमाण समीक्षा अपडेट।',
  markAllRead: 'सभी को पढ़ा हुआ चिह्नित करें',
  tapToMarkRead: 'पढ़ा हुआ चिह्नित करने के लिए टैप करें',

  // ProofReviewModal
  proofModalEmployerTitle: 'प्रमाण-सत्यापित नियोक्ता समीक्षा',
  proofModalWorkerTitle: 'प्रमाण-सत्यापित श्रमिक समीक्षा',
  shiftPrefix: 'शिफ्ट:',
  reviewingPrefix: 'समीक्षा कर रहे हैं',
  proofPolicyNote:
    'नकली रेटिंग रोकने के लिए, कम से कम १ कार्य-पूर्ण या भुगतान प्रमाण फोटो (JPG, PNG, WEBP, अधिकतम 5 MB) अपलोड करें। एडमिन जांच के बाद ही रेटिंग सार्वजनिक होगी।',
  proofDemoNotice:
    'ऑफलाइन डेमो मोड फ़ायरबेस स्टोरेज में फ़ाइलें अपलोड नहीं कर सकता। वास्तविक प्रमाण समीक्षा के लिए गूगल से साइन इन करें।',
  overallRatingLabel: 'कुल रेटिंग ({rating}/5)',
  shiftReviewFeedbackLabel: 'शिफ्ट समीक्षा प्रतिक्रिया',
  feedbackPlaceholderWorker:
    'कार्यस्थल सुरक्षा, काम की स्पष्टता और वेतन भुगतान की समयबद्धता का वर्णन करें...',
  feedbackPlaceholderEmployer:
    'समय की पाबंदी, टीम वर्क, सुरक्षा और काम की गुणवत्ता का वर्णन करें...',
  proofPhotosLabel: 'प्रमाण फोटो',
  proofFileLimits: 'JPG / PNG / WEBP · प्रत्येक अधिकतम 5 MB',
  clickToUploadProof: 'कार्य / स्थल / भुगतान प्रमाण फोटो अपलोड करने के लिए क्लिक करें',
  maxProofPhotosReached: 'अधिकतम ५ प्रमाण फोटो संलग्न हैं',
  storedInFirebaseStorage:
    'एडमिन जांच के लिए फ़ायरबेस क्लाउड स्टोरेज में सुरक्षित रूप से संग्रहीत',
  uploadAtLeastOneHint: 'जमा करने के लिए कम से कम १ प्रमाण फोटो अपलोड करें।',
  proofPhotosReadyCount: '{count} प्रमाण फोटो तैयार हैं।',
  cancelBtn: 'रद्द करें',
  submitProofReviewBtn: 'प्रमाण समीक्षा जमा करें',

  // EditProfileModal & AadhaarAutoVerifyModal & AuthPortalModal
  editProfileTitleHeading: 'प्रोफ़ाइल और कौशल संपादित करें',
  editProfileSub:
    'खाता विवरण, यूपीआई आईडी और श्रमिक कौशल अपडेट करें।',
  verifiedBadge: 'सत्यापित',
  pendingReviewDemo: 'समीक्षा लंबित (डेमो)',
  requestVerificationDemo: 'सत्यापन अनुरोध करें (डेमो)',
  workerAccountLabel: 'श्रमिक खाता',
  employerAccountLabel: 'नियोक्ता खाता',
  noRatingYet: 'अभी तक कोई रेटिंग नहीं',
  jobsCountSuffix: 'नौकरियां',
  moreSuffix: 'अधिक',
  profilePictureLabel: 'प्रोफ़ाइल फ़ोटो',
  uploadPhotoBtn: 'फ़ोटो अपलोड करें',
  pasteUrlBtn: 'URL पेस्ट करें',
  useGooglePhotoBtn: 'गूगल फ़ोटो उपयोग करें',
  savePhotoBtn: 'फ़ोटो सहेजें',
  applyBtn: 'लागू करें',
  emailOptionalLabel: 'ईमेल पता (वैकल्पिक)',
  mobileOptionalLabel: 'मोबाइल नंबर (+91, वैकल्पिक)',
  upiEarningsLabel: 'यूपीआई वीपीए आईडी (तुरंत कमाई के लिए)',
  skillsSpecHeading: 'कौशल और विशेषज्ञता',
  skillsSelectedCount: '{count} कौशल चयनित',
  noSkillsSelectedHint:
    'अभी तक कोई कौशल नहीं चुना गया। नीचे दिए लोकप्रिय कौशलों में से चुनें या नया जोड़ें।',
  customSkillPlaceholder: 'कस्टम कौशल जोड़ें (जैसे मचान, बार बेंडिंग)...',
  addBtn: 'जोड़ें',
  popularSkillsHeading: 'लोकप्रिय दैनिक कौशल:',
  workBioLabel: 'संक्षिप्त कार्य विवरण / अनुभव सारांश',
  workBioPlaceholder: 'जैसे: निर्माण स्थलों और गोदाम लोडिंग में ३+ वर्ष का अनुभव।',
  activePortalLabel: 'सक्रिय पोर्टल:',
  switchPortalSub:
    'काम खोजने और कर्मचारियों को रखने के बीच कभी भी बदलें',
  switchLoginMethod: 'लॉगिन विधि बदलें',
  savingBtn: 'सहेजा जा रहा है...',
  saveProfileSkillsBtn: 'प्रोफ़ाइल और कौशल सहेजें',
  verifyModalTitle: 'सत्यापन अनुरोध (डेमो)',
  verifyModalSub: 'डेमो पहचान बैज प्रक्रिया — एडमिन अनुमोदन आवश्यक',
  verifyDemoWarnTitle:
    'डेमो मोड — वास्तविक आधार/सरकारी आईडी दर्ज न करें',
  verifyDemoWarnBody:
    'यह प्रोजेक्ट राष्ट्रीय पहचान संख्या संग्रहीत नहीं करता है। सबमिट करने से आपका खाता एडमिन जांच के लिए लंबित हो जाएगा।',
  alreadyVerifiedMsg: 'आपका खाता पहले ही सत्यापित हो चुका है।',
  statusPendingAdminDemo: 'स्थिति: एडमिन समीक्षा लंबित (डेमो)',
  referencePrefix: 'संदर्भ',
  nonSensitiveRefLabel: 'गैर-संवेदनशील संदर्भ लेबल',
  nonSensitiveRefPlaceholder: 'जैसे: कॉलेज गिल्ड संदर्भ / ठेकेदार संदर्भ',
  submitVerificationDemoBtn: 'सत्यापन अनुरोध सबमिट करें (डेमो)',
  authModalSub: 'गूगल के साथ बिना पासवर्ड जारी रखें या ऑफलाइन डेमो मोड चुनें।',
  passwordlessAuthBadge: 'पासवर्ड-रहित ऑथ',

  // VoiceAssistant UI
  universalAssistantTitle: 'वर्कलिंक यूनिवर्सल सहायक',
  youLabel: 'आप:',
  confirmBtn: 'पुष्टि करें',
  typeCommandPlaceholder: 'कोई भी वाक्य या कमांड टाइप करें...',
  assistantTryHint:
    'प्रयास करें: "बेंगलुरु में ₹700 से ऊपर गोदाम नौकरियां", "3D व्यू खोलें", या कुछ भी पूछें।',
  micLanguageHeading: 'माइक्रोफ़ोन भाषा (१० समर्थित)',
  listeningAllLangs: 'सभी १० भाषाओं में सुन रहा हूँ...',
  typeCommandTitle: 'कोई भी कमांड या प्रश्न टाइप करें',
  openCommandInputAria: 'सहायक कमांड इनपुट खोलें',
  muteVoiceTitle: 'आवाज़ प्रतिक्रिया म्यूट करें',
  unmuteVoiceTitle: 'आवाज़ प्रतिक्रिया अनम्यूट करें',
  chooseMicLangTitle: 'माइक्रोफ़ोन पहचान भाषा चुनें',
  voiceAssistantModeTitle: 'वॉइस सहायक ({mode})',
  openAssistantTitle: 'वर्कलिंक सहायक खोलें',
  stopVoiceAria: 'वॉइस सहायक रोकें',
  startVoiceAria: 'वॉइस सहायक शुरू करें',
  iosStep1: 'सफारी टूलबार में Share आइकन पर टैप करें।',
  iosStep2: 'नीचे स्क्रॉल करें और Add to Home Screen पर टैप करें।',
  iosStep3: 'वर्कलिंक इंस्टॉल करने के लिए Add पर टैप करें।',
  noRouteForMode: 'इस यात्रा मोड के लिए कोई मार्ग नहीं मिला। ड्राइविंग या पैदल आज़माएं।',
  inMapRoutingUnavailable: 'इस क्षेत्र के लिए इन-मैप रूटिंग उपलब्ध नहीं है; बाहरी दिशा-निर्देश देखें।',
  signInMapsGrounding: 'लाइव गूगल मैप्स जानकारी के लिए गूगल से साइन इन करें।',
  signInSavePlaces: 'क्लाउड प्रोफ़ाइल में स्थान सहेजने के लिए गूगल से साइन इन करें।',
  savedPlaceToast: '"{place}" आपकी प्रोफ़ाइल में सहेजा गया!',
  savePlaceError: 'अभी स्थान सहेजा नहीं जा सका।',
  proofMandatoryError: 'जमा करने से पहले कम से कम १ वास्तविक कार्य प्रमाण फोटो अनिवार्य है।',
  proofCommentMinError: 'कृपया कम से कम ३ अक्षरों की संक्षिप्त समीक्षा लिखें।',
  proofSubmitFailed: 'प्रमाण समीक्षा जमा नहीं हो सकी।',

  // Categories
  All: 'सभी',
  Construction: 'निर्माण',
  Warehouse: 'गोदाम',
  Hospitality: 'आतिथ्य',
  Cleaning: 'सफाई',
  Retail: 'खुदरा',
  Domestic: 'घरेलू',
  Delivery: 'डिलीवरी',
  Events: 'आयोजन',
  Security: 'सुरक्षा',

  // Job Titles
  'Construction Site Helper & Material Handler':
    'निर्माण स्थल सहायक एवं सामग्री हैंडलर',
  'Jobsite Materials Handler & Cleanup Crew':
    'कार्यस्थल सामग्री हैंडलर और सफाई दल',
  'Warehouse Pallet Stacker & Packing Assistant':
    'गोदाम पैलेट स्टैकर और पैकिंग सहायक',
  'Pallet Stacker & Shipping Box Picker':
    'पैलेट स्टैकर और शिपिंग बॉक्स पिकर',
  'Wedding Banquet Catering Server & Helper':
    'शादी बैंक्वेट कैटरिंग सर्वर और सहायक',
  'Event Catering Server & Kitchen Assistant':
    'इवेंट कैटरिंग सर्वर और रसोई सहायक',
  'Commercial Office Post-Renovation Deep Cleaner':
    'व्यावसायिक कार्यालय डीप क्लीनर',
  'E-Commerce Delivery Partner (Two-Wheeler / E-Rickshaw)':
    'ई-कॉमर्स डिलीवरी पार्टनर',
  'Night Watchman & Gate Security Guard':
    'नाइट वॉचमैन और गेट सुरक्षा गार्ड',

  // Descriptions
  'Assist mason and site engineer with carrying cement bags, organizing steel rebar staging, and clearing debris on active commercial build site.':
    'सीमेंट बैग ले जाने, स्टील बार व्यवस्थित करने और निर्माण स्थल पर मलबा साफ करने में मदद करें।',
  'Assist general contractors with clearing lumber debris, organizing staging materials, and sweeping safety...':
    'लकड़ी का मलबा हटाने, सामग्री व्यवस्थित करने और सफाई करने में ठेकेदारों की मदद करें...',
  'Load outgoing courier boxes, scan barcode labels, and organize e-commerce package bins for evening dispatch.':
    'कूरियर बॉक्स लोड करें, बारकोड स्कैन करें और शाम के डिस्पैच के लिए पैकेज व्यवस्थित करें।',
  'Load outgoing freight pallets, scan item barcodes, and organize distribution staging bins for e-commerce...':
    'माल ढुलाई पैलेट लोड करें, बारकोड स्कैन करें और ई-कॉमर्स पैकेज व्यवस्थित करें...',
  'Assist head chef with buffet food plating, tray service during dinner reception, and post-event kitchen cleaning.':
    'बफे भोजन परोसने, रात के खाने में ट्रे सेवा और रसोई की सफाई में मुख्य रसोइये की मदद करें।',
  'Assist head chef with plate preparation, tray service during dinner hour, and post-event kitchen dishwashin...':
    'प्लेट तैयार करने, ट्रे सेवा और बर्तन धोने में मुख्य रसोइये की मदद करें...',
  'Perform floor scrubbing, glass polishing, dust removal, and trash disposal for newly opened IT office premises.':
    'आईटी कार्यालय के फर्श की सफाई, कांच की पॉलिश और कचरा निपटान का काम करें।',
  'Pick up parcel bags from local hub and deliver customer packages within a 3km neighborhood radius.':
    'लोकल हब से पार्सल बैग उठाएं और 3 किमी के दायरे में ग्राहकों को डिलीवरी करें।',
  'Manage visitor entry register, monitor CCTV screens, and perform hourly perimeter security rounds at residential society gate.':
    'आगंतुक रजिस्टर प्रबंधित करें, सीसीटीवी देखें और गेट सुरक्षा दौर की निगरानी करें।',

  // Company Names
  'Apex Infrastructure Pvt Ltd': 'एपेक्स इंफ्रास्ट्रक्चर लिमिटेड',
  'Apex Commercial Builders': 'एपेक्स कमर्शियल बिल्डर्स',
  'Vortex Express Supply Chain': 'वॉर्टेक्स एक्सप्रेस सप्लाई चेन',
  'Vortex Global Fulfillment': 'वॉर्टेक्स ग्लोबल फुलफिलमेंट',
  'Mehta Caterers & Event Mgmt': 'मेहता कैटरर्स एंड इवेंट मैनेजमेंट',
  'CleanSpaces Facility Management': 'क्लीनस्पेस फैसिलिटी मैनेजमेंट',
  'FastTrack LastMile Delivery': 'फास्टट्रैक लास्टमाइल डिलीवरी',
  'Sun City Apartments Association': 'सन सिटी अपार्टमेंट्स एसोसिएशन',
  'Orchid Home Care': 'ऑर्किड होम केयर',

  // Gear & Individual Notes
  'Hard Hat Provided': 'हार्ड हैट उपलब्ध',
  'Safety Shoes Required': 'सुरक्षा जूते आवश्यक',
  'Gloves Provided': 'दस्ताने उपलब्ध',
  'Steel-Toe Boots Required': 'स्टील-टो बूट्स आवश्यक',
  'Work Gloves': 'काम के दस्ताने',
  'High-Vis Vest Provided': 'हाई-विज वेस्ट उपलब्ध',
  'Closed Shoes Required': 'बंद जूते आवश्यक',
  'Safety Vest Provided': 'सुरक्षा वेस्ट उपलब्ध',
  'Closed-Toe Shoes Required': 'बंद जूते आवश्यक',
  'White Shirt & Black Trousers Required': 'सफेद शर्ट और काली पैंट आवश्यक',
  'All Cleaning Gear & PPE Provided': 'सभी सफाई उपकरण उपलब्ध',
  'Valid Driving License & Helmet Required':
    'ड्राइविंग लाइसेंस और हेलमेट आवश्यक',
  'Guard Uniform & Torch Provided': 'यूनिफॉर्म और टॉर्च उपलब्ध',
  'Back Support Belt Provided': 'बैक सपोर्ट बेल्ट उपलब्ध',

  // Times & Duration
  Today: 'आज',
  Tomorrow: 'कल',
  Tonight: 'आज रात',
  Monday: 'सोमवार',
  '09:00 AM': 'सुबह 09:00',
  'Tomorrow, 7:30 AM': 'कल, सुबह 7:30',
  'Tomorrow, 8:00 AM': 'कल, सुबह 8:00',
  'Tonight, 8:00 PM': 'आज रात, 8:00',
  'Today, 4:00 PM': 'आज, शाम 4:00',
  'Tomorrow, 9:00 AM': 'कल, सुबह 9:00',
  '8 Hours': '8 घंटे',
  '7 Hours': '7 घंटे',
  '6 Hours': '6 घंटे',
  '5 Hours': '5 घंटे',
  '12 Hours': '12 घंटे',
  '8 hrs': '8 घंटे',
  '7 hrs': '7 घंटे',
  '6 hrs': '6 घंटे',
  '5 hrs': '5 घंटे',
  '12 hrs': '12 घंटे',

  // Locations & Neighborhoods
  'Andheri East': 'अंधेरी ईस्ट',
  'Navi Mumbai Hub': 'नवी मुंबई हब',
  'Bandra West': 'बांद्रा वेस्ट',
  'Whitefield IT Zone': 'वाइटरफील्ड आईटी जोन',
  'Okhla Phase III': 'ओखला फेज III',
  'HITEC City Phase 2': 'हाइटेक सिटी फेज 2',
  'South Airport Freight': 'दक्षिण हवाई अड्डा माल ढुलाई',
  'South Airport Freight Hub': 'दक्षिण हवाई अड्डा कार्गो हब',
  'Civic Center District': 'सिविक सेंटर जिला',
  'Downtown Industrial Area': 'डाउनटाउन औद्योगिक क्षेत्र',
  Mumbai: 'मुंबई',
  Bengaluru: 'बेंगलुरु',
  'Delhi NCR': 'दिल्ली एनसीआर',
  Hyderabad: 'हैदराबाद',
  Chennai: 'चेन्नई',
  Pune: 'पुणे',
  Kolkata: 'कोलकाता',

  // Pay Units & Schedules
  'Instant UPI (GPay/PhonePe)': 'तुरंत यूपीआई (GPay/PhonePe)',
  'Same-Day Cash': 'उसी दिन नकद',
  'Same-Day Pay': 'उसी दिन भुगतान',
  'Next-Day Bank Transfer': 'अगले दिन बैंक ट्रांसफर',
  '/ day': '/ दिन',
  '/ hr': '/ घंटा',
  '/ flat': '/ फ्लैट',
  'per day': 'प्रति दिन',
  'per hr': 'प्रति घंटा',

  // Skills
  'Construction Helper': 'निर्माण सहायक',
  Masonry: 'राजमिस्त्री काम',
  Plumbing: 'प्लंबिंग',
  'Electrical Work': 'इलेक्ट्रिकल काम',
  Carpentry: 'बढ़ईगीरी',
  Painting: 'पेंटिंग',
  'Tile Laying': 'टाइल्स बिछाना',
  'Warehouse Packing': 'गोदाम पैकिंग',
  'Loading & Unloading': 'लोडिंग एवं अनलोडिंग',
  'Loading/Unloading': 'लोडिंग एवं अनलोडिंग',
  'Catering Server': 'कैटरिंग सर्वर',
  'Deep Cleaning': 'डीप क्लीनिंग',
  Driver: 'ड्राइवर',
  'Security Guard': 'सुरक्षा गार्ड',
  'CCTV Technician': 'सीसीटीवी तकनीशियन',
  'Gardening & Agriculture': 'बागवानी और कृषि',
  'Equipment Operation': 'उपकरण संचालन',
  employerPerformanceTitle: 'पोस्टिंग प्रदर्शन और भर्ती विश्लेषण',
  totalApplicants: 'कुल आवेदक',
  hiringConversion: 'भर्ती रूपांतरण दर',
  avgRating: 'औसत रेटिंग',
  applicantsPerJob: 'प्रति जॉब पोस्ट आवेदक',
  applicationStatusBreakdown: 'आवेदन स्थिति विवरण',
  vsLastMonth: 'पिछले महीने की तुलना में',
  industryAverage: 'उद्योग औसत: ६५%',
  topEmployerBadge: 'शीर्ष १०% नियोक्ता',
  listeningMsg: 'सुन रहा हूँ...',
  processingMsg: 'प्रक्रिया चल रही है...',
  voiceErrorMsg: 'कमांड समझ में नहीं आया।',
  voiceApplyGuide: 'आवेदन करने के लिए कृपया सूची से एक नौकरी चुनें।',

  // Mutual Proof-Backed Reviews
  viewReviewsBtn: 'समीक्षाएं देखें',
  reviewsAndProofsTitle: 'प्रमाण-आधारित समीक्षाएं और फोटो',
  receivedReviewsTab: 'प्राप्त समीक्षाएं',
  givenReviewsTab: 'दी गई समीक्षाएं',
  verifiedReviewsSummary: '{count} सत्यापित प्रमाण समीक्षा(एं)',
  noReviewsYetForUser: 'अभी तक कोई प्रमाण-सत्यापित समीक्षा नहीं है।',
  noReviewsHintForUser:
    'पूर्ण हुई शिफ्ट की प्रमाण फोटो के साथ समीक्षा सबमिट और स्वीकृत होने पर वह यहां दिखाई देगी।',
  verifiedProofBadge: 'सत्यापित प्रमाण',
  employerReviewForWorker: 'श्रमिक के लिए नियोक्ता की समीक्षा',
  workerReviewForEmployer: 'नियोक्ता के लिए श्रमिक की समीक्षा',
  proofAttachedLabel: 'प्रमाण फोटो',
  tapPhotoToZoom: 'पूरा आकार देखने के लिए प्रमाण फोटो पर क्लिक करें',
  awaitingWorkerReviewHint: 'श्रमिक ने अभी तक प्रमाण समीक्षा सबमिट नहीं की है।',
  myProofReviewsBtn: 'मेरी प्रमाण समीक्षाएं',
  workerPastReviewsBtn: 'श्रमिक की समीक्षाएं',
  newWorkerBadge: 'नया श्रमिक',
  fromShiftPrefix: 'शिफ्ट',
  writtenByPrefix: 'द्वारा',
  toParticipantPrefix: 'के लिए',
  employerFeedbackOnShift: 'आपके बारे में नियोक्ता की समीक्षा',
  pendingReviewEmployerNote: 'नियोक्ता द्वारा सबमिट · एडमिन जांच की प्रतीक्षा',
  allShiftsProofPolicy:
    'प्रत्येक समीक्षा सबमिट करने से पहले 1–5 वास्तविक प्रमाण फोटो अपलोड करना अनिवार्य है।',
  mutualReviewsHeading: 'पारस्परिक प्रमाण-आधारित समीक्षाएं',
  viewAllReviewsBtn: 'सभी समीक्षाएं देखें',
  workReviewsCornerTitle: 'सत्यापित कार्य समीक्षा कॉर्नर',
  reviewsCornerSub: 'वर्कलिंक श्रेणियों में वास्तविक शिफ्ट रेटिंग और अपलोड किए गए फोटो प्रमाण देखें।',
  allWorkReviewsTab: 'सभी कार्य समीक्षाएं',
  myShiftsReviewsTab: 'मेरी शिफ्ट समीक्षाएं',
  sampleShiftBadge: 'नमूना कार्य',
  showMoreReviewsBtn: 'सभी दिखाएं ({count})',
  showFewerReviewsBtn: 'कम दिखाएं',
  filterAllWorkCategories: 'सभी कार्य प्रकार',

  // Voice Agent Extended Controls
  wakeWordLabel: '"हे वर्कलिंक" वेक वर्ड',
  wakeWordTitle: 'हैंड्स-फ्री "हे वर्कलिंक" वेक वर्ड टॉगल करें',
  pauseListeningBtn: 'रोकें',
  resumeListeningBtn: 'जारी रखें',
  repeatLastBtn: 'दोहराएं',
  micStatusStandby: 'स्टैंडबाय ("हे वर्कलिंक")',
  micStatusPaused: 'रुका हुआ',
  micStatusExecuting: 'कार्यवाही हो रही है...',
  micStatusSpeaking: 'बोल रहा है...',
  formActiveBanner: 'वॉइस फ़ॉर्म: {form}',
  formControlsHint: '"previous field", "clear field", या "submit form" कहें',
  postJobModalTitle: 'नया शिफ्ट अवसर पोस्ट करें',
};

// Reverse index mapping canonical English values back to dictionary keys
const ENGLISH_VALUE_TO_KEY: Record<string, string> = {};
Object.entries(ENGLISH_DICTIONARY).forEach(([key, val]) => {
  if (!ENGLISH_VALUE_TO_KEY[val]) {
    ENGLISH_VALUE_TO_KEY[val] = key;
  }
});

// Global Fast Memory Cache
const GLOBAL_TRANSLATION_CACHE: Record<string, Record<string, string>> = {};

function getDictForLanguage(
  targetLang: LanguageCode | string,
  dynamicTranslations?: Record<string, string>
): Record<string, string> | null {
  if (targetLang === 'en') return ENGLISH_DICTIONARY;
  if (targetLang === 'kn') return KANNADA_DICTIONARY;
  if (targetLang === 'hi') return HINDI_DICTIONARY;
  return dynamicTranslations && Object.keys(dynamicTranslations).length > 0
    ? dynamicTranslations
    : null;
}

function getDictMatch(
  text: string,
  targetLang: string,
  dynamicTranslations?: Record<string, string>
): string | null {
  if (!text) return text;
  const dict = getDictForLanguage(targetLang, dynamicTranslations);
  if (!dict) return null;
  if (dict[text]) return dict[text];
  const mappedKey = ENGLISH_VALUE_TO_KEY[text];
  if (mappedKey && dict[mappedKey]) {
    return dict[mappedKey];
  }
  return null;
}

function interpolateVars(
  template: string,
  vars?: Record<string, string | number>
): string {
  if (!vars) return template;
  let result = template;
  for (const [k, v] of Object.entries(vars)) {
    result = result.split(`{${k}}`).join(String(v));
  }
  return result;
}

// Fast Translation API Fetcher with dictionary lookup & component replacement
export async function fetchGoogleTranslate(
  text: string,
  targetLang: string,
  dynamicTranslations?: Record<string, string>
): Promise<string> {
  if (!text || targetLang === 'en') return text;

  // 1. Check Exact Dictionary Match (by key OR canonical English string)
  const dictMatch = getDictMatch(text, targetLang, dynamicTranslations);
  if (dictMatch) return dictMatch;

  // 2. Check Global Memory Cache
  if (GLOBAL_TRANSLATION_CACHE[targetLang]?.[text]) {
    return GLOBAL_TRANSLATION_CACHE[targetLang][text];
  }

  // 3. Try Sub-part replacement if applicable (e.g. "Andheri East, Mumbai")
  const currentDict = getDictForLanguage(targetLang, dynamicTranslations);
  if (currentDict) {
    let partReplaced = text;
    let modified = false;
    const sortedKeys = Object.keys(currentDict)
      .filter((k) => k.length > 2 && ENGLISH_DICTIONARY[k] === k)
      .sort((a, b) => b.length - a.length);
    for (const key of sortedKeys) {
      if (partReplaced.includes(key)) {
        partReplaced = partReplaced.split(key).join(currentDict[key]);
        modified = true;
      }
    }
    if (modified) {
      if (!GLOBAL_TRANSLATION_CACHE[targetLang]) {
        GLOBAL_TRANSLATION_CACHE[targetLang] = {};
      }
      GLOBAL_TRANSLATION_CACHE[targetLang][text] = partReplaced;
      return partReplaced;
    }
  }

  // 4. Try MyMemory Open-CORS Translation Endpoint First (with 5s timeout)
  try {
    const myMemoryUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${targetLang}`;
    const res = await fetch(myMemoryUrl, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      if (data?.responseData?.translatedText) {
        const translatedStr = data.responseData.translatedText;
        if (!GLOBAL_TRANSLATION_CACHE[targetLang]) {
          GLOBAL_TRANSLATION_CACHE[targetLang] = {};
        }
        GLOBAL_TRANSLATION_CACHE[targetLang][text] = translatedStr;
        return translatedStr;
      }
    }
  } catch (_e) {
    // Fallback to Google Translate endpoint
  }

  // 5. Try Google Translate Endpoint (with 5s timeout)
  try {
    const googleUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(
      text
    )}`;
    const res = await fetch(googleUrl, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      if (data && data[0]) {
        const translatedStr = data[0].map((item: any) => item[0]).join('');
        if (!GLOBAL_TRANSLATION_CACHE[targetLang]) {
          GLOBAL_TRANSLATION_CACHE[targetLang] = {};
        }
        GLOBAL_TRANSLATION_CACHE[targetLang][text] = translatedStr;
        return translatedStr;
      }
    }
  } catch (err) {
    console.warn('Translation API error:', err);
  }

  return text;
}

interface LanguageContextType {
  currentLanguage: LanguageCode;
  setLanguage: (code: LanguageCode) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  translateText: (text: string) => Promise<string>;
  dynamicTranslations: Record<string, string>;
  isTranslating: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentLanguage, setCurrentLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('worklink_language');
    return (saved as LanguageCode) || 'en';
  });

  const [dynamicTranslations, setDynamicTranslations] = useState<Record<string, string>>({});
  const [isTranslating, setIsTranslating] = useState<boolean>(false);

  useEffect(() => {
    if (currentLanguage === 'kn') {
      setDynamicTranslations(KANNADA_DICTIONARY);
      setIsTranslating(false);
    } else if (currentLanguage === 'hi') {
      setDynamicTranslations(HINDI_DICTIONARY);
      setIsTranslating(false);
    } else if (currentLanguage === 'en') {
      setDynamicTranslations({});
      setIsTranslating(false);
    } else {
      void translateDictionary(currentLanguage);
    }
  }, [currentLanguage]);

  const translateDictionary = async (langCode: LanguageCode) => {
    if (langCode === 'en') {
      setDynamicTranslations({});
      setIsTranslating(false);
      return;
    }

    if (langCode === 'kn') {
      setDynamicTranslations(KANNADA_DICTIONARY);
      setIsTranslating(false);
      return;
    }

    if (langCode === 'hi') {
      setDynamicTranslations(HINDI_DICTIONARY);
      setIsTranslating(false);
      return;
    }

    // 1. Check persistent localStorage dictionary cache first for instant 0ms language switching
    const cacheKey = `worklink_dict_${langCode}_v2`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as Record<string, string>;
        if (Object.keys(parsed).length >= Object.keys(ENGLISH_DICTIONARY).length * 0.85) {
          setDynamicTranslations(parsed);
          setIsTranslating(false);
          return;
        }
      }
    } catch {
      // Ignore corrupt cache
    }

    setIsTranslating(true);

    try {
      // 2. Use Google Gemini batch translation endpoint when signed in with Firebase
      const idToken = await getAuthIdToken();
      if (idToken) {
        try {
          const controller = new AbortController();
          const timeoutId = window.setTimeout(() => controller.abort(), 25000);
          const batchRes = await fetch('/api/translate-batch', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            signal: controller.signal,
            body: JSON.stringify({
              entries: ENGLISH_DICTIONARY,
              targetLanguage: langCode,
            }),
          });
          window.clearTimeout(timeoutId);

          if (batchRes.ok) {
            const data = (await batchRes.json()) as { translations?: Record<string, string> };
            if (data.translations && Object.keys(data.translations).length > 0) {
              setDynamicTranslations(data.translations);
              localStorage.setItem(cacheKey, JSON.stringify(data.translations));
              return;
            }
          }
        } catch (err) {
          console.warn('Gemini batch translation fallback to per-key lookup:', err);
        }
      }

      // 3. Fallback: batch Google Translate endpoint if server batch endpoint is unavailable
      const newTrans: Record<string, string> = {};
      const keys = Object.keys(ENGLISH_DICTIONARY);
      const batchSize = 15;

      for (let i = 0; i < keys.length; i += batchSize) {
        const chunkKeys = keys.slice(i, i + batchSize);
        await Promise.all(
          chunkKeys.map(async (key) => {
            const original = ENGLISH_DICTIONARY[key];
            const translated = await fetchGoogleTranslate(original, langCode);
            newTrans[key] = translated;
          })
        );
      }
      setDynamicTranslations(newTrans);
      localStorage.setItem(cacheKey, JSON.stringify(newTrans));
    } catch (err) {
      console.warn('Batch translation warning:', err);
    } finally {
      setIsTranslating(false);
    }
  };

  const setLanguage = (code: LanguageCode) => {
    setCurrentLanguageState(code);
    localStorage.setItem('worklink_language', code);
  };

  const translateText = async (text: string): Promise<string> => {
    if (currentLanguage === 'en' || !text) return text;
    const match = getDictMatch(text, currentLanguage, dynamicTranslations);
    if (match) return match;
    return await fetchGoogleTranslate(text, currentLanguage, dynamicTranslations);
  };

  const t = (key: string, vars?: Record<string, string | number>): string => {
    if (currentLanguage === 'en') {
      return interpolateVars(ENGLISH_DICTIONARY[key] || key, vars);
    }
    const match = getDictMatch(key, currentLanguage, dynamicTranslations);
    if (match) {
      return interpolateVars(match, vars);
    }
    return interpolateVars(dynamicTranslations[key] || ENGLISH_DICTIONARY[key] || key, vars);
  };

  return (
    <LanguageContext.Provider
      value={{
        currentLanguage,
        setLanguage,
        t,
        translateText,
        dynamicTranslations,
        isTranslating,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const TranslatedText: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  const { currentLanguage, dynamicTranslations, translateText } = useLanguage();

  const resolveSync = (): string | null => {
    if (!text) return text;
    if (currentLanguage === 'en') {
      return ENGLISH_DICTIONARY[text] || text;
    }
    const match = getDictMatch(text, currentLanguage, dynamicTranslations);
    if (match) return match;
    if (GLOBAL_TRANSLATION_CACHE[currentLanguage]?.[text]) {
      return GLOBAL_TRANSLATION_CACHE[currentLanguage][text];
    }
    return null;
  };

  const [translated, setTranslated] = useState<string>(() => resolveSync() ?? text);

  useEffect(() => {
    let isMounted = true;
    const immediate = resolveSync();
    if (immediate !== null) {
      setTranslated(immediate);
      return;
    }

    translateText(text).then((res) => {
      if (isMounted) setTranslated(res);
    });

    return () => {
      isMounted = false;
    };
  }, [text, currentLanguage, dynamicTranslations]);

  return <span className={className}>{translated}</span>;
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
