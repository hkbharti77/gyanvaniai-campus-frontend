import {useCallback, useEffect, useMemo, useState} from 'react';
import {AppShell} from './components/shell/AppShell';
import {ToastBanner} from './components/ui/Primitives';
import {AcademicSessionModule} from './components/views/AcademicSessionModule';
import {AdminModule} from './components/views/AdminModule';
import {AdmissionCrmModule} from './components/views/AdmissionCrmModule';
import {AdmissionsSubViews} from './components/views/AdmissionsSubViews';
import {AdmissionsView} from './components/views/AdmissionsView';
import {OnlineAdmissionAdminModule} from './components/views/OnlineAdmissionAdminModule';
import {PublicAdmissionPortal} from './components/views/PublicAdmissionPortal';
import {AiAssistantModule} from './components/views/AiAssistantModule';
import {AnalyticsView} from './components/views/AnalyticsView';
import {AttendanceModule} from './components/views/AttendanceModule';
import {DepartmentCourseModule} from './components/views/DepartmentCourseModule';
import {DesignSystemView} from './components/views/DesignSystemView';
import {ExaminationsModule} from './components/views/ExaminationsModule';
import {FacultyModule} from './components/views/FacultyModule';
import {FeeManagementModule} from './components/views/FeeManagementModule';
import {PaymentsReceiptsModule} from './components/views/PaymentsReceiptsModule';
import {InstitutionCampusModule} from './components/views/InstitutionCampusModule';
import {RoleDashboards} from './components/views/RoleDashboards';
import {StudentProfileView} from './components/views/StudentProfileView';
import {StudentRegistrationForm} from './components/views/StudentRegistrationForm';
import {StudentsSubViews} from './components/views/StudentsSubViews';
import {StudentsView} from './components/views/StudentsView';
import {SupportingPages} from './components/views/SupportingPages';
import {TimetableModule} from './components/views/TimetableModule';
import {WhatsAppModule} from './components/views/WhatsAppModule';
import {canAccessRoute, matchRoute, normalizePathname, type UserRole} from './config/routes';
import {SEED_ADMISSION_LEADS, SEED_COUNSELLORS} from './data/admissionCrmSeed';
import {buildInitialAttendanceSessions, buildInitialCorrectionRequests} from './data/attendanceSeed';
import {SEED_FORM_CONFIGS, SEED_ONLINE_APPLICATIONS} from './data/onlineAdmissionSeed';
import {
  SEED_MANAGED_ROOMS,
  SEED_SUBSTITUTIONS,
  SEED_TIMETABLE_CONFIG,
  SEED_TIMETABLE_PERIODS,
  SEED_UNSCHEDULED_SUBJECTS,
} from './data/timetableSeed';
import {
  SEED_CONCESSIONS as SEED_FEE_CONCESSIONS,
  SEED_FEE_ACTIVITY_LOGS,
  SEED_FEE_ASSIGNMENTS,
  SEED_FEE_CATEGORIES,
  SEED_FEE_STRUCTURES,
  SEED_LEDGER_TRANSACTIONS,
  SEED_REFUNDS as SEED_FEE_REFUNDS,
} from './data/feesSeed';
import {
  SEED_BATCHES,
  SEED_CALENDAR_EVENTS,
  SEED_CAMPUSES,
  SEED_CURRICULUM,
  SEED_DEPARTMENTS,
  SEED_INSTITUTIONS,
  SEED_PROGRAMS,
  SEED_SECTIONS,
  SEED_SEMESTERS,
  SEED_SESSIONS,
  SEED_SUBJECTS,
} from './data/academicOrgSeed';
import {
  INITIAL_ACTIVITY_LOGS,
  INITIAL_ADMIN_USERS,
  INITIAL_AI_KB,
  INITIAL_CONCESSIONS,
  INITIAL_CORRECTIONS,
  INITIAL_EXAM_SCHEDULES,
  INITIAL_FACULTY,
  INITIAL_REFUNDS,
  INITIAL_ROOMS,
  INITIAL_SUBSTITUTIONS,
  INITIAL_WHATSAPP_CONVOS,
  type ActivityLogRecord,
  type AdminUserRecord,
  type AiKnowledgeDoc,
  type AttendanceCorrection,
  type ConcessionRecord,
  type ExamScheduleRecord,
  type FacultyAllocationRecord,
  type FacultyRecord,
  type ProgramRecord,
  type RefundRecord,
  type RoomRecord,
  type SubstitutionRecord,
  type WhatsAppConversation,
} from './data/phase1Data';
import {
  buildInitialAttendance,
  INITIAL_CHAT_THREADS,
  INITIAL_LEADS,
  INITIAL_NOTIFICATIONS,
  INITIAL_STUDENTS,
  INITIAL_TIMETABLE,
  INITIAL_TRANSACTIONS,
} from './data/seedData';
import type {
  AppNotification,
  AttendanceMap,
  CampusId,
  ChatThread,
  CrmLead,
  LeadStage,
  RouteId,
  StudentRecord,
  ThemeMode,
  TimetableSession,
  TransactionRecord,
} from './types';
import type {AdmissionLead, CounsellorProfile} from './types/admissionCrm';
import type {ApplicationFormConfig, OnlineApplication} from './types/onlineAdmission';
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
} from './types/academicOrg';
import {
  DEFAULT_ATTENDANCE_POLICY,
  type AttendanceCorrectionRequest,
  type AttendancePolicy,
  type AttendanceSessionRecord,
} from './types/attendance';
import type {
  ConcessionScholarshipItem,
  FeeActivityLog,
  FeeAssignmentSnapshot,
  FeeCategoryItem,
  FeeStructureItem,
  LedgerTransaction,
  RefundWorkflowItem,
} from './types/fees';
import {computeStudentLedgerSummary, formatINR, generateReceiptNumber} from './utils/feesLogic';
import type {
  ManagedRoom,
  TimetableConfig,
  TimetablePeriod,
  TimetableSubstitution,
} from './types/timetable';
import type {DependencyContext} from './utils/academicOrgLogic';
import {
  applyCorrectionToSessions,
  computeStudentAttendanceMetrics,
  syncSessionsToLegacyAttendanceMap,
  syncStudentsAttendanceRates,
} from './utils/attendanceLogic';
import {computeFeeStatus} from './utils/campusLogic';
import {convertPeriodToLegacySession} from './utils/timetableLogic';
import {
  SEED_EXAM_SCHEDULES,
  SEED_EXAM_TYPES,
  SEED_GRADING_CONFIG,
  SEED_MARK_ENTRIES,
  SEED_SHEET_STATES,
} from './data/examsSeed';
import type {
  ExamScheduleItem,
  ExamTypeItem,
  GradingConfig,
  MarksSheetState,
  ProcessedStudentResult,
  StudentMarkEntry,
} from './types/exams';
import {processStudentSemesterResult} from './utils/examsLogic';
import {
  DEFAULT_WA_CONFIG,
  SEED_WA_CAMPAIGNS,
  SEED_WA_CONVERSATIONS,
  SEED_WA_LOGS,
  SEED_WA_RULES,
  SEED_WA_RULE_HISTORY,
  SEED_WA_TEMPLATES,
} from './data/whatsappSeed';
import type {
  WaAutomationRule,
  WaCampaign,
  WaConversation,
  WaIntegrationConfig,
  WaMessageLog,
  WaRuleExecutionHistory,
  WaTemplate,
} from './types/whatsapp';
import {evaluateAutomationRules} from './utils/whatsappLogic';
import {
  DEFAULT_AI_CONFIG,
  DEFAULT_AI_WIDGET_CONFIG,
  SEED_AI_CATEGORIES,
  SEED_AI_SOURCES,
  SEED_AI_THREADS,
} from './data/aiAssistantSeed';
import type {
  AiAssistantConfig,
  AiConversationThread,
  AiKnowledgeCategory,
  AiKnowledgeSource,
  AiWidgetConfig,
} from './types/aiAssistant';
import {
  DEFAULT_SYSTEM_SETTINGS,
  SEED_AUDIT_LOGS,
  SEED_MANAGED_USERS,
  SEED_ROLES,
} from './data/rbacSeed';
import type {
  AuditLogEntry,
  ManagedUser,
  RoleDefinition,
  SystemSettingsState,
} from './types/rbac';
import {createAuditEntry, hasModulePermission, routePathToModuleKey} from './utils/rbacLogic';

function buildSeedProcessedResults(): ProcessedStudentResult[] {
  const uniqueIds = Array.from(new Set(SEED_MARK_ENTRIES.map((m) => m.studentId)));
  return uniqueIds.map((sid) => {
    const stu = INITIAL_STUDENTS.find((s) => s.id === sid);
    const anyEntry = SEED_MARK_ENTRIES.find((m) => m.studentId === sid)!;
    const processed = processStudentSemesterResult({
      studentId: sid,
      rollNo: stu?.rollNo ?? anyEntry.rollNo,
      admissionNo: stu?.admissionNo ?? stu?.rollNo ?? anyEntry.rollNo,
      studentName: stu?.name ?? anyEntry.studentName,
      program: stu?.program ?? 'B.Tech Computer Science',
      campusId: stu?.campusId ?? 'main',
      semester: stu?.semester ?? 'Sem 5',
      section: stu?.section ?? 'A',
      academicSession: '2026–27',
      examName: 'End Semester · Dec 2026',
      schedules: SEED_EXAM_SCHEDULES,
      entries: SEED_MARK_ENTRIES,
      config: SEED_GRADING_CONFIG,
      priorCgpa: sid === 'stu-1001' ? 8.6 : sid === 'stu-1002' ? 9.1 : 6.4,
      priorCredits: 80,
    });
    if (sid === 'stu-1001') {
      return {
        ...processed,
        workflowStage: 'Published',
        publishedAt: '2026-12-27',
        publishedBy: 'Super Admin',
        auditTrail: [
          ...processed.auditTrail,
          {id: 'ea-seed-1', timestamp: '2026-12-27 12:00', actor: 'Dr. Kavita Rao', fromStage: 'Draft', toStage: 'Submitted', note: 'Submitted Sem 5 consolidated marks.'},
          {id: 'ea-seed-2', timestamp: '2026-12-27 14:30', actor: 'Campus Admin', fromStage: 'Submitted', toStage: 'Verified', note: 'Verified against physical scripts.'},
          {id: 'ea-seed-3', timestamp: '2026-12-27 16:00', actor: 'Super Admin', fromStage: 'Verified', toStage: 'Approved', note: 'Approved by Examination Board.'},
          {id: 'ea-seed-4', timestamp: '2026-12-27 18:10', actor: 'Super Admin', fromStage: 'Approved', toStage: 'Published', note: 'Published to Student & Parent Portals.'},
        ],
      };
    }
    if (sid === 'stu-1002') {
      return {...processed, workflowStage: 'Verified'};
    }
    return processed;
  });
}

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const ROUTE_ID_TO_PATH: Record<RouteId, string> = {
  overview: '/dashboard',
  crm: '/admissions/pipeline',
  students: '/students',
  'student-profile': '/students/stu-1001',
  admissions: '/students/new',
  attendance: '/attendance/mark',
  timetable: '/timetable',
  finance: '/finance/transactions',
  chatbot: '/ai/playground',
  analytics: '/dashboard/analytics',
  'design-system': '/admin/design-system',
  settings: '/admin/settings',
};

export default function App() {
  const [pathname, setPathname] = useState<string>(() => normalizePathname(window.location.pathname));
  const [role, setRole] = useState<UserRole>(() => readStored<UserRole>('gv-role', 'Super Admin'));
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('gv-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });
  const [campusId, setCampusId] = useState<CampusId>(() => readStored<CampusId>('gv-campus', 'all'));
  const [session, setSession] = useState<string>(() => readStored<string>('gv-session', '2026–27'));

  // Core Turn 1 repositories
  const [students, setStudents] = useState<StudentRecord[]>(() => readStored('gv-students', INITIAL_STUDENTS));
  const [leads, setLeads] = useState<CrmLead[]>(() => readStored('gv-leads', INITIAL_LEADS));
  const [timetable, setTimetable] = useState<TimetableSession[]>(() => readStored('gv-timetable', INITIAL_TIMETABLE));
  const [transactions, setTransactions] = useState<TransactionRecord[]>(() => readStored('gv-transactions', INITIAL_TRANSACTIONS));
  const [attendance, setAttendance] = useState<AttendanceMap>(() => readStored('gv-attendance', buildInitialAttendance()));
  const [notifications, setNotifications] = useState<AppNotification[]>(() => readStored('gv-notifications', INITIAL_NOTIFICATIONS));
  const [chatThreads, setChatThreads] = useState<ChatThread[]>(() => readStored('gv-chat-threads', INITIAL_CHAT_THREADS));

  // Modules 01, 02, 03 repositories
  const [institutions, setInstitutions] = useState<OrgInstitution[]>(() => readStored('gv-org-institutions', SEED_INSTITUTIONS));
  const [campuses, setCampuses] = useState<OrgCampus[]>(() => readStored('gv-org-campuses', SEED_CAMPUSES));
  const [departments, setDepartments] = useState<OrgDepartment[]>(() => readStored('gv-org-departments', SEED_DEPARTMENTS));
  const [programs, setPrograms] = useState<OrgProgram[]>(() => readStored('gv-org-programs', SEED_PROGRAMS));
  const [subjects, setSubjects] = useState<OrgSubject[]>(() => readStored('gv-org-subjects', SEED_SUBJECTS));
  const [curriculum, setCurriculum] = useState<CurriculumEntry[]>(() => readStored('gv-org-curriculum', SEED_CURRICULUM));
  const [orgSessions, setOrgSessions] = useState<OrgSession[]>(() => readStored('gv-org-sessions', SEED_SESSIONS));
  const [batches, setBatches] = useState<OrgBatch[]>(() => readStored('gv-org-batches', SEED_BATCHES));
  const [semesters, setSemesters] = useState<OrgSemester[]>(() => readStored('gv-org-semesters', SEED_SEMESTERS));
  const [sections, setSections] = useState<OrgSection[]>(() => readStored('gv-org-sections', SEED_SECTIONS));
  const [calendarEvents, setCalendarEvents] = useState<OrgCalendarEvent[]>(() => readStored('gv-org-calendar', SEED_CALENDAR_EVENTS));

  // Other Phase 1 repositories
  const [faculty, setFaculty] = useState<FacultyRecord[]>(() => readStored('gv-faculty', INITIAL_FACULTY));
  const [facultyAllocations, setFacultyAllocations] = useState<FacultyAllocationRecord[]>(() =>
    readStored('gv-faculty-allocations', []),
  );
  const [corrections, setCorrections] = useState<AttendanceCorrection[]>(() => readStored('gv-corrections', INITIAL_CORRECTIONS));
  const [attendanceSessions, setAttendanceSessions] = useState<AttendanceSessionRecord[]>(() =>
    readStored('gv-attendance-sessions', buildInitialAttendanceSessions(INITIAL_STUDENTS)),
  );
  const [attendanceCorrections, setAttendanceCorrections] = useState<AttendanceCorrectionRequest[]>(() =>
    readStored('gv-attendance-corrections', buildInitialCorrectionRequests(INITIAL_STUDENTS)),
  );
  const [attendancePolicy, setAttendancePolicy] = useState<AttendancePolicy>(() =>
    readStored('gv-attendance-policy', DEFAULT_ATTENDANCE_POLICY),
  );
  const [rooms] = useState<RoomRecord[]>(() => readStored('gv-rooms', INITIAL_ROOMS));
  const [substitutions, setSubstitutions] = useState<SubstitutionRecord[]>(() => readStored('gv-substitutions', INITIAL_SUBSTITUTIONS));
  const [ttPeriods, setTtPeriods] = useState<TimetablePeriod[]>(() =>
    readStored('gv-tt-periods', SEED_TIMETABLE_PERIODS),
  );
  const [ttConfig, setTtConfig] = useState<TimetableConfig>(() =>
    readStored('gv-tt-config', SEED_TIMETABLE_CONFIG),
  );
  const [managedRooms, setManagedRooms] = useState<ManagedRoom[]>(() =>
    readStored('gv-tt-rooms', SEED_MANAGED_ROOMS),
  );
  const [ttSubstitutions, setTtSubstitutions] = useState<TimetableSubstitution[]>(() =>
    readStored('gv-tt-subs', SEED_SUBSTITUTIONS),
  );
  const [concessions, setConcessions] = useState<ConcessionRecord[]>(() => readStored('gv-concessions', INITIAL_CONCESSIONS));
  const [refunds, setRefunds] = useState<RefundRecord[]>(() => readStored('gv-refunds', INITIAL_REFUNDS));
  const [feeCategories, setFeeCategories] = useState<FeeCategoryItem[]>(() => readStored('gv-fee-categories', SEED_FEE_CATEGORIES));
  const [feeStructures, setFeeStructures] = useState<FeeStructureItem[]>(() => readStored('gv-fee-structures', SEED_FEE_STRUCTURES));
  const [feeAssignments, setFeeAssignments] = useState<FeeAssignmentSnapshot[]>(() => readStored('gv-fee-assignments', SEED_FEE_ASSIGNMENTS));
  const [feeConcessions, setFeeConcessions] = useState<ConcessionScholarshipItem[]>(() => readStored('gv-fee-concessions', SEED_FEE_CONCESSIONS));
  const [feeLedger, setFeeLedger] = useState<LedgerTransaction[]>(() => readStored('gv-fee-ledger', SEED_LEDGER_TRANSACTIONS));
  const [feeRefunds, setFeeRefunds] = useState<RefundWorkflowItem[]>(() => readStored('gv-fee-refunds', SEED_FEE_REFUNDS));
  const [feeActivityLogs, setFeeActivityLogs] = useState<FeeActivityLog[]>(() => readStored('gv-fee-logs', SEED_FEE_ACTIVITY_LOGS));
  const [examSchedules, setExamSchedules] = useState<ExamScheduleRecord[]>(() => readStored('gv-exam-schedules', INITIAL_EXAM_SCHEDULES));
  const [examTypes, setExamTypes] = useState<ExamTypeItem[]>(() => readStored('gv-exam-types', SEED_EXAM_TYPES));
  const [examSchedulesV2, setExamSchedulesV2] = useState<ExamScheduleItem[]>(() => readStored('gv-exam-schedules-v2', SEED_EXAM_SCHEDULES));
  const [examMarkEntries, setExamMarkEntries] = useState<StudentMarkEntry[]>(() => readStored('gv-exam-marks', SEED_MARK_ENTRIES));
  const [examSheetStates, setExamSheetStates] = useState<Record<string, MarksSheetState>>(() => readStored('gv-exam-sheets', SEED_SHEET_STATES));
  const [examGradingConfig, setExamGradingConfig] = useState<GradingConfig>(() => readStored('gv-exam-grading', SEED_GRADING_CONFIG));
  const [examResults, setExamResults] = useState<ProcessedStudentResult[]>(() => readStored('gv-exam-results', buildSeedProcessedResults()));
  const [waConvos, setWaConvos] = useState<WhatsAppConversation[]>(() => readStored('gv-wa-convos', INITIAL_WHATSAPP_CONVOS));
  const [waConversations, setWaConversations] = useState<WaConversation[]>(() => readStored('gv-wa-conversations', SEED_WA_CONVERSATIONS));
  const [waTemplates, setWaTemplates] = useState<WaTemplate[]>(() => readStored('gv-wa-templates', SEED_WA_TEMPLATES));
  const [waCampaigns, setWaCampaigns] = useState<WaCampaign[]>(() => readStored('gv-wa-campaigns', SEED_WA_CAMPAIGNS));
  const [waRules, setWaRules] = useState<WaAutomationRule[]>(() => readStored('gv-wa-rules', SEED_WA_RULES));
  const [waLogs, setWaLogs] = useState<WaMessageLog[]>(() => readStored('gv-wa-logs', SEED_WA_LOGS));
  const [waRuleHistory, setWaRuleHistory] = useState<WaRuleExecutionHistory[]>(() => readStored('gv-wa-rule-history', SEED_WA_RULE_HISTORY));
  const [waConfig, setWaConfig] = useState<WaIntegrationConfig>(() => readStored('gv-wa-config', DEFAULT_WA_CONFIG));
  const [aiDocs, setAiDocs] = useState<AiKnowledgeDoc[]>(() => readStored('gv-ai-docs', INITIAL_AI_KB));
  const [aiCategories, setAiCategories] = useState<AiKnowledgeCategory[]>(() => readStored('gv-ai-categories', SEED_AI_CATEGORIES));
  const [aiSources, setAiSources] = useState<AiKnowledgeSource[]>(() => readStored('gv-ai-sources', SEED_AI_SOURCES));
  const [aiThreads, setAiThreads] = useState<AiConversationThread[]>(() => readStored('gv-ai-threads', SEED_AI_THREADS));
  const [aiConfig, setAiConfig] = useState<AiAssistantConfig>(() => readStored('gv-ai-config', DEFAULT_AI_CONFIG));
  const [aiWidgetConfig, setAiWidgetConfig] = useState<AiWidgetConfig>(() => readStored('gv-ai-widget-config', DEFAULT_AI_WIDGET_CONFIG));
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>(() => readStored('gv-admin-users', INITIAL_ADMIN_USERS));
  const [activityLogs, setActivityLogs] = useState<ActivityLogRecord[]>(() => readStored('gv-activity-logs', INITIAL_ACTIVITY_LOGS));
  const [rbacRoles, setRbacRoles] = useState<RoleDefinition[]>(() => readStored('gv-rbac-roles', SEED_ROLES));
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>(() => readStored('gv-managed-users', SEED_MANAGED_USERS));
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => readStored('gv-audit-logs', SEED_AUDIT_LOGS));
  const [systemSettings, setSystemSettings] = useState<SystemSettingsState>(() => readStored('gv-system-settings', DEFAULT_SYSTEM_SETTINGS));
  const [admissionLeads, setAdmissionLeads] = useState<AdmissionLead[]>(() => readStored('gv-admission-leads', SEED_ADMISSION_LEADS));
  const [counsellors, setCounsellors] = useState<CounsellorProfile[]>(() => readStored('gv-counsellors', SEED_COUNSELLORS));
  const [formConfigs, setFormConfigs] = useState<ApplicationFormConfig[]>(() => readStored('gv-form-configs', SEED_FORM_CONFIGS));
  const [onlineApplications, setOnlineApplications] = useState<OnlineApplication[]>(() => readStored('gv-online-applications', SEED_ONLINE_APPLICATIONS));

  const [paymentStudentId, setPaymentStudentId] = useState<string | null>(null);
  const [toast, setToast] = useState<{id: string; message: string; tone?: 'success' | 'error' | 'info'} | null>(null);

  // Live-synced student fee totals from the integer-paise Fee Ledger (single source of truth)
  const syncedStudents = useMemo(() => {
    const todayISO = new Date().toISOString().slice(0, 10);
    return students.map((stu) => {
      const stuAssigns = feeAssignments.filter((a) => a.studentId === stu.id);
      if (stuAssigns.length === 0) return stu;
      let totalPaise = 0;
      let paidPaise = 0;
      for (const a of stuAssigns) {
        const s = computeStudentLedgerSummary(a, feeLedger, todayISO);
        totalPaise += s.netPayablePaise;
        paidPaise += s.effectivePaidPaise;
      }
      const nextTotal = Math.round(totalPaise / 100);
      const nextPaid = Math.round(paidPaise / 100);
      return {
        ...stu,
        feeTotal: nextTotal,
        feePaid: nextPaid,
        feeStatus: computeFeeStatus(nextTotal, nextPaid),
      };
    });
  }, [students, feeAssignments, feeLedger]);

  // Sync popstate for browser back/forward
  useEffect(() => {
    const onPop = () => setPathname(normalizePathname(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((nextRawPath: string) => {
    const next = normalizePathname(nextRawPath);
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    setPathname(next);
    window.scrollTo({top: 0});
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('gv-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('gv-role', JSON.stringify(role));
      localStorage.setItem('gv-campus', JSON.stringify(campusId));
      localStorage.setItem('gv-session', JSON.stringify(session));
      localStorage.setItem('gv-students', JSON.stringify(students));
      localStorage.setItem('gv-leads', JSON.stringify(leads));
      localStorage.setItem('gv-timetable', JSON.stringify(timetable));
      localStorage.setItem('gv-transactions', JSON.stringify(transactions));
      localStorage.setItem('gv-attendance', JSON.stringify(attendance));
      localStorage.setItem('gv-notifications', JSON.stringify(notifications));
      localStorage.setItem('gv-chat-threads', JSON.stringify(chatThreads));
      localStorage.setItem('gv-org-institutions', JSON.stringify(institutions));
      localStorage.setItem('gv-org-campuses', JSON.stringify(campuses));
      localStorage.setItem('gv-org-departments', JSON.stringify(departments));
      localStorage.setItem('gv-org-programs', JSON.stringify(programs));
      localStorage.setItem('gv-org-subjects', JSON.stringify(subjects));
      localStorage.setItem('gv-org-curriculum', JSON.stringify(curriculum));
      localStorage.setItem('gv-org-sessions', JSON.stringify(orgSessions));
      localStorage.setItem('gv-org-batches', JSON.stringify(batches));
      localStorage.setItem('gv-org-semesters', JSON.stringify(semesters));
      localStorage.setItem('gv-org-sections', JSON.stringify(sections));
      localStorage.setItem('gv-org-calendar', JSON.stringify(calendarEvents));
      localStorage.setItem('gv-faculty', JSON.stringify(faculty));
      localStorage.setItem('gv-faculty-allocations', JSON.stringify(facultyAllocations));
      localStorage.setItem('gv-corrections', JSON.stringify(corrections));
      localStorage.setItem('gv-attendance-sessions', JSON.stringify(attendanceSessions));
      localStorage.setItem('gv-attendance-corrections', JSON.stringify(attendanceCorrections));
      localStorage.setItem('gv-attendance-policy', JSON.stringify(attendancePolicy));
      localStorage.setItem('gv-substitutions', JSON.stringify(substitutions));
      localStorage.setItem('gv-tt-periods', JSON.stringify(ttPeriods));
      localStorage.setItem('gv-tt-config', JSON.stringify(ttConfig));
      localStorage.setItem('gv-tt-rooms', JSON.stringify(managedRooms));
      localStorage.setItem('gv-tt-subs', JSON.stringify(ttSubstitutions));
      localStorage.setItem('gv-concessions', JSON.stringify(concessions));
      localStorage.setItem('gv-refunds', JSON.stringify(refunds));
      localStorage.setItem('gv-fee-categories', JSON.stringify(feeCategories));
      localStorage.setItem('gv-fee-structures', JSON.stringify(feeStructures));
      localStorage.setItem('gv-fee-assignments', JSON.stringify(feeAssignments));
      localStorage.setItem('gv-fee-concessions', JSON.stringify(feeConcessions));
      localStorage.setItem('gv-fee-ledger', JSON.stringify(feeLedger));
      localStorage.setItem('gv-fee-refunds', JSON.stringify(feeRefunds));
      localStorage.setItem('gv-fee-logs', JSON.stringify(feeActivityLogs));
      localStorage.setItem('gv-exam-schedules', JSON.stringify(examSchedules));
      localStorage.setItem('gv-exam-types', JSON.stringify(examTypes));
      localStorage.setItem('gv-exam-schedules-v2', JSON.stringify(examSchedulesV2));
      localStorage.setItem('gv-exam-marks', JSON.stringify(examMarkEntries));
      localStorage.setItem('gv-exam-sheets', JSON.stringify(examSheetStates));
      localStorage.setItem('gv-exam-grading', JSON.stringify(examGradingConfig));
      localStorage.setItem('gv-exam-results', JSON.stringify(examResults));
      localStorage.setItem('gv-wa-convos', JSON.stringify(waConvos));
      localStorage.setItem('gv-wa-conversations', JSON.stringify(waConversations));
      localStorage.setItem('gv-wa-templates', JSON.stringify(waTemplates));
      localStorage.setItem('gv-wa-campaigns', JSON.stringify(waCampaigns));
      localStorage.setItem('gv-wa-rules', JSON.stringify(waRules));
      localStorage.setItem('gv-wa-logs', JSON.stringify(waLogs));
      localStorage.setItem('gv-wa-rule-history', JSON.stringify(waRuleHistory));
      localStorage.setItem('gv-wa-config', JSON.stringify(waConfig));
      localStorage.setItem('gv-ai-docs', JSON.stringify(aiDocs));
      localStorage.setItem('gv-ai-categories', JSON.stringify(aiCategories));
      localStorage.setItem('gv-ai-sources', JSON.stringify(aiSources));
      localStorage.setItem('gv-ai-threads', JSON.stringify(aiThreads));
      localStorage.setItem('gv-ai-config', JSON.stringify(aiConfig));
      localStorage.setItem('gv-ai-widget-config', JSON.stringify(aiWidgetConfig));
      localStorage.setItem('gv-admin-users', JSON.stringify(adminUsers));
      localStorage.setItem('gv-activity-logs', JSON.stringify(activityLogs));
      localStorage.setItem('gv-rbac-roles', JSON.stringify(rbacRoles));
      localStorage.setItem('gv-managed-users', JSON.stringify(managedUsers));
      localStorage.setItem('gv-audit-logs', JSON.stringify(auditLogs));
      localStorage.setItem('gv-system-settings', JSON.stringify(systemSettings));
      localStorage.setItem('gv-admission-leads', JSON.stringify(admissionLeads));
      localStorage.setItem('gv-counsellors', JSON.stringify(counsellors));
      localStorage.setItem('gv-form-configs', JSON.stringify(formConfigs));
      localStorage.setItem('gv-online-applications', JSON.stringify(onlineApplications));
    } catch {
      // ignore quota errors
    }
  }, [
    role,
    campusId,
    session,
    students,
    leads,
    timetable,
    transactions,
    attendance,
    notifications,
    chatThreads,
    institutions,
    campuses,
    departments,
    programs,
    subjects,
    curriculum,
    orgSessions,
    batches,
    semesters,
    sections,
    calendarEvents,
    faculty,
    facultyAllocations,
    corrections,
    attendanceSessions,
    attendanceCorrections,
    attendancePolicy,
    substitutions,
    ttPeriods,
    ttConfig,
    managedRooms,
    ttSubstitutions,
    concessions,
    refunds,
    feeCategories,
    feeStructures,
    feeAssignments,
    feeConcessions,
    feeLedger,
    feeRefunds,
    feeActivityLogs,
    examSchedules,
    examTypes,
    examSchedulesV2,
    examMarkEntries,
    examSheetStates,
    examGradingConfig,
    examResults,
    waConvos,
    waConversations,
    waTemplates,
    waCampaigns,
    waRules,
    waLogs,
    waRuleHistory,
    waConfig,
    aiDocs,
    aiCategories,
    aiSources,
    aiThreads,
    aiConfig,
    aiWidgetConfig,
    adminUsers,
    activityLogs,
    rbacRoles,
    managedUsers,
    auditLogs,
    systemSettings,
    admissionLeads,
    counsellors,
    formConfigs,
    onlineApplications,
  ]);

  useEffect(() => {
    if (systemSettings.brandColor) {
      document.documentElement.style.setProperty('--primary', systemSettings.brandColor);
    }
    if (systemSettings.institutionName) {
      document.title = systemSettings.institutionName;
    }
  }, [systemSettings.brandColor, systemSettings.institutionName]);

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({id: String(Date.now()), message, tone});
  }, []);

  const matched = useMemo(() => matchRoute(pathname), [pathname]);
  const allowed = useMemo(() => {
    if (matched.route.path === '/dashboard' || matched.route.standalone || matched.route.section === 'support') {
      return canAccessRoute(matched.route, role);
    }
    const modKey = routePathToModuleKey(matched.route.path);
    if (modKey) {
      return hasModulePermission(rbacRoles, role, modKey, 'view');
    }
    return canAccessRoute(matched.route, role);
  }, [matched.route, rbacRoles, role]);

  const depCtx: DependencyContext = useMemo(
    () => ({
      campuses,
      departments,
      programs,
      subjects,
      sessions: orgSessions,
      batches,
      semesters,
      sections,
      students,
      faculty,
      leads,
      transactions,
    }),
    [campuses, departments, programs, subjects, orgSessions, batches, semesters, sections, students, faculty, leads, transactions],
  );

  const facultyNames = useMemo(
    () => faculty.filter((f) => f.status !== 'Inactive').map((f) => f.name),
    [faculty],
  );

  const pendingAttendanceCorrectionsCount = useMemo(
    () => attendanceCorrections.filter((c) => c.status === 'Pending').length,
    [attendanceCorrections],
  );

  const campusAttendanceAvg = useMemo(
    () => (students.length ? students.reduce((sum, s) => sum + s.attendanceRate, 0) / students.length : 0),
    [students],
  );

  // Adapt OrgProgram to ProgramRecord for AdmissionsSubViews seat allocation
  const legacyPrograms: ProgramRecord[] = useMemo(
    () =>
      programs.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        department: departments.find((d) => d.id === p.departmentId)?.name ?? 'General',
        level: p.level === 'PhD' ? 'PG' : p.level,
        duration: p.duration,
        intake: p.sanctionedSeats,
        tuition: p.tuition,
      })),
    [programs, departments],
  );

  const handleRecordPayment = (txn: TransactionRecord) => {
    setTransactions((prev) => [txn, ...prev]);
    setStudents((prev) =>
      prev.map((stu) => {
        if (stu.id !== txn.studentId) return stu;
        const nextPaid = stu.feePaid + txn.amount;
        return {...stu, feePaid: nextPaid, feeStatus: computeFeeStatus(stu.feeTotal, nextPaid)};
      }),
    );
  };

  const handleResetDemoData = () => {
    setStudents(INITIAL_STUDENTS);
    setLeads(INITIAL_LEADS);
    setTimetable(INITIAL_TIMETABLE);
    setTransactions(INITIAL_TRANSACTIONS);
    setAttendance(buildInitialAttendance());
    setNotifications(INITIAL_NOTIFICATIONS);
    setChatThreads(INITIAL_CHAT_THREADS);
    setInstitutions(SEED_INSTITUTIONS);
    setCampuses(SEED_CAMPUSES);
    setDepartments(SEED_DEPARTMENTS);
    setPrograms(SEED_PROGRAMS);
    setSubjects(SEED_SUBJECTS);
    setCurriculum(SEED_CURRICULUM);
    setOrgSessions(SEED_SESSIONS);
    setBatches(SEED_BATCHES);
    setSemesters(SEED_SEMESTERS);
    setSections(SEED_SECTIONS);
    setCalendarEvents(SEED_CALENDAR_EVENTS);
    setFaculty(INITIAL_FACULTY);
    setFacultyAllocations([]);
    setCorrections(INITIAL_CORRECTIONS);
    setAttendanceSessions(buildInitialAttendanceSessions(INITIAL_STUDENTS));
    setAttendanceCorrections(buildInitialCorrectionRequests(INITIAL_STUDENTS));
    setAttendancePolicy(DEFAULT_ATTENDANCE_POLICY);
    setSubstitutions(INITIAL_SUBSTITUTIONS);
    setTtPeriods(SEED_TIMETABLE_PERIODS);
    setTtConfig(SEED_TIMETABLE_CONFIG);
    setManagedRooms(SEED_MANAGED_ROOMS);
    setTtSubstitutions(SEED_SUBSTITUTIONS);
    setConcessions(INITIAL_CONCESSIONS);
    setRefunds(INITIAL_REFUNDS);
    setFeeCategories(SEED_FEE_CATEGORIES);
    setFeeStructures(SEED_FEE_STRUCTURES);
    setFeeAssignments(SEED_FEE_ASSIGNMENTS);
    setFeeConcessions(SEED_FEE_CONCESSIONS);
    setFeeLedger(SEED_LEDGER_TRANSACTIONS);
    setFeeRefunds(SEED_FEE_REFUNDS);
    setFeeActivityLogs(SEED_FEE_ACTIVITY_LOGS);
    setExamSchedules(INITIAL_EXAM_SCHEDULES);
    setExamTypes(SEED_EXAM_TYPES);
    setExamSchedulesV2(SEED_EXAM_SCHEDULES);
    setExamMarkEntries(SEED_MARK_ENTRIES);
    setExamSheetStates(SEED_SHEET_STATES);
    setExamGradingConfig(SEED_GRADING_CONFIG);
    setExamResults(buildSeedProcessedResults());
    setWaConvos(INITIAL_WHATSAPP_CONVOS);
    setWaConversations(SEED_WA_CONVERSATIONS);
    setWaTemplates(SEED_WA_TEMPLATES);
    setWaCampaigns(SEED_WA_CAMPAIGNS);
    setWaRules(SEED_WA_RULES);
    setWaLogs(SEED_WA_LOGS);
    setWaRuleHistory(SEED_WA_RULE_HISTORY);
    setWaConfig(DEFAULT_WA_CONFIG);
    setAiDocs(INITIAL_AI_KB);
    setAiCategories(SEED_AI_CATEGORIES);
    setAiSources(SEED_AI_SOURCES);
    setAiThreads(SEED_AI_THREADS);
    setAiConfig(DEFAULT_AI_CONFIG);
    setAiWidgetConfig(DEFAULT_AI_WIDGET_CONFIG);
    setAdminUsers(INITIAL_ADMIN_USERS);
    setActivityLogs(INITIAL_ACTIVITY_LOGS);
    setRbacRoles(SEED_ROLES);
    setManagedUsers(SEED_MANAGED_USERS);
    setAuditLogs(SEED_AUDIT_LOGS);
    setSystemSettings(DEFAULT_SYSTEM_SETTINGS);
    setAdmissionLeads(SEED_ADMISSION_LEADS);
    setCounsellors(SEED_COUNSELLORS);
    setFormConfigs(SEED_FORM_CONFIGS);
    setOnlineApplications(SEED_ONLINE_APPLICATIONS);
    setCampusId('all');
    setSession('2026–27');
    notify('Workspace restored to default seed data.', 'info');
  };

  // Propagate attendance session submit/edit/lock/correction to all dependent modules
  const propagateAttendanceChange = useCallback(
    (nextSessions: AttendanceSessionRecord[], policyToUse: AttendancePolicy, eventLabel: string, checkAlerts: boolean) => {
      setAttendanceSessions(nextSessions);
      setAttendance((prev) => syncSessionsToLegacyAttendanceMap(nextSessions, prev));
      setStudents((prevStudents) => {
        const synced = syncStudentsAttendanceRates(prevStudents, nextSessions, policyToUse);
        if (checkAlerts) {
          const newlyShort = synced.filter((stu) => {
            const m = computeStudentAttendanceMetrics(stu.id, nextSessions, policyToUse);
            return m.conducted > 0 && m.percentage < policyToUse.thresholdPercent;
          });
          setNotifications((prevNotifs) => {
            const alerts: AppNotification[] = [
              {
                id: `notif-att-${Date.now()}`,
                title: eventLabel,
                description: `Updated student profiles, analytics, and faculty dashboard (${newlyShort.length} student(s) currently below ${policyToUse.thresholdPercent}%).`,
                time: 'Just now',
                category: 'Attendance',
                read: false,
                targetRoute: 'attendance',
              },
            ];
            return [...alerts, ...prevNotifs.slice(0, 24)];
          });
        }
        return synced;
      });
    },
    [],
  );

  const selectedStudent =
    matched.route.path === '/students/:id' || matched.route.path === '/students/:id/edit'
      ? students.find((s) => s.id === matched.params.id) ?? null
      : null;
  const selectedFaculty = matched.route.path === '/faculty/:id'
    ? faculty.find((f) => f.id === matched.params.id) ?? null
    : null;
  const selectedEntityLabel = selectedStudent?.name ?? selectedFaculty?.name;

  // Render standalone auth / public form / portal pages outside AppShell
  if (matched.route.standalone) {
    if (matched.route.path === '/apply/:formSlug' || matched.route.path === '/application-status') {
      return (
        <>
          <PublicAdmissionPortal
            mode={matched.route.path === '/application-status' ? 'status' : 'form'}
            formSlug={matched.params.formSlug}
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            formConfigs={formConfigs}
            campuses={campuses}
            programs={programs}
            applications={onlineApplications}
            onUpsertApplication={(saved) => {
              setOnlineApplications((prev) => {
                const exists = prev.some((a) => a.id === saved.id);
                return exists ? prev.map((a) => (a.id === saved.id ? saved : a)) : [saved, ...prev];
              });
            }}
            onNavigate={navigate}
            onNotify={notify}
          />
          <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
        </>
      );
    }
    return (
      <>
        <SupportingPages
          path={matched.route.path}
          formSlug={matched.params.formSlug}
          students={syncedStudents}
          leads={leads}
          notifications={notifications}
          publishedTimetable={ttConfig.status === 'Published' ? timetable : []}
          timetablePublished={ttConfig.status === 'Published'}
          publishedResults={examResults.filter((r) => r.workflowStage === 'Published')}
          pendingCorrectionsCount={pendingAttendanceCorrectionsCount}
          onMarkAllNotificationsRead={() => setNotifications((prev) => prev.map((n) => ({...n, read: true})))}
          onAddLead={(lead) => setLeads((prev) => [lead, ...prev])}
          onNavigate={navigate}
          onNotify={notify}
        />
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const renderContent = () => {
    if (matched.notFound) {
      return (
        <div className="py-16 max-w-lg mx-auto text-center space-y-4">
          <p className="text-[12px] font-mono font-semibold text-[var(--primary)]">404</p>
          <h1 className="text-[22px] font-semibold">Page Not Found</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            No module or screen matches <span className="font-mono text-[var(--text-primary)]">{matched.pathname}</span>. Check the URL or return to your dashboard.
          </p>
          <div className="pt-2 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="h-9 px-4 rounded-md bg-[var(--primary)] text-white text-[13px] font-medium hover:opacity-90"
            >
              Go to dashboard
            </button>
            <button
              type="button"
              onClick={() => window.history.back()}
              className="h-9 px-4 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-medium hover:bg-[var(--bg-hover)]"
            >
              Go back
            </button>
          </div>
        </div>
      );
    }

    if (!allowed) {
      return (
        <SupportingPages
          path="/access-denied"
          students={students}
          leads={leads}
          notifications={notifications}
          pendingCorrectionsCount={pendingAttendanceCorrectionsCount}
          onMarkAllNotificationsRead={() => setNotifications((prev) => prev.map((n) => ({...n, read: true})))}
          onAddLead={(lead) => setLeads((prev) => [lead, ...prev])}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    const rPath = matched.route.path;

    // Overview — separate role-based dashboards
    if (rPath === '/dashboard') {
      return (
        <RoleDashboards
          role={role}
          onRoleChange={(nextRole) => {
            setRole(nextRole);
            notify(`Switched dashboard view to ${nextRole}.`, 'info');
          }}
          campusId={campusId}
          session={session}
          theme={theme}
          settings={systemSettings}
          students={syncedStudents}
          faculty={faculty}
          facultyAllocations={facultyAllocations}
          campuses={campuses}
          departments={departments}
          programs={programs}
          calendarEvents={calendarEvents}
          admissionLeads={admissionLeads}
          onlineApplications={onlineApplications}
          timetable={timetable}
          attendanceCorrections={attendanceCorrections}
          feeLedger={feeLedger}
          feeRefunds={feeRefunds}
          examSchedules={examSchedulesV2}
          examResults={examResults}
          auditLogs={auditLogs}
          notifications={notifications}
          onNavigate={navigate}
          onOpenStudent={(id) => navigate(`/students/${id}`)}
        />
      );
    }
    if (rPath === '/dashboard/analytics') {
      return (
        <AnalyticsView
          theme={theme}
          session={session}
          students={syncedStudents}
          admissionLeads={admissionLeads}
          onlineApplications={onlineApplications}
          feeLedger={feeLedger}
          examResults={examResults}
          currency={systemSettings.currency}
        />
      );
    }

    // Module 01: Institution & Campus Management
    if (rPath === '/institutions' || rPath === '/campuses') {
      return (
        <InstitutionCampusModule
          path={rPath}
          theme={theme}
          activeCampusId={campusId}
          onCampusSwitch={setCampusId}
          institutions={institutions}
          onInstitutionsChange={setInstitutions}
          campuses={campuses}
          onCampusesChange={setCampuses}
          depCtx={depCtx}
          transactions={transactions}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Module 02: Department, Program, Subject & Curriculum Management
    if (rPath === '/departments' || rPath === '/programs' || rPath === '/subjects' || rPath === '/curriculum') {
      return (
        <DepartmentCourseModule
          path={rPath}
          campuses={campuses}
          departments={departments}
          onDepartmentsChange={setDepartments}
          programs={programs}
          onProgramsChange={setPrograms}
          subjects={subjects}
          onSubjectsChange={setSubjects}
          curriculum={curriculum}
          onCurriculumChange={setCurriculum}
          facultyNames={facultyNames}
          depCtx={depCtx}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Module 03: Academic Session Management
    if (rPath.startsWith('/academics/')) {
      return (
        <AcademicSessionModule
          path={rPath}
          campuses={campuses}
          programs={programs}
          sessions={orgSessions}
          onSessionsChange={setOrgSessions}
          batches={batches}
          onBatchesChange={setBatches}
          semesters={semesters}
          onSemestersChange={setSemesters}
          sections={sections}
          onSectionsChange={setSections}
          calendarEvents={calendarEvents}
          onCalendarEventsChange={setCalendarEvents}
          facultyNames={facultyNames}
          depCtx={depCtx}
          onSyncActiveSessionName={setSession}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Admissions CRM (7 full pages)
    if (
      rPath === '/admissions/dashboard' ||
      rPath === '/admissions/leads' ||
      rPath === '/admissions/leads/:id' ||
      rPath === '/admissions/pipeline' ||
      rPath === '/admissions/counsellors' ||
      rPath === '/admissions/follow-ups' ||
      rPath === '/admissions/reports'
    ) {
      return (
        <AdmissionCrmModule
          path={rPath}
          leadId={matched.params.id}
          theme={theme}
          campusId={campusId}
          campuses={campuses}
          programs={programs}
          leads={admissionLeads}
          onLeadsChange={setAdmissionLeads}
          counsellors={counsellors}
          onCounsellorsChange={setCounsellors}
          onConvertLeadToStudent={(lead, student) => {
            setStudents((prev) => [student, ...prev]);
            setAuditLogs((prev) => [
              createAuditEntry({
                user: managedUsers[0]?.name ?? role,
                role,
                action: 'Convert Lead to Student',
                module: 'Admissions',
                record: `${student.name} (${student.admissionNo ?? student.rollNo})`,
                previousValue: `Lead: ${lead.stage}`,
                updatedValue: `Enrolled: ${student.program}`,
              }),
              ...prev,
            ]);
          }}
          onSendWhatsApp={(lead, message) => {
            const nowIso = new Date().toISOString().slice(0, 16).replace('T', ' ');
            setWaConvos((prev) => {
              const existing = prev.find((c) => c.contactName === lead.fullName || c.phone === lead.mobile);
              if (existing) {
                return prev.map((c) =>
                  c.id === existing.id
                    ? {
                        ...c,
                        lastTime: 'Just now',
                        messages: [...c.messages, {id: `wm-${Date.now()}`, from: 'campus', text: message, time: 'Now'}],
                      }
                    : c,
                );
              }
              return [
                {
                  id: `wa-${Date.now()}`,
                  contactName: lead.fullName,
                  phone: lead.mobile,
                  roleTag: `Lead · ${lead.program}`,
                  unread: 0,
                  lastTime: 'Just now',
                  messages: [{id: `wm-${Date.now()}`, from: 'campus', text: message, time: 'Now'}],
                },
                ...prev,
              ];
            });
            // Sync into modern WhatsApp Shared Inbox & Message Logs
            const assignedName = counsellors.find((c) => c.id === lead.counsellorId)?.name ?? role;
            const validCampus: Exclude<CampusId, 'all'> = lead.campusId === 'north' || lead.campusId === 'science' ? lead.campusId : 'main';
            setWaConversations((prev) => {
              const existing = prev.find((c) => c.contactName === lead.fullName || c.phone === lead.mobile);
              const msgObj = {
                id: `wm-crm-${Date.now()}`,
                direction: 'out' as const,
                text: message,
                timestamp: nowIso,
                status: 'Simulated Sent' as const,
                senderName: role,
              };
              if (existing) {
                return prev.map((c) =>
                  c.id === existing.id
                    ? {...c, lastTimestamp: nowIso, messages: [...c.messages, msgObj]}
                    : c,
                );
              }
              return [
                {
                  id: `wac-crm-${Date.now()}`,
                  contactName: lead.fullName,
                  phone: lead.mobile,
                  group: 'Admission Enquiry' as const,
                  status: 'Open' as const,
                  unread: 0,
                  assignedStaff: assignedName,
                  campusId: validCampus,
                  linkedLeadId: lead.id,
                  program: lead.program,
                  admissionStatus: lead.stage,
                  tags: ['Admissions', 'Demo Sync'],
                  consentOptIn: true,
                  lastTimestamp: nowIso,
                  messages: [msgObj],
                },
                ...prev,
              ];
            });
            setWaLogs((prev) => [
              {
                id: `wlog-crm-${Date.now()}`,
                timestamp: nowIso,
                recipientName: lead.fullName,
                phone: lead.mobile,
                channel: 'WhatsApp (Simulated Demo)' as const,
                sourceType: 'Inbox' as const,
                sourceName: 'Admission CRM Quick Message',
                resolvedText: message,
                status: 'Simulated Sent' as const,
                consentVerified: true,
                campusId: validCampus,
              },
              ...prev,
            ]);
          }}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }
    // Online Admission Management (7 admin pages)
    if (
      rPath === '/admissions/application-dashboard' ||
      rPath === '/admissions/applications' ||
      rPath === '/admissions/applications/:id' ||
      rPath === '/admissions/forms' ||
      rPath === '/admissions/documents' ||
      rPath === '/admissions/seats' ||
      rPath === '/admissions/approvals'
    ) {
      return (
        <OnlineAdmissionAdminModule
          path={rPath}
          applicationId={matched.params.id}
          theme={theme}
          role={role}
          applications={onlineApplications}
          onApplicationsChange={setOnlineApplications}
          formConfigs={formConfigs}
          onFormConfigsChange={setFormConfigs}
          programs={programs}
          departments={departments}
          batches={batches}
          sections={sections}
          students={students}
          crmLeads={admissionLeads}
          onAtomicEnrolCommit={(bundle) => {
            setOnlineApplications(bundle.applications);
            setStudents(bundle.students);
            setAdmissionLeads(bundle.crmLeads);
            setActivityLogs((prev) => [
              {
                id: bundle.activityLogEntry.id,
                actor: bundle.activityLogEntry.actor,
                role,
                action: `${bundle.activityLogEntry.action} — ${bundle.activityLogEntry.target}`,
                module: bundle.activityLogEntry.module,
                timestamp: bundle.activityLogEntry.timestamp,
                ip: 'portal.local',
              },
              ...prev,
            ]);
          }}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }
    if (rPath.startsWith('/admissions/')) {
      return (
        <AdmissionsSubViews
          path={rPath}
          theme={theme}
          leads={leads}
          programs={legacyPrograms}
          onNavigate={navigate}
          onUpdateLeadStage={(leadId, stage) =>
            setLeads((prev) => prev.map((l) => (l.id === leadId ? {...l, stage} : l)))
          }
          onNotify={notify}
        />
      );
    }

    // Students
    if (rPath === '/students') {
      return (
        <StudentsView
          campusId={campusId}
          students={syncedStudents}
          onOpenStudent={(id) => navigate(`/students/${id}`)}
          onEditStudent={(id) => navigate(`/students/${id}/edit`)}
          onNewAdmission={() => navigate('/students/new')}
          onDeleteStudents={(ids) => {
            const set = new Set(ids);
            setStudents((prev) => prev.filter((s) => !set.has(s.id)));
          }}
          onUpdateStatus={(ids, status) => {
            const set = new Set(ids);
            setStudents((prev) => prev.map((s) => (set.has(s.id) ? {...s, status} : s)));
          }}
          onNotify={notify}
        />
      );
    }
    if (rPath === '/students/new') {
      return (
        <StudentRegistrationForm
          mode="create"
          campusId={campusId}
          session={session}
          onSave={(saved) => {
            setStudents((prev) => [saved, ...prev]);
            navigate(`/students/${saved.id}`);
            notify(`Registered ${saved.name} (${saved.admissionNo ?? saved.rollNo}).`);
          }}
          onCancel={() => navigate('/students')}
          onNotify={notify}
        />
      );
    }
    if ((rPath === '/students/:id/edit' || rPath === '/students/:id') && !selectedStudent) {
      return (
        <div className="py-16 max-w-lg mx-auto text-center space-y-4">
          <p className="text-[12px] font-mono font-semibold text-[var(--danger)]">Record Not Found</p>
          <h1 className="text-[22px] font-semibold">Student Not Found</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            No student record matches ID <span className="font-mono text-[var(--text-primary)]">{matched.params.id}</span>.
          </p>
          <button
            type="button"
            onClick={() => navigate('/students')}
            className="h-9 px-4 rounded-md bg-[var(--primary)] text-white text-[13px] font-medium hover:opacity-90"
          >
            Back to All Students
          </button>
        </div>
      );
    }
    if (rPath === '/students/:id/edit' && selectedStudent) {
      return (
        <StudentRegistrationForm
          mode="edit"
          initialStudent={selectedStudent}
          campusId={campusId}
          session={session}
          onSave={(saved) => {
            setStudents((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
            navigate(`/students/${saved.id}`);
            notify(`Updated profile for ${saved.name}.`);
          }}
          onCancel={() => navigate(`/students/${selectedStudent.id}`)}
          onNotify={notify}
        />
      );
    }
    if (rPath === '/students/:id' && selectedStudent) {
      const liveStudent = syncedStudents.find((s) => s.id === selectedStudent.id) ?? selectedStudent;
      return (
        <StudentProfileView
          student={liveStudent}
          transactions={transactions}
          ledgerTransactions={feeLedger}
          publishedResults={examResults.filter((r) => r.workflowStage === 'Published')}
          timetable={timetable}
          waConvos={waConvos}
          institutionName={institutions[0]?.name ?? 'GyanVaniAI Campus'}
          onBack={() => navigate('/students')}
          onEditStudent={() => navigate(`/students/${selectedStudent.id}/edit`)}
          onUpdateStudent={(updated) =>
            setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
          }
          onRecordPaymentShortcut={(studentId) => {
            setPaymentStudentId(studentId);
            navigate('/finance/collection');
          }}
          onNotify={notify}
        />
      );
    }
    if (rPath.startsWith('/students/')) {
      return (
        <StudentsSubViews
          path={rPath}
          theme={theme}
          students={syncedStudents}
          institutionName={institutions[0]?.name ?? 'GyanVaniAI Campus'}
          session={session}
          onStudentsChange={setStudents}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Faculty
    if (rPath === '/faculty' || rPath.startsWith('/faculty/')) {
      return (
        <FacultyModule
          path={rPath}
          facultyId={matched.params.id}
          theme={theme}
          campusId={campusId}
          faculty={faculty}
          onFacultyChange={setFaculty}
          allocations={facultyAllocations}
          onAllocationsChange={setFacultyAllocations}
          programs={programs}
          subjects={subjects}
          timetable={timetable}
          campusAttendanceRate={campusAttendanceAvg}
          pendingCorrectionsCount={pendingAttendanceCorrectionsCount}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Attendance Management (7 full pages + live cross-module sync)
    if (rPath === '/attendance' || rPath.startsWith('/attendance/')) {
      return (
        <AttendanceModule
          path={rPath}
          studentIdParam={matched.params.id}
          theme={theme}
          role={role}
          campusId={campusId}
          session={session}
          institutionName={institutions[0]?.name ?? 'GyanVaniAI Campus'}
          students={students}
          programs={programs}
          subjects={subjects}
          facultyNames={facultyNames}
          timetable={timetable}
          timetablePublished={ttConfig.status === 'Published'}
          attendanceSessions={attendanceSessions}
          corrections={attendanceCorrections}
          policy={attendancePolicy}
          onPolicyChange={(nextPolicy) => {
            setAttendancePolicy(nextPolicy);
            setStudents((prev) => syncStudentsAttendanceRates(prev, attendanceSessions, nextPolicy));
          }}
          onSaveSession={(saved, mode) => {
            const exists = attendanceSessions.some((s) => s.id === saved.id || s.key === saved.key);
            const nextSessions = exists
              ? attendanceSessions.map((s) => (s.id === saved.id || s.key === saved.key ? saved : s))
              : [saved, ...attendanceSessions];

            if (mode === 'draft') {
              setAttendanceSessions(nextSessions);
              notify(`Saved draft attendance for ${saved.subjectCode} (${saved.date}).`, 'info');
            } else {
              const label =
                mode === 'lock'
                  ? `Attendance locked: ${saved.subjectCode} (${saved.date})`
                  : mode === 'unlock'
                    ? `Attendance unlocked: ${saved.subjectCode} (${saved.date})`
                    : `Attendance submitted: ${saved.subjectCode} · ${saved.section} (${saved.date})`;
              propagateAttendanceChange(nextSessions, attendancePolicy, label, mode === 'submit');
              setActivityLogs((prev) => [
                {
                  id: `log-att-${Date.now()}`,
                  actor: saved.facultyName,
                  role,
                  action: label,
                  module: 'Attendance',
                  timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  ip: 'portal.local',
                },
                ...prev,
              ]);
              notify(
                mode === 'lock'
                  ? `Locked ${saved.subjectCode} (${saved.date}).`
                  : mode === 'unlock'
                    ? `Unlocked ${saved.subjectCode} (${saved.date}) for authorized edits.`
                    : `Submitted ${saved.subjectCode} (${saved.date}). Student profiles, dashboards, and shortage rules updated.`,
              );
            }
          }}
          onCreateCorrection={(req) => {
            setAttendanceCorrections((prev) => [req, ...prev]);
            setNotifications((prev) => [
              {
                id: `notif-cor-${Date.now()}`,
                title: `Correction request: ${req.studentName}`,
                description: `${req.subjectCode} (${req.date}): ${req.fromCode} → ${req.toCode} requested by ${req.requestedBy}.`,
                time: 'Just now',
                category: 'Attendance',
                read: false,
                targetRoute: 'attendance',
              },
              ...prev.slice(0, 24),
            ]);
            notify(`Submitted correction request for ${req.studentName}.`);
          }}
          onReviewCorrection={(reqId, decision, note) => {
            const target = attendanceCorrections.find((c) => c.id === reqId);
            if (!target) return;
            const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
            const updatedCorr = attendanceCorrections.map((c) =>
              c.id === reqId
                ? {
                    ...c,
                    status: decision,
                    reviewedBy: role,
                    reviewedAt: nowStr,
                    reviewNote: note,
                    auditTrail: [
                      ...c.auditTrail,
                      {id: `aud-${Date.now()}`, timestamp: nowStr, actor: role, action: decision, note},
                      ...(decision === 'Approved'
                        ? [{id: `aud-${Date.now()}-s`, timestamp: nowStr, actor: 'System', action: 'Session Updated' as const, note: `Updated ${c.fromCode} → ${c.toCode}`}]
                        : []),
                    ],
                  }
                : c,
            );
            setAttendanceCorrections(updatedCorr);
            if (decision === 'Approved') {
              const nextSessions = applyCorrectionToSessions(attendanceSessions, target, role);
              propagateAttendanceChange(
                nextSessions,
                attendancePolicy,
                `Correction approved: ${target.studentName} (${target.fromCode}→${target.toCode})`,
                true,
              );
              notify(`Approved correction for ${target.studentName} and recalculated attendance everywhere.`);
            } else {
              notify(`Rejected correction request for ${target.studentName}.`, 'info');
            }
          }}
          onQueueWhatsAppReminder={(stu, message) => {
            const nowIso = new Date().toISOString().slice(0, 16).replace('T', ' ');
            const targetName = stu.guardianName || stu.name;
            const targetPhone = stu.guardianPhone || stu.phone;
            setWaConvos((prev) => {
              const existing = prev.find((c) => c.contactName === targetName || c.phone === targetPhone);
              if (existing) {
                return prev.map((c) =>
                  c.id === existing.id
                    ? {
                        ...c,
                        lastTime: 'Just now',
                        messages: [...c.messages, {id: `wm-${Date.now()}`, from: 'campus', text: message, time: 'Now'}],
                      }
                    : c,
                );
              }
              return [
                {
                  id: `wa-${Date.now()}`,
                  contactName: targetName,
                  phone: targetPhone,
                  roleTag: `Guardian · ${stu.rollNo}`,
                  unread: 0,
                  lastTime: 'Just now',
                  messages: [{id: `wm-${Date.now()}`, from: 'campus', text: message, time: 'Now'}],
                },
                ...prev,
              ];
            });
            setWaConversations((prev) => {
              const existing = prev.find((c) => c.contactName === targetName || c.phone === targetPhone);
              const msgObj = {
                id: `wm-att-${Date.now()}`,
                direction: 'out' as const,
                text: message,
                timestamp: nowIso,
                status: 'Simulated Queued' as const,
                senderName: role,
              };
              if (existing) {
                return prev.map((c) =>
                  c.id === existing.id
                    ? {...c, lastTimestamp: nowIso, messages: [...c.messages, msgObj]}
                    : c,
                );
              }
              return [
                {
                  id: `wac-att-${Date.now()}`,
                  contactName: targetName,
                  phone: targetPhone,
                  group: 'Parent' as const,
                  status: 'Open' as const,
                  unread: 0,
                  assignedStaff: role,
                  campusId: stu.campusId,
                  linkedStudentId: stu.id,
                  program: stu.program,
                  tags: ['Attendance Alert', 'Demo Sync'],
                  consentOptIn: true,
                  lastTimestamp: nowIso,
                  messages: [msgObj],
                },
                ...prev,
              ];
            });
            setWaLogs((prev) => [
              {
                id: `wlog-att-${Date.now()}`,
                timestamp: nowIso,
                recipientName: targetName,
                phone: targetPhone,
                channel: 'WhatsApp (Simulated Demo)' as const,
                sourceType: 'Automation' as const,
                sourceName: 'Short Attendance Reminder',
                resolvedText: message,
                status: 'Simulated Queued' as const,
                consentVerified: true,
                triggerEvent: 'Attendance Below Threshold' as const,
                campusId: stu.campusId,
              },
              ...prev,
            ]);
            notify(`Queued WhatsApp shortage reminder for ${targetName}.`);
          }}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Timetable Management (6 interactive pages + live publish sync)
    if (rPath === '/timetable' || rPath.startsWith('/timetable/')) {
      return (
        <TimetableModule
          path={rPath}
          campusId={campusId}
          session={session}
          institutionName={institutions[0]?.name ?? 'GyanVaniAI Campus'}
          periods={ttPeriods}
          onPeriodsChange={(nextPeriods) => {
            setTtPeriods(nextPeriods);
            if (ttConfig.status === 'Published') {
              setTimetable(nextPeriods.map(convertPeriodToLegacySession));
            }
          }}
          config={ttConfig}
          onConfigChange={(nextConfig, action) => {
            setTtConfig(nextConfig);
            if (action === 'publish') {
              setTimetable(ttPeriods.map(convertPeriodToLegacySession));
              setNotifications((prev) => [
                {
                  id: `notif-tt-${Date.now()}`,
                  title: 'Timetable published',
                  description: `${ttPeriods.length} scheduled periods are now live in Student Portal, Faculty Portal, and Attendance Entry.`,
                  time: 'Just now',
                  category: 'System',
                  read: false,
                  targetRoute: 'timetable',
                },
                ...prev.slice(0, 24),
              ]);
              notify('Timetable published to Student Portal, Faculty Portal, and Attendance Entry.');
            } else if (action === 'unpublish') {
              setTimetable([]);
              notify('Timetable unpublished and reverted to Draft.', 'info');
            } else if (action === 'draft') {
              notify('Timetable saved as Draft.', 'info');
            }
          }}
          rooms={managedRooms}
          onRoomsChange={setManagedRooms}
          substitutions={ttSubstitutions}
          onSubstitutionsChange={setTtSubstitutions}
          unscheduledSubjects={SEED_UNSCHEDULED_SUBJECTS}
          faculty={faculty}
          programs={programs}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Fee Management (Module 10) & Payments / Receipts (Module 11) — Integer Paise Engine
    if (rPath.startsWith('/finance/')) {
      const todayISO = new Date().toISOString().slice(0, 10);
      const appendFeeLog = (entry: Omit<FeeActivityLog, 'id' | 'timestamp'>) => {
        setFeeActivityLogs((prev) => [
          {
            ...entry,
            id: `fal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
          },
          ...prev.slice(0, 99),
        ]);
      };

      const syncStudentsFromFeeLedger = (
        nextAssignments: FeeAssignmentSnapshot[],
        nextLedger: LedgerTransaction[],
      ) => {
        setStudents((prev) =>
          prev.map((stu) => {
            const stuAssigns = nextAssignments.filter((a) => a.studentId === stu.id);
            if (stuAssigns.length === 0) return stu;
            let totalPaise = 0;
            let paidPaise = 0;
            for (const a of stuAssigns) {
              const s = computeStudentLedgerSummary(a, nextLedger, todayISO);
              totalPaise += s.netPayablePaise;
              paidPaise += s.effectivePaidPaise;
            }
            const nextTotal = Math.round(totalPaise / 100);
            const nextPaid = Math.round(paidPaise / 100);
            return {
              ...stu,
              feeTotal: nextTotal,
              feePaid: nextPaid,
              feeStatus: computeFeeStatus(nextTotal, nextPaid),
            };
          }),
        );
      };

      if (
        rPath === '/finance/collection' ||
        rPath === '/finance/transactions' ||
        rPath === '/finance/receipts' ||
        rPath === '/finance/refunds'
      ) {
        return (
          <PaymentsReceiptsModule
            path={rPath}
            role={role}
            campusId={campusId}
            institutionName={institutions[0]?.name ?? 'GyanVaniAI Campus'}
            students={students}
            assignments={feeAssignments}
            concessions={feeConcessions}
            transactions={feeLedger}
            onRecordLedgerTx={(tx, note) => {
              const nextLedger = [tx, ...feeLedger];
              setFeeLedger(nextLedger);
              appendFeeLog({
                actor: tx.collectedBy,
                action: `Payment ${tx.status}`,
                entityType: 'Payment',
                entityId: tx.id,
                details: note ?? `${tx.receiptNo} for ${tx.studentName} (${tx.method}).`,
                amountPaise: tx.amountPaise,
              });
              if (tx.status === 'Successful') {
                syncStudentsFromFeeLedger(feeAssignments, nextLedger);
                setNotifications((prev) => [
                  {
                    id: `notif-pay-${Date.now()}`,
                    title: `Fee payment received: ${formatINR(tx.amountPaise)}`,
                    description: `${tx.studentName} · ${tx.receiptNo} (${tx.method}, demo receipt issued).`,
                    time: 'Just now',
                    category: 'Finance',
                    read: false,
                    targetRoute: 'finance',
                  },
                  ...prev.slice(0, 24),
                ]);
                notify(`Recorded ${formatINR(tx.amountPaise)} (${tx.receiptNo}) and updated ledger & student profile.`);
              } else {
                notify(`Logged ${tx.status} demo payment (${tx.receiptNo}). Student balance unchanged.`, 'info');
              }
            }}
            onReverseTransaction={(target, reason) => {
              const revNo = generateReceiptNumber(feeLedger, 'REV');
              const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
              const reversalTx: LedgerTransaction = {
                ...target,
                id: `ltx-rev-${Date.now()}`,
                receiptNo: revNo,
                kind: 'Reversal',
                status: 'Successful',
                parentTransactionId: target.id,
                transactionRef: `REV-${target.receiptNo}`,
                paymentDate: todayISO,
                collectedBy: role,
                remarks: reason,
                idempotencyKey: `rev-idem-${target.id}-${Date.now()}`,
                createdAt: nowStamp,
                updatedAt: nowStamp,
              };
              const nextLedger = [
                reversalTx,
                ...feeLedger.map((t) => (t.id === target.id ? {...t, status: 'Reversed' as const, updatedAt: nowStamp} : t)),
              ];
              setFeeLedger(nextLedger);
              syncStudentsFromFeeLedger(feeAssignments, nextLedger);
              appendFeeLog({
                actor: role,
                action: 'Transaction Reversed',
                entityType: 'Reversal',
                entityId: reversalTx.id,
                details: `Reversed ${target.receiptNo} via ${revNo}: ${reason}`,
                amountPaise: target.amountPaise,
              });
              notify(`Posted reversal ${revNo} for ${target.receiptNo} and restored balance.`);
            }}
            refunds={feeRefunds}
            onRequestRefund={(tx, amountPaise, reason) => {
              const req: RefundWorkflowItem = {
                id: `ref-${Date.now()}`,
                transactionId: tx.id,
                receiptNo: tx.receiptNo,
                studentId: tx.studentId,
                studentName: tx.studentName,
                campusId: tx.campusId,
                amountPaise,
                reason,
                requestedBy: role,
                requestedAt: todayISO,
                status: 'Pending',
              };
              setFeeRefunds((prev) => [req, ...prev]);
              appendFeeLog({
                actor: role,
                action: 'Refund Requested',
                entityType: 'Refund',
                entityId: req.id,
                details: `Requested ${formatINR(amountPaise)} refund against ${tx.receiptNo}: ${reason}`,
                amountPaise,
              });
              notify(`Submitted refund request for ${tx.studentName}.`);
            }}
            onReviewRefund={(refund, decision, note) => {
              const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
              if (decision === 'Approved') {
                const orig = feeLedger.find((t) => t.id === refund.transactionId);
                let nextLedger = feeLedger;
                let refundTxId: string | undefined;
                if (orig) {
                  const rfdNo = generateReceiptNumber(feeLedger, 'RFD');
                  const refundTx: LedgerTransaction = {
                    ...orig,
                    id: `ltx-rfd-${Date.now()}`,
                    receiptNo: rfdNo,
                    kind: 'Refund',
                    status: 'Successful',
                    amountPaise: refund.amountPaise,
                    parentTransactionId: orig.id,
                    transactionRef: `RFD-${orig.receiptNo}`,
                    paymentDate: todayISO,
                    collectedBy: role,
                    remarks: refund.reason,
                    idempotencyKey: `rfd-idem-${refund.id}`,
                    createdAt: nowStamp,
                    updatedAt: nowStamp,
                  };
                  refundTxId = refundTx.id;
                  nextLedger = [
                    refundTx,
                    ...feeLedger.map((t) => (t.id === orig.id ? {...t, status: 'Refunded' as const, updatedAt: nowStamp} : t)),
                  ];
                  setFeeLedger(nextLedger);
                  syncStudentsFromFeeLedger(feeAssignments, nextLedger);
                }
                setFeeRefunds((prev) =>
                  prev.map((r) =>
                    r.id === refund.id
                      ? {...r, status: 'Approved', reviewedBy: role, reviewedAt: todayISO, reviewNote: note, refundTransactionId: refundTxId}
                      : r,
                  ),
                );
                appendFeeLog({
                  actor: role,
                  action: 'Refund Approved',
                  entityType: 'Refund',
                  entityId: refund.id,
                  details: `Approved ${formatINR(refund.amountPaise)} refund for ${refund.studentName}.`,
                  amountPaise: refund.amountPaise,
                });
                notify(`Approved refund of ${formatINR(refund.amountPaise)} for ${refund.studentName}.`);
              } else {
                setFeeRefunds((prev) =>
                  prev.map((r) =>
                    r.id === refund.id ? {...r, status: 'Rejected', reviewedBy: role, reviewedAt: todayISO, reviewNote: note} : r,
                  ),
                );
                appendFeeLog({
                  actor: role,
                  action: 'Refund Rejected',
                  entityType: 'Refund',
                  entityId: refund.id,
                  details: `Rejected refund request for ${refund.studentName}.`,
                  amountPaise: refund.amountPaise,
                });
                notify(`Rejected refund request for ${refund.studentName}.`, 'info');
              }
            }}
            activityLogs={feeActivityLogs}
            preselectedStudentId={paymentStudentId}
            onPreselectHandled={() => setPaymentStudentId(null)}
            onNavigate={navigate}
            onNotify={notify}
          />
        );
      }

      return (
        <FeeManagementModule
          path={rPath}
          theme={theme}
          role={role}
          campusId={campusId}
          institutionName={institutions[0]?.name ?? 'GyanVaniAI Campus'}
          students={students}
          categories={feeCategories}
          onCategoriesChange={setFeeCategories}
          structures={feeStructures}
          onStructuresChange={setFeeStructures}
          assignments={feeAssignments}
          onAssignmentsChange={(next) => {
            setFeeAssignments(next);
            syncStudentsFromFeeLedger(next, feeLedger);
          }}
          concessions={feeConcessions}
          onConcessionsChange={setFeeConcessions}
          transactions={feeLedger}
          refunds={feeRefunds}
          activityLogs={feeActivityLogs}
          onLogActivity={appendFeeLog}
          onStartCollection={(stuId) => {
            setPaymentStudentId(stuId);
            navigate('/finance/collection');
          }}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Examinations (10 full pages)
    if (rPath.startsWith('/examinations/')) {
      return (
        <ExaminationsModule
          path={rPath}
          theme={theme}
          role={role}
          campusId={campusId}
          institutionName={institutions[0]?.name ?? 'GyanVaniAI Campus'}
          students={syncedStudents}
          facultyNames={facultyNames}
          examTypes={examTypes}
          onExamTypesChange={setExamTypes}
          schedules={examSchedulesV2}
          onSchedulesChange={setExamSchedulesV2}
          markEntries={examMarkEntries}
          onMarkEntriesChange={setExamMarkEntries}
          sheetStates={examSheetStates}
          onSheetStatesChange={setExamSheetStates}
          gradingConfig={examGradingConfig}
          onGradingConfigChange={setExamGradingConfig}
          processedResults={examResults}
          onProcessedResultsChange={setExamResults}
          onResultPublished={(res) => {
            setNotifications((prev) => [
              {
                id: `notif-res-${Date.now()}`,
                title: `Results published: ${res.studentName}`,
                description: `${res.semester} · SGPA ${res.sgpa.toFixed(2)} (${res.overallStatus}). Now visible on Student & Parent Portals.`,
                time: 'Just now',
                category: 'System',
                read: false,
                targetRoute: 'overview',
              },
              ...prev.slice(0, 24),
            ]);
            const stu = students.find((s) => s.id === res.studentId);
            const auto = evaluateAutomationRules(
              waRules,
              waTemplates,
              {
                trigger: 'Result Published',
                recipientName: res.studentName,
                phone: stu?.phone ?? '+91 98201 44510',
                campusId: res.campusId,
                consentOptIn: true,
                program: res.program,
                variables: {
                  name: res.studentName,
                  semester: res.semester,
                  exam_name: res.examName,
                  sgpa: res.sgpa.toFixed(2),
                  status: res.overallStatus,
                },
              },
              waConfig.enforceOptInConsent,
            );
            if (auto.logs.length > 0) {
              setWaLogs((prev) => [...auto.logs, ...prev]);
              setWaRuleHistory((prev) => [...auto.history, ...prev]);
              const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
              setWaRules((prev) =>
                prev.map((r) =>
                  auto.triggeredRuleIds.includes(r.id)
                    ? {...r, executionCount: r.executionCount + 1, lastExecutedAt: nowStamp}
                    : r,
                ),
              );
            }
          }}
          onLogAudit={(action, record) => {
            setActivityLogs((prev) => [
              {
                id: `log-ex-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                actor: role,
                role,
                action: `${action}: ${record}`,
                module: 'Examinations',
                timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
                ip: 'portal.local',
              },
              ...prev,
            ]);
          }}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // WhatsApp
    if (rPath.startsWith('/whatsapp/')) {
      return (
        <WhatsAppModule
          path={rPath}
          theme={theme}
          role={role}
          campusId={campusId}
          students={syncedStudents}
          leads={admissionLeads}
          facultyNames={facultyNames}
          conversations={waConversations}
          onConversationsChange={setWaConversations}
          templates={waTemplates}
          onTemplatesChange={setWaTemplates}
          campaigns={waCampaigns}
          onCampaignsChange={setWaCampaigns}
          rules={waRules}
          onRulesChange={setWaRules}
          logs={waLogs}
          onLogsChange={setWaLogs}
          ruleHistory={waRuleHistory}
          onRuleHistoryChange={setWaRuleHistory}
          config={waConfig}
          onConfigChange={setWaConfig}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // AI Assistant
    if (rPath.startsWith('/ai/')) {
      return (
        <AiAssistantModule
          path={rPath}
          theme={theme}
          role={role}
          students={syncedStudents}
          timetable={timetable}
          examSchedules={examSchedulesV2}
          publishedResults={examResults.filter((r) => r.workflowStage === 'Published')}
          categories={aiCategories}
          onCategoriesChange={setAiCategories}
          sources={aiSources}
          onSourcesChange={setAiSources}
          threads={aiThreads}
          onThreadsChange={setAiThreads}
          config={aiConfig}
          onConfigChange={setAiConfig}
          widgetConfig={aiWidgetConfig}
          onWidgetConfigChange={setAiWidgetConfig}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Administration
    if (rPath === '/admin/design-system') {
      return (
        <DesignSystemView
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        />
      );
    }
    if (rPath.startsWith('/admin/')) {
      return (
        <AdminModule
          path={rPath}
          role={role}
          onRoleChange={setRole}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          managedUsers={managedUsers}
          onManagedUsersChange={setManagedUsers}
          roles={rbacRoles}
          onRolesChange={setRbacRoles}
          auditLogs={auditLogs}
          onAppendAudit={(entry) => setAuditLogs((prev) => [entry, ...prev])}
          settings={systemSettings}
          onSaveSettings={(next, label) => {
            setSystemSettings(next);
            setCampusId(next.defaultCampusId);
            setSession(next.defaultSession);
            setAuditLogs((prev) => [
              createAuditEntry({
                user: managedUsers[0]?.name ?? 'Administrator',
                role,
                action: `Update ${label}`,
                module: 'Settings',
                record: label,
                previousValue: `${systemSettings.currency} · ${systemSettings.dateFormat}`,
                updatedValue: `${next.currency} · ${next.dateFormat}`,
              }),
              ...prev,
            ]);
          }}
          departments={departments.map((d) => d.name)}
          onResetDemoData={handleResetDemoData}
          studentCount={students.length}
          leadCount={admissionLeads.length}
          txnCount={feeLedger.length}
          onNavigate={navigate}
          onNotify={notify}
        />
      );
    }

    // Supporting in-shell pages (/profile, /notifications, /help, /access-denied)
    return (
      <SupportingPages
        path={rPath}
        students={students}
        leads={leads}
        notifications={notifications}
        onMarkAllNotificationsRead={() => setNotifications((prev) => prev.map((n) => ({...n, read: true})))}
        onAddLead={(lead) => setLeads((prev) => [lead, ...prev])}
        onNavigate={navigate}
        onNotify={notify}
      />
    );
  };

  return (
    <AppShell
      pathname={matched.pathname}
      currentRoute={matched.route}
      onNavigate={navigate}
      role={role}
      onRoleChange={(nextRole) => {
        setRole(nextRole);
        notify(`Switched preview role to ${nextRole}.`, 'info');
      }}
      theme={theme}
      onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      campusId={campusId}
      onCampusChange={setCampusId}
      session={session}
      onSessionChange={setSession}
      notifications={notifications}
      onMarkAllNotificationsRead={() => setNotifications((prev) => prev.map((n) => ({...n, read: true})))}
      onMarkNotificationRead={(id) =>
        setNotifications((prev) => prev.map((n) => (n.id === id ? {...n, read: true} : n)))
      }
      students={students}
      leads={leads}
      selectedEntityLabel={selectedEntityLabel}
      roles={rbacRoles}
      systemSettings={systemSettings}
    >
      {renderContent()}
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}
