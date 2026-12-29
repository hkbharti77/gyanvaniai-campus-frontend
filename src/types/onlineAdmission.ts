import type {CampusId} from '../types';

export type ApplicationStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Documents Pending'
  | 'Documents Verified'
  | 'Shortlisted'
  | 'Waitlisted'
  | 'Approved'
  | 'Rejected'
  | 'Enrolled';

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Draft',
  'Submitted',
  'Under Review',
  'Documents Pending',
  'Documents Verified',
  'Shortlisted',
  'Waitlisted',
  'Approved',
  'Rejected',
  'Enrolled',
];

export type AdmissionDocType =
  | 'Passport Photograph'
  | 'Signature'
  | 'Class 10 Marksheet'
  | 'Class 12 Marksheet'
  | 'Graduation Marksheet'
  | 'Transfer Certificate'
  | 'Migration Certificate'
  | 'Category Certificate'
  | 'Other Documents';

export const ALL_ADMISSION_DOC_TYPES: AdmissionDocType[] = [
  'Passport Photograph',
  'Signature',
  'Class 10 Marksheet',
  'Class 12 Marksheet',
  'Graduation Marksheet',
  'Transfer Certificate',
  'Migration Certificate',
  'Category Certificate',
  'Other Documents',
];

export type DocRequirementMode = 'required' | 'optional' | 'hidden';
export type AdmissionDocStatus =
  | 'Pending'
  | 'Verified'
  | 'Rejected'
  | 'Resubmission Requested';

export interface ApplicationDocumentItem {
  id: string;
  docType: AdmissionDocType;
  fileName: string;
  fileSize: string;
  mimeType: string;
  previewDataUrl?: string;
  uploadedAt: string;
  status: AdmissionDocStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface ApplicationTimelineEvent {
  id: string;
  title: string;
  detail: string;
  actor: string;
  timestamp: string;
  tone?: 'info' | 'success' | 'warning' | 'danger';
}

export interface ApplicationFeePayment {
  paid: boolean;
  amount: number;
  method: 'Demo Card' | 'Demo UPI' | 'Demo NetBanking';
  transactionRef: string;
  paidAt: string;
  gatewayLabel: 'Demo Payment Service';
}

export interface ApplicationAddress {
  line1: string;
  line2: string;
  country: string;
  state: string;
  district: string;
  city: string;
  pinCode: string;
}

export interface ApplicationQualification {
  boardOrUniversity: string;
  schoolOrCollege: string;
  passingYear: string;
  percentage: string;
  rollNo: string;
}

export interface OnlineApplication {
  id: string;
  referenceNo: string;
  formSlug: string;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  linkedLeadId?: string;
  currentStep: number;

  // Step 1: Program Selection
  campusId: Exclude<CampusId, 'all'>;
  departmentId: string;
  programId: string;
  programName: string;
  programLevel: 'UG' | 'PG' | 'Diploma' | 'PhD';
  session: string;
  quotaCategory: 'General' | 'OBC' | 'SC' | 'ST' | 'EWS' | 'Management';
  entryMode: 'Regular' | 'Lateral Entry';
  hasEntranceScore: boolean;
  entranceExamName: string;
  entranceScore: string;

  // Step 2: Personal Information
  fullName: string;
  dob: string;
  gender: 'Female' | 'Male' | 'Other' | 'Prefer not to say';
  email: string;
  mobile: string;
  alternateMobile: string;
  bloodGroup: string;
  nationality: string;
  isPwD: boolean;
  disabilityDetails: string;

  // Step 3: Parent & Guardian Information
  fatherName: string;
  fatherOccupation: string;
  fatherMobile: string;
  motherName: string;
  motherOccupation: string;
  motherMobile: string;
  annualIncome: string;
  hasLocalGuardian: boolean;
  guardianName: string;
  guardianRelation: string;
  guardianMobile: string;

  // Step 4: Address Information
  permanentAddress: ApplicationAddress;
  sameAsPermanent: boolean;
  correspondenceAddress: ApplicationAddress;

  // Step 5: Academic Qualifications
  class10: ApplicationQualification;
  class12: ApplicationQualification;
  hasGraduation: boolean;
  graduation: ApplicationQualification;

  // Step 6: Documents
  documents: ApplicationDocumentItem[];

  // Step 7: Fee Payment (Demo)
  applicationFeeAmount: number;
  feePayment?: ApplicationFeePayment;

  // Step 8: Declaration
  declarationAccepted: boolean;

  // Admin / Seat / Approval metadata
  seatAllocated: boolean;
  seatAllocatedAt?: string;
  waitlistRank?: number;
  rejectionReason?: string;
  reviewNotes: string;
  admissionNumber?: string;
  enrolledStudentId?: string;
  assignedBatchId?: string;
  assignedBatchName?: string;
  assignedSectionId?: string;
  assignedSectionName?: string;
  assignedFeeStructure?: string;
  assignedTuitionAmount?: number;
  enrolledAt?: string;
  enrolledBy?: string;

  timeline: ApplicationTimelineEvent[];
}

export interface ApplicationFormConfig {
  id: string;
  slug: string;
  title: string;
  programId: string;
  programName: string;
  programLevel: 'UG' | 'PG' | 'Diploma' | 'PhD';
  campusId: Exclude<CampusId, 'all'>;
  departmentId: string;
  session: string;
  applicationFee: number;
  status: 'Live' | 'Draft' | 'Closed';
  openDate: string;
  closeDate: string;
  instructions: string;
  documentRequirements: Record<AdmissionDocType, DocRequirementMode>;
}

export interface ProgramSeatMetrics {
  programId: string;
  programName: string;
  programCode: string;
  campusId: Exclude<CampusId, 'all'>;
  departmentName: string;
  totalSeats: number;
  allocatedSeats: number;
  confirmedSeats: number;
  availableSeats: number;
  waitingListCount: number;
  tuition: number;
}
