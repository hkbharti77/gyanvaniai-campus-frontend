import type {CampusId, ThemeMode} from '../types';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'publish'
  | 'import'
  | 'export'
  | 'print';

export type PermissionModuleKey =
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
  | 'admin';

export type ModulePermissionMap = Record<PermissionAction, boolean>;

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: Record<PermissionModuleKey, ModulePermissionMap>;
}

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  campusId: CampusId;
  department: string;
  status: 'Active' | 'Disabled';
  lastLogin: string;
  /** Linked student ID when role is Student or Parent (authorized ward) */
  linkedStudentId?: string;
}

export interface AuditLogEntry {
  id: string;
  user: string;
  role: string;
  action: string;
  module: string;
  record: string;
  timestamp: string;
  previousValue?: string;
  updatedValue?: string;
}

export interface SystemSettingsState {
  institutionName: string;
  institutionTagline: string;
  brandColor: string;
  dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
  timeZone: string;
  currency: 'INR' | 'USD';
  defaultSession: string;
  defaultCampusId: CampusId;
  admissionNumberFormat: string;
  receiptNumberFormat: string;
  minAttendancePercent: number;
  allowFacultyEditLockedAttendance: boolean;
  notifyOnPayment: boolean;
  notifyOnShortAttendance: boolean;
  notifyOnResultPublished: boolean;
  themeDefault: ThemeMode;
}
