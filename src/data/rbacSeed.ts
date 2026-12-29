import type {
  AuditLogEntry,
  ManagedUser,
  ModulePermissionMap,
  PermissionAction,
  PermissionModuleKey,
  RoleDefinition,
  SystemSettingsState,
} from '../types/rbac';

export const PERMISSION_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'publish',
  'import',
  'export',
  'print',
];

export const PERMISSION_MODULES: Array<{key: PermissionModuleKey; label: string}> = [
  {key: 'overview', label: 'Overview & Dashboards'},
  {key: 'institution', label: 'Institution & Programs'},
  {key: 'academics', label: 'Academic Sessions'},
  {key: 'admissions', label: 'Admissions & CRM'},
  {key: 'students', label: 'Students (SIS)'},
  {key: 'faculty', label: 'Faculty Management'},
  {key: 'attendance', label: 'Attendance'},
  {key: 'timetable', label: 'Timetable'},
  {key: 'finance', label: 'Fee Management & Receipts'},
  {key: 'examinations', label: 'Examinations & Results'},
  {key: 'whatsapp', label: 'WhatsApp Communications'},
  {key: 'ai', label: 'AI Assistant'},
  {key: 'admin', label: 'Administration & RBAC'},
];

const allTrue = (): ModulePermissionMap => ({
  view: true, create: true, edit: true, delete: true, approve: true, publish: true, import: true, export: true, print: true,
});
const allFalse = (): ModulePermissionMap => ({
  view: false, create: false, edit: false, delete: false, approve: false, publish: false, import: false, export: false, print: false,
});
const viewOnly = (): ModulePermissionMap => ({
  ...allFalse(), view: true, print: true,
});

function buildMatrix(overrides: Partial<Record<PermissionModuleKey, Partial<ModulePermissionMap>>>): Record<PermissionModuleKey, ModulePermissionMap> {
  const out = {} as Record<PermissionModuleKey, ModulePermissionMap>;
  for (const m of PERMISSION_MODULES) {
    out[m.key] = {...allFalse(), ...(overrides[m.key] ?? {})};
  }
  return out;
}

export const SEED_ROLES: RoleDefinition[] = [
  {
    id: 'role-super-admin',
    name: 'Super Admin',
    description: 'Full institutional authority across all campuses, modules, and RBAC settings.',
    isSystem: true,
    permissions: buildMatrix(Object.fromEntries(PERMISSION_MODULES.map((m) => [m.key, allTrue()]))),
  },
  {
    id: 'role-campus-admin',
    name: 'Campus Admin',
    description: 'Campus operations, approvals, publishing, and staff coordination.',
    isSystem: true,
    permissions: buildMatrix({
      overview: {...allTrue(), delete: false},
      institution: {view: true, edit: true, export: true},
      academics: {...allTrue(), delete: false},
      admissions: {...allTrue(), delete: false},
      students: {...allTrue(), delete: false},
      faculty: {...allTrue(), delete: false},
      attendance: {...allTrue(), delete: false},
      timetable: {...allTrue(), delete: false},
      finance: {view: true, create: true, edit: true, approve: true, export: true, print: true},
      examinations: {...allTrue(), delete: false},
      whatsapp: {...allTrue(), delete: false},
      ai: {...allTrue(), delete: false},
      admin: {view: true, create: true, edit: true, export: true},
    }),
  },
  {
    id: 'role-principal',
    name: 'Principal',
    description: 'Academic governance, department performance oversight, and approvals.',
    isSystem: true,
    permissions: buildMatrix({
      overview: viewOnly(),
      institution: viewOnly(),
      academics: {view: true, approve: true, export: true, print: true},
      admissions: {view: true, approve: true, export: true},
      students: {view: true, export: true, print: true},
      faculty: {view: true, approve: true, export: true},
      attendance: {view: true, approve: true, export: true, print: true},
      timetable: {view: true, approve: true, publish: true, print: true},
      finance: {view: true, export: true},
      examinations: {view: true, approve: true, publish: true, export: true, print: true},
      whatsapp: {view: true},
      ai: {view: true},
      admin: {view: true},
    }),
  },
  {
    id: 'role-counsellor',
    name: 'Counsellor',
    description: 'Admission CRM leads, follow-ups, applications, and WhatsApp outreach.',
    isSystem: true,
    permissions: buildMatrix({
      overview: {view: true},
      institution: {view: true},
      admissions: {view: true, create: true, edit: true, import: true, export: true, print: true},
      students: {view: true, create: true, edit: true},
      attendance: {view: true},
      whatsapp: {view: true, create: true, edit: true},
      ai: {view: true},
    }),
  },
  {
    id: 'role-faculty',
    name: 'Faculty',
    description: 'Teaching schedule, daily attendance entry, marks entry, and subject reports.',
    isSystem: true,
    permissions: buildMatrix({
      overview: {view: true},
      institution: {view: true},
      academics: {view: true},
      students: {view: true, print: true},
      faculty: {view: true},
      attendance: {view: true, create: true, edit: true, export: true, print: true},
      timetable: {view: true, print: true},
      examinations: {view: true, create: true, edit: true, import: true, export: true, print: true},
      ai: {view: true},
    }),
  },
  {
    id: 'role-accountant',
    name: 'Accountant',
    description: 'Fee structures, payment collection, receipts, dues, and refund processing.',
    isSystem: true,
    permissions: buildMatrix({
      overview: {view: true},
      students: {view: true, export: true},
      finance: {view: true, create: true, edit: true, approve: true, export: true, print: true},
      ai: {view: true},
    }),
  },
  {
    id: 'role-exam-controller',
    name: 'Exam Controller',
    description: 'Schedules, grading scales, result verification, approval, and marksheets.',
    isSystem: true,
    permissions: buildMatrix({
      overview: {view: true},
      academics: {view: true},
      students: {view: true, print: true},
      examinations: allTrue(),
      whatsapp: {view: true, create: true},
      ai: {view: true},
    }),
  },
  {
    id: 'role-parent',
    name: 'Parent',
    description: 'Authorized guardian portal for ward attendance, fees, and published results.',
    isSystem: true,
    permissions: buildMatrix({
      overview: {view: true},
      ai: {view: true},
    }),
  },
  {
    id: 'role-student',
    name: 'Student',
    description: 'Student self-service portal for own attendance, timetable, fees, and published results.',
    isSystem: true,
    permissions: buildMatrix({
      overview: {view: true},
      ai: {view: true},
    }),
  },
];

export const SEED_MANAGED_USERS: ManagedUser[] = [
  {id: 'usr-1', name: 'Dr. Anjali Rao', email: 'dean@gyanvani.edu', roleId: 'role-super-admin', roleName: 'Super Admin', campusId: 'all', department: 'Administration', status: 'Active', lastLogin: '2026-12-28 09:00'},
  {id: 'usr-2', name: 'Dr. Suresh Menon', email: 'principal@gyanvani.edu', roleId: 'role-principal', roleName: 'Principal', campusId: 'main', department: 'Academics', status: 'Active', lastLogin: '2026-12-28 08:45'},
  {id: 'usr-3', name: 'Neha Sharma', email: 'neha.sharma@gyanvani.edu', roleId: 'role-counsellor', roleName: 'Counsellor', campusId: 'all', department: 'Admissions', status: 'Active', lastLogin: '2026-12-28 09:12'},
  {id: 'usr-4', name: 'Dr. Kavita Rao', email: 'kavita.rao@gyanvani.edu', roleId: 'role-faculty', roleName: 'Faculty', campusId: 'main', department: 'Computer Science', status: 'Active', lastLogin: '2026-12-27 17:30'},
  {id: 'usr-5', name: 'Rajesh Iyer', email: 'accounts@gyanvani.edu', roleId: 'role-accountant', roleName: 'Accountant', campusId: 'all', department: 'Finance', status: 'Active', lastLogin: '2026-12-28 09:20'},
  {id: 'usr-6', name: 'Dr. Mohan Kulkarni', email: 'coe@gyanvani.edu', roleId: 'role-exam-controller', roleName: 'Exam Controller', campusId: 'all', department: 'Examinations', status: 'Active', lastLogin: '2026-12-28 08:30'},
  {id: 'usr-7', name: 'Aarav Kulkarni', email: 'aarav.k@student.gyanvani.edu', roleId: 'role-student', roleName: 'Student', campusId: 'main', department: 'Computer Science', status: 'Active', lastLogin: '2026-12-28 10:05', linkedStudentId: 'stu-1001'},
  {id: 'usr-8', name: 'Vikram Kulkarni (Parent)', email: 'vikram.k@parent.gyanvani.edu', roleId: 'role-parent', roleName: 'Parent', campusId: 'main', department: 'Guardian', status: 'Active', lastLogin: '2026-12-27 20:10', linkedStudentId: 'stu-1001'},
];

export const SEED_AUDIT_LOGS: AuditLogEntry[] = [
  {id: 'al-1', user: 'Rajesh Iyer', role: 'Accountant', action: 'Record Payment', module: 'Finance', record: 'RCP-2026-1045', timestamp: '2026-12-28 09:15', previousValue: 'Due: ₹32,000', updatedValue: 'Due: ₹17,000'},
  {id: 'al-2', user: 'Dr. Anjali Rao', role: 'Super Admin', action: 'Publish Result', module: 'Examinations', record: 'Aarav Kulkarni (Sem 5)', timestamp: '2026-12-27 18:10', previousValue: 'Approved', updatedValue: 'Published'},
  {id: 'al-3', user: 'Dr. Kavita Rao', role: 'Faculty', action: 'Submit Attendance', module: 'Attendance', record: 'CS-301 · Sec A', timestamp: '2026-12-27 11:05', previousValue: 'Draft', updatedValue: 'Submitted'},
  {id: 'al-4', user: 'Dr. Anjali Rao', role: 'Super Admin', action: 'Publish Timetable', module: 'Timetable', record: 'Master Schedule 2026–27', timestamp: '2026-12-26 14:40', previousValue: 'Draft', updatedValue: 'Published'},
];

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingsState = {
  institutionName: 'GyanVaniAI Campus',
  institutionTagline: 'Integrated Higher Education ERP',
  brandColor: '#2563EB',
  dateFormat: 'YYYY-MM-DD',
  timeZone: 'Asia/Kolkata (IST)',
  currency: 'INR',
  defaultSession: '2026–27',
  defaultCampusId: 'all',
  admissionNumberFormat: 'ADM-{YYYY}-{SEQ4}',
  receiptNumberFormat: 'RCP-{YYYY}-{SEQ4}',
  minAttendancePercent: 75,
  allowFacultyEditLockedAttendance: false,
  notifyOnPayment: true,
  notifyOnShortAttendance: true,
  notifyOnResultPublished: true,
  themeDefault: 'light',
};
