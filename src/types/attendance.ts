import type {AttendanceCode, CampusId} from '../types';

export type AttendanceSessionStatus = 'Draft' | 'Submitted' | 'Locked';

export type ExcusedRule = 'present' | 'exclude' | 'absent';

export interface AttendancePolicy {
  thresholdPercent: number;
  lateWeight: number; // 1 = full credit, 0.5 = half credit, 0 = absent credit
  excusedRule: ExcusedRule;
  allowFutureDemo: boolean;
}

export const DEFAULT_ATTENDANCE_POLICY: AttendancePolicy = {
  thresholdPercent: 75,
  lateWeight: 0.5,
  excusedRule: 'present',
  allowFutureDemo: false,
};

export interface AttendanceSessionEntry {
  studentId: string;
  status: AttendanceCode;
  remarks: string;
}

export interface AttendanceSessionRecord {
  id: string;
  key: string; // uniqueness: campus|department|program|semester|section|subjectCode|date|period
  campusId: Exclude<CampusId, 'all'>;
  department: string;
  program: string;
  session: string;
  semester: string;
  section: string;
  subjectCode: string;
  subjectTitle: string;
  facultyName: string;
  date: string; // YYYY-MM-DD
  period: string; // e.g. 'P1 (09:00)'
  status: AttendanceSessionStatus;
  entries: Record<string, AttendanceSessionEntry>;
  submittedAt?: string;
  submittedBy?: string;
  editedAt?: string;
  editedBy?: string;
  lockedAt?: string;
  lockedBy?: string;
  updatedAt: string;
}

export interface AttendanceCorrectionAudit {
  id: string;
  timestamp: string;
  actor: string;
  action: 'Requested' | 'Approved' | 'Rejected' | 'Session Updated';
  note?: string;
}

export interface AttendanceCorrectionRequest {
  id: string;
  sessionId?: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  subjectCode: string;
  subjectTitle: string;
  date: string;
  period: string;
  fromCode: AttendanceCode;
  toCode: AttendanceCode;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  auditTrail: AttendanceCorrectionAudit[];
}

export interface SubjectAttendanceStat {
  subjectCode: string;
  subjectTitle: string;
  conducted: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  effectivePresent: number;
  percentage: number;
  isShort: boolean;
  additionalNeeded: number;
}

export interface StudentAttendanceMetrics {
  studentId: string;
  conducted: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  effectivePresent: number;
  percentage: number;
  isShort: boolean;
  additionalNeeded: number;
  bySubject: SubjectAttendanceStat[];
}

export interface AttendanceLiveCounts {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  unmarked: number;
  liveRate: number;
}
