import type {UserRole} from '../config/routes';

export interface InstitutionRecord {
  id: string;
  name: string;
  code: string;
  accreditation: string;
  email: string;
  phone: string;
  campuses: number;
  status: 'Active' | 'Archived';
}

export interface DepartmentRecord {
  id: string;
  code: string;
  name: string;
  head: string;
  campus: string;
  facultyCount: number;
  studentCount: number;
}

export interface ProgramRecord {
  id: string;
  code: string;
  name: string;
  department: string;
  level: 'UG' | 'PG' | 'Diploma';
  duration: string;
  intake: number;
  tuition: number;
}

export interface SubjectRecord {
  id: string;
  code: string;
  title: string;
  department: string;
  credits: number;
  type: 'Core' | 'Elective' | 'Lab';
  semester: string;
}

export interface AcademicItem {
  id: string;
  name: string;
  code: string;
  parent: string;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Upcoming' | 'Completed';
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  category: 'Academic' | 'Exam' | 'Holiday' | 'Admissions';
  campus: string;
}

export interface FacultyAllocationRecord {
  id: string;
  facultyId: string;
  session: string;
  program: string;
  semester: string;
  section: string;
  subjectCode: string;
  subjectName: string;
  theoryHours: number;
  practicalHours: number;
  weeklyPeriods: number;
}

export interface FacultyRecord {
  id: string;
  empId: string;
  name: string;
  avatarUrl?: string;
  email: string;
  phone: string;
  dob?: string;
  gender?: string;
  department: string;
  designation: string;
  campusId: 'main' | 'north' | 'science';
  employmentType?: 'Full-Time' | 'Part-Time' | 'Visiting' | 'Adjunct';
  qualification?: string;
  specialization?: string;
  experienceYears?: number;
  reportingManager?: string;
  address?: string;
  weeklyHours: number;
  maxHours: number;
  subjects: string[];
  classTeacherOf?: string;
  documents?: Array<{id: string; name: string; size: string; uploadedAt: string}>;
  activityHistory?: Array<{id: string; timestamp: string; actor: string; action: string}>;
  status: 'Active' | 'On Leave' | 'Inactive';
  joinedDate: string;
}

export interface AttendanceCorrection {
  id: string;
  studentName: string;
  rollNo: string;
  date: string;
  fromCode: 'A' | 'L';
  toCode: 'P' | 'E';
  reason: string;
  requestedBy: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export interface RoomRecord {
  id: string;
  code: string;
  building: string;
  campus: string;
  type: 'Lecture Hall' | 'Computer Lab' | 'Science Lab' | 'Studio';
  capacity: number;
  utilization: number;
  status: 'Available' | 'Maintenance';
}

export interface SubstitutionRecord {
  id: string;
  date: string;
  slot: string;
  courseCode: string;
  originalFaculty: string;
  substituteFaculty: string;
  room: string;
  status: 'Confirmed' | 'Pending';
}

export interface FeeStructureRecord {
  id: string;
  program: string;
  session: string;
  tuition: number;
  labFee: number;
  libraryFee: number;
  examFee: number;
  status: 'Active' | 'Draft';
}

export interface ConcessionRecord {
  id: string;
  studentName: string;
  rollNo: string;
  type: 'Merit Scholarship' | 'Sibling Discount' | 'Need-Based Aid' | 'Sports Grant';
  percent: number;
  amount: number;
  status: 'Approved' | 'Pending Review';
}

export interface RefundRecord {
  id: string;
  receiptNo: string;
  studentName: string;
  amount: number;
  reason: string;
  requestedAt: string;
  status: 'Processed' | 'Pending' | 'Rejected';
}

export interface ExamScheduleRecord {
  id: string;
  examType: string;
  courseCode: string;
  courseTitle: string;
  date: string;
  time: string;
  room: string;
  department: string;
  status: 'Scheduled' | 'Completed';
}

export interface GradeScaleRecord {
  id: string;
  grade: string;
  minScore: number;
  maxScore: number;
  points: number;
  remark: string;
}

export interface WhatsAppConversation {
  id: string;
  contactName: string;
  phone: string;
  roleTag: string;
  unread: number;
  lastTime: string;
  messages: Array<{id: string; from: 'contact' | 'campus'; text: string; time: string}>;
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  category: 'Admissions' | 'Finance' | 'Attendance' | 'Exams';
  language: string;
  status: 'Approved' | 'Pending';
  body: string;
}

export interface AiKnowledgeDoc {
  id: string;
  title: string;
  category: 'Policy' | 'Handbook' | 'Admissions' | 'Fees' | 'Curriculum';
  tokens: string;
  updatedAt: string;
  status: 'Indexed' | 'Processing';
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  campus: string;
  lastActive: string;
  status: 'Active' | 'Invited' | 'Suspended';
}

export interface ActivityLogRecord {
  id: string;
  actor: string;
  role: string;
  action: string;
  module: string;
  timestamp: string;
  ip: string;
}

export const INITIAL_INSTITUTIONS: InstitutionRecord[] = [
  {id: 'inst-1', name: 'GyanVaniAI Institute of Technology', code: 'GVIT-IND', accreditation: 'NAAC A++', email: 'registrar@gyanvani.edu', phone: '+91 80 4110 2200', campuses: 3, status: 'Active'},
  {id: 'inst-2', name: 'GyanVaniAI School of Business', code: 'GVSB-PUN', accreditation: 'AACSB Candidate', email: 'dean.business@gyanvani.edu', phone: '+91 20 6720 1100', campuses: 1, status: 'Active'},
];

export const INITIAL_DEPARTMENTS: DepartmentRecord[] = [
  {id: 'dept-1', code: 'CSE', name: 'Computer Science', head: 'Dr. Kavita Rao', campus: 'Main Campus', facultyCount: 24, studentCount: 420},
  {id: 'dept-2', code: 'ENG', name: 'Engineering', head: 'Prof. Sanjay Nair', campus: 'Main Campus', facultyCount: 19, studentCount: 310},
  {id: 'dept-3', code: 'BUS', name: 'Business', head: 'Prof. Siddharth Jain', campus: 'North Wing', facultyCount: 16, studentCount: 284},
  {id: 'dept-4', code: 'SCI', name: 'Sciences', head: 'Dr. Ritu Verma', campus: 'Science Annex', facultyCount: 14, studentCount: 195},
  {id: 'dept-5', code: 'DSG', name: 'Design', head: 'Prof. Tara Menon', campus: 'Main Campus', facultyCount: 9, studentCount: 115},
];

export const INITIAL_PROGRAMS: ProgramRecord[] = [
  {id: 'prog-1', code: 'BTECH-CS', name: 'B.Tech Computer Science', department: 'Computer Science', level: 'UG', duration: '4 years', intake: 180, tuition: 6400},
  {id: 'prog-2', code: 'MSC-DS', name: 'M.Sc Data Science', department: 'Computer Science', level: 'PG', duration: '2 years', intake: 60, tuition: 7800},
  {id: 'prog-3', code: 'BBA-FA', name: 'BBA Finance & Analytics', department: 'Business', level: 'UG', duration: '3 years', intake: 120, tuition: 5200},
  {id: 'prog-4', code: 'MBA-GM', name: 'MBA General Management', department: 'Business', level: 'PG', duration: '2 years', intake: 90, tuition: 9200},
  {id: 'prog-5', code: 'BSC-BT', name: 'B.Sc Biotechnology', department: 'Sciences', level: 'UG', duration: '3 years', intake: 75, tuition: 6100},
  {id: 'prog-6', code: 'BDES-PD', name: 'B.Des Product Design', department: 'Design', level: 'UG', duration: '4 years', intake: 50, tuition: 5900},
];

export const INITIAL_SUBJECTS: SubjectRecord[] = [
  {id: 'sub-1', code: 'CS-301', title: 'Operating Systems', department: 'Computer Science', credits: 4, type: 'Core', semester: 'Sem 5'},
  {id: 'sub-2', code: 'CS-304', title: 'Database Internals', department: 'Computer Science', credits: 4, type: 'Core', semester: 'Sem 5'},
  {id: 'sub-3', code: 'DS-501', title: 'Statistical Modeling', department: 'Computer Science', credits: 4, type: 'Core', semester: 'Sem 3'},
  {id: 'sub-4', code: 'EC-201', title: 'Digital Circuits Lab', department: 'Engineering', credits: 2, type: 'Lab', semester: 'Sem 3'},
  {id: 'sub-5', code: 'FN-204', title: 'Corporate Finance', department: 'Business', credits: 4, type: 'Core', semester: 'Sem 4'},
  {id: 'sub-6', code: 'BT-301', title: 'Molecular Genetics', department: 'Sciences', credits: 4, type: 'Core', semester: 'Sem 6'},
  {id: 'sub-7', code: 'DSG-202', title: 'Human Factors Studio', department: 'Design', credits: 3, type: 'Elective', semester: 'Sem 4'},
];

export const ACADEMIC_SESSIONS_DATA: AcademicItem[] = [
  {id: 'ses-1', name: 'Academic Year 2026–27', code: 'AY-2627', parent: 'All Campuses', startDate: '2026-07-15', endDate: '2027-06-15', status: 'Active'},
  {id: 'ses-2', name: 'Academic Year 2027–28', code: 'AY-2728', parent: 'All Campuses', startDate: '2027-07-15', endDate: '2028-06-15', status: 'Upcoming'},
  {id: 'ses-3', name: 'Academic Year 2025–26', code: 'AY-2526', parent: 'All Campuses', startDate: '2025-07-15', endDate: '2026-06-15', status: 'Completed'},
];

export const ACADEMIC_BATCHES: AcademicItem[] = [
  {id: 'bat-1', name: 'CS Cohort 2024–28', code: 'CSE-24', parent: 'B.Tech Computer Science', startDate: '2024-08-01', endDate: '2028-05-30', status: 'Active'},
  {id: 'bat-2', name: 'Data Science 2025–27', code: 'DS-25', parent: 'M.Sc Data Science', startDate: '2025-08-04', endDate: '2027-05-30', status: 'Active'},
  {id: 'bat-3', name: 'BBA Finance 2024–27', code: 'BBA-24', parent: 'BBA Finance & Analytics', startDate: '2024-08-19', endDate: '2027-05-20', status: 'Active'},
  {id: 'bat-4', name: 'MBA Cohort 2026–28', code: 'MBA-26', parent: 'MBA General Management', startDate: '2026-09-01', endDate: '2028-05-30', status: 'Active'},
];

export const ACADEMIC_SEMESTERS: AcademicItem[] = [
  {id: 'sem-1', name: 'Autumn Semester 2026', code: 'SEM-ODD-26', parent: 'AY-2627', startDate: '2026-07-15', endDate: '2026-12-20', status: 'Completed'},
  {id: 'sem-2', name: 'Spring Semester 2027', code: 'SEM-EVEN-27', parent: 'AY-2627', startDate: '2027-01-06', endDate: '2027-05-30', status: 'Upcoming'},
];

export const ACADEMIC_SECTIONS: AcademicItem[] = [
  {id: 'sec-1', name: 'Section A', code: 'MC-CS-A', parent: 'Main Campus · CS', startDate: '2026-07-15', endDate: '2027-05-30', status: 'Active'},
  {id: 'sec-2', name: 'Section B', code: 'MC-ENG-B', parent: 'Main Campus · ENG', startDate: '2026-07-15', endDate: '2027-05-30', status: 'Active'},
  {id: 'sec-3', name: 'Section N-A', code: 'NW-BUS-NA', parent: 'North Wing · BUS', startDate: '2026-07-15', endDate: '2027-05-30', status: 'Active'},
  {id: 'sec-4', name: 'Section S-A', code: 'SA-SCI-SA', parent: 'Science Annex · SCI', startDate: '2026-07-15', endDate: '2027-05-30', status: 'Active'},
];

export const CALENDAR_EVENTS: CalendarEvent[] = [
  {id: 'ev-1', title: 'Spring Semester Registration Opens', date: '2027-01-02', category: 'Academic', campus: 'All Campuses'},
  {id: 'ev-2', title: 'Spring Classes Commence', date: '2027-01-06', category: 'Academic', campus: 'All Campuses'},
  {id: 'ev-3', title: 'Republic Day Holiday', date: '2027-01-26', category: 'Holiday', campus: 'All Campuses'},
  {id: 'ev-4', title: 'Mid-Semester Examinations', date: '2027-02-22', endDate: '2027-03-02', category: 'Exam', campus: 'All Campuses'},
  {id: 'ev-5', title: 'Open House Campus Tour', date: '2027-03-14', category: 'Admissions', campus: 'Main Campus'},
  {id: 'ev-6', title: 'End-Semester Examinations', date: '2027-05-10', endDate: '2027-05-24', category: 'Exam', campus: 'All Campuses'},
];

export const INITIAL_FACULTY: FacultyRecord[] = [
  {id: 'fac-1', empId: 'EMP-101', name: 'Dr. Kavita Rao', email: 'kavita.rao@gyanvani.edu', phone: '+91 98450 30101', department: 'Computer Science', designation: 'Professor & HOD', campusId: 'main', weeklyHours: 16, maxHours: 18, subjects: ['CS-301 Operating Systems', 'DS-511 NLP Systems'], status: 'Active', joinedDate: '2018-06-15'},
  {id: 'fac-2', empId: 'EMP-102', name: 'Prof. Arjun Mehta', email: 'arjun.mehta@gyanvani.edu', phone: '+91 98450 30102', department: 'Computer Science', designation: 'Associate Professor', campusId: 'main', weeklyHours: 18, maxHours: 20, subjects: ['CS-304 Database Internals', 'DS-506 Distributed Computing'], status: 'Active', joinedDate: '2020-01-08'},
  {id: 'fac-3', empId: 'EMP-103', name: 'Dr. Priya Nair', email: 'priya.nair@gyanvani.edu', phone: '+91 98450 30103', department: 'Computer Science', designation: 'Associate Professor', campusId: 'main', weeklyHours: 14, maxHours: 18, subjects: ['DS-501 Statistical Modeling', 'CS-312 ML Foundations'], status: 'Active', joinedDate: '2019-07-22'},
  {id: 'fac-4', empId: 'EMP-104', name: 'Prof. Siddharth Jain', email: 'siddharth.jain@gyanvani.edu', phone: '+91 98201 40104', department: 'Business', designation: 'Professor & HOD', campusId: 'north', weeklyHours: 15, maxHours: 18, subjects: ['FN-204 Corporate Finance', 'MB-104 Operations Strategy'], status: 'Active', joinedDate: '2017-08-01'},
  {id: 'fac-5', empId: 'EMP-105', name: 'Dr. Ritu Verma', email: 'ritu.verma@gyanvani.edu', phone: '+91 98490 50105', department: 'Sciences', designation: 'Professor & HOD', campusId: 'science', weeklyHours: 16, maxHours: 18, subjects: ['BT-301 Molecular Genetics', 'CH-501 Organic Synthesis'], status: 'Active', joinedDate: '2016-05-12'},
  {id: 'fac-6', empId: 'EMP-106', name: 'Prof. Tara Menon', email: 'tara.menon@gyanvani.edu', phone: '+91 98111 60106', department: 'Design', designation: 'Assistant Professor', campusId: 'main', weeklyHours: 12, maxHours: 18, subjects: ['DSG-202 Human Factors', 'DSG-210 Prototyping'], status: 'On Leave', joinedDate: '2022-03-10'},
];

export const INITIAL_CORRECTIONS: AttendanceCorrection[] = [
  {id: 'cor-1', studentName: 'Rohan Malhotra', rollNo: 'GV-26-0142', date: '2026-12-22', fromCode: 'A', toCode: 'E', reason: 'Medical certificate submitted for outpatient visit.', requestedBy: 'Student Portal', status: 'Pending'},
  {id: 'cor-2', studentName: 'Kabir Verma', rollNo: 'GV-26-0174', date: '2026-12-23', fromCode: 'L', toCode: 'P', reason: 'Biometric scanner delayed entry during lab shift.', requestedBy: 'Prof. Sanjay Nair', status: 'Pending'},
  {id: 'cor-3', studentName: 'Nandini Reddy', rollNo: 'GV-26-0215', date: '2026-12-21', fromCode: 'A', toCode: 'E', reason: 'Represented campus at physics symposium.', requestedBy: 'Dr. Vikram Seth', status: 'Approved'},
];

export const INITIAL_ROOMS: RoomRecord[] = [
  {id: 'rm-1', code: 'B-204', building: 'Block B', campus: 'Main Campus', type: 'Lecture Hall', capacity: 80, utilization: 86, status: 'Available'},
  {id: 'rm-2', code: 'A-108', building: 'Block A', campus: 'Main Campus', type: 'Lecture Hall', capacity: 60, utilization: 74, status: 'Available'},
  {id: 'rm-3', code: 'Lab-3', building: 'Tech Center', campus: 'Main Campus', type: 'Computer Lab', capacity: 45, utilization: 92, status: 'Available'},
  {id: 'rm-4', code: 'Studio-1', building: 'Design Wing', campus: 'Main Campus', type: 'Studio', capacity: 35, utilization: 68, status: 'Available'},
  {id: 'rm-5', code: 'N-102', building: 'North Block', campus: 'North Wing', type: 'Lecture Hall', capacity: 70, utilization: 79, status: 'Available'},
  {id: 'rm-6', code: 'Bio-Lab-1', building: 'Annex Lab', campus: 'Science Annex', type: 'Science Lab', capacity: 40, utilization: 64, status: 'Maintenance'},
];

export const INITIAL_SUBSTITUTIONS: SubstitutionRecord[] = [
  {id: 'sub-r1', date: '2026-12-29', slot: '10:00–12:00', courseCode: 'DSG-202', originalFaculty: 'Prof. Tara Menon', substituteFaculty: 'Prof. Arjun Mehta', room: 'Studio-1', status: 'Confirmed'},
  {id: 'sub-r2', date: '2026-12-30', slot: '09:00–11:00', courseCode: 'CS-301', originalFaculty: 'Dr. Kavita Rao', substituteFaculty: 'Dr. Priya Nair', room: 'B-204', status: 'Pending'},
];

export const INITIAL_FEE_STRUCTURES: FeeStructureRecord[] = [
  {id: 'fs-1', program: 'B.Tech Computer Science', session: '2026–27', tuition: 5400, labFee: 550, libraryFee: 200, examFee: 250, status: 'Active'},
  {id: 'fs-2', program: 'M.Sc Data Science', session: '2026–27', tuition: 6600, labFee: 700, libraryFee: 250, examFee: 250, status: 'Active'},
  {id: 'fs-3', program: 'BBA Finance & Analytics', session: '2026–27', tuition: 4600, labFee: 200, libraryFee: 200, examFee: 200, status: 'Active'},
  {id: 'fs-4', program: 'MBA General Management', session: '2026–27', tuition: 8300, labFee: 300, libraryFee: 300, examFee: 300, status: 'Active'},
];

export const INITIAL_CONCESSIONS: ConcessionRecord[] = [
  {id: 'con-1', studentName: 'Ananya Deshmukh', rollNo: 'GV-26-0118', type: 'Merit Scholarship', percent: 20, amount: 1560, status: 'Approved'},
  {id: 'con-2', studentName: 'Priyanka Iyer', rollNo: 'GV-26-0279', type: 'Sibling Discount', percent: 10, amount: 540, status: 'Approved'},
  {id: 'con-3', studentName: 'Kabir Verma', rollNo: 'GV-26-0174', type: 'Need-Based Aid', percent: 15, amount: 960, status: 'Pending Review'},
];

export const INITIAL_REFUNDS: RefundRecord[] = [
  {id: 'ref-1', receiptNo: 'RCP-2026-3991', studentName: 'Devansh Patel', amount: 450, reason: 'Overpayment adjustment on lab deposit.', requestedAt: '2026-12-09', status: 'Processed'},
  {id: 'ref-2', receiptNo: 'RCP-2026-4088', studentName: 'Rohan Malhotra', amount: 250, reason: 'Cancelled hostel meal plan add-on.', requestedAt: '2026-12-20', status: 'Pending'},
];

export const INITIAL_EXAM_SCHEDULES: ExamScheduleRecord[] = [
  {id: 'ex-1', examType: 'Mid-Term', courseCode: 'CS-301', courseTitle: 'Operating Systems', date: '2027-02-22', time: '09:30–12:30', room: 'B-204', department: 'Computer Science', status: 'Scheduled'},
  {id: 'ex-2', examType: 'Mid-Term', courseCode: 'DS-501', courseTitle: 'Statistical Modeling', date: '2027-02-23', time: '09:30–12:30', room: 'A-108', department: 'Computer Science', status: 'Scheduled'},
  {id: 'ex-3', examType: 'Mid-Term', courseCode: 'FN-204', courseTitle: 'Corporate Finance', date: '2027-02-24', time: '14:00–17:00', room: 'N-102', department: 'Business', status: 'Scheduled'},
  {id: 'ex-4', examType: 'Practical Lab', courseCode: 'BT-301', courseTitle: 'Molecular Genetics', date: '2027-02-26', time: '10:00–13:00', room: 'Bio-Lab-1', department: 'Sciences', status: 'Scheduled'},
];

export const INITIAL_GRADE_SCALES: GradeScaleRecord[] = [
  {id: 'g-1', grade: 'A+', minScore: 95, maxScore: 100, points: 4.0, remark: 'Outstanding'},
  {id: 'g-2', grade: 'A', minScore: 88, maxScore: 94, points: 3.9, remark: 'Excellent'},
  {id: 'g-3', grade: 'A-', minScore: 82, maxScore: 87, points: 3.6, remark: 'Very Good'},
  {id: 'g-4', grade: 'B+', minScore: 76, maxScore: 81, points: 3.3, remark: 'Good'},
  {id: 'g-5', grade: 'B', minScore: 70, maxScore: 75, points: 3.0, remark: 'Satisfactory'},
  {id: 'g-6', grade: 'C+', minScore: 60, maxScore: 69, points: 2.3, remark: 'Pass'},
  {id: 'g-7', grade: 'F', minScore: 0, maxScore: 59, points: 0.0, remark: 'Fail'},
];

export const INITIAL_WHATSAPP_CONVOS: WhatsAppConversation[] = [
  {
    id: 'wa-1',
    contactName: 'Tanvi Agarwal',
    phone: '+91 98180 22041',
    roleTag: 'Lead · B.Tech CS',
    unread: 2,
    lastTime: '08:02 AM',
    messages: [
      {id: 'wm1', from: 'contact', text: 'Hello, can you share the scholarship cutoff for B.Tech CS 2026–27?', time: '07:58 AM'},
      {id: 'wm2', from: 'campus', text: 'Hi Tanvi! Merit scholarships start at 90% aggregate with 15%–25% tuition waiver.', time: '08:00 AM'},
      {id: 'wm3', from: 'contact', text: 'Great, I would like to book a campus tour this Saturday.', time: '08:02 AM'},
    ],
  },
  {
    id: 'wa-2',
    contactName: 'Deepak Malhotra',
    phone: '+91 99100 10029',
    roleTag: 'Parent · Rohan M.',
    unread: 1,
    lastTime: 'Yesterday',
    messages: [
      {id: 'wm4', from: 'campus', text: 'Reminder: Term tuition installment of $2,600 for Rohan Malhotra is overdue.', time: 'Yesterday 11:15 AM'},
      {id: 'wm5', from: 'contact', text: 'Thank you, we will complete the NEFT transfer by Friday.', time: 'Yesterday 02:30 PM'},
    ],
  },
  {
    id: 'wa-3',
    contactName: 'Zoya Khan',
    phone: '+91 98209 30118',
    roleTag: 'Applicant · M.Sc DS',
    unread: 0,
    lastTime: 'Dec 26',
    messages: [
      {id: 'wm6', from: 'campus', text: 'We received your M.Sc Data Science application. Please upload official UG transcripts.', time: 'Dec 26 04:10 PM'},
    ],
  },
];

export const INITIAL_WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {id: 'wt-1', name: 'fee_due_reminder', category: 'Finance', language: 'en_US', status: 'Approved', body: 'Hello {{1}}, a tuition balance of {{2}} is due on {{3}}. Pay securely via your portal.'},
  {id: 'wt-2', name: 'admission_tour_confirm', category: 'Admissions', language: 'en_US', status: 'Approved', body: 'Hi {{1}}, your GyanVaniAI Campus tour is confirmed for {{2}} at {{3}}.'},
  {id: 'wt-3', name: 'attendance_shortage_alert', category: 'Attendance', language: 'en_US', status: 'Approved', body: 'Notice: {{1}} attendance is currently {{2}}, below the required 75% threshold.'},
  {id: 'wt-4', name: 'exam_schedule_release', category: 'Exams', language: 'en_US', status: 'Pending', body: 'Exam timetable for {{1}} has been published. Check your student portal for room allocation.'},
];

export const INITIAL_AI_KB: AiKnowledgeDoc[] = [
  {id: 'kb-1', title: 'Admissions Eligibility & Scholarship Policy 2026–27', category: 'Admissions', tokens: '14.2k', updatedAt: '2026-12-18', status: 'Indexed'},
  {id: 'kb-2', title: 'Student Attendance & Academic Probation Handbook', category: 'Handbook', tokens: '9.8k', updatedAt: '2026-12-10', status: 'Indexed'},
  {id: 'kb-3', title: 'Tuition, Hostel & Refund Fee Schedule', category: 'Fees', tokens: '6.4k', updatedAt: '2026-12-05', status: 'Indexed'},
  {id: 'kb-4', title: 'Examination Grading Rubric & Re-evaluation Rules', category: 'Policy', tokens: '8.1k', updatedAt: '2026-11-29', status: 'Indexed'},
];

export const INITIAL_ADMIN_USERS: AdminUserRecord[] = [
  {id: 'u-1', name: 'Dr. Anjali Rao', email: 'dean@gyanvani.edu', role: 'Super Admin', campus: 'All Campuses', lastActive: 'Online now', status: 'Active'},
  {id: 'u-2', name: 'Vikram Deshpande', email: 'admin.main@gyanvani.edu', role: 'Campus Admin', campus: 'Main Campus', lastActive: '14m ago', status: 'Active'},
  {id: 'u-3', name: 'Neha Sharma', email: 'neha.sharma@gyanvani.edu', role: 'Counsellor', campus: 'Main Campus', lastActive: '38m ago', status: 'Active'},
  {id: 'u-4', name: 'Dr. Kavita Rao', email: 'kavita.rao@gyanvani.edu', role: 'Faculty', campus: 'Main Campus', lastActive: '1h ago', status: 'Active'},
  {id: 'u-5', name: 'Rajeev Menon', email: 'accounts@gyanvani.edu', role: 'Accountant', campus: 'All Campuses', lastActive: '2h ago', status: 'Active'},
  {id: 'u-6', name: 'Aarav Kulkarni', email: 'aarav.kulkarni@gyanvani.edu', role: 'Student', campus: 'Main Campus', lastActive: 'Yesterday', status: 'Active'},
];

export const INITIAL_ACTIVITY_LOGS: ActivityLogRecord[] = [
  {id: 'log-1', actor: 'Dr. Anjali Rao', role: 'Super Admin', action: 'Updated fee structure for M.Sc Data Science', module: 'Finance', timestamp: '2026-12-28 08:04', ip: '10.14.22.8'},
  {id: 'log-2', actor: 'Neha Sharma', role: 'Counsellor', action: 'Moved lead Zoya Khan to Applied stage', module: 'Admissions', timestamp: '2026-12-28 07:42', ip: '10.14.22.41'},
  {id: 'log-3', actor: 'Rajeev Menon', role: 'Accountant', action: 'Posted receipt RCP-2026-4102 ($6,400)', module: 'Finance', timestamp: '2026-12-27 16:50', ip: '10.14.18.12'},
  {id: 'log-4', actor: 'Dr. Kavita Rao', role: 'Faculty', action: 'Saved attendance register for CS-301', module: 'Attendance', timestamp: '2026-12-27 14:15', ip: '10.14.25.19'},
  {id: 'log-5', actor: 'Vikram Deshpande', role: 'Campus Admin', action: 'Added room B-204 maintenance notice', module: 'Timetable', timestamp: '2026-12-26 11:30', ip: '10.14.22.15'},
];
