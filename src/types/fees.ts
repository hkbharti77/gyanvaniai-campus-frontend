import type {CampusId} from '../types';

export type FeeBillingCycle = 'One-time' | 'Semester' | 'Annual' | 'Monthly';

export interface FeeCategoryItem {
  id: string;
  code: string;
  name: string;
  description: string;
  billingCycle: FeeBillingCycle;
  refundable: boolean;
  mandatory: boolean;
  isCustom: boolean;
  active: boolean;
}

export interface FeeComponentItem {
  id: string;
  categoryId: string;
  categoryName: string;
  amountPaise: number;
  dueDate: string;
  refundable: boolean;
}

export type LateFeeMode = 'fixed' | 'per_day' | 'percent';

export interface LateFeeRule {
  enabled: boolean;
  graceDays: number;
  mode: LateFeeMode;
  /** Integer paise for fixed/per_day, or basis points (100 = 1%) for percent. */
  value: number;
  capPaise: number;
}

export interface FeeStructureItem {
  id: string;
  name: string;
  code: string;
  version: number;
  campusId: Exclude<CampusId, 'all'>;
  program: string;
  academicSession: string;
  semester: string;
  batch: string;
  components: FeeComponentItem[];
  installmentCount: number;
  lateFeeRule: LateFeeRule;
  refundable: boolean;
  effectiveDate: string;
  status: 'Active' | 'Archived';
  totalPaise: number;
  updatedAt: string;
}

export interface InstallmentItem {
  number: number;
  label: string;
  dueDate: string;
  amountPaise: number;
  paidPaise: number;
  status: 'Paid' | 'Partial' | 'Due' | 'Overdue';
}

/**
 * Immutable historical snapshot of a student's fee assignment.
 * Editing a FeeStructure never alters previously created assignments.
 */
export interface FeeAssignmentSnapshot {
  id: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  rollNo: string;
  mobile: string;
  program: string;
  campusId: Exclude<CampusId, 'all'>;
  batch: string;
  semester: string;
  academicSession: string;
  structureId: string;
  structureName: string;
  structureVersion: number;
  assignedDate: string;
  components: FeeComponentItem[];
  installmentCount: number;
  lateFeeRule: LateFeeRule;
  grossAmountPaise: number;
  concessionPaise: number;
  scholarshipPaise: number;
  demandGenerated: boolean;
  demandNumber?: string;
  demandDate?: string;
}

export interface ConcessionScholarshipItem {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  kind: 'Concession' | 'Scholarship';
  title: string;
  mode: 'fixed' | 'percent';
  /** Integer paise when fixed, or integer percent (e.g., 10 = 10%, 25 = 25%) when percent. */
  value: number;
  amountPaise: number;
  reason: string;
  approvedBy?: string;
  approvedAt?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
}

export type PaymentMethodType =
  | 'Cash'
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'Net Banking'
  | 'Bank Transfer'
  | 'Cheque'
  | 'Demand Draft';

export type PaymentTxStatus = 'Successful' | 'Pending' | 'Failed' | 'Reversed' | 'Refunded';

export type LedgerEntryKind = 'Payment' | 'Reversal' | 'Refund';

export interface ComponentAllocation {
  categoryName: string;
  amountPaise: number;
}

export interface LedgerTransaction {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  rollNo: string;
  program: string;
  campusId: Exclude<CampusId, 'all'>;
  assignmentId: string;
  componentAllocations: ComponentAllocation[];
  /** Always positive integer paise; direction determined by `kind`. */
  amountPaise: number;
  method: PaymentMethodType;
  transactionRef: string;
  paymentDate: string;
  collectedBy: string;
  remarks: string;
  status: PaymentTxStatus;
  kind: LedgerEntryKind;
  parentTransactionId?: string;
  idempotencyKey: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RefundWorkflowItem {
  id: string;
  transactionId: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  campusId: Exclude<CampusId, 'all'>;
  amountPaise: number;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  refundTransactionId?: string;
}

export interface FeeActivityLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  entityType: 'Category' | 'Structure' | 'Assignment' | 'Payment' | 'Reversal' | 'Refund' | 'Concession' | 'Demand';
  entityId: string;
  details: string;
  amountPaise?: number;
}

export interface StudentLedgerSummary {
  grossPaise: number;
  concessionPaise: number;
  scholarshipPaise: number;
  lateFeePaise: number;
  netPayablePaise: number;
  paidPaise: number;
  refundedPaise: number;
  reversedPaise: number;
  effectivePaidPaise: number;
  pendingPaise: number;
  failedPaise: number;
  outstandingPaise: number;
  overduePaise: number;
  installments: InstallmentItem[];
}
