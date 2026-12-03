/**
 * @file VoiceCommands.ts
 * @description Universal multilingual intent & NLP command engine trained across all 10 WorkLink languages
 * (English, Kannada, Hindi, Marathi, Bengali, Tamil, Telugu, Gujarati, Punjabi, Malayalam)
 * and every application control, filter, modal, workflow, wake-word handling, form-filling
 * navigation, contextual follow-up resolution, compound instruction, and conversational reply.
 */

import type { JobCategory, WorkerSortBy } from '../types.ts';

/** Language codes supported throughout WorkLink. */
export type SupportedVoiceLang =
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

/** Canonical cities supported in WorkLink's Worker location center. */
export type SupportedCity =
  | 'Mumbai'
  | 'Bengaluru'
  | 'Delhi NCR'
  | 'Hyderabad'
  | 'Chennai'
  | 'Pune'
  | 'Kolkata';

export type VoiceFormType = 'post_job' | 'edit_profile' | 'proof_review';

/** All executable WorkLink application commands + conversational reply. */
export type AppVoiceAction =
  | 'search'
  | 'set_category'
  | 'set_city'
  | 'set_radius'
  | 'set_min_wage'
  | 'set_min_rating'
  | 'set_sort'
  | 'set_language'
  | 'set_view_mode'
  | 'open_profile'
  | 'open_shifts'
  | 'open_saved_shifts'
  | 'open_notifications'
  | 'mark_notifications_read'
  | 'open_admin'
  | 'open_reviews'
  | 'open_3d_explorer'
  | 'open_ai_hub'
  | 'open_auth'
  | 'open_verification'
  | 'check_verification_status'
  | 'close_modals'
  | 'post_job'
  | 'edit_job'
  | 'toggle_job_status'
  | 'delete_job'
  | 'open_applicants'
  | 'search_applicants'
  | 'approve_applicant'
  | 'reject_applicant'
  | 'complete_shift'
  | 'view_performance'
  | 'apply'
  | 'cancel_application'
  | 'check_in'
  | 'pin_shift_offline'
  | 'sync_offline'
  | 'read_job'
  | 'compare_jobs'
  | 'read_applications'
  | 'start_form'
  | 'set_form_field'
  | 'prev_form_field'
  | 'clear_form_field'
  | 'repeat_question'
  | 'submit_form'
  | 'select_proof_photo'
  | 'confirm_action'
  | 'cancel_action'
  | 'repeat_last'
  | 'pause_listening'
  | 'resume_listening'
  | 'stop_listening'
  | 'help_next'
  | 'toggle_theme'
  | 'switch_portal'
  | 'detect_location'
  | 'clear_filters'
  | 'logout'
  | 'chat_reply'
  | 'unknown';

export interface VoiceCommandParams {
  query?: string;
  category?: JobCategory;
  city?: string;
  value?: number;
  minWage?: number;
  minRating?: number;
  sort?: WorkerSortBy;
  code?: SupportedVoiceLang;
  view?: 'list' | 'map';
  mode?: 'worker' | 'employer';
  theme?: 'dark' | 'light';
  status?: 'open' | 'cancelled';
  jobId?: string;
  /** Zero-based index for ordinal references like "first job" (0), "second job" (1). */
  index?: number;
  form?: VoiceFormType;
  field?: string;
  valueText?: string;
  valueNum?: number;
  rating?: number;
  fields?: Record<string, string | number | string[]>;
}

export interface VoiceActionStep {
  action: AppVoiceAction;
  params: VoiceCommandParams;
}

export interface VoiceCommandPayload {
  action: AppVoiceAction;
  params: VoiceCommandParams;
  /** Optional ordered list of actions for multi-command / compound natural sentences. */
  actions?: VoiceActionStep[];
  message: string;
  transcript?: string;
}

/** Multilingual keyword rules for each job category across all 10 supported languages. */
const CATEGORY_RULES: Array<{ category: JobCategory; pattern: RegExp }> = [
  {
    category: 'Construction',
    pattern:
      /\bconstruction\b|\bmason\b|\bcivil\b|\bbuilder\b|\bcarpenter\b|\bpainter\b|\belectrician\b|\bplumber\b|निर्माण|बांधकाम|ಕಟ್ಟಡ|ನಿರ್ಮಾಣ|নির্মাণ|கட்டுமான|నిర్మాణ|બાંધકામ|ਉਸਾਰੀ|നിർമ്മാണം|കെട്ടിട/i,
  },
  {
    category: 'Warehouse',
    pattern:
      /\bwarehouse\b|\bpacking\b|\bgodown\b|\bloading\b|\binventory\b|\bsorting\b|गोदाम|गودام|गृह|ಗೋದಾಮು|প্যাকেজিং|গুদাম|கிடங்கு|గిడ్డంగి|ગોદામ|ਗੋਦਾਮ|വെയർഹൗസ്|ഗോഡൗൺ/i,
  },
  {
    category: 'Hospitality',
    pattern:
      /\bhospitality\b|\bcatering\b|\bhotel\b|\bwaiter\b|\bkitchen\b|\bchef\b|\bcook\b|आतिथ्य|खानपान|ಆತಿಥ್ಯ|ಅಡುಗೆ|আতিথেয়তা|விருந்தோம்பல்|ఆతిథ్య|આતિથ્ય|ਮਹਿਮਾਨਨਿਵਾਜ਼ੀ|കാറ്ററിംഗ്|ഹോട്ടൽ/i,
  },
  {
    category: 'Cleaning',
    pattern:
      /\bcleaning\b|\bcleaner\b|\bsanitation\b|\bjanitor\b|\bsweeping\b|\bhousekeeping\b|सफाई|स्वच्छता|ಸ್ವಚ್ಛತೆ|ಶುಚಿತ್ವ|পরিষ্কার|சுத்தம்|శుభ్రపరచడం|સફાઈ|ਸਫਾਈ|ശുചീകരണം|വൃത്തിയാക്കൽ/i,
  },
  {
    category: 'Retail',
    pattern:
      /\bretail\b|\bshop\b|\bstore\b|\bcashier\b|\bsales\b|खुदरा|दुकान|ಚಿಲ್ಲರೆ|ಅಂಗಡಿ|খুচরা|சில்லறை|రిటైల్|રિટેલ|ਪ੍ਰਚੂਨ|റീട്ടെയിൽ|കട/i,
  },
  {
    category: 'Domestic',
    pattern:
      /\bdomestic\b|\bhousehelp\b|\bmaid\b|\bnanny\b|\bcaretaker\b|घरेलू|घरगुती|ಮನೆಗೆಲಸ|গৃহস্থালি|வீட்டு வேலை|ఇంటి పని|ઘરેલું|ਘરેਲੂ|വീട്ടുജോലി/i,
  },
  {
    category: 'Delivery',
    pattern:
      /\bdelivery\b|\bcourier\b|\bdriver\b|\brider\b|\bdispatch\b|\bparcel\b|डिलीवरी|वितरण|ಡೆಲಿವರಿ|ವಿತರಣೆ|ডেলিভারি|டெலிவரி|డెలివరీ|ડિલિવરી|ਡਿਲਿਵਰੀ|ഡെലിവറി/i,
  },
  {
    category: 'Events',
    pattern:
      /\bevents?\b|\bbanquet\b|\bwedding\b|\bstage\b|\bsetup\b|इवेंट|कार्यक्रम|ಕಾರ್ಯಕ್ರಮ|ইভেন্ট|நிகழ்வு|ఈవెంట్లు|ઇવેન્ટ્સ|ਸਮਾਗਮ|ഇവന്റ്/i,
  },
  {
    category: 'Security',
    pattern:
      /\bsecurity\b|\bguard\b|\bwatchman\b|\bbouncer\b|सुरक्षा|गार्ड|ಭದ್ರತೆ|ಕಾವಲು|নিরাপত্তা|பாதுகாப்பு|భద్రత|સુરક્ષા|ਸੁਰੱਖਿਆ|സുരക്ഷ|സെക്യൂരിറ്റി/i,
  },
];

/** Canonical WorkLink cities mapped across English aliases and Indian scripts. */
const CANONICAL_CITIES: Array<{ city: SupportedCity; pattern: RegExp }> = [
  {
    city: 'Mumbai',
    pattern: /\bmumbai\b|\bbombay\b|मुंबई|मुम्बई|ಮುಂಬೈ|মুম্বাই|மும்பை|ముంబై|મુંબઈ|ਮੁੰਬਈ|മുംബൈ/i,
  },
  {
    city: 'Bengaluru',
    pattern:
      /\b(?:bengaluru|bangalore|blr)\b|बेंगलुरु|बंगलौर|ಬೆಂಗಳೂರು|বেঙ্গালুরু|பெங்களூர்|బెంగళూరు|બેંગલુરુ|ਬੈਂਗਲੁਰੂ|ബെംഗളൂരു/i,
  },
  {
    city: 'Delhi NCR',
    pattern: /\b(?:delhi\s*ncr|delhi|new\s*delhi|noida|gurgaon|gurugram|ncr)\b|दिल्ली|ದೆಹಲಿ|দিল্লি|டெல்லி|ఢిల్లీ|દિલ્હી|ਦਿੱਲੀ|ഡൽഹി/i,
  },
  {
    city: 'Hyderabad',
    pattern: /\b(?:hyderabad|hyd)\b|हैदराबाद|ಹೈದರಾಬಾದ್|হায়দ্রাবাদ|ஹைதராபாத்|హైదరాబాద్|હૈદરાબાદ|ਹੈਦਰਾਬਾਦ|ഹൈദരാബാദ്/i,
  },
  {
    city: 'Chennai',
    pattern: /\b(?:chennai|madras)\b|चेन्नई|ಚೆನ್ನೈ|চেন্নাই|சென்னை|చెన్నై|ચેન્નઈ|ਚੇਨਈ|ചെന്നൈ/i,
  },
  {
    city: 'Pune',
    pattern: /\bpune\b|\bpoona\b|पुणे|ಪುಣೆ|পুনে|புனே|పుణె|પુણે|ਪੁਣੇ|പൂനെ/i,
  },
  {
    city: 'Kolkata',
    pattern: /\b(?:kolkata|calcutta)\b|कोलकाता|कोलकता|ಕೋಲ್ಕತ್ತಾ|কলকাতা|கொல்கத்தா|కోల్‌కతా|કોલકાતા|ਕੋਲਕਾતા|കൊൽക്കത്ത/i,
  },
];

/** Micro-neighborhoods / hubs kept as `search` queries. */
const NEIGHBORHOOD_TRANSLITERATIONS: Array<{ canonical: string; pattern: RegExp }> = [
  { canonical: 'Navi Mumbai', pattern: /navi\s*mumbai|नवी\s*मुंबई|ನವಿ\s*ಮುಂಬೈ|നവി\s*മുംബൈ/i },
  { canonical: 'Whitefield', pattern: /\bwhitefield\b|व्हाइटफील्ड|ವೈಟ್‌ಫೀಲ್ಡ್/i },
  { canonical: 'Andheri', pattern: /\bandheri\b|अंधेरी|ಅಂಧೇರಿ/i },
  { canonical: 'Bandra', pattern: /\bbandra\b|बांद्रा|ಬಾಂದ್ರಾ/i },
  { canonical: 'Okhla', pattern: /\bokhla\b|ओखला|ಓಖ್ಲಾ/i },
  { canonical: 'Hitec', pattern: /\bhitec\b|हाईटेक|ಹೈಟೆಕ್/i },
];

/** Multilingual language switch rules across all 10 supported languages (English + native scripts). */
const LANGUAGE_RULES: Array<{
  code: SupportedVoiceLang;
  label: string;
  pattern: RegExp;
}> = [
  { code: 'en', label: 'English', pattern: /\benglish\b|अंग्रेजी|ಇಂಗ್ಲಿಷ್|ইংরেজি|ஆங்கிலம்|ఆంగ్లం|અંગ્રેજી|ਅੰਗਰੇਜ਼ੀ|ഇംഗ്ലീഷ്/i },
  { code: 'hi', label: 'हिंदी', pattern: /\bhindi\b|हिन्दी|हिंदी|ಹಿಂದಿ|হিন্দি|இந்தி|హిందీ|હિન્દી|ਹਿੰਦੀ|ഹിന്ദി/i },
  { code: 'kn', label: 'ಕನ್ನಡ', pattern: /\bkannada\b|ಕನ್ನಡ|कन्नड़|কন্নড়|கன்னடம்|కన్నడ|કન્નડ|ਕੰਨੜ|കന്നഡ/i },
  { code: 'mr', label: 'मराठी', pattern: /\bmarathi\b|मराठी|ಮರಾಠಿ|মারাঠি|மராத்தி|మరాఠీ|મરાઠી|ਮਰਾਠੀ|മറാത്തി/i },
  { code: 'bn', label: 'বাংলা', pattern: /\bbengali\b|\bbangla\b|বাংলা|बंगाली|ಬಂಗಾಳಿ|வங்காளம்|బెంగాలీ|બંગાળી|ਬੰਗਾਲੀ|ബംഗാളി/i },
  { code: 'ta', label: 'தமிழ்', pattern: /\btamil\b|தமிழ்|तमिल|ತಮಿಳು|তামিল|తమిళం|તમિલ|ਤਮਿਲ|തമിഴ്/i },
  { code: 'te', label: 'తెలుగు', pattern: /\btelugu\b|తెలుగు|तेलुगु|ತೆಲುಗು|তেলুগু|தெலுங்கு|તેલુગુ|ਤੇਲਗੂ|തെലുങ്ക്/i },
  { code: 'gu', label: 'ગુજરાતી', pattern: /\bgujarati\b|ગુજરાતી|गुजराती|ಗುಜರಾತಿ|গুজরাটি|குஜராத்தி|గుజరాతీ|ਗੁਜರಾਤੀ|ഗുജറാത്തി/i },
  { code: 'pa', label: 'ਪੰਜਾਬੀ', pattern: /\bpunjabi\b|ਪੰਜਾਬੀ|पंजाबी|ಪಂಜಾಬಿ|পাঞ্জাবি|பஞ்சாபி|పంజాబీ|પੰਜਾਬੀ|പഞ്ചാബി/i },
  { code: 'ml', label: 'മലയാളം', pattern: /\bmalayalam\b|മലയാളം|मलयालम|ಮಲಯಾಳಂ|মালায়ালাম|மலையாளம்|మలయాళం|મલયાલમ|ਮਲਿਆਲਮ/i },
];

const WAKE_WORD_PREFIX_RE =
  /^(?:hey|hi|ok|okay|hello|हे|ओके|ಹೇ|ಓಕೆ|ഹേ)?\s*(?:work\s*link|worklink|वर्कलिंक|ವರ್ಕ್‌?ಲಿಂಕ್)\b[,:\s]*/i;

/** Detects and strips wake word ("Hey WorkLink ...", "OK WorkLink ...") cleanly. */
export function extractWakeWordCommand(rawText: string): {
  hasWakeWord: boolean;
  commandText: string;
} {
  const trimmed = rawText.trim();
  const match = trimmed.match(WAKE_WORD_PREFIX_RE);
  if (!match) {
    return { hasWakeWord: false, commandText: trimmed };
  }
  const remainder = trimmed.slice(match[0].length).trim();
  return { hasWakeWord: true, commandText: remainder };
}

/** Extracts zero-based ordinal index ("first" -> 0, "second" -> 1, "3rd" -> 2). */
export function extractOrdinalIndex(text: string): number | undefined {
  const lower = text.toLowerCase();
  if (/\b(first|1st|one|पहला|पहली|ಮೊದಲ)\b/.test(lower)) return 0;
  if (/\b(second|2nd|two|दूसरा|दूसरी|ಎರಡನೇ)\b/.test(lower)) return 1;
  if (/\b(third|3rd|three|तीसरा|तीसरी|ಮೂರನೇ)\b/.test(lower)) return 2;
  if (/\b(fourth|4th|four)\b/.test(lower)) return 3;
  if (/\b(fifth|5th|five)\b/.test(lower)) return 4;
  return undefined;
}

/** Converts English spoken number words & digits up to 50000 for hands-free form filling. */
export function parseSpokenNumber(text: string): number | null {
  const directDigits = text.replace(/[,₹]/g, '').match(/\b(\d{1,6})\b/);
  if (directDigits) {
    const val = Number(directDigits[1]);
    return Number.isFinite(val) ? val : null;
  }
  const wordsMap: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    fifteen: 15,
    twenty: 20,
    twentyfive: 25,
    thirty: 30,
    forty: 40,
    fifty: 50,
    hundred: 100,
    fivehundred: 500,
    thousand: 1000,
  };
  const tokens = text
    .toLowerCase()
    .replace(/-/g, ' ')
    .split(/\s+/);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok in wordsMap) {
      const base = wordsMap[tok];
      const next = tokens[i + 1];
      if (next === 'hundred') return base * 100;
      if (next === 'thousand') return base * 1000;
      return base;
    }
  }
  return null;
}

function normalizeSearchQuery(rawQuery: string): string {
  for (const area of NEIGHBORHOOD_TRANSLITERATIONS) {
    if (area.pattern.test(rawQuery)) {
      return area.canonical;
    }
  }
  for (const c of CANONICAL_CITIES) {
    if (c.pattern.test(rawQuery)) {
      return c.city;
    }
  }
  return rawQuery;
}

export function matchCategoryInText(text: string): JobCategory | null {
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(text)) {
      return rule.category;
    }
  }
  return null;
}

export function matchCityInText(text: string): SupportedCity | null {
  for (const rule of CANONICAL_CITIES) {
    if (rule.pattern.test(text)) {
      return rule.city;
    }
  }
  return null;
}

function extractWageFilter(lower: string): number | null {
  if (/\b(all wages|any wage|reset wage|clear wage|no min wage)\b/.test(lower)) {
    return 0;
  }
  const m =
    lower.match(
      /(?:above|over|at\s*least|min(?:imum)?\s*(?:wage|pay|salary)?|more\s*than|paying|greater\s*than|₹|rs\.?|rupees|inr)\s*₹?\s*(\d{3,5})/i
    ) ||
    lower.match(/(\d{3,5})\s*(?:\+|plus|or\s*more)?\s*(?:₹|rs\.?|rupees|inr|\/\s*day|per\s*day)/i);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val) || val < 100 || val > 50000) return null;
  return val;
}

function extractRatingFilter(lower: string): number | null {
  if (/\b(all ratings|any rating|reset rating|clear rating)\b/.test(lower)) {
    return 0;
  }
  const m =
    lower.match(
      /(?:rating|rated|stars?|★)\s*(?:above|over|at\s*least|>=?)?\s*([34](?:\.[05])?|5(?:\.0)?)/i
    ) || lower.match(/([34](?:\.[05])?|5(?:\.0)?)\s*\+?\s*(?:stars?|★|rated)/i);
  if (!m) return null;
  const num = Number(m[1]);
  if (num >= 4.5) return 4.5;
  if (num >= 4.0) return 4.0;
  if (num >= 3.5) return 3.5;
  return null;
}

function extractSortOption(lower: string): WorkerSortBy | null {
  if (/\b(highest pay|top paying|most pay|best pay|highest wage|sort.*high)\b/.test(lower)) {
    return 'wage_desc';
  }
  if (/\b(lowest pay|least pay|cheapest|lowest wage|sort.*low)\b/.test(lower)) {
    return 'wage_asc';
  }
  if (/\b(closest|nearest|nearby first|by distance|sort.*distance)\b/.test(lower)) {
    return 'distance';
  }
  if (/\b(newest|latest|recent first|recently posted|sort.*new)\b/.test(lower)) {
    return 'newest';
  }
  return null;
}

/** Extracts pre-filled job fields from natural phrases like "Create a new construction job for five workers paying 900 in Bengaluru". */
export function extractJobDraftFields(text: string): Record<string, string | number | string[]> {
  const fields: Record<string, string | number | string[]> = {};
  const cat = matchCategoryInText(text);
  if (cat) fields.category = cat;
  const city = matchCityInText(text);
  if (city) {
    fields.city = city;
    fields.neighborhood = city;
  }
  const workersMatch = text.match(
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twenty)\s+(?:\w+\s+){0,2}(?:workers?|helpers?|staff|people|labou?rers?|packers?|guards?|cleaners?|drivers?)\b/i
  );
  if (workersMatch) {
    const num = parseSpokenNumber(workersMatch[1]);
    if (num && num >= 1 && num <= 500) {
      fields.spotsTotal = num;
    }
  }
  const wage = extractWageFilter(text.toLowerCase());
  if (wage && wage >= 100) {
    fields.payRateInr = wage;
  }
  return fields;
}

/** Checks if a sentence connects multiple commands/domains so we avoid short-circuiting only the first phrase. */
function looksCompoundSentence(lower: string): boolean {
  const hasConjunction = /\b(and|also|then|plus)\b/.test(lower);
  const hasMultiFilter =
    Boolean(matchCityInText(lower)) &&
    (Boolean(matchCategoryInText(lower)) ||
      extractWageFilter(lower) !== null ||
      extractRatingFilter(lower) !== null);
  if (hasMultiFilter) return true;
  if (!hasConjunction) return false;
  let hits = 0;
  if (matchCityInText(lower)) hits++;
  if (matchCategoryInText(lower)) hits++;
  if (extractWageFilter(lower) !== null) hits++;
  if (extractRatingFilter(lower) !== null) hits++;
  if (extractSortOption(lower) !== null) hits++;
  if (
    /\b(dark|light|theme|map|list|employer|worker|3d|ai|notifications|profile|shifts|applicants|post job)\b/.test(
      lower
    )
  ) {
    hits++;
  }
  return hits >= 2;
}

/** Strips wake word & conversational polite prefixes safely for clean matching. */
function cleanInputForMatching(rawText: string): string {
  const withoutWake = extractWakeWordCommand(rawText).commandText;
  return withoutWake
    .trim()
    .replace(
      /^(?:please|hey|hi|hello|can you|could you|would you|please can you|i want to|i need to|let me|help me|go ahead and)\s+/i,
      ''
    )
    .replace(/[?.!,।]+$/g, '')
    .trim();
}

/**
 * Matches spoken confirmation or rejection (used during confirmation prompts).
 */
export function matchSpokenConfirmation(rawText: string): 'confirm' | 'cancel' | null {
  const cleaned = cleanInputForMatching(rawText).toLowerCase();
  if (!cleaned) return null;
  if (
    /^(?:yes|yeah|yep|yup|confirm|confirmed|sure|ok|okay|do it|go ahead|submit|proceed|approved?|haan|ha|ji|bilkul|houdu|ಹೌದು|हाँ|जी|हो|হ্যাঁ|ஆம்|అవును|હા|ਹਾਂ|അതെ)(?:\s+(?:please|confirm|submit|apply|now))?$/i.test(
      cleaned
    ) ||
    /\b(yes confirm|confirm it|go ahead and submit|yes apply|yes submit)\b/i.test(cleaned)
  ) {
    return 'confirm';
  }
  if (
    /^(?:no|nope|nah|cancel|stop|abort|never mind|dont|don't|mat|nahi|nahin|illa|beda|ಬೇಡ|नहीं|ना|না|வேண்டாம்|వద్దు|ના|ਨਹੀਂ|വേണ്ട)$/i.test(
      cleaned
    ) ||
    /\b(no cancel|cancel it|stop that|don't do|never mind)\b/i.test(cleaned)
  ) {
    return 'cancel';
  }
  return null;
}

/**
 * Matches voice form navigation / field correction commands when a form is open.
 */
export function matchFormControlCommand(rawText: string): VoiceCommandPayload | null {
  const text = cleanInputForMatching(rawText);
  const lower = text.toLowerCase();
  if (!lower) return null;

  // Submit form
  if (
    /^(?:submit|submit form|submit the form|save form|publish job|publish shift|save profile|submit review|done|finish form)$/i.test(
      lower
    )
  ) {
    return {
      action: 'submit_form',
      params: {},
      message: 'Reviewing form details before submission...',
    };
  }

  // Go back to previous field
  if (
    /^(?:go back|previous|previous field|back field|last field|prev)$/i.test(lower) ||
    /\b(go back to (?:the )?previous field|previous question)\b/i.test(lower)
  ) {
    return {
      action: 'prev_form_field',
      params: {},
      message: 'Moving back to the previous field.',
    };
  }

  // Repeat current question
  if (
    /^(?:repeat|repeat question|repeat the question|say again|what did you ask)$/i.test(lower) ||
    /\b(repeat the question|ask again|say that again)\b/i.test(lower)
  ) {
    return {
      action: 'repeat_question',
      params: {},
      message: 'Repeating question.',
    };
  }

  // Clear this field
  if (
    /^(?:clear|clear field|clear this field|reset field|erase|empty)$/i.test(lower) ||
    /\b(clear this field|clear the field)\b/i.test(lower)
  ) {
    return {
      action: 'clear_form_field',
      params: {},
      message: 'Cleared current field.',
    };
  }

  // Proof photo selector inside proof review modal
  if (
    /\b(open photo|choose photo|select photo|upload photo|pick photo|add proof photo|browse photo|attach photo|select proof)\b/i.test(
      lower
    )
  ) {
    return {
      action: 'select_proof_photo',
      params: {},
      message: 'Opening proof image picker.',
    };
  }

  // Inline correction: "Change the salary to 900 rupees" / "Set location to Bengaluru"
  const salaryChange = text.match(
    /\b(?:change|set|update|make)\s+(?:the\s+)?(?:salary|wage|pay|pay rate|rate)\s+(?:to|as)\s+(.+)$/i
  );
  if (salaryChange) {
    const amount = parseSpokenNumber(salaryChange[1]);
    if (amount !== null) {
      return {
        action: 'set_form_field',
        params: { field: 'payRateInr', valueNum: amount },
        message: `Updated salary to ₹${amount}.`,
      };
    }
  }

  const fieldAliasMap: Array<{ field: string; regex: RegExp; isNum?: boolean }> = [
    { field: 'title', regex: /\b(?:change|set|update|make)\s+(?:the\s+)?(?:job\s+)?title\s+(?:to|as)\s+(.+)$/i },
    { field: 'category', regex: /\b(?:change|set|update|make)\s+(?:the\s+)?category\s+(?:to|as)\s+(.+)$/i },
    { field: 'city', regex: /\b(?:change|set|update|make)\s+(?:the\s+)?(?:location|city|place)\s+(?:to|as)\s+(.+)$/i },
    { field: 'address', regex: /\b(?:change|set|update|make)\s+(?:the\s+)?(?:address|area|neighborhood|worksite)\s+(?:to|as)\s+(.+)$/i },
    { field: 'description', regex: /\b(?:change|set|update|make)\s+(?:the\s+)?description\s+(?:to|as)\s+(.+)$/i },
    { field: 'spotsTotal', regex: /\b(?:change|set|update|make)\s+(?:the\s+)?(?:workers|spots|openings|number of workers|headcount)\s+(?:to|as)\s+(.+)$/i, isNum: true },
    { field: 'startTime', regex: /\b(?:change|set|update|make)\s+(?:the\s+)?(?:date|time|start time|schedule)\s+(?:to|as)\s+(.+)$/i },
    { field: 'duration', regex: /\b(?:change|set|update|make)\s+(?:the\s+)?duration\s+(?:to|as)\s+(.+)$/i },
    { field: 'requiredGear', regex: /\b(?:change|set|update|make)\s+(?:the\s+)?(?:gear|safety gear|equipment)\s+(?:to|as)\s+(.+)$/i },
    { field: 'name', regex: /\b(?:change|set|update|make)\s+(?:my\s+|the\s+)?name\s+(?:to|as)\s+(.+)$/i },
    { field: 'phone', regex: /\b(?:change|set|update|make)\s+(?:my\s+|the\s+)?(?:phone|mobile|number|phone number)\s+(?:to|as)\s+(.+)$/i },
    { field: 'email', regex: /\b(?:change|set|update|make)\s+(?:my\s+|the\s+)?email\s+(?:to|as)\s+(.+)$/i },
    { field: 'upiId', regex: /\b(?:change|set|update|make)\s+(?:my\s+|the\s+)?upi(?:\s+id)?\s+(?:to|as)\s+(.+)$/i },
    { field: 'skills', regex: /\b(?:change|set|update|add)\s+(?:my\s+|the\s+)?skills?\s+(?:to|as)?\s*(.+)$/i },
    { field: 'bio', regex: /\b(?:change|set|update|make)\s+(?:my\s+|the\s+)?(?:bio|biography|summary)\s+(?:to|as)\s+(.+)$/i },
    { field: 'rating', regex: /\b(?:change|set|give|rate)\s+(?:the\s+)?(?:rating|stars?)\s*(?:to|as)?\s*(\d)\b/i, isNum: true },
    { field: 'comment', regex: /\b(?:change|set|update|write)\s+(?:the\s+)?(?:comment|review|feedback)\s+(?:to|as)?\s*(.+)$/i },
  ];

  for (const alias of fieldAliasMap) {
    const m = text.match(alias.regex);
    if (m && m[1]?.trim()) {
      const rawVal = m[1].trim();
      if (alias.isNum) {
        const parsedNum = parseSpokenNumber(rawVal);
        if (parsedNum !== null) {
          return {
            action: 'set_form_field',
            params: { field: alias.field, valueNum: parsedNum, valueText: rawVal },
            message: `Updated ${alias.field} to ${parsedNum}.`,
          };
        }
      }
      return {
        action: 'set_form_field',
        params: { field: alias.field, valueText: rawVal },
        message: `Updated ${alias.field} to ${rawVal}.`,
      };
    }
  }

  return null;
}

/**
 * High-speed 0ms local intent matcher for direct single commands across all 10 languages.
 * Returns null for multi-part sentences or open conversational questions so Gemini / compound parser handles them completely.
 */
export function matchInstantCommand(rawText: string): VoiceCommandPayload | null {
  const cleaned = cleanInputForMatching(rawText);
  const text = cleaned || rawText.trim();
  const lower = text.toLowerCase();
  if (lower.length < 2) return null;

  // 0. Assistant speech & mic lifecycle controls (hands-free)
  if (
    /^(?:pause listening|pause mic|pause voice|mute mic|hold on|wait)$/i.test(lower) ||
    /\b(pause listening|pause the mic)\b/i.test(lower)
  ) {
    return {
      action: 'pause_listening',
      params: {},
      message: 'Listening paused. Say Resume listening or tap the mic when ready.',
    };
  }
  if (
    /^(?:resume listening|resume mic|continue listening|unpause)$/i.test(lower) ||
    /\b(resume listening|start listening again)\b/i.test(lower)
  ) {
    return {
      action: 'resume_listening',
      params: {},
      message: 'Resumed listening. I am ready for your command.',
    };
  }
  if (
    /^(?:stop listening|turn off mic|stop mic|stop voice|disable mic)$/i.test(lower) ||
    /\b(stop listening|turn off the microphone)\b/i.test(lower)
  ) {
    return {
      action: 'stop_listening',
      params: {},
      message: 'Stopped voice listening.',
    };
  }
  if (
    /^(?:repeat|repeat that|repeat response|say that again|pardon)$/i.test(lower) ||
    /\b(repeat (?:the )?(?:previous |last )?response)\b/i.test(lower)
  ) {
    return {
      action: 'repeat_last',
      params: {},
      message: 'Repeating previous response.',
    };
  }

  // What should I do next? (Context-aware guidance)
  if (
    /\b(what do i need to do next|what should i do next|what next|tell me what i need to do next|guide me|what is pending)\b/i.test(
      lower
    )
  ) {
    return {
      action: 'help_next',
      params: {},
      message: 'Checking your active tasks and next steps...',
    };
  }

  // Verification status & auth controls
  if (
    /\b(verification status|am i verified|check verification|aadhaar status|explain.*verification)\b/i.test(
      lower
    )
  ) {
    return {
      action: 'check_verification_status',
      params: {},
      message: 'Checking your account verification status.',
    };
  }
  if (
    /\b(open verification|verify account|request verification|aadhaar verification)\b/i.test(lower)
  ) {
    return {
      action: 'open_verification',
      params: {},
      message: 'Opening Account Verification dialog.',
    };
  }
  if (/\b(auth screen|login screen|sign in modal|switch account|switch login)\b/i.test(lower)) {
    return {
      action: 'open_auth',
      params: {},
      message: 'Opening Authentication Portal.',
    };
  }

  // Form-control shortcuts when spoken globally
  const formControl = matchFormControlCommand(text);
  if (formControl) {
    return formControl;
  }

  // Inline profile updates ("update my location to Bengaluru", "change my name to Vikram", "update my phone to 9876543210")
  if (
    /\b(update|change|set)\s+my\s+(?:profile\s+)?(location|city|name|phone|mobile|email|skills|bio|upi)\b/i.test(
      lower
    )
  ) {
    const city = matchCityInText(text);
    if (/\b(location|city)\b/i.test(lower)) {
      if (city) {
        return {
          action: 'set_form_field',
          params: { field: 'locationCity', valueText: city, form: 'edit_profile' },
          message: `Updating your profile location to ${city}`,
        };
      }
      return {
        action: 'start_form',
        params: { form: 'edit_profile', field: 'locationCity' },
        message: 'Opening your profile to update location.',
      };
    }
    const inlineMatch = text.match(
      /\b(?:update|change|set)\s+my\s+(?:profile\s+)?(name|phone|mobile|email|skills|bio|upi)\s+(?:to|as)\s+(.+)$/i
    );
    if (inlineMatch) {
      const rawField = inlineMatch[1].toLowerCase();
      const normalizedField =
        rawField === 'mobile' ? 'phone' : rawField === 'upi' ? 'upiId' : rawField;
      return {
        action: 'set_form_field',
        params: {
          field: normalizedField,
          valueText: inlineMatch[2].trim(),
          form: 'edit_profile',
        },
        message: `Updating your profile ${normalizedField}`,
      };
    }
  }

  // Saved / offline shifts tab directly
  if (/\b(saved shifts|open saved jobs|saved offline shifts|offline shifts|saved jobs)\b/i.test(lower)) {
    return {
      action: 'open_saved_shifts',
      params: {},
      message: 'Opening Saved Offline Shifts',
    };
  }

  // Worker: read applications & status ("open my applications and tell me their status", "my application status")
  if (
    /\b(open my applications|application status|tell me.*application.*status|my applied jobs|view applied jobs|check applications)\b/i.test(
      lower
    )
  ) {
    return {
      action: 'read_applications',
      params: {},
      message: 'Checking your shift applications and statuses...',
    };
  }

  // Worker: compare jobs
  if (/\b(compare jobs|compare these jobs|compare available jobs|compare shifts|which job is better)\b/i.test(lower)) {
    return {
      action: 'compare_jobs',
      params: {},
      message: 'Comparing the top available shifts for you...',
    };
  }

  // Worker: read job description aloud ("read the first job", "read job description")
  if (
    /\b(read (?:the )?(?:first |second |third |\d+(?:st|nd|rd|th) )?job|read (?:job )?description|describe (?:the )?(?:first |second |third )?job|details of (?:the )?(?:first |second |third )?job)\b/i.test(
      lower
    )
  ) {
    return {
      action: 'read_job',
      params: { index: extractOrdinalIndex(lower) ?? 0 },
      message: 'Reading shift details aloud...',
    };
  }

  // Employer: reject applicant
  if (/\b(reject applicant|decline applicant|reject worker|decline worker)\b/i.test(lower)) {
    const query = text
      .replace(/^(?:reject|decline)\s+(?:applicant|worker)\s*/i, '')
      .trim();
    return {
      action: 'reject_applicant',
      params: query ? { query } : {},
      message: 'Preparing to reject application.',
    };
  }

  // Employer: search applicants / show workers who applied today
  if (
    /\b(workers who applied|who applied|search applicants|find applicant)\b/i.test(lower)
  ) {
    const matchName = text.match(/(?:named|called|for)\s+(.+)$/i);
    return {
      action: 'search_applicants',
      params: matchName ? { query: matchName[1].trim() } : {},
      message: 'Checking applicants in Applicant Manager...',
    };
  }

  // Employer: view performance analytics
  if (
    /\b(employer performance|performance metrics|hiring analytics|show analytics|my analytics|dashboard stats)\b/i.test(
      lower
    )
  ) {
    return {
      action: 'view_performance',
      params: {},
      message: 'Opening Employer Performance overview.',
    };
  }

  // Allow compound multi-action sentences to flow to Gemini or compound NLP matcher
  if (looksCompoundSentence(lower)) {
    return null;
  }

  // 1. Close modals / back to dashboard
  if (
    /^(?:close|close all|close modal|close popup|dismiss|exit modal|back to dashboard)$/.test(lower) ||
    /\b(close all modals|close everything|close window|close popup|close modal|close drawer)\b/.test(lower)
  ) {
    return {
      action: 'close_modals',
      params: {},
      message: 'Closed open windows',
    };
  }

  // 2. 3D Worksite Explorer
  if (
    /^(?:3d|3d explorer|3d view|3d site|worksite 3d)$/.test(lower) ||
    /\b(3d worksite|3d explorer|3d site|open 3d|show 3d|safety briefing 3d|explore 3d|three d)\b/.test(lower)
  ) {
    return {
      action: 'open_3d_explorer',
      params: {},
      message: 'Opening 3D Worksite Explorer',
    };
  }

  // 3. Gemini AI Studio Hub
  if (
    /^(?:ai|ai hub|ai studio|gemini|assistant hub)$/.test(lower) ||
    /\b(open ai hub|open ai studio|ai hub|ai studio|ai chat|open gemini|ask gemini|career coach)\b/.test(lower)
  ) {
    return {
      action: 'open_ai_hub',
      params: {},
      message: 'Opening WorkLink AI Hub',
    };
  }

  // 4. Portal Switch (Worker <-> Employer)
  if (
    /^(?:employer|employer mode|employer portal|employer dashboard)$/.test(lower) ||
    /\b(employer mode|switch to employer|go to employer|open employer|employer portal|employer dashboard|hire workers|for employers|i am an employer|employer bano|malik portal)\b/.test(lower) ||
    /नियोक्ता|उद्योजक|ಉದ್ಯೋಗದಾತ|নিয়োগকর্তা|முதலாளி|యజమాని|નોકરીદાતા|ਮਾਲਕ|एम्प्लॉयर|ಎಂಪ್ಲಾಯರ್|எம்ப்ளாயர்|ఎంప్లాయర్|തൊഴിലുടമ/.test(text)
  ) {
    return {
      action: 'switch_portal',
      params: { mode: 'employer' },
      message: 'Switched to Employer Portal',
    };
  }
  if (
    /^(?:worker|worker mode|worker portal|worker dashboard)$/.test(lower) ||
    /\b(worker mode|switch to worker|go to worker|open worker|worker portal|worker dashboard|find work|i am a worker|worker bano)\b/.test(lower) ||
    /कामगार|मजदूर|ಕೆಲಸಗಾರ|ಕಾರ್ಮಿಕ|কর্মী|தொழிலாளி|కార్మికుడు|કામદાર|ਕਾਮਾ|वर्कर|ವರ್ಕರ್|வொர்க்கர்|వర్కర్|തൊഴിലാളി/.test(text)
  ) {
    return {
      action: 'switch_portal',
      params: { mode: 'worker' },
      message: 'Switched to Worker Portal',
    };
  }

  // 5. Map View / List View
  if (
    /^(?:map|maps|google map|google maps|map view|naksha)$/.test(lower) ||
    /\b(map view|show map|show the map|open map|open the map|google map|google maps|view map|on map|on the map|switch to map|naksha kholo|naksha dikhao|map kholo|map torisu)\b/.test(lower) ||
    /नक्शा|मानचित्र|ನಕ್ಷೆ|মানচিত্র|வரைபடம்|మ్యాప్|નકશો|ਨਕਸ਼ਾ|मैप|ಮ್ಯಾಪ್|ম্যাপ|மேப்|મેપ|ਮੈਪ|മാപ്പ്/.test(text)
  ) {
    return {
      action: 'set_view_mode',
      params: { view: 'map' },
      message: 'Opened Google Map View',
    };
  }
  if (
    /^(?:list|list view|job list|suchi)$/.test(lower) ||
    /\b(list view|show list|show the list|open list|open the list|view list|switch to list|job list|list dikhao|list kholo)\b/.test(lower) ||
    /सूची|यादी|ಪಟ್ಟಿ|তালিকা|பட்டியல்|జాబితా|યાદી|ਸੂਚੀ|लिस्ट|ಲಿಸ್ಟ್|লিস্ট|லிஸ்ட்|లిస్ట్|લિસ્ટ|ਲਿਸਟ|ലിസ്റ്റ്/.test(text)
  ) {
    return {
      action: 'set_view_mode',
      params: { view: 'list' },
      message: 'Opened Job List View',
    };
  }

  // 6. Live GPS Location Detection
  if (
    /^(?:location|my location|gps|gps location|detect location|current location)$/.test(lower) ||
    /\b(detect location|detect my location|find location|find my location|find my gps|gps location|my location|current location|where am i|use gps|enable gps|meri jagah|location dhundo|gps chalu)\b/.test(lower) ||
    /मेरा स्थान|माझे ठिकाण|ನನ್ನ ಸ್ಥಳ|আমার অবস্থান|என் இடம்|నా స్థానం|મારું સ્થાન|ਮੇਰਾ ਟਿਕਾਣਾ|लोकेशन|ಲೊಕೇಶನ್|ಜಿಪಿಎಸ್|जीपीएस|லொகேஷன்|లొకేషన్|લોકેશન|ਲੋકેਸ਼ਨ|ലൊക്കേഷൻ|എന്റെ സ്ഥലം/.test(text)
  ) {
    return {
      action: 'detect_location',
      params: {},
      message: 'Detecting your live GPS location...',
    };
  }

  // 7. Theme Toggle
  if (
    /^(?:dark|dark mode|dark theme|night mode|andhera)$/.test(lower) ||
    /\b(dark mode|dark theme|night mode|turn on dark|enable dark|switch to dark|dark karo)\b/.test(lower) ||
    /डार्क|गडद|ಡಾರ್ಕ್|ডার্ক|অন্ধকার|இருள்|டார்க்|డార్క్|చీకటి|ડાર્ક|ਡਾਰਕ|ਹਨੇਰਾ|ഡാർക്ക്/.test(text)
  ) {
    return {
      action: 'toggle_theme',
      params: { theme: 'dark' },
      message: 'Switched to Dark Mode',
    };
  }
  if (
    /^(?:light|light mode|light theme|day mode|ujala)$/.test(lower) ||
    /\b(light mode|light theme|day mode|turn on light|enable light|switch to light|turn off dark|light karo)\b/.test(lower) ||
    /लाइट|प्रकाशीत|ಲೈಟ್|লাইট|ஒளி|லைட்|లైట్|લાઇટ|ਲਾਈਟ|ലൈറ്റ്/.test(text)
  ) {
    return {
      action: 'toggle_theme',
      params: { theme: 'light' },
      message: 'Switched to Light Mode',
    };
  }
  if (/\b(toggle theme|change theme|switch theme|change mode)\b/.test(lower)) {
    return {
      action: 'toggle_theme',
      params: {},
      message: 'Theme updated',
    };
  }

  // 8. Notifications (Mark all read vs Open)
  if (
    /\b(mark.*notifications?.*read|read all notifications|mark all read|clear notifications)\b/.test(lower)
  ) {
    return {
      action: 'mark_notifications_read',
      params: {},
      message: 'Marked all notifications as read',
    };
  }
  if (
    /^(?:notifications|alerts|inbox)$/.test(lower) ||
    /\b(open notifications|show notifications|view notifications|my notifications|check alerts|open alerts|notification kholo)\b/.test(lower) ||
    /सूचनाएं|सूचना|नोटिफिकेशन|ಅಧಿಸೂಚನೆ|বিজ্ঞপ্তি|அறிவிப்பு|నోటిఫికేషన్|നോട്ടിഫിക്കേഷൻ|അറിയിപ്പ്/.test(text)
  ) {
    return {
      action: 'open_notifications',
      params: {},
      message: 'Opening Notifications',
    };
  }

  // 9. Offline PWA Shift Actions
  if (/\b(sync offline|sync queue|sync shifts|sync now|synchronize.*offline)\b/.test(lower)) {
    return {
      action: 'sync_offline',
      params: {},
      message: 'Syncing offline shift queue',
    };
  }
  if (
    /^(?:save offline|pin shift|bookmark shift|save shift)$/.test(lower) ||
    /\b(pin shift|save.*offline|bookmark shift)\b/.test(lower)
  ) {
    const cleanTarget = text
      .replace(/^(?:save|pin|bookmark)\s+(?:the\s+)?/i, '')
      .replace(/\s*(?:shift\s*)?(?:offline|for offline)$/i, '')
      .trim();
    return {
      action: 'pin_shift_offline',
      params:
        cleanTarget.length >= 2 && cleanTarget.toLowerCase() !== 'shift'
          ? { query: cleanTarget }
          : {},
      message: 'Saving shift for offline viewing',
    };
  }

  // 10. Admin, Reviews, Profile, Shifts, Applicant & Job Operations
  if (
    /^(?:admin|admin panel|verification panel)$/.test(lower) ||
    /\b(open admin|admin panel|admin verification|verify reviews|approve reviews)\b/.test(lower) ||
    /एडमिन|ಅಡ್ಮಿನ್|അഡ്മിൻ/.test(text)
  ) {
    return {
      action: 'open_admin',
      params: {},
      message: 'Opening Admin Verification Center',
    };
  }
  if (
    /\b(start proof review|start review form|submit proof review|write proof review|rate with proof)\b/i.test(
      lower
    )
  ) {
    return {
      action: 'start_form',
      params: { form: 'proof_review' },
      message: 'Starting Proof Review form',
    };
  }
  if (
    /\b(start profile form|fill profile form|start edit profile)\b/i.test(lower)
  ) {
    return {
      action: 'start_form',
      params: { form: 'edit_profile' },
      message: 'Starting Profile form',
    };
  }
  if (
    /^(?:reviews|my reviews|proof review|rate employer|rate worker)$/.test(lower) ||
    /\b(open reviews|my reviews|submit review|write review|upload proof|proof review|rate employer|rate worker)\b/.test(lower) ||
    /समीक्षा|रिव्यू|ವಿಮರ್ಶೆ|അവലോകനം|റിവ്യൂ/.test(text)
  ) {
    return {
      action: 'open_reviews',
      params: {},
      message: 'Opening Proof Review Section',
    };
  }
  if (
    /^(?:edit job|update job|modify shift)$/.test(lower) ||
    /\b(edit job|edit shift|update job|modify job|edit latest job)\b/.test(lower)
  ) {
    return {
      action: 'edit_job',
      params: {},
      message: 'Opening Shift Editor',
    };
  }
  if (/\b(close job|pause job|close shift|pause shift|stop hiring)\b/.test(lower)) {
    return {
      action: 'toggle_job_status',
      params: { status: 'cancelled' },
      message: 'Closing latest posted shift',
    };
  }
  if (/\b(reopen job|reopen shift|open job again|resume shift)\b/.test(lower)) {
    return {
      action: 'toggle_job_status',
      params: { status: 'open' },
      message: 'Reopening posted shift',
    };
  }
  if (
    /^(?:delete job|remove job)$/.test(lower) ||
    /\b(delete job|delete my job|remove job|delete shift|remove shift)\b/.test(lower)
  ) {
    return {
      action: 'delete_job',
      params: {},
      message: 'Preparing to delete your job listing',
    };
  }
  if (/\b(approve applicant|approve worker|accept applicant|accept worker|hire applicant)\b/.test(lower)) {
    return {
      action: 'approve_applicant',
      params: {},
      message: 'Approving pending worker application',
    };
  }
  if (/\b(complete shift|finish shift|mark shift complete|release payout)\b/.test(lower)) {
    return {
      action: 'complete_shift',
      params: {},
      message: 'Completing active shift and releasing payout',
    };
  }
  if (/\b(cancel application|withdraw application|cancel my application|cancel applications)\b/.test(lower)) {
    return {
      action: 'cancel_application',
      params: {},
      message: 'Preparing to cancel your application',
    };
  }
  if (
    /^(?:profile|my profile|edit profile|aadhaar|upi|profile settings)$/.test(lower) ||
    /\b(open profile|open my profile|go to profile|go to my profile|my profile|edit profile|edit my profile|profile settings|show profile|view profile|update profile|profile kholo|mera profile)\b/.test(lower) ||
    /प्रोफ़ाइल|प्रोफाइल|ಪ್ರೊಫೈಲ್|প্রোফাইল|சுயவிவரம்|ப்ரொஃபைல்|ప్రొఫైల్|પ્રોફાઇલ|ਪ੍ਰੋਫൈਲ|പ്രൊഫൈൽ/.test(text)
  ) {
    return {
      action: 'open_profile',
      params: {},
      message: 'Opening Profile Editor',
    };
  }
  if (
    /^(?:shifts|my shifts|earnings|my earnings|completed shifts)$/.test(lower) ||
    /\b(open shifts|open my shifts|go to shifts|my shifts|show shifts|show my shifts|check shifts|check my shifts|completed shifts|earnings|my earnings|check earnings|wage statement|shift dikhao|shifts kholo|kamai dikhao)\b/.test(lower) ||
    /शिफ्ट|कमाई|ಶಿಫ್ಟ್|ಗಳಿಕೆ|শিফট|আয়|ஷிப்ட்|வருமானம்|షిఫ్ట్|సంపాదన|શિફ્ટ|કમાણી|ਸ਼ਿਫਟ|ਕਮਾਈ|ഷിഫ്റ്റ്|വരുമാനം/.test(text)
  ) {
    return {
      action: 'open_shifts',
      params: {},
      message: 'Opening My Shifts & Earnings',
    };
  }
  if (
    /^(?:applicants|applications|manage applicants)$/.test(lower) ||
    /\b(manage applicants|open applicants|review applicants|show applicants|view applicants|approve workers|check applicants|manage applications)\b/.test(lower) ||
    /आवेदक|एप्लिकेंट्स|ಅರ್ಜಿದಾರರು|ಅಪ್ಲಿಕಂಟ್ಸ್|আবেদনকারী|விண்ணப்பதாரர்கள்|దరఖాస్తుదారులు|અરજદારો|ਬਿਨੈਕਾਰ|അപേക്ഷകർ/.test(text)
  ) {
    return {
      action: 'open_applicants',
      params: {},
      message: 'Opening Applicant Manager',
    };
  }
  if (
    /^(?:post job|post a job|new job|create job)$/.test(lower) ||
    /\b(post job|post a job|post new job|post a new job|new job|create job|create a job|create a new .*job|post a job for .*|add job|hire staff)\b/.test(lower) ||
    /नौकरी पोस्ट|काम पोस्ट|पोस्ट जॉब|ಕೆಲಸ ಪೋಸ್ಟ್|ಪೋಸ್ಟ್ ಜಾಬ್|চাকরি পোস্ট|வேலை இடுகை|போஸ்ட் ஜாப்|ఉద్యోగం పోస్ట్|పోస్ట్ జాబ్|નોકરી પોસ્ટ|પોસ્ટ જોબ|ਨੌਕਰੀ ਪੋਸਟ|ਪೋਸਟ ਜੌਬ|ജോലി പോസ്റ്റ്/.test(text)
  ) {
    const prefilled = extractJobDraftFields(text);
    return {
      action: 'post_job',
      params: Object.keys(prefilled).length > 0 ? { fields: prefilled } : {},
      message: 'Opening Post Job Form',
    };
  }

  // 11. Shift Check-In
  if (
    /^(?:check in|check-in|start shift)$/.test(lower) ||
    /\b(check in|start shift|start my shift|check-in|start check in)\b/.test(lower) ||
    /चेक इन|चेक-इन|शिफ्ट शुरू|ಚೆಕ್ ಇನ್|ಶಿಫ್ಟ್ ಪ್ರಾರಂಭ|চেক-ইন|শিফট শুরু|செக் இன்|ஷிப்ட் தொடங்கு|చెక్ ఇన్|షిఫ్ట్ ప్రారంభ|ચેક ઇન|શિફ્ટ શરૂ|ਚੈੱਕ ਇਨ|ਸ਼ਿਫਟ ਸ਼ੁਰੂ|ചെക്ക് ഇൻ|ഷിഫ്റ്റ് തുടങ്ങുക/.test(text)
  ) {
    return {
      action: 'check_in',
      params: {},
      message: 'Processing Shift Check-In',
    };
  }

  // 12. Logout / Sign Out
  if (
    /^(?:logout|log out|sign out|signout)$/.test(lower) ||
    /\b(log out|logout|log me out|sign out|sign me out|signout)\b/.test(lower) ||
    /लॉग आउट|लॉगआउट|साइन आउट|ಲಾಗ್ ಔಟ್|ಲಾಗೌಟ್|লগ আউট|வெளியேறு|லாக் அவுட்|లాగ్ అవుట్|લૉગ આઉટ|ਲੌਗ ਆਊਟ|ലോഗൗട്ട്/.test(text)
  ) {
    return {
      action: 'logout',
      params: {},
      message: 'Signing out',
    };
  }

  // 13. Min Wage / Min Rating / Sort filters (explicit short commands)
  const sortDirect = extractSortOption(lower);
  if (sortDirect && text.split(/\s+/).length <= 5) {
    return {
      action: 'set_sort',
      params: { sort: sortDirect },
      message: `Sorted jobs by ${sortDirect.replace('_', ' ')}`,
    };
  }

  const wageDirect = extractWageFilter(lower);
  if (wageDirect !== null && text.split(/\s+/).length <= 5) {
    return {
      action: 'set_min_wage',
      params: { minWage: wageDirect },
      message: wageDirect === 0 ? 'Cleared minimum wage filter' : `Minimum wage set to ₹${wageDirect}/day`,
    };
  }

  const ratingDirect = extractRatingFilter(lower);
  if (ratingDirect !== null && text.split(/\s+/).length <= 5) {
    return {
      action: 'set_min_rating',
      params: { minRating: ratingDirect },
      message: ratingDirect === 0 ? 'Cleared rating filter' : `Minimum employer rating set to ${ratingDirect}★`,
    };
  }

  // 14. Radius selection (1, 5, 10, 25 km)
  const normalizedRadiusText = lower
    .replace(/\btwenty[- ]?five\b/g, '25')
    .replace(/\bten\b/g, '10')
    .replace(/\bfive\b/g, '5')
    .replace(/\bone\b/g, '1');
  const radiusMatch = normalizedRadiusText.match(
    /\b(1|5|10|25)\s*(km|kms|kilometer|kilometers|kilometre|किमी|किलोमीटर|ಕಿಮೀ|ಕಿಲೋಮೀಟರ್|கிமீ|కిమీ|કિમી|ਕਿਲੋਮੀਟਰ|കിമീ|കിലോമീറ്റർ)?\b/
  );
  if (
    radiusMatch &&
    (/\b(radius|within|distance|km|kms|kilometer|kilometers|दूरी|ದೂರ|দূরত্ব|தூரம்|దూరం|અંતર|ਦੂਰੀ|ദൂരം)\b/.test(normalizedRadiusText) ||
      /km|किमी|किलोमीटर|ಕಿಮೀ|ಕಿಲೋಮೀಟರ್|கிமீ|కిమీ|કિમી|കിമീ|കിലോമീറ്റർ/.test(text))
  ) {
    const value = Number(radiusMatch[1]);
    return {
      action: 'set_radius',
      params: { value },
      message: `Search radius set to ${value} km`,
    };
  }

  // 15. Language switching (all 10 languages)
  for (const lang of LANGUAGE_RULES) {
    if (lang.pattern.test(text)) {
      const hasSwitchVerb =
        /\b(language|switch|change|speak|set|translate|in|to|use|mein|me)\b/.test(lower) ||
        /भाषा|ಭಾಷೆ|ভাষা|மொழி|భాష|ભાષા|ਭਾਸ਼ਾ|ഭാഷ|में|ನಲ್ಲಿ|मध्ये|তে|இல்|లో|માં|ਵਿੱਚ|ൽ/.test(text) ||
        text.split(/\s+/).length <= 2;
      if (hasSwitchVerb) {
        return {
          action: 'set_language',
          params: { code: lang.code },
          message: `Language switched to ${lang.label}`,
        };
      }
    }
  }

  // 16. Clear filters / Show all jobs
  if (
    /^(?:clear|reset|show all|all jobs|all categories|sab dikhao)$/.test(lower) ||
    /\b(clear search|clear filters|clear all|reset filters|reset search|reset all|show all jobs|all jobs|all categories)\b/.test(lower) ||
    /सभी नौकरियां|सर्व काम|क्लियर|ಎಲ್ಲಾ ಕೆಲಸಗಳು|ಕ್ಲಿಯರ್|সব চাকরি|அனைத்து வேலைகள்|అన్ని ఉద్యోగాలు|બધી નોકરીઓ|ਸਾਰੀਆਂ ਨੌਕਰੀਆਂ|എല്ലാ ജോലികളും|ക്ലിയർ/.test(text)
  ) {
    return {
      action: 'clear_filters',
      params: {},
      message: 'Showing all nearby jobs',
    };
  }

  // 17. Direct City Switch ("switch city to pune", "pune city", "bengaluru", "only bengaluru")
  const directCity = matchCityInText(text);
  if (
    directCity &&
    (text.split(/\s+/).length <= 3 || /\b(city|center|centre|switch|change|move|set city|only)\b/i.test(lower))
  ) {
    return {
      action: 'set_city',
      params: { city: directCity },
      message: `Location center switched to ${directCity}`,
    };
  }

  // 18. Apply to a job ("apply for the first construction job", "apply warehouse", etc.)
  const applyMatch = text.match(
    /^(?:apply|quick apply|अप्लाई|ಅಪ್ಲೈ|आवेदन|ಅನ್ವಯಿಸು|अर्ज|আবেদন|விண்ணப்பிக்க|దరఖాస్తు|અરજી|ਅਰਜ਼ੀ|അപ്ലൈ|അപേക്ഷിക്കുക)\s*(?:for|to|करें|ಮಾಡಿ)?\s*(?:the\s+)?(.*)$/i
  );
  if (applyMatch) {
    const rawTarget = applyMatch[1].replace(/\s+jobs?$/i, '').trim();
    const ordinal = extractOrdinalIndex(rawTarget);
    const cleanedOrdinalTarget = rawTarget
      .replace(/\b(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|one)\b/gi, '')
      .trim();
    const matchedCategory = matchCategoryInText(cleanedOrdinalTarget);
    const query = matchedCategory || normalizeSearchQuery(cleanedOrdinalTarget);
    if (query.length >= 2 || ordinal !== undefined) {
      return {
        action: 'apply',
        params: {
          ...(query.length >= 2 ? { query } : {}),
          ...(ordinal !== undefined ? { index: ordinal } : {}),
        },
        message: query ? `Preparing application for "${query}"` : 'Preparing shift application',
      };
    }
  }

  // 19. Explicit Category Filter
  const hasExplicitCategoryVerb =
    /\b(filter|category|only)\b/.test(lower) ||
    /श्रेणी|वर्ग|ವರ್ಗ|বিভাগ|வகை|వర్గం|શ્રેણી|ਸ਼੍ਰੇਣੀ|വിഭാഗം/.test(text);

  if (hasExplicitCategoryVerb) {
    const matchedCat = matchCategoryInText(text);
    if (matchedCat) {
      return {
        action: 'set_category',
        params: { category: matchedCat },
        message: `Filtered category: ${matchedCat}`,
      };
    }
  }

  // 20. Simple Search ("search warehouse", "find carpenter") — defer complex multi-filter sentences to AI/fallback
  const searchMatch = text.match(
    /^(?:search|find|find me|look for|looking for|i need|need|सर्च|ಸರ್ಚ್|खोजें|शोध|ಹುಡುಕಿ|খুঁজুন|தேடு|వెతకండి|શોધો|ਖੋਜੋ|തിരയുക|കണ്ടെത്തുക)\s+(?:a\s+|an\s+|some\s+|me\s+)?(?:jobs?\s+(?:for\s+|in\s+|near\s+)?|work\s+(?:for\s+|in\s+|near\s+)?)?(.+)$/i
  );
  if (searchMatch && searchMatch[1].trim().length >= 2 && searchMatch[1].trim().split(/\s+/).length <= 3) {
    const rawQuery = searchMatch[1].replace(/\s+(?:jobs?|work)$/i, '').trim();
    const matchedCategory = matchCategoryInText(rawQuery);
    if (matchedCategory && !matchCityInText(rawQuery)) {
      return {
        action: 'set_category',
        params: { category: matchedCategory },
        message: `Filtered category: ${matchedCatLabel(matchedCategory)}`,
      };
    }
    const matchedCity = matchCityInText(rawQuery);
    if (matchedCity) {
      return {
        action: 'set_city',
        params: { city: matchedCity },
        message: `Location center switched to ${matchedCity}`,
      };
    }
    const query = normalizeSearchQuery(rawQuery);
    if (query.length >= 2) {
      return {
        action: 'search',
        params: { query },
        message: `Searching for "${query}"`,
      };
    }
  }

  // 21. Category by short direct phrase ("delivery", "show delivery", "warehouse jobs")
  const hasImplicitCategoryIntent =
    (/\b(show|jobs?|work)\b/.test(lower) && text.split(/\s+/).length <= 4) ||
    /काम|नौकरी|ಕೆಲಸ|চাকরি|வேலை|ఉద్యోగం|નોકરી|ਕੰਮ|ജോലി/.test(text) ||
    text.split(/\s+/).length <= 2;

  if (hasImplicitCategoryIntent) {
    const matchedCat = matchCategoryInText(text);
    if (matchedCat) {
      return {
        action: 'set_category',
        params: { category: matchedCat },
        message: `Filtered category: ${matchedCatLabel(matchedCat)}`,
      };
    }
  }

  return null;
}

function matchedCatLabel(cat: JobCategory): string {
  return cat;
}

/**
 * Rich conversational + compound NLP fallback used when network/Gemini is unavailable (e.g. Demo Mode or offline).
 * Handles multi-filter sentences, regional Kanglish/Hinglish code-switching, AND casual questions gracefully.
 */
export function matchSmartFallback(rawText: string): VoiceCommandPayload | null {
  const cleaned = cleanInputForMatching(rawText);
  const text = cleaned || rawText.trim();

  const direct = matchInstantCommand(text);
  if (direct) return direct;

  const lower = text.toLowerCase();
  if (lower.length < 2) return null;

  // Conversational greetings, help requests & questions when offline / demo
  if (
    /^(?:hi|hello|hey|namaste|vanakkam|namaskara|good morning|good afternoon|good evening|yo|sup|how are you|who are you|what can you do|help|help me|what is worklink)\b/i.test(
      lower
    )
  ) {
    return {
      action: 'chat_reply',
      params: {},
      message:
        'Hi! I can run WorkLink completely by voice. Try saying "find construction jobs near me", "create a new construction job", "open my applications and tell me their status", or "what should I do next".',
    };
  }

  if (/^(?:thanks|thank you|shukriya|dhanyavad|super|awesome|great|nice|ok|okay|cool)\b/i.test(lower)) {
    return {
      action: 'chat_reply',
      params: {},
      message: "You're welcome! Tell me anytime if you want to search shifts, fill forms, or switch portals.",
    };
  }

  // Extract compound multi-step actions from arbitrary natural / code-switched sentences
  // (e.g. "Bengaluru alli construction jobs show maadu")
  const steps: VoiceActionStep[] = [];
  const summaryParts: string[] = [];

  if (/\b(dark mode|dark theme|night mode|enable dark|switch to dark)\b/i.test(lower)) {
    steps.push({ action: 'toggle_theme', params: { theme: 'dark' } });
    summaryParts.push('dark mode on');
  } else if (/\b(light mode|light theme|day mode|enable light|switch to light)\b/i.test(lower)) {
    steps.push({ action: 'toggle_theme', params: { theme: 'light' } });
    summaryParts.push('light mode on');
  }

  if (/\b(employer mode|switch to employer|employer portal)\b/i.test(lower)) {
    steps.push({ action: 'switch_portal', params: { mode: 'employer' } });
    summaryParts.push('Employer Portal');
  } else if (/\b(worker mode|switch to worker|worker portal)\b/i.test(lower)) {
    steps.push({ action: 'switch_portal', params: { mode: 'worker' } });
    summaryParts.push('Worker Portal');
  }

  const city = matchCityInText(text);
  if (city) {
    steps.push({ action: 'set_city', params: { city } });
    summaryParts.push(`city: ${city}`);
  }

  const matchedCat = matchCategoryInText(text);
  if (matchedCat) {
    steps.push({ action: 'set_category', params: { category: matchedCat } });
    summaryParts.push(`category: ${matchedCat}`);
  }

  const minWage = extractWageFilter(lower);
  if (minWage !== null) {
    steps.push({ action: 'set_min_wage', params: { minWage } });
    summaryParts.push(minWage === 0 ? 'all wages' : `min ₹${minWage}/day`);
  }

  const minRating = extractRatingFilter(lower);
  if (minRating !== null) {
    steps.push({ action: 'set_min_rating', params: { minRating } });
    summaryParts.push(minRating === 0 ? 'all ratings' : `${minRating}+★ rating`);
  }

  const sortOpt = extractSortOption(lower);
  if (sortOpt) {
    steps.push({ action: 'set_sort', params: { sort: sortOpt } });
    summaryParts.push(`sort: ${sortOpt.replace('_', ' ')}`);
  }

  if (/\b(map view|on the map|open map|show map)\b/i.test(lower)) {
    steps.push({ action: 'set_view_mode', params: { view: 'map' } });
    summaryParts.push('Map view');
  } else if (/\b(list view|open list|show list)\b/i.test(lower)) {
    steps.push({ action: 'set_view_mode', params: { view: 'list' } });
    summaryParts.push('List view');
  }

  if (/\b(3d|worksite 3d)\b/i.test(lower)) {
    steps.push({ action: 'open_3d_explorer', params: {} });
    summaryParts.push('3D Explorer');
  }
  if (/\b(ai hub|ai studio|gemini)\b/i.test(lower)) {
    steps.push({ action: 'open_ai_hub', params: {} });
    summaryParts.push('AI Hub');
  }

  if (steps.length === 1) {
    return {
      action: steps[0].action,
      params: steps[0].params,
      message: `Updated ${summaryParts[0]}`,
    };
  }
  if (steps.length > 1) {
    return {
      action: steps[0].action,
      params: steps[0].params,
      actions: steps,
      message: `Applied ${steps.length} updates: ${summaryParts.join(', ')}`,
    };
  }

  // Check known micro-neighborhoods (e.g. Whitefield, Andheri, Okhla)
  for (const area of NEIGHBORHOOD_TRANSLITERATIONS) {
    if (area.pattern.test(text)) {
      return {
        action: 'search',
        params: { query: area.canonical },
        message: `Searching jobs near ${area.canonical}`,
      };
    }
  }

  // Near-me job query triggers location detection + worker portal
  if (/\b(near me|nearby|around me)\b/i.test(lower) && /\b(job|jobs|work|shift|shifts)\b/i.test(lower)) {
    return {
      action: 'detect_location',
      params: {},
      message: 'Detecting your location to show nearby jobs...',
    };
  }

  // If sentence reads like a genuine question without job search intent
  const isGeneralQuestion =
    /^(?:why|how|what|when|who|where|is|are|do|does|can|should|tell me|explain)\b/i.test(lower) ||
    text.trim().endsWith('?');
  if (isGeneralQuestion && !/\b(find|search|near|around|show me jobs)\b/i.test(lower)) {
    return {
      action: 'chat_reply',
      params: {},
      message:
        'WorkLink connects verified workers and employers for nearby daily shifts with live GPS distance, proof-backed reviews, and UPI/cash payout info. Sign in to unlock full Gemini AI Q&A, or ask me to open any page, fill a form, or filter jobs!',
    };
  }

  // Strip conversational filler words (English + Hinglish + Kanglish particles) and run a clean job search
  const stopWords = new Set([
    'i', 'me', 'my', 'you', 'your', 'we', 'please', 'can', 'could', 'would', 'want', 'need', 'to', 'for',
    'a', 'an', 'the', 'in', 'on', 'at', 'near', 'around', 'with', 'that', 'pay', 'well', 'today', 'tonight',
    'tomorrow', 'good', 'best', 'high', 'paying', 'some', 'any', 'find', 'show', 'search', 'look', 'looking',
    'job', 'jobs', 'work', 'shift', 'shifts', 'worklink', 'hey', 'ok', 'get', 'give', 'something', 'anything',
    'am', 'is', 'are', 'was', 'were', 'very', 'really', 'just', 'like', 'about', 'from', 'into',
    'mujhe', 'chahiye', 'dikhao', 'kholo', 'karo', 'mein', 'nanna', 'beku', 'torisu', 'alli', 'maadu', 'madu',
    'venum', 'kavali',
  ]);
  const keywords = lower
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  if (keywords.length > 0 && keywords.length <= 4 && /\b(work|job|jobs|shift|shifts|need|want|find|near|hire|show)\b/i.test(lower)) {
    const query = keywords.slice(0, 3).join(' ');
    return {
      action: 'search',
      params: { query },
      message: `Searching for "${query}"`,
    };
  }

  // Ultimate graceful random-sentence fallback
  return {
    action: 'chat_reply',
    params: {},
    message: `I heard "${text}". Tell me any WorkLink task — like "warehouse jobs in Bengaluru above ₹700", "create a new construction job", "open 3D site", or sign in for full AI answers!`,
  };
}
