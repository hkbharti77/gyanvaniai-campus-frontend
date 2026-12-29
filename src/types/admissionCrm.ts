export type AdmissionSource =
  | 'Website'
  | 'WhatsApp'
  | 'Instagram'
  | 'Facebook'
  | 'Google Ads'
  | 'Walk-in'
  | 'Referral'
  | 'Telephone'
  | 'Education Fair'
  | 'Other';

export type AdmissionStage =
  | 'New Enquiry'
  | 'Contacted'
  | 'Interested'
  | 'Counselling Scheduled'
  | 'Application Started'
  | 'Application Submitted'
  | 'Documents Verified'
  | 'Admission Confirmed'
  | 'Lost'
  | 'Disqualified';

export type AdmissionPriority = 'High' | 'Normal' | 'Low';

export interface LeadTimelineEntry {
  id: string;
  type: 'call' | 'whatsapp' | 'note' | 'stage' | 'followup' | 'system' | 'application';
  title: string;
  detail: string;
  author: string;
  timestamp: string;
}

export interface LeadFollowUp {
  id: string;
  date: string; // YYYY-MM-DD
  time: string;
  channel: 'Call' | 'WhatsApp' | 'Campus Visit' | 'Email';
  note: string;
  completed: boolean;
  completedAt?: string;
}

export interface LeadTask {
  id: string;
  title: string;
  dueDate: string;
  done: boolean;
}

export interface LeadDocument {
  id: string;
  name: string;
  type: 'Transcript' | 'ID Proof' | 'Scorecard' | 'Certificate';
  uploadedAt: string;
  status: 'Verified' | 'Pending Review';
}

export interface AdmissionLead {
  id: string;
  fullName: string;
  mobile: string;
  alternateMobile: string;
  email: string;
  dob: string;
  gender: 'Female' | 'Male' | 'Other' | 'Prefer not to say';
  state: string;
  district: string;
  city: string;
  campusId: string;
  program: string;
  previousQualification: string;
  percentage: number;
  session: string;
  source: AdmissionSource;
  counsellorId: string;
  priority: AdmissionPriority;
  stage: AdmissionStage;
  lostReason?: string;
  nextFollowUpDate: string; // YYYY-MM-DD
  notes: string;
  communicationConsent: boolean;
  archived: boolean;
  applicationNo?: string;
  applicationFeePaid?: boolean;
  convertedStudentId?: string;
  createdAt: string; // YYYY-MM-DD
  timeline: LeadTimelineEntry[];
  followUps: LeadFollowUp[];
  tasks: LeadTask[];
  documents: LeadDocument[];
}

export interface CounsellorProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  campusId: string;
  specialty: string;
  monthlyTarget: number;
  status: 'Active' | 'On Leave';
}

export const ADMISSION_SOURCES: AdmissionSource[] = [
  'Website',
  'WhatsApp',
  'Instagram',
  'Facebook',
  'Google Ads',
  'Walk-in',
  'Referral',
  'Telephone',
  'Education Fair',
  'Other',
];

export const ADMISSION_STAGES: AdmissionStage[] = [
  'New Enquiry',
  'Contacted',
  'Interested',
  'Counselling Scheduled',
  'Application Started',
  'Application Submitted',
  'Documents Verified',
  'Admission Confirmed',
  'Lost',
  'Disqualified',
];

export const LOST_DISQUALIFIED_REASONS: string[] = [
  'Chose another institution',
  'Fee / affordability concern',
  'Location / relocation issue',
  'Deferred to next academic year',
  'Unresponsive after multiple attempts',
  'Does not meet eligibility criteria',
  'Duplicate / spam enquiry',
  'Other',
];
