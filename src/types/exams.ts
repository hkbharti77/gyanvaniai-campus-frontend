import type {CampusId} from '../types';

export interface ExamTypeItem {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultWeightPercent: number;
  defaultMaxMarks: number;
  defaultPassingMarks: number;
  isCustom: boolean;
  active: boolean;
}

export interface ExamScheduleItem {
  id: string;
  examName: string;
  examTypeCode: string;
  academicSession: string;
  campusId: Exclude<CampusId, 'all'>;
  program: string;
  semester: string;
  section: string;
  subjectCode: string;
  subjectTitle: string;
  facultyName: string;
  credits: number;
  examDate: string;
  startTime: string;
  endTime: string;
  room: string;
  invigilator: string;
  maxMarks: number;
  passingMarks: number;
  internalMax: number;
  externalMax: number;
  practicalMax: number;
}

export type MarkEntryFlag = 'Normal' | 'Absent' | 'Withheld';

export interface StudentMarkEntry {
  id: string;
  scheduleId: string;
  studentId: string;
  rollNo: string;
  studentName: string;
  /** null means missing/unentered — MUST NOT be treated as 0 automatically. */
  internalMarks: number | null;
  externalMarks: number | null;
  practicalMarks: number | null;
  flag: MarkEntryFlag;
  remarks: string;
  correctionRequested?: boolean;
  correctionNote?: string;
  updatedAt: string;
}

export type MarksSheetState = 'Draft' | 'Submitted' | 'Locked';

export interface GradeBand {
  id: string;
  minPercent: number;
  maxPercent: number;
  grade: string;
  gradePoint: number;
  passing: boolean;
  label: string;
}

export interface GradingConfig {
  id: string;
  name: string;
  isExample: boolean;
  note: string;
  overallPassPercent: number;
  componentPassingRequired: boolean;
  minInternalPassPercent: number;
  minExternalPassPercent: number;
  minPracticalPassPercent: number;
  bands: GradeBand[];
}

export type ResultWorkflowStage =
  | 'Draft'
  | 'Submitted'
  | 'Verified'
  | 'Approved'
  | 'Published';

export interface SubjectResultRow {
  scheduleId: string;
  subjectCode: string;
  subjectTitle: string;
  facultyName: string;
  credits: number;
  internalMarks: number | null;
  externalMarks: number | null;
  practicalMarks: number | null;
  internalMax: number;
  externalMax: number;
  practicalMax: number;
  totalObtained: number | null;
  maxTotal: number;
  percentage: number | null;
  grade: string;
  gradePoint: number;
  passed: boolean;
  status: 'Pass' | 'Fail' | 'Absent' | 'Withheld' | 'Missing';
  reason?: string;
}

export interface ResultAuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  fromStage: ResultWorkflowStage | 'Init';
  toStage: ResultWorkflowStage;
  note: string;
}

export interface ProcessedStudentResult {
  id: string;
  studentId: string;
  rollNo: string;
  admissionNo: string;
  studentName: string;
  program: string;
  campusId: Exclude<CampusId, 'all'>;
  semester: string;
  section: string;
  academicSession: string;
  examName: string;
  subjects: SubjectResultRow[];
  totalMaxMarks: number;
  totalObtainedMarks: number;
  percentage: number;
  totalCredits: number;
  earnedCredits: number;
  sgpa: number;
  cgpa: number;
  overallStatus: 'Pass' | 'Fail' | 'Withheld' | 'Incomplete';
  backlogs: string[];
  workflowStage: ResultWorkflowStage;
  publishedAt?: string;
  publishedBy?: string;
  auditTrail: ResultAuditEvent[];
}
