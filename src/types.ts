export type RouteId =
  | 'overview'
  | 'crm'
  | 'students'
  | 'student-profile'
  | 'admissions'
  | 'attendance'
  | 'timetable'
  | 'finance'
  | 'chatbot'
  | 'analytics'
  | 'design-system'
  | 'settings';

export type ThemeMode = 'light' | 'dark';

export type CampusId = 'all' | 'main' | 'north' | 'science';

export interface Campus {
  id: Exclude<CampusId, 'all'>;
  name: string;
  code: string;
  city: string;
  capacity: number;
}

export type StudentStatus = 'Active' | 'Probation' | 'On Leave' | 'Graduated' | 'Inactive';
export type FeeStatus = 'Paid' | 'Partial' | 'Overdue' | 'Pending';

export interface SemesterHistoryEntry {
  id: string;
  semester: string;
  session: string;
  section: string;
  gpa: number;
  attendanceRate: number;
  promotedAt: string;
  promotedBy: string;
  status: 'Completed' | 'Promoted';
}

export interface StudentActivityLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  module: string;
}

export interface StudentRecord {
  id: string;
  rollNo: string;
  admissionNo?: string;
  registrationNo?: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  campusId: Exclude<CampusId, 'all'>;
  program: string;
  department: string;
  semester: string;
  section: string;
  batch?: string;
  admissionSession?: string;
  academicSession?: string;
  admissionType?: 'Regular' | 'Lateral Entry' | 'Transfer';
  previousQualification?: string;
  status: StudentStatus;
  attendanceRate: number;
  gpa: number;
  feeTotal: number;
  feePaid: number;
  feeStatus: FeeStatus;
  enrolledDate: string;
  bloodGroup?: string;
  nationality?: string;
  category?: string;
  fatherName?: string;
  motherName?: string;
  guardianName: string;
  guardianOccupation?: string;
  guardianPhone: string;
  guardianEmail?: string;
  guardianRelation: string;
  guardianPortalAccess?: boolean;
  address: string;
  currentAddress?: string;
  sameAsPermanent?: boolean;
  country?: string;
  state?: string;
  district?: string;
  city?: string;
  pinCode?: string;
  dob: string;
  gender: string;
  activities: string[];
  documents: StudentDocument[];
  notes: StudentNote[];
  courses: StudentCourse[];
  semesterHistory?: SemesterHistoryEntry[];
  activityLogs?: StudentActivityLog[];
}

export interface StudentDocument {
  id: string;
  name: string;
  type: 'Transcript' | 'ID Proof' | 'Medical' | 'Fee Receipt' | 'Certificate';
  size: string;
  uploadedAt: string;
  status: 'Verified' | 'Pending Review';
  previewDataUrl?: string;
}

export interface StudentNote {
  id: string;
  author: string;
  date: string;
  category: 'Academic' | 'Counseling' | 'Finance' | 'General';
  content: string;
}

export interface StudentCourse {
  code: string;
  title: string;
  credits: number;
  instructor: string;
  midterm: number;
  finalScore: number;
  grade: string;
  attendance: number;
}

export type LeadStage =
  | 'Inquiry'
  | 'Contacted'
  | 'Campus Visit'
  | 'Applied'
  | 'Enrolled'
  | 'Lost';

export interface CrmLead {
  id: string;
  name: string;
  email: string;
  phone: string;
  campusId: Exclude<CampusId, 'all'>;
  programInterest: string;
  source: 'Website' | 'Referral' | 'Open House' | 'Education Fair' | 'Direct Walk-in';
  stage: LeadStage;
  counselor: string;
  expectedValue: number;
  createdAt: string;
  followUpDate: string;
  notes: string;
  priority: 'High' | 'Normal' | 'Low';
}

export type AttendanceCode = 'P' | 'A' | 'L' | 'E';

export interface AttendanceMap {
  // key: `${dateISO}::${studentId}`
  [key: string]: AttendanceCode;
}

export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export interface TimetableSession {
  id: string;
  day: DayOfWeek;
  startHour: number; // 8 to 17 (24h integer)
  durationHours: number; // 1 or 2
  courseCode: string;
  courseTitle: string;
  instructor: string;
  room: string;
  campusId: Exclude<CampusId, 'all'>;
  department: string;
  section: string;
  tone: 'blue' | 'indigo' | 'teal' | 'amber' | 'slate';
}

export type PaymentMethod = 'Bank Transfer' | 'Card' | 'UPI' | 'Scholarship' | 'Cash';

export interface TransactionRecord {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  campusId: Exclude<CampusId, 'all'>;
  category: 'Tuition' | 'Hostel' | 'Lab Fee' | 'Library' | 'Exam Fee';
  amount: number;
  date: string;
  method: PaymentMethod;
  status: 'Settled' | 'Pending' | 'Failed' | 'Refunded';
  reference: string;
  session: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  error?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  time: string;
  category: 'Admissions' | 'Finance' | 'Attendance' | 'System';
  read: boolean;
  targetRoute: RouteId;
}

export interface SavedTableView {
  id: string;
  name: string;
  search?: string;
  filters: Record<string, string>;
  sortKey?: string;
  sortDir?: 'asc' | 'desc';
  visibleColumns?: string[];
}

export interface AdmissionDraft {
  step: number;
  updatedAt: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dob: string;
  gender: string;
  address: string;
  photoPreview?: string;
  campusId: Exclude<CampusId, 'all'>;
  department: string;
  program: string;
  section: string;
  previousSchool: string;
  priorScore: string;
  activities: string[];
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  guardianEmail: string;
  documents: {name: string; size: string; type: StudentDocument['type']; previewDataUrl?: string}[];
}
