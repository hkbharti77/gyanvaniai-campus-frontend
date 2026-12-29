import type {CampusId, DayOfWeek, TimetableSession} from '../types';

export type SessionType = 'Lecture' | 'Practical' | 'Lab';

export type RoomType =
  | 'Lecture Hall'
  | 'Computer Lab'
  | 'Science Lab'
  | 'Seminar Hall'
  | 'Studio';

export interface TimetableBreak {
  id: string;
  label: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  kind: 'tea' | 'lunch';
}

export interface PeriodSlotDef {
  id: string;
  label: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  isBreak?: boolean;
  breakKind?: 'tea' | 'lunch';
}

export interface TimetableConfig {
  workingDays: DayOfWeek[];
  status: 'Draft' | 'Published';
  weekLabel: string;
  publishedAt?: string;
  publishedBy?: string;
  breaks: TimetableBreak[];
  periodSlots: PeriodSlotDef[];
}

export interface TimetablePeriod {
  id: string;
  academicSession: string;
  campusId: Exclude<CampusId, 'all'>;
  department: string;
  program: string;
  semester: string;
  section: string;
  subjectCode: string;
  subjectTitle: string;
  facultyName: string;
  roomCode: string;
  day: DayOfWeek;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  sessionType: SessionType;
  effectiveDate: string; // YYYY-MM-DD
  expectedStudents?: number;
  tone: TimetableSession['tone'];
}

export interface ManagedRoom {
  id: string;
  roomNumber: string;
  building: string;
  floor: string;
  roomType: RoomType;
  capacity: number;
  facilities: string[];
  status: 'Available' | 'Maintenance' | 'Reserved';
  campusId: Exclude<CampusId, 'all'>;
}

export interface TimetableSubstitution {
  id: string;
  date: string; // YYYY-MM-DD
  periodId?: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  subjectCode: string;
  subjectTitle: string;
  section: string;
  roomCode: string;
  originalFaculty: string;
  substituteFaculty: string;
  reason: string;
  status: 'Confirmed' | 'Pending';
}

export interface UnscheduledSubjectItem {
  code: string;
  title: string;
  department: string;
  program: string;
  semester: string;
  requiredWeeklyPeriods: number;
  defaultSessionType: SessionType;
  preferredFaculty: string;
}

export interface ConflictItem {
  code:
    | 'INVALID_TIME'
    | 'BREAK_OVERLAP'
    | 'FACULTY_OVERLAP'
    | 'ROOM_OVERLAP'
    | 'SECTION_OVERLAP'
    | 'ROOM_CAPACITY'
    | 'ROOM_MAINTENANCE'
    | 'FACULTY_UNAVAILABLE'
    | 'FACULTY_WORKLOAD';
  severity: 'hard' | 'warning';
  message: string;
}
