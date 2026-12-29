export type UserRole =
  | 'Super Admin'
  | 'Campus Admin'
  | 'Principal'
  | 'Counsellor'
  | 'Faculty'
  | 'Accountant'
  | 'Exam Controller'
  | 'Parent'
  | 'Student';

export type ModuleSection =
  | 'overview'
  | 'institution'
  | 'academics'
  | 'admissions'
  | 'students'
  | 'faculty'
  | 'attendance'
  | 'timetable'
  | 'finance'
  | 'examinations'
  | 'whatsapp'
  | 'ai'
  | 'admin'
  | 'support';

export interface RouteDef {
  /** Exact path or dynamic pattern with :param segments */
  path: string;
  label: string;
  section: ModuleSection;
  groupLabel: string;
  allowedRoles: UserRole[];
  standalone?: boolean; // Renders outside AppShell (e.g. /signin, /apply/:formSlug, portals)
  searchKeywords?: string;
}

export interface ModuleTab {
  path: string;
  label: string;
  matchPrefixes?: string[];
}

export const ALL_STAFF: UserRole[] = [
  'Super Admin',
  'Campus Admin',
  'Principal',
  'Counsellor',
  'Faculty',
  'Accountant',
  'Exam Controller',
];

export const ADMIN_ONLY: UserRole[] = ['Super Admin', 'Campus Admin'];
export const SUPER_ONLY: UserRole[] = ['Super Admin'];
export const ALL_ROLES: UserRole[] = [...ALL_STAFF, 'Parent', 'Student'];

export const ROUTE_REGISTRY: RouteDef[] = [
  // OVERVIEW
  {path: '/dashboard', label: 'Dashboard', section: 'overview', groupLabel: 'Overview', allowedRoles: ALL_ROLES, searchKeywords: 'home overview summary'},
  {path: '/dashboard/analytics', label: 'Analytics', section: 'overview', groupLabel: 'Overview', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Accountant', 'Counsellor', 'Exam Controller'], searchKeywords: 'reports charts kpi metrics'},

  // INSTITUTION & ACADEMICS
  {path: '/institutions', label: 'Institutions', section: 'institution', groupLabel: 'Institution', allowedRoles: ADMIN_ONLY},
  {path: '/campuses', label: 'Campuses', section: 'institution', groupLabel: 'Institution', allowedRoles: ADMIN_ONLY},
  {path: '/departments', label: 'Departments', section: 'institution', groupLabel: 'Institution', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Faculty']},
  {path: '/programs', label: 'Programs and Courses', section: 'institution', groupLabel: 'Institution', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Faculty', 'Counsellor']},
  {path: '/subjects', label: 'Subjects', section: 'institution', groupLabel: 'Institution', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Faculty']},
  {path: '/curriculum', label: 'Curriculum', section: 'institution', groupLabel: 'Institution', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Faculty'], searchKeywords: 'mapping credits syllabus'},
  {path: '/academics/sessions', label: 'Academic Sessions', section: 'academics', groupLabel: 'Institution', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal']},
  {path: '/academics/batches', label: 'Batches', section: 'academics', groupLabel: 'Institution', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Faculty']},
  {path: '/academics/semesters', label: 'Semesters', section: 'academics', groupLabel: 'Institution', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Faculty']},
  {path: '/academics/sections', label: 'Sections', section: 'academics', groupLabel: 'Institution', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Faculty']},
  {path: '/academics/calendar', label: 'Academic Calendar', section: 'academics', groupLabel: 'Institution', allowedRoles: ALL_STAFF},

  // ADMISSIONS
  {path: '/admissions/dashboard', label: 'Admission Dashboard', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/leads', label: 'Lead Management', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor'], searchKeywords: 'crm inquiries'},
  {path: '/admissions/leads/:id', label: 'Lead Details', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/pipeline', label: 'Admission Pipeline', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor'], searchKeywords: 'kanban board stages'},
  {path: '/admissions/counsellors', label: 'Counsellors', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/follow-ups', label: 'Follow-ups', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/application-dashboard', label: 'Application Dashboard', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/applications', label: 'Applications', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/applications/:id', label: 'Application Details', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/forms', label: 'Application Forms', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/documents', label: 'Document Verification', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/seats', label: 'Seat Allocation', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/approvals', label: 'Admission Approval', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/admissions/reports', label: 'Admission Reports', section: 'admissions', groupLabel: 'Admissions', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},

  // STUDENTS
  {path: '/students/dashboard', label: 'Student Dashboard', section: 'students', groupLabel: 'Students', allowedRoles: ALL_STAFF},
  {path: '/students', label: 'All Students', section: 'students', groupLabel: 'Students', allowedRoles: ALL_STAFF, searchKeywords: 'directory roster'},
  {path: '/students/new', label: 'Add Student', section: 'students', groupLabel: 'Students', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor'], searchKeywords: 'admission enroll'},
  {path: '/students/import', label: 'Student Import', section: 'students', groupLabel: 'Students', allowedRoles: ADMIN_ONLY},
  {path: '/students/documents', label: 'Student Documents', section: 'students', groupLabel: 'Students', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor', 'Faculty']},
  {path: '/students/id-cards', label: 'ID Cards', section: 'students', groupLabel: 'Students', allowedRoles: ADMIN_ONLY},
  {path: '/students/promotions', label: 'Student Promotions', section: 'students', groupLabel: 'Students', allowedRoles: ADMIN_ONLY},
  {path: '/students/reports', label: 'Student Reports', section: 'students', groupLabel: 'Students', allowedRoles: ALL_STAFF},
  {path: '/students/:id/edit', label: 'Edit Student', section: 'students', groupLabel: 'Students', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/students/:id', label: 'Student Profile', section: 'students', groupLabel: 'Students', allowedRoles: ALL_STAFF},

  // FACULTY
  {path: '/faculty/dashboard', label: 'Faculty Dashboard', section: 'faculty', groupLabel: 'Faculty', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/faculty', label: 'Faculty Directory', section: 'faculty', groupLabel: 'Faculty', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/faculty/new', label: 'Add Faculty', section: 'faculty', groupLabel: 'Faculty', allowedRoles: ADMIN_ONLY},
  {path: '/faculty/allocations', label: 'Subject Allocation', section: 'faculty', groupLabel: 'Faculty', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/faculty/workload', label: 'Faculty Workload', section: 'faculty', groupLabel: 'Faculty', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/faculty/timetable', label: 'Faculty Timetable', section: 'faculty', groupLabel: 'Faculty', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/faculty/:id', label: 'Faculty Profile', section: 'faculty', groupLabel: 'Faculty', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},

  // ATTENDANCE
  {path: '/attendance', label: 'Attendance Dashboard', section: 'attendance', groupLabel: 'Attendance', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/attendance/dashboard', label: 'Attendance Dashboard', section: 'attendance', groupLabel: 'Attendance', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/attendance/mark', label: 'Mark Attendance', section: 'attendance', groupLabel: 'Attendance', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/attendance/register', label: 'Attendance Register', section: 'attendance', groupLabel: 'Attendance', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/attendance/students', label: 'Student Attendance', section: 'attendance', groupLabel: 'Attendance', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/attendance/students/:id', label: 'Student Attendance Details', section: 'attendance', groupLabel: 'Attendance', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/attendance/corrections', label: 'Attendance Corrections', section: 'attendance', groupLabel: 'Attendance', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/attendance/shortage', label: 'Short Attendance', section: 'attendance', groupLabel: 'Attendance', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty', 'Counsellor']},
  {path: '/attendance/reports', label: 'Attendance Reports', section: 'attendance', groupLabel: 'Attendance', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},

  // TIMETABLE
  {path: '/timetable', label: 'Master Timetable', section: 'timetable', groupLabel: 'Timetable', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/timetable/builder', label: 'Create Timetable', section: 'timetable', groupLabel: 'Timetable', allowedRoles: ADMIN_ONLY},
  {path: '/timetable/faculty', label: 'Faculty Timetable', section: 'timetable', groupLabel: 'Timetable', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/timetable/classes', label: 'Class Timetable', section: 'timetable', groupLabel: 'Timetable', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/timetable/rooms', label: 'Rooms', section: 'timetable', groupLabel: 'Timetable', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},
  {path: '/timetable/substitutions', label: 'Substitutions', section: 'timetable', groupLabel: 'Timetable', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty']},

  // FINANCE
  {path: '/finance/dashboard', label: 'Finance Dashboard', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/categories', label: 'Fee Categories', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/structures', label: 'Fee Structures', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/assignments', label: 'Fee Assignment', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/collection', label: 'Fee Collection', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/dues', label: 'Outstanding Fees', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/concessions', label: 'Concessions', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/transactions', label: 'Transactions', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/receipts', label: 'Receipts', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/refunds', label: 'Refunds', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},
  {path: '/finance/reports', label: 'Financial Reports', section: 'finance', groupLabel: 'Finance', allowedRoles: ['Super Admin', 'Campus Admin', 'Accountant']},

  // EXAMINATIONS
  {path: '/examinations/dashboard', label: 'Exam Dashboard', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller', 'Faculty']},
  {path: '/examinations/types', label: 'Exam Types', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller', 'Faculty']},
  {path: '/examinations/schedules', label: 'Exam Schedule', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller', 'Faculty']},
  {path: '/examinations/marks', label: 'Marks Entry', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller', 'Faculty']},
  {path: '/examinations/grading', label: 'Grade Configuration', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller']},
  {path: '/examinations/processing', label: 'Result Processing', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller']},
  {path: '/examinations/approval', label: 'Result Approval', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller']},
  {path: '/examinations/results', label: 'Published Results', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller', 'Faculty']},
  {path: '/examinations/marksheets', label: 'Marksheet', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller', 'Faculty']},
  {path: '/examinations/reports', label: 'Exam Reports', section: 'examinations', groupLabel: 'Examinations', allowedRoles: ['Super Admin', 'Campus Admin', 'Principal', 'Exam Controller', 'Faculty']},

  // WHATSAPP
  {path: '/whatsapp/dashboard', label: 'WhatsApp Dashboard', section: 'whatsapp', groupLabel: 'WhatsApp', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/whatsapp/inbox', label: 'Inbox', section: 'whatsapp', groupLabel: 'WhatsApp', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/whatsapp/templates', label: 'Message Templates', section: 'whatsapp', groupLabel: 'WhatsApp', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/whatsapp/campaigns', label: 'Campaigns', section: 'whatsapp', groupLabel: 'WhatsApp', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/whatsapp/automations', label: 'Automation Rules', section: 'whatsapp', groupLabel: 'WhatsApp', allowedRoles: ADMIN_ONLY},
  {path: '/whatsapp/logs', label: 'Message Logs', section: 'whatsapp', groupLabel: 'WhatsApp', allowedRoles: ['Super Admin', 'Campus Admin', 'Counsellor']},
  {path: '/whatsapp/settings', label: 'WhatsApp Settings', section: 'whatsapp', groupLabel: 'WhatsApp', allowedRoles: ADMIN_ONLY},

  // AI ASSISTANT
  {path: '/ai/dashboard', label: 'AI Dashboard', section: 'ai', groupLabel: 'AI Assistant', allowedRoles: ALL_STAFF},
  {path: '/ai/playground', label: 'AI Playground', section: 'ai', groupLabel: 'AI Assistant', allowedRoles: ALL_STAFF, searchKeywords: 'chatbot prompt assistant'},
  {path: '/ai/knowledge-base', label: 'Knowledge Base', section: 'ai', groupLabel: 'AI Assistant', allowedRoles: ADMIN_ONLY},
  {path: '/ai/documents', label: 'Document Library', section: 'ai', groupLabel: 'AI Assistant', allowedRoles: ADMIN_ONLY},
  {path: '/ai/instructions', label: 'AI Instructions', section: 'ai', groupLabel: 'AI Assistant', allowedRoles: ADMIN_ONLY},
  {path: '/ai/history', label: 'Chat History', section: 'ai', groupLabel: 'AI Assistant', allowedRoles: ALL_STAFF},
  {path: '/ai/settings', label: 'AI Settings', section: 'ai', groupLabel: 'AI Assistant', allowedRoles: ADMIN_ONLY},
  {path: '/ai/widget', label: 'Chat Widget', section: 'ai', groupLabel: 'AI Assistant', allowedRoles: ADMIN_ONLY, searchKeywords: 'widget embed customize preview'},

  // ADMINISTRATION
  {path: '/admin/users', label: 'User Management', section: 'admin', groupLabel: 'Administration', allowedRoles: ADMIN_ONLY},
  {path: '/admin/roles', label: 'Roles and Permissions', section: 'admin', groupLabel: 'Administration', allowedRoles: SUPER_ONLY},
  {path: '/admin/permissions', label: 'Access Control', section: 'admin', groupLabel: 'Administration', allowedRoles: SUPER_ONLY},
  {path: '/admin/activity', label: 'Activity Logs', section: 'admin', groupLabel: 'Administration', allowedRoles: ADMIN_ONLY},
  {path: '/admin/notifications', label: 'Notification Settings', section: 'admin', groupLabel: 'Administration', allowedRoles: ADMIN_ONLY},
  {path: '/admin/branding', label: 'Institution Branding', section: 'admin', groupLabel: 'Administration', allowedRoles: SUPER_ONLY},
  {path: '/admin/settings', label: 'System Settings', section: 'admin', groupLabel: 'Administration', allowedRoles: ADMIN_ONLY},
  {path: '/admin/demo-data', label: 'Demo Data Management', section: 'admin', groupLabel: 'Administration', allowedRoles: SUPER_ONLY},
  {path: '/admin/design-system', label: 'Design System', section: 'admin', groupLabel: 'Administration', allowedRoles: ADMIN_ONLY},

  // SUPPORTING PAGES
  {path: '/signin', label: 'Sign In', section: 'support', groupLabel: 'Auth', allowedRoles: ALL_ROLES, standalone: true},
  {path: '/forgot-password', label: 'Forgot Password', section: 'support', groupLabel: 'Auth', allowedRoles: ALL_ROLES, standalone: true},
  {path: '/reset-password', label: 'Reset Password', section: 'support', groupLabel: 'Auth', allowedRoles: ALL_ROLES, standalone: true},
  {path: '/access-denied', label: 'Access Denied', section: 'support', groupLabel: 'Support', allowedRoles: ALL_ROLES},
  {path: '/profile', label: 'My Profile', section: 'support', groupLabel: 'Support', allowedRoles: ALL_ROLES},
  {path: '/notifications', label: 'Notifications', section: 'support', groupLabel: 'Support', allowedRoles: ALL_ROLES},
  {path: '/help', label: 'Help & Support', section: 'support', groupLabel: 'Support', allowedRoles: ALL_ROLES},
  {path: '/apply/:formSlug', label: 'Public Application Form', section: 'support', groupLabel: 'Public', allowedRoles: ALL_ROLES, standalone: true},
  {path: '/application-status', label: 'Application Status', section: 'support', groupLabel: 'Public', allowedRoles: ALL_ROLES, standalone: true},
  {path: '/student-portal', label: 'Student Portal', section: 'support', groupLabel: 'Portals', allowedRoles: ALL_ROLES, standalone: true},
  {path: '/faculty-portal', label: 'Faculty Portal', section: 'support', groupLabel: 'Portals', allowedRoles: ['Super Admin', 'Campus Admin', 'Faculty'], standalone: true},
  {path: '/parent-portal', label: 'Parent Portal', section: 'support', groupLabel: 'Portals', allowedRoles: ALL_ROLES, standalone: true},
];

export const MODULE_TABS: Record<ModuleSection, ModuleTab[]> = {
  overview: [
    {path: '/dashboard', label: 'Dashboard'},
    {path: '/dashboard/analytics', label: 'Analytics'},
  ],
  institution: [
    {path: '/institutions', label: 'Institutions'},
    {path: '/campuses', label: 'Campuses'},
    {path: '/departments', label: 'Departments'},
    {path: '/programs', label: 'Programs'},
    {path: '/subjects', label: 'Subjects'},
    {path: '/curriculum', label: 'Curriculum'},
  ],
  academics: [
    {path: '/academics/sessions', label: 'Sessions'},
    {path: '/academics/batches', label: 'Batches'},
    {path: '/academics/semesters', label: 'Semesters'},
    {path: '/academics/sections', label: 'Sections'},
    {path: '/academics/calendar', label: 'Calendar'},
  ],
  admissions: [
    {path: '/admissions/dashboard', label: 'Dashboard'},
    {path: '/admissions/leads', label: 'Leads'},
    {path: '/admissions/pipeline', label: 'Pipeline'},
    {path: '/admissions/counsellors', label: 'Counsellors'},
    {path: '/admissions/follow-ups', label: 'Follow-ups'},
    {path: '/admissions/application-dashboard', label: 'App Dashboard'},
    {path: '/admissions/applications', label: 'Applications'},
    {path: '/admissions/forms', label: 'Forms'},
    {path: '/admissions/documents', label: 'Documents'},
    {path: '/admissions/seats', label: 'Seats'},
    {path: '/admissions/approvals', label: 'Approvals'},
    {path: '/admissions/reports', label: 'Reports'},
  ],
  students: [
    {path: '/students/dashboard', label: 'Dashboard'},
    {path: '/students', label: 'All Students'},
    {path: '/students/new', label: 'Add Student'},
    {path: '/students/import', label: 'Import'},
    {path: '/students/documents', label: 'Documents'},
    {path: '/students/id-cards', label: 'ID Cards'},
    {path: '/students/promotions', label: 'Promotions'},
    {path: '/students/reports', label: 'Reports'},
  ],
  faculty: [
    {path: '/faculty/dashboard', label: 'Dashboard'},
    {path: '/faculty', label: 'Directory'},
    {path: '/faculty/new', label: 'Add Faculty'},
    {path: '/faculty/allocations', label: 'Allocations'},
    {path: '/faculty/workload', label: 'Workload'},
    {path: '/faculty/timetable', label: 'Timetable'},
  ],
  attendance: [
    {path: '/attendance/dashboard', label: 'Dashboard'},
    {path: '/attendance/mark', label: 'Mark'},
    {path: '/attendance/register', label: 'Register'},
    {path: '/attendance/students', label: 'Student Details'},
    {path: '/attendance/corrections', label: 'Corrections'},
    {path: '/attendance/shortage', label: 'Shortage'},
    {path: '/attendance/reports', label: 'Reports'},
  ],
  timetable: [
    {path: '/timetable', label: 'Master'},
    {path: '/timetable/builder', label: 'Builder'},
    {path: '/timetable/faculty', label: 'Faculty'},
    {path: '/timetable/classes', label: 'Classes'},
    {path: '/timetable/rooms', label: 'Rooms'},
    {path: '/timetable/substitutions', label: 'Substitutions'},
  ],
  finance: [
    {path: '/finance/dashboard', label: 'Dashboard'},
    {path: '/finance/categories', label: 'Categories'},
    {path: '/finance/structures', label: 'Structures'},
    {path: '/finance/assignments', label: 'Assignments'},
    {path: '/finance/collection', label: 'Collection'},
    {path: '/finance/dues', label: 'Dues'},
    {path: '/finance/concessions', label: 'Concessions'},
    {path: '/finance/transactions', label: 'Transactions'},
    {path: '/finance/receipts', label: 'Receipts'},
    {path: '/finance/refunds', label: 'Refunds'},
    {path: '/finance/reports', label: 'Reports'},
  ],
  examinations: [
    {path: '/examinations/dashboard', label: 'Dashboard'},
    {path: '/examinations/types', label: 'Types'},
    {path: '/examinations/schedules', label: 'Schedule'},
    {path: '/examinations/marks', label: 'Marks Entry'},
    {path: '/examinations/grading', label: 'Grading'},
    {path: '/examinations/processing', label: 'Processing'},
    {path: '/examinations/approval', label: 'Approval'},
    {path: '/examinations/results', label: 'Results'},
    {path: '/examinations/marksheets', label: 'Marksheets'},
    {path: '/examinations/reports', label: 'Reports'},
  ],
  whatsapp: [
    {path: '/whatsapp/dashboard', label: 'Dashboard'},
    {path: '/whatsapp/inbox', label: 'Inbox'},
    {path: '/whatsapp/templates', label: 'Templates'},
    {path: '/whatsapp/campaigns', label: 'Campaigns'},
    {path: '/whatsapp/automations', label: 'Automations'},
    {path: '/whatsapp/logs', label: 'Logs'},
    {path: '/whatsapp/settings', label: 'Settings'},
  ],
  ai: [
    {path: '/ai/dashboard', label: 'Dashboard'},
    {path: '/ai/playground', label: 'Playground'},
    {path: '/ai/knowledge-base', label: 'Knowledge Base'},
    {path: '/ai/documents', label: 'Documents'},
    {path: '/ai/instructions', label: 'Instructions'},
    {path: '/ai/history', label: 'History'},
    {path: '/ai/settings', label: 'Settings'},
    {path: '/ai/widget', label: 'Widget'},
  ],
  admin: [
    {path: '/admin/users', label: 'Users'},
    {path: '/admin/roles', label: 'Roles'},
    {path: '/admin/permissions', label: 'Permissions'},
    {path: '/admin/activity', label: 'Activity'},
    {path: '/admin/notifications', label: 'Notifications'},
    {path: '/admin/branding', label: 'Branding'},
    {path: '/admin/settings', label: 'Settings'},
    {path: '/admin/demo-data', label: 'Demo Data'},
    {path: '/admin/design-system', label: 'Design System'},
  ],
  support: [],
};

export interface MatchedRoute {
  route: RouteDef;
  params: Record<string, string>;
  pathname: string;
  notFound?: boolean;
}

export function normalizePathname(rawPath: string): string {
  const withoutQuery = rawPath.split('?')[0].split('#')[0];
  if (!withoutQuery || withoutQuery === '/') return '/dashboard';
  const trimmed = withoutQuery.endsWith('/') && withoutQuery.length > 1
    ? withoutQuery.slice(0, -1)
    : withoutQuery;
  return trimmed;
}

export function matchRoute(rawPath: string): MatchedRoute {
  const pathname = normalizePathname(rawPath);

  // 1. Exact match first (so /students/new beats /students/:id)
  const exact = ROUTE_REGISTRY.find((r) => !r.path.includes(':') && r.path === pathname);
  if (exact) {
    return {route: exact, params: {}, pathname};
  }

  // 2. Dynamic pattern match
  const pathParts = pathname.split('/');
  for (const candidate of ROUTE_REGISTRY) {
    if (!candidate.path.includes(':')) continue;
    const patternParts = candidate.path.split('/');
    if (patternParts.length !== pathParts.length) continue;

    const params: Record<string, string> = {};
    let matched = true;
    for (let i = 0; i < patternParts.length; i += 1) {
      if (patternParts[i].startsWith(':')) {
        params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
      } else if (patternParts[i] !== pathParts[i]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return {route: candidate, params, pathname};
    }
  }

  // Unknown route -> flag notFound so App renders a proper 404 screen
  return {
    route: {
      path: pathname,
      label: 'Page Not Found',
      section: 'support',
      groupLabel: 'Support',
      allowedRoles: ALL_ROLES,
    },
    params: {},
    pathname,
    notFound: true,
  };
}

export function canAccessRoute(route: RouteDef, role: UserRole): boolean {
  return route.allowedRoles.includes(role);
}

export function getAccessibleTabs(section: ModuleSection, role: UserRole): ModuleTab[] {
  const tabs = MODULE_TABS[section] ?? [];
  return tabs.filter((tab) => {
    const matched = matchRoute(tab.path);
    return canAccessRoute(matched.route, role);
  });
}

export function getRoleHomeRoute(role: UserRole): string {
  if (role === 'Student') return '/student-portal';
  if (role === 'Parent') return '/parent-portal';
  if (role === 'Accountant') return '/finance/dashboard';
  if (role === 'Counsellor') return '/admissions/dashboard';
  if (role === 'Faculty') return '/faculty/dashboard';
  if (role === 'Exam Controller') return '/examinations/dashboard';
  return '/dashboard';
}
