/**
 * @file VoiceFormSession.ts
 * @description Stateful, keyboard-free conversational form-filling engine for
 * WorkLink forms (Post/Edit Job, Edit Profile, and Proof-Image Review).
 * Supports pre-filled slots, natural step-by-step prompting, inline field
 * corrections, previous-field navigation, readback summaries, and strict validation.
 */

import {
  matchCategoryInText,
  matchCityInText,
  parseSpokenNumber,
  type VoiceFormType,
} from '../VoiceCommands';

export interface VoiceFormFieldStep {
  key: string;
  label: string;
  question: string;
  required: boolean;
  type: 'text' | 'number' | 'category' | 'city' | 'skills' | 'rating' | 'proof_images' | 'confirm';
}

export interface VoiceFormSessionState {
  formType: VoiceFormType;
  stepIndex: number;
  draft: Record<string, unknown>;
  awaitingSubmitConfirm: boolean;
}

const POST_JOB_STEPS: VoiceFormFieldStep[] = [
  {
    key: 'title',
    label: 'Job Title',
    question: 'What is the job title?',
    required: true,
    type: 'text',
  },
  {
    key: 'category',
    label: 'Category',
    question:
      'Which category is this shift? For example Construction, Warehouse, Delivery, or Cleaning.',
    required: true,
    type: 'category',
  },
  {
    key: 'city',
    label: 'City',
    question: 'Which city is the worksite located in?',
    required: true,
    type: 'city',
  },
  {
    key: 'address',
    label: 'Worksite Address',
    question: 'What is the worksite address or neighborhood?',
    required: true,
    type: 'text',
  },
  {
    key: 'description',
    label: 'Description',
    question: 'Please describe the work details and responsibilities.',
    required: true,
    type: 'text',
  },
  {
    key: 'payRateInr',
    label: 'Salary / Pay Rate',
    question: 'What is the salary in rupees? For example 900 rupees per day.',
    required: true,
    type: 'number',
  },
  {
    key: 'spotsTotal',
    label: 'Number of Workers',
    question: 'How many workers do you need for this shift?',
    required: true,
    type: 'number',
  },
  {
    key: 'startTime',
    label: 'Date & Start Time',
    question: 'What is the start date and time? For example Tomorrow at 8 AM.',
    required: true,
    type: 'text',
  },
  {
    key: 'duration',
    label: 'Shift Duration',
    question: 'How long is the shift? For example 8 Hours.',
    required: true,
    type: 'text',
  },
  {
    key: 'confirm',
    label: 'Confirm Job',
    question: 'Please review the summary and say confirm to publish, or name any field to change.',
    required: false,
    type: 'confirm',
  },
];

const EDIT_PROFILE_STEPS: VoiceFormFieldStep[] = [
  {
    key: 'name',
    label: 'Full Name',
    question: 'What is your full name?',
    required: true,
    type: 'text',
  },
  {
    key: 'phone',
    label: 'Phone Number',
    question: 'What is your 10-digit mobile number? Or say skip.',
    required: false,
    type: 'text',
  },
  {
    key: 'email',
    label: 'Email Address',
    question: 'What is your email address? Or say skip.',
    required: false,
    type: 'text',
  },
  {
    key: 'locationCity',
    label: 'City',
    question: 'Which city are you based in?',
    required: true,
    type: 'city',
  },
  {
    key: 'upiId',
    label: 'UPI ID',
    question: 'What is your UPI ID for payouts? Or say skip.',
    required: false,
    type: 'text',
  },
  {
    key: 'skills',
    label: 'Skills',
    question: 'Tell me your work skills, for example Construction Helper and Masonry.',
    required: false,
    type: 'skills',
  },
  {
    key: 'bio',
    label: 'Work Biography',
    question: 'Say a short work summary or biography.',
    required: false,
    type: 'text',
  },
  {
    key: 'confirm',
    label: 'Confirm Profile',
    question: 'Please review your profile details and say confirm to save, or change any field.',
    required: false,
    type: 'confirm',
  },
];

const PROOF_REVIEW_STEPS: VoiceFormFieldStep[] = [
  {
    key: 'rating',
    label: 'Star Rating',
    question: 'What star rating from 1 to 5 would you like to give?',
    required: true,
    type: 'rating',
  },
  {
    key: 'comment',
    label: 'Review Comment',
    question: 'Please dictate your review comment about the shift.',
    required: true,
    type: 'text',
  },
  {
    key: 'proofImages',
    label: 'Proof Photos (Mandatory)',
    question:
      'At least 1 real proof photo (JPG, PNG, or WebP under 5 MB) is required. Say open photo picker to select your image, or click the upload box.',
    required: true,
    type: 'proof_images',
  },
  {
    key: 'confirm',
    label: 'Submit Proof Review',
    question: 'Say confirm to submit your proof-backed review, or change rating or comment.',
    required: false,
    type: 'confirm',
  },
];

export function getFormSteps(formType: VoiceFormType): VoiceFormFieldStep[] {
  if (formType === 'post_job') return POST_JOB_STEPS;
  if (formType === 'edit_profile') return EDIT_PROFILE_STEPS;
  return PROOF_REVIEW_STEPS;
}

export function createFormSession(
  formType: VoiceFormType,
  prefilled: Record<string, unknown> = {},
  initialFieldKey?: string
): VoiceFormSessionState {
  const steps = getFormSteps(formType);
  let startIdx = 0;

  if (initialFieldKey) {
    const idx = steps.findIndex((s) => s.key === initialFieldKey);
    if (idx >= 0) startIdx = idx;
  } else {
    // Advance past already pre-populated required fields cleanly (except 'title' always asks if missing)
    while (
      startIdx < steps.length - 1 &&
      prefilled[steps[startIdx].key] !== undefined &&
      String(prefilled[steps[startIdx].key]).trim() !== ''
    ) {
      startIdx++;
    }
  }

  return {
    formType,
    stepIndex: startIdx,
    draft: { ...prefilled },
    awaitingSubmitConfirm: steps[startIdx]?.key === 'confirm',
  };
}

export function getCurrentStep(session: VoiceFormSessionState): VoiceFormFieldStep | null {
  const steps = getFormSteps(session.formType);
  return steps[session.stepIndex] ?? null;
}

export function parseFieldAnswer(
  step: VoiceFormFieldStep,
  rawText: string,
  formType: VoiceFormType
):
  | { ok: true; value: string | number | string[]; secondaryPatch?: Record<string, unknown>; skipped?: boolean }
  | { ok: false; error: string } {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  if (!step.required && /^(?:skip|next|keep current|leave it)$/i.test(lower)) {
    return { ok: true, value: '', skipped: true };
  }

  if (step.type === 'category') {
    const cat = matchCategoryInText(text);
    if (!cat) {
      return {
        ok: false,
        error:
          'Please pick a valid category such as Construction, Warehouse, Hospitality, Cleaning, Retail, Domestic, Delivery, Events, or Security.',
      };
    }
    return { ok: true, value: cat };
  }

  if (step.type === 'city') {
    const city = matchCityInText(text);
    if (!city) {
      return {
        ok: false,
        error:
          'Please choose one of our supported cities: Mumbai, Bengaluru, Delhi NCR, Hyderabad, Chennai, Pune, or Kolkata.',
      };
    }
    return { ok: true, value: city };
  }

  if (step.type === 'rating') {
    const num = parseSpokenNumber(text);
    if (num === null || num < 1 || num > 5) {
      return { ok: false, error: 'Please say a rating number between 1 and 5.' };
    }
    return { ok: true, value: Math.round(num) };
  }

  if (step.type === 'number') {
    const num = parseSpokenNumber(text);
    if (num === null) {
      return { ok: false, error: `Please say a valid number for ${step.label}.` };
    }
    if (step.key === 'payRateInr') {
      if (num < 0 || num > 100000) {
        return { ok: false, error: 'Pay rate must be between ₹0 and ₹1,00,000.' };
      }
      const secondaryPatch: Record<string, unknown> = {};
      if (/\b(hour|hourly|per\s*hr|\/\s*hr)\b/i.test(lower)) {
        secondaryPatch.payType = 'hourly';
      } else if (/\b(project|fixed|flat)\b/i.test(lower)) {
        secondaryPatch.payType = 'project';
      } else if (/\b(day|daily|per\s*day)\b/i.test(lower)) {
        secondaryPatch.payType = 'daily';
      }
      return { ok: true, value: num, secondaryPatch };
    }
    if (step.key === 'spotsTotal') {
      const whole = Math.round(num);
      if (whole < 1 || whole > 500) {
        return { ok: false, error: 'Number of workers must be between 1 and 500.' };
      }
      return { ok: true, value: whole };
    }
    return { ok: true, value: num };
  }

  if (step.type === 'skills') {
    const items = text
      .split(/,|\band\b|&/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (items.length === 0) {
      return { ok: false, error: 'Please mention at least one skill, or say skip.' };
    }
    return { ok: true, value: items };
  }

  // Text validation by field key
  if (step.key === 'title' && formType === 'post_job') {
    if (text.length < 5 || text.length > 150) {
      return { ok: false, error: 'Job title must be between 5 and 150 characters.' };
    }
  }
  if (step.key === 'name' && formType === 'edit_profile') {
    if (text.length < 2) {
      return { ok: false, error: 'Full name must be at least 2 characters.' };
    }
  }
  if (step.key === 'phone') {
    const digits = text.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (digits.length < 10) {
      return { ok: false, error: 'Please speak a valid 10-digit mobile number, or say skip.' };
    }
    return { ok: true, value: digits.slice(0, 10) };
  }
  if (step.key === 'email') {
    const normalizedEmail = text
      .replace(/\s+at\s+/gi, '@')
      .replace(/\s+dot\s+/gi, '.')
      .replace(/\s+/g, '')
      .toLowerCase();
    if (!normalizedEmail.includes('@') || !normalizedEmail.includes('.')) {
      return { ok: false, error: 'Please say a valid email address, or say skip.' };
    }
    return { ok: true, value: normalizedEmail };
  }
  if (step.key === 'comment' && formType === 'proof_review') {
    if (text.length < 3) {
      return { ok: false, error: 'Review comment must be at least 3 characters.' };
    }
  }

  if (step.key === 'address' && formType === 'post_job') {
    const firstPart = text.split(',')[0]?.trim();
    const detectedCity = matchCityInText(text);
    const secondaryPatch: Record<string, unknown> = {};
    if (firstPart) secondaryPatch.neighborhood = firstPart;
    if (detectedCity) secondaryPatch.city = detectedCity;
    return { ok: true, value: text, secondaryPatch };
  }

  return { ok: true, value: text };
}

export function buildFormReadback(
  formType: VoiceFormType,
  draft: Record<string, unknown>,
  extraMeta?: { proofImagesCount?: number }
): string {
  if (formType === 'post_job') {
    const title = String(draft.title || 'Untitled job');
    const category = String(draft.category || 'Construction');
    const city = String(draft.city || 'Mumbai');
    const address = String(draft.address || city);
    const pay = Number(draft.payRateInr ?? 850);
    const payType = String(draft.payType || 'daily');
    const spots = Number(draft.spotsTotal ?? 1);
    const startTime = String(draft.startTime || 'Tomorrow, 8:00 AM');
    const duration = String(draft.duration || '8 Hours');
    return `Job summary: "${title}" in ${category}, at ${address}, ${city}. Pay ₹${pay} (${payType}), ${spots} worker(s), starting ${startTime} for ${duration}. Say confirm to publish, or tell me any field to change.`;
  }

  if (formType === 'edit_profile') {
    const name = String(draft.name || 'Not set');
    const city = String(draft.locationCity || 'Mumbai');
    const phone = String(draft.phone || 'Not set');
    const skillsList = Array.isArray(draft.skills) ? draft.skills : [];
    const skillsLabel = skillsList.length > 0 ? skillsList.join(', ') : 'None listed';
    return `Profile summary: Name ${name}, city ${city}, phone ${phone}, skills: ${skillsLabel}. Say confirm to save your profile, or tell me any field to change.`;
  }

  const rating = Number(draft.rating ?? 5);
  const comment = String(draft.comment || '');
  const imgCount = extraMeta?.proofImagesCount ?? 0;
  if (imgCount < 1) {
    return `Your review (${rating} stars: "${comment || 'no comment yet'}") cannot be submitted yet because at least 1 real uploaded proof photo is mandatory. Say open photo picker or tap the upload box to attach a photo.`;
  }
  return `Review summary: ${rating} stars, ${imgCount} proof photo(s) uploaded, comment: "${comment}". Say confirm to submit this review, or edit rating or comment.`;
}

export function getFormStepPrompt(
  session: VoiceFormSessionState,
  extraMeta?: { proofImagesCount?: number }
): string {
  const step = getCurrentStep(session);
  if (!step) {
    return buildFormReadback(session.formType, session.draft, extraMeta);
  }
  if (step.type === 'confirm') {
    return buildFormReadback(session.formType, session.draft, extraMeta);
  }
  return step.question;
}
