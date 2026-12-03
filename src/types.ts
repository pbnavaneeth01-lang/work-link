export type PortalMode = 'worker' | 'employer';

export type JobCategory =
  | 'All'
  | 'Construction'
  | 'Warehouse'
  | 'Hospitality'
  | 'Cleaning'
  | 'Retail'
  | 'Domestic'
  | 'Delivery'
  | 'Events'
  | 'Security';

export type PayType = 'hourly' | 'daily' | 'project';

export type PayoutSchedule = 'Instant UPI (GPay/PhonePe)' | 'Same-Day Cash' | 'Next-Day Bank Transfer';

export type JobStatus = 'open' | 'in_progress' | 'completed' | 'cancelled';

export type WorkerApplicationStatus =
  | 'pending'
  | 'approved'
  | 'shift_started'
  | 'shift_completed'
  | 'rejected'
  | 'cancelled';

export interface UserAccount {
  uid: string;
  name: string;
  phone: string;
  email: string;
  role: 'worker' | 'employer';
  aadhaarVerified: boolean;
  verificationStatus?: 'unverified' | 'pending_review' | 'verified';
  verificationRef?: string;
  upiId: string;
  locationCity: string;
  rating: number;
  completedJobsCount: number;
  totalEarningsInr: number;
  avatar: string;
  skills?: string[];
  bio?: string;
}

export interface Employer {
  id: string;
  name: string;
  companyName: string;
  rating: number;
  reviewCount: number;
  verifiedStatus: boolean;
  badgeText: string;
  avatar: string;
  locationCity: string;
}

export interface JobListing {
  id: string;
  employerId: string;
  title: string;
  category: JobCategory;
  description: string;
  address: string;
  neighborhood: string;
  city: string;
  distanceKm?: number;
  coordinates: { x: number; y: number; lat?: number; lng?: number };
  payRateInr: number;
  payType: PayType;
  payoutSchedule: PayoutSchedule;
  spotsTotal: number;
  spotsFilled: number;
  startTime: string;
  duration: string;
  requiredGear: string[];
  employer: Employer;
  status: JobStatus;
  createdAt: string;
}

export interface WorkerApplication {
  id: string;
  jobId: string;
  employerId: string;
  workerUid: string;
  jobTitle: string;
  employerName: string;
  workerName: string;
  workerPhone: string;
  workerSkills: string[];
  appliedAt: string;
  status: WorkerApplicationStatus;
  checkInTime?: string;
  checkOutTime?: string;
  ratingGiven?: number;
  reviewComment?: string;
  workerRatingGiven?: number;
  workerReviewComment?: string;
  amountEarnedInr?: number;
  payoutStatus?: 'pending' | 'released_demo';
  payoutReleasedAt?: string;
}

export interface WorkerProfile {
  name: string;
  phone: string;
  upiId: string;
  city: string;
  aadhaarVerified: boolean;
  skills: string[];
  bio: string;
  badgeCount: number;
  completedJobsCount: number;
  rating: number;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

export const WORKLINK_ADMIN_EMAIL = 'synergicsquad237@gmail.com';

export type ReviewVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface ProofImageMeta {
  url: string;
  storagePath: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface ProofReview {
  id: string;
  applicationId: string;
  jobId: string;
  jobTitle: string;
  reviewerUid: string;
  reviewerName: string;
  reviewerRole: 'worker' | 'employer';
  revieweeUid: string;
  revieweeName: string;
  rating: number;
  comment: string;
  proofImages: ProofImageMeta[];
  verificationStatus: ReviewVerificationStatus;
  rejectionReason?: string;
  moderatedBy?: string;
  moderatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'application_update'
  | 'shift_checkin'
  | 'shift_completed'
  | 'review_submitted'
  | 'review_approved'
  | 'review_rejected'
  | 'system';

export interface AppNotification {
  id: string;
  recipientUid: string;
  senderUid: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

export type WorkerSortBy = 'wage_desc' | 'wage_asc' | 'distance' | 'newest';

export interface WebGroundingSource {
  title: string;
  uri: string;
}

export interface MapsGroundingSource {
  title: string;
  uri: string;
  placeId?: string;
  reviewSnippets?: string[];
}

export type AIChatMode = 'general' | 'deep' | 'fast' | 'search' | 'maps';

export interface AIChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  mode?: AIChatMode;
  createdAt: string;
  webSources?: WebGroundingSource[];
  mapSources?: MapsGroundingSource[];
}

