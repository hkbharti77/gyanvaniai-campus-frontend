import type {
  CurriculumEntry,
  OrgBatch,
  OrgCalendarEvent,
  OrgCampus,
  OrgDepartment,
  OrgInstitution,
  OrgProgram,
  OrgSection,
  OrgSemester,
  OrgSession,
  OrgSubject,
} from '../types/academicOrg';

export const SEED_INSTITUTIONS: OrgInstitution[] = [
  {
    id: 'inst-1',
    name: 'GyanVaniAI Institute of Technology',
    code: 'GVIT-BLR',
    type: 'Autonomous Institute',
    affiliatedUniversity: 'Visvesvaraya Technological University',
    establishmentYear: 2004,
    registrationNumber: 'REG-KA-2004-8821',
    website: 'https://gvit.gyanvani.edu',
    email: 'registrar@gyanvani.edu',
    phone: '+91 80 4110 2200',
    address: '14 Knowledge Corridor, Electronic City Phase 1',
    country: 'India',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    pinCode: '560100',
    principalName: 'Dr. Anjali Rao',
    status: 'Active',
  },
  {
    id: 'inst-2',
    name: 'GyanVaniAI School of Business',
    code: 'GVSB-PUN',
    type: 'Business School',
    affiliatedUniversity: 'Savitribai Phule Pune University',
    establishmentYear: 2012,
    registrationNumber: 'REG-MH-2012-4410',
    website: 'https://gvsb.gyanvani.edu',
    email: 'dean.business@gyanvani.edu',
    phone: '+91 20 6720 1100',
    address: '82 Baner Innovation Park',
    country: 'India',
    state: 'Maharashtra',
    district: 'Pune',
    city: 'Pune',
    pinCode: '411045',
    principalName: 'Prof. Siddharth Jain',
    status: 'Active',
  },
];

export const SEED_CAMPUSES: OrgCampus[] = [
  {
    id: 'main',
    name: 'Main Campus',
    code: 'GV-MAIN',
    institutionId: 'inst-1',
    director: 'Dr. Anjali Rao',
    email: 'main.campus@gyanvani.edu',
    phone: '+91 80 4110 2201',
    address: '14 Knowledge Corridor, Electronic City, Bengaluru',
    latitude: 12.8452,
    longitude: 77.6602,
    capacity: 1200,
    status: 'Active',
  },
  {
    id: 'north',
    name: 'North Wing',
    code: 'GV-NORTH',
    institutionId: 'inst-2',
    director: 'Prof. Siddharth Jain',
    email: 'north.wing@gyanvani.edu',
    phone: '+91 20 6720 1102',
    address: '82 Baner Innovation Park, Pune',
    latitude: 18.559,
    longitude: 73.7868,
    capacity: 680,
    status: 'Active',
  },
  {
    id: 'science',
    name: 'Science Annex',
    code: 'GV-SCI',
    institutionId: 'inst-1',
    director: 'Dr. Ritu Verma',
    email: 'science.annex@gyanvani.edu',
    phone: '+91 40 2988 3310',
    address: '27 Genome Valley Road, Hyderabad',
    latitude: 17.6033,
    longitude: 78.579,
    capacity: 420,
    status: 'Active',
  },
];

export const SEED_DEPARTMENTS: OrgDepartment[] = [
  {id: 'dept-1', name: 'Computer Science', code: 'CSE', campusId: 'main', hod: 'Dr. Kavita Rao', description: 'AI, distributed systems, data engineering, and software architecture.', status: 'Active'},
  {id: 'dept-2', name: 'Engineering', code: 'ENG', campusId: 'main', hod: 'Prof. Sanjay Nair', description: 'Electronics, embedded hardware, and robotics systems.', status: 'Active'},
  {id: 'dept-3', name: 'Design', code: 'DSG', campusId: 'main', hod: 'Prof. Tara Menon', description: 'Interaction design, prototyping, and human factors research.', status: 'Active'},
  {id: 'dept-4', name: 'Business', code: 'BUS', campusId: 'north', hod: 'Prof. Siddharth Jain', description: 'Finance, corporate analytics, operations, and leadership.', status: 'Active'},
  {id: 'dept-5', name: 'Sciences', code: 'SCI', campusId: 'science', hod: 'Dr. Ritu Verma', description: 'Biotechnology, molecular genetics, and applied chemistry.', status: 'Active'},
];

export const SEED_PROGRAMS: OrgProgram[] = [
  {id: 'prog-1', name: 'B.Tech Computer Science', code: 'BTECH-CS', departmentId: 'dept-1', level: 'UG', duration: '4 years', semesters: 8, sanctionedSeats: 180, eligibility: 'Grade 12 PCM (75%+)', courseType: 'Full-Time', academicPattern: 'Semester', tuition: 6400, status: 'Active'},
  {id: 'prog-2', name: 'M.Sc Data Science', code: 'MSC-DS', departmentId: 'dept-1', level: 'PG', duration: '2 years', semesters: 4, sanctionedSeats: 60, eligibility: 'UG STEM (65%+)', courseType: 'Full-Time', academicPattern: 'Semester', tuition: 7800, status: 'Active'},
  {id: 'prog-3', name: 'B.Des Product Design', code: 'BDES-PD', departmentId: 'dept-3', level: 'UG', duration: '4 years', semesters: 8, sanctionedSeats: 50, eligibility: 'Grade 12 + Portfolio', courseType: 'Full-Time', academicPattern: 'Semester', tuition: 5900, status: 'Active'},
  {id: 'prog-4', name: 'BBA Finance & Analytics', code: 'BBA-FA', departmentId: 'dept-4', level: 'UG', duration: '3 years', semesters: 6, sanctionedSeats: 120, eligibility: 'Grade 12 Any Stream (65%+)', courseType: 'Full-Time', academicPattern: 'Semester', tuition: 5200, status: 'Active'},
  {id: 'prog-5', name: 'MBA General Management', code: 'MBA-GM', departmentId: 'dept-4', level: 'PG', duration: '2 years', semesters: 4, sanctionedSeats: 90, eligibility: 'UG + CAT/GMAT', courseType: 'Full-Time', academicPattern: 'Trimester', tuition: 9200, status: 'Active'},
  {id: 'prog-6', name: 'B.Sc Biotechnology', code: 'BSC-BT', departmentId: 'dept-5', level: 'UG', duration: '3 years', semesters: 6, sanctionedSeats: 75, eligibility: 'Grade 12 PCB (70%+)', courseType: 'Full-Time', academicPattern: 'Semester', tuition: 6100, status: 'Active'},
  {id: 'prog-7', name: 'M.Sc Organic Chemistry', code: 'MSC-OC', departmentId: 'dept-5', level: 'PG', duration: '2 years', semesters: 4, sanctionedSeats: 45, eligibility: 'B.Sc Chemistry (60%+)', courseType: 'Full-Time', academicPattern: 'Semester', tuition: 6900, status: 'Active'},
  {id: 'prog-8', name: 'B.Tech Electronics', code: 'BTECH-EC', departmentId: 'dept-2', level: 'UG', duration: '4 years', semesters: 8, sanctionedSeats: 120, eligibility: 'Grade 12 PCM (72%+)', courseType: 'Full-Time', academicPattern: 'Semester', tuition: 6200, status: 'Active'},
];

export const SEED_SUBJECTS: OrgSubject[] = [
  {id: 'sub-1', name: 'Operating Systems', code: 'CS-301', programId: 'prog-1', semesterNumber: 5, subjectType: 'Core', theoryCredits: 3, practicalCredits: 1, totalCredits: 4, assignedFaculty: 'Dr. Kavita Rao', maxMarks: 100, passingMarks: 40},
  {id: 'sub-2', name: 'Database Internals', code: 'CS-304', programId: 'prog-1', semesterNumber: 5, subjectType: 'Core', theoryCredits: 3, practicalCredits: 1, totalCredits: 4, assignedFaculty: 'Prof. Arjun Mehta', maxMarks: 100, passingMarks: 40},
  {id: 'sub-3', name: 'Distributed Systems Lab', code: 'CS-308L', programId: 'prog-1', semesterNumber: 5, subjectType: 'Lab', theoryCredits: 0, practicalCredits: 2, totalCredits: 2, assignedFaculty: 'Prof. Arjun Mehta', maxMarks: 50, passingMarks: 20},
  {id: 'sub-4', name: 'Statistical Modeling', code: 'DS-501', programId: 'prog-2', semesterNumber: 3, subjectType: 'Core', theoryCredits: 3, practicalCredits: 1, totalCredits: 4, assignedFaculty: 'Dr. Priya Nair', maxMarks: 100, passingMarks: 40},
  {id: 'sub-5', name: 'NLP Systems', code: 'DS-511', programId: 'prog-2', semesterNumber: 3, subjectType: 'Elective', theoryCredits: 3, practicalCredits: 1, totalCredits: 4, assignedFaculty: 'Dr. Kavita Rao', maxMarks: 100, passingMarks: 40},
  {id: 'sub-6', name: 'Corporate Finance', code: 'FN-204', programId: 'prog-4', semesterNumber: 4, subjectType: 'Core', theoryCredits: 4, practicalCredits: 0, totalCredits: 4, assignedFaculty: 'Prof. Siddharth Jain', maxMarks: 100, passingMarks: 40},
  {id: 'sub-7', name: 'Digital Circuits Lab', code: 'EC-201', programId: 'prog-8', semesterNumber: 3, subjectType: 'Lab', theoryCredits: 1, practicalCredits: 2, totalCredits: 3, assignedFaculty: 'Prof. Sanjay Nair', maxMarks: 100, passingMarks: 40},
  {id: 'sub-8', name: 'Molecular Genetics', code: 'BT-301', programId: 'prog-6', semesterNumber: 5, subjectType: 'Core', theoryCredits: 3, practicalCredits: 1, totalCredits: 4, assignedFaculty: 'Dr. Ritu Verma', maxMarks: 100, passingMarks: 40},
  {id: 'sub-9', name: 'Human Factors Studio', code: 'DSG-202', programId: 'prog-3', semesterNumber: 4, subjectType: 'Project', theoryCredits: 1, practicalCredits: 3, totalCredits: 4, assignedFaculty: 'Prof. Tara Menon', maxMarks: 100, passingMarks: 40},
];

export const SEED_CURRICULUM: CurriculumEntry[] = [
  {id: 'cur-1', programId: 'prog-1', semesterNumber: 5, subjectIds: ['sub-1', 'sub-2', 'sub-3'], updatedAt: '2026-12-12'},
  {id: 'cur-2', programId: 'prog-2', semesterNumber: 3, subjectIds: ['sub-4', 'sub-5'], updatedAt: '2026-12-14'},
  {id: 'cur-3', programId: 'prog-4', semesterNumber: 4, subjectIds: ['sub-6'], updatedAt: '2026-12-08'},
];

export const SEED_SESSIONS: OrgSession[] = [
  {
    id: 'ses-1',
    name: 'Academic Year 2026–27',
    startDate: '2026-07-15',
    endDate: '2027-06-15',
    admissionStartDate: '2026-02-01',
    admissionEndDate: '2026-08-20',
    isCurrent: true,
    status: 'Active',
    scopeCampusId: 'all',
  },
  {
    id: 'ses-2',
    name: 'Academic Year 2027–28',
    startDate: '2027-07-15',
    endDate: '2028-06-15',
    admissionStartDate: '2027-02-01',
    admissionEndDate: '2027-08-20',
    isCurrent: false,
    status: 'Draft',
    scopeCampusId: 'all',
  },
  {
    id: 'ses-3',
    name: 'Academic Year 2025–26',
    startDate: '2025-07-15',
    endDate: '2026-06-15',
    admissionStartDate: '2025-02-01',
    admissionEndDate: '2025-08-20',
    isCurrent: false,
    status: 'Closed',
    scopeCampusId: 'all',
  },
];

export const SEED_BATCHES: OrgBatch[] = [
  {id: 'bat-1', name: 'B.Tech CS 2024–28', code: 'CSE-2428', programId: 'prog-1', sessionId: 'ses-1', startYear: 2024, endYear: 2028, status: 'Active'},
  {id: 'bat-2', name: 'M.Sc DS 2025–27', code: 'DS-2527', programId: 'prog-2', sessionId: 'ses-1', startYear: 2025, endYear: 2027, status: 'Active'},
  {id: 'bat-3', name: 'BBA Finance 2024–27', code: 'BBA-2427', programId: 'prog-4', sessionId: 'ses-1', startYear: 2024, endYear: 2027, status: 'Active'},
  {id: 'bat-4', name: 'B.Sc Biotech 2025–28', code: 'BT-2528', programId: 'prog-6', sessionId: 'ses-1', startYear: 2025, endYear: 2028, status: 'Active'},
];

export const SEED_SEMESTERS: OrgSemester[] = [
  {id: 'sem-1', name: 'Semester 5', semesterNumber: 5, programId: 'prog-1', batchId: 'bat-1', sessionId: 'ses-1', startDate: '2026-07-15', endDate: '2026-12-20', status: 'Active'},
  {id: 'sem-2', name: 'Semester 6', semesterNumber: 6, programId: 'prog-1', batchId: 'bat-1', sessionId: 'ses-1', startDate: '2027-01-06', endDate: '2027-05-30', status: 'Upcoming'},
  {id: 'sem-3', name: 'Semester 3', semesterNumber: 3, programId: 'prog-2', batchId: 'bat-2', sessionId: 'ses-1', startDate: '2026-07-15', endDate: '2026-12-20', status: 'Active'},
  {id: 'sem-4', name: 'Semester 4', semesterNumber: 4, programId: 'prog-4', batchId: 'bat-3', sessionId: 'ses-1', startDate: '2026-07-15', endDate: '2026-12-20', status: 'Active'},
];

export const SEED_SECTIONS: OrgSection[] = [
  {id: 'sec-1', name: 'Section A', code: 'CSE-S5-A', semesterId: 'sem-1', programId: 'prog-1', campusId: 'main', classTeacher: 'Dr. Kavita Rao', capacity: 60, enrolledCount: 54, status: 'Active'},
  {id: 'sec-2', name: 'Section B', code: 'CSE-S5-B', semesterId: 'sem-1', programId: 'prog-1', campusId: 'main', classTeacher: 'Prof. Arjun Mehta', capacity: 60, enrolledCount: 48, status: 'Active'},
  {id: 'sec-3', name: 'Section A', code: 'DS-S3-A', semesterId: 'sem-3', programId: 'prog-2', campusId: 'main', classTeacher: 'Dr. Priya Nair', capacity: 45, enrolledCount: 38, status: 'Active'},
  {id: 'sec-4', name: 'Section N-A', code: 'BBA-S4-NA', semesterId: 'sem-4', programId: 'prog-4', campusId: 'north', classTeacher: 'Prof. Siddharth Jain', capacity: 60, enrolledCount: 52, status: 'Active'},
];

export const SEED_CALENDAR_EVENTS: OrgCalendarEvent[] = [
  {id: 'ev-1', title: 'Spring Registration Opens', date: '2027-01-02', startTime: '09:00', category: 'Academic', campusId: 'all', sessionId: 'ses-1', description: 'Course add/drop portal opens for all cohorts.'},
  {id: 'ev-2', title: 'Spring Classes Commence', date: '2027-01-06', startTime: '08:30', category: 'Academic', campusId: 'all', sessionId: 'ses-1', description: 'First instructional day of Spring 2027.'},
  {id: 'ev-3', title: 'Makar Sankranti Holiday', date: '2027-01-14', category: 'Holiday', campusId: 'all', sessionId: 'ses-1'},
  {id: 'ev-4', title: 'Republic Day Holiday', date: '2027-01-26', category: 'Holiday', campusId: 'all', sessionId: 'ses-1'},
  {id: 'ev-5', title: 'Mid-Semester Examinations', date: '2027-02-22', endDate: '2027-03-02', startTime: '09:30', category: 'Exam', campusId: 'all', sessionId: 'ses-1', description: 'Invigilated theory assessments across all blocks.'},
  {id: 'ev-6', title: 'Internal Practical Viva', date: '2027-04-12', startTime: '10:00', category: 'Exam', campusId: 'main', sessionId: 'ses-1'},
  {id: 'ev-7', title: 'Annual Tech & Design Expo', date: '2026-12-29', startTime: '11:00', category: 'Academic', campusId: 'main', sessionId: 'ses-1', description: 'Capstone showcase by CS and Design departments.'},
  {id: 'ev-8', title: 'Winter Break', date: '2026-12-25', endDate: '2027-01-01', category: 'Holiday', campusId: 'all', sessionId: 'ses-1'},
  {id: 'ev-9', title: 'End-Semester Examinations', date: '2027-05-10', endDate: '2027-05-24', startTime: '09:30', category: 'Exam', campusId: 'all', sessionId: 'ses-1'},
];
