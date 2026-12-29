export type OrgStatus = 'Active' | 'Archived';

export interface OrgInstitution {
  id: string;
  name: string;
  code: string;
  type: 'University' | 'Autonomous Institute' | 'Affiliated College' | 'Business School' | 'Polytechnic';
  affiliatedUniversity: string;
  establishmentYear: number;
  registrationNumber: string;
  logoDataUrl?: string;
  website: string;
  email: string;
  phone: string;
  address: string;
  country: string;
  state: string;
  district: string;
  city: string;
  pinCode: string;
  principalName: string;
  status: OrgStatus;
}

export interface OrgCampus {
  id: string;
  name: string;
  code: string;
  institutionId: string;
  director: string;
  email: string;
  phone: string;
  address: string;
  latitude: number;
  longitude: number;
  capacity: number;
  status: OrgStatus;
}

export interface OrgDepartment {
  id: string;
  name: string;
  code: string;
  campusId: string;
  hod: string;
  description: string;
  status: OrgStatus;
}

export interface OrgProgram {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  level: 'UG' | 'PG' | 'Diploma' | 'PhD';
  duration: string;
  semesters: number;
  sanctionedSeats: number;
  eligibility: string;
  courseType: 'Full-Time' | 'Part-Time' | 'Hybrid';
  academicPattern: 'Semester' | 'Trimester' | 'Annual';
  tuition: number;
  status: OrgStatus;
}

export interface OrgSubject {
  id: string;
  name: string;
  code: string;
  programId: string;
  semesterNumber: number;
  subjectType: 'Core' | 'Elective' | 'Lab' | 'Project';
  theoryCredits: number;
  practicalCredits: number;
  totalCredits: number;
  assignedFaculty: string;
  maxMarks: number;
  passingMarks: number;
}

export interface CurriculumEntry {
  id: string;
  programId: string;
  semesterNumber: number;
  subjectIds: string[];
  updatedAt: string;
}

export type SessionStatus = 'Draft' | 'Active' | 'Closed';

export interface OrgSession {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  admissionStartDate: string;
  admissionEndDate: string;
  isCurrent: boolean;
  status: SessionStatus;
  scopeCampusId: 'all' | string;
}

export interface OrgBatch {
  id: string;
  name: string;
  code: string;
  programId: string;
  sessionId: string;
  startYear: number;
  endYear: number;
  status: 'Active' | 'Completed';
}

export interface OrgSemester {
  id: string;
  name: string;
  semesterNumber: number;
  programId: string;
  batchId: string;
  sessionId: string;
  startDate: string;
  endDate: string;
  status: 'Upcoming' | 'Active' | 'Completed';
}

export interface OrgSection {
  id: string;
  name: string;
  code: string;
  semesterId: string;
  programId: string;
  campusId: string;
  classTeacher: string;
  capacity: number;
  enrolledCount: number;
  status: 'Active' | 'Archived';
}

export interface OrgCalendarEvent {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  startTime?: string;
  category: 'Holiday' | 'Academic' | 'Exam';
  campusId: 'all' | string;
  sessionId: string;
  description?: string;
}

export interface DependencyCheckResult {
  allowed: boolean;
  reasons: string[];
  totalBlocking: number;
}
