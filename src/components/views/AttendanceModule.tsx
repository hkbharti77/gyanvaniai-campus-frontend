import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileText,
  History,
  Keyboard,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import type {UserRole} from '../../config/routes';
import {CAMPUSES} from '../../data/seedData';
import type {
  AttendanceCode,
  CampusId,
  StudentRecord,
  ThemeMode,
  TimetableSession,
} from '../../types';
import type {OrgProgram, OrgSubject} from '../../types/academicOrg';
import type {
  AttendanceCorrectionRequest,
  AttendancePolicy,
  AttendanceSessionEntry,
  AttendanceSessionRecord,
  ExcusedRule,
} from '../../types/attendance';
import {
  buildAttendanceReportPdfBlob,
  buildDailyTrendData,
  buildDepartmentCompliance,
  buildSessionKey,
  buildShortageCsvBlob,
  buildShortageWarningLetterPdfBlob,
  buildWhatsAppReminderText,
  computeClassAttendanceLiveCounts,
  computeStudentAttendanceMetrics,
  findSessionByKey,
  isFutureDate,
  PERIOD_OPTIONS,
} from '../../utils/attendanceLogic';
import {buildCsvContent, formatPercent} from '../../utils/campusLogic';
import {triggerBlobDownload} from '../../utils/pdfGenerator';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Avatar, Button, Dialog, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface AttendanceModuleProps {
  path: string;
  studentIdParam?: string;
  theme: ThemeMode;
  role: UserRole;
  campusId: CampusId;
  session: string;
  institutionName: string;
  students: StudentRecord[];
  programs: OrgProgram[];
  subjects: OrgSubject[];
  facultyNames: string[];
  timetable: TimetableSession[];
  timetablePublished?: boolean;
  attendanceSessions: AttendanceSessionRecord[];
  corrections: AttendanceCorrectionRequest[];
  policy: AttendancePolicy;
  onPolicyChange: (next: AttendancePolicy) => void;
  onSaveSession: (saved: AttendanceSessionRecord, mode: 'draft' | 'submit' | 'lock' | 'unlock') => void;
  onCreateCorrection: (req: AttendanceCorrectionRequest) => void;
  onReviewCorrection: (reqId: string, decision: 'Approved' | 'Rejected', note: string) => void;
  onQueueWhatsAppReminder: (student: StudentRecord, message: string) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const CODE_META: Record<
  AttendanceCode,
  {label: string; short: string; activeCls: string; cellCls: string}
> = {
  P: {
    label: 'Present',
    short: 'P',
    activeCls: 'bg-[#16A34A] text-white border-[#15803D]',
    cellCls:
      'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0] dark:bg-[#16A34A]/20 dark:text-[#4ADE80] dark:border-[#16A34A]/40',
  },
  A: {
    label: 'Absent',
    short: 'A',
    activeCls: 'bg-[#DC2626] text-white border-[#B91C1C]',
    cellCls:
      'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA] dark:bg-[#DC2626]/20 dark:text-[#F87171] dark:border-[#DC2626]/40',
  },
  L: {
    label: 'Late',
    short: 'L',
    activeCls: 'bg-[#D97706] text-white border-[#B45309]',
    cellCls:
      'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] dark:bg-[#D97706]/20 dark:text-[#FBBF24] dark:border-[#D97706]/40',
  },
  E: {
    label: 'Excused',
    short: 'E',
    activeCls: 'bg-[#2563EB] text-white border-[#1D4ED8]',
    cellCls:
      'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] dark:bg-[#2563EB]/20 dark:text-[#60A5FA] dark:border-[#2563EB]/40',
  },
};

export function AttendanceModule({
  path,
  studentIdParam,
  theme,
  role,
  campusId,
  session,
  institutionName,
  students,
  programs,
  subjects,
  facultyNames,
  timetable,
  timetablePublished = true,
  attendanceSessions,
  corrections,
  policy,
  onPolicyChange,
  onSaveSession,
  onCreateCorrection,
  onReviewCorrection,
  onQueueWhatsAppReminder,
  onNavigate,
  onNotify,
}: AttendanceModuleProps) {
  const isAuthorizedEditor = role === 'Super Admin' || role === 'Campus Admin' || role === 'Faculty';
  const isAdmin = role === 'Super Admin' || role === 'Campus Admin';
  const todayISO = new Date().toISOString().slice(0, 10);

  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#1E293B' : '#FFFFFF',
    border: `1px solid ${gridColor}`,
    borderRadius: 6,
    fontSize: 12,
  };

  // All derived filter options
  const departmentOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.department))).sort(),
    [students],
  );

  // ==================== MARK ATTENDANCE STATE ====================
  const [markCampus, setMarkCampus] = useState<Exclude<CampusId, 'all'>>(
    campusId === 'all' ? 'main' : campusId,
  );
  const [markDept, setMarkDept] = useState<string>(
    departmentOptions.includes('Computer Science')
      ? 'Computer Science'
      : departmentOptions[0] ?? 'Computer Science',
  );
  const [markProgram, setMarkProgram] = useState<string>(
    programs[0]?.name ?? 'B.Tech Computer Science',
  );
  const [markSession, setMarkSession] = useState<string>(session || '2026–27');
  const [markSemester, setMarkSemester] = useState<string>('Sem 5');
  const [markSection, setMarkSection] = useState<string>('A');
  const [markSubject, setMarkSubject] = useState<string>('CS-301');
  const [markFaculty, setMarkFaculty] = useState<string>(facultyNames[0] ?? 'Dr. Kavita Rao');
  const [markDate, setMarkDate] = useState<string>(todayISO);
  const [markPeriod, setMarkPeriod] = useState<string>(PERIOD_OPTIONS[0]);
  const [entrySearch, setEntrySearch] = useState<string>('');
  const [focusedRowIdx, setFocusedRowIdx] = useState<number>(0);
  const [editingAuthorized, setEditingAuthorized] = useState<boolean>(false);
  const [draftEntries, setDraftEntries] = useState<Record<string, AttendanceSessionEntry>>({});
  const [dirty, setDirty] = useState<boolean>(false);

  // Register state
  const [regMonth, setRegMonth] = useState<string>(todayISO.slice(0, 7));
  const [regDept, setRegDept] = useState<string>('Computer Science');
  const [regSubject, setRegSubject] = useState<string>('CS-301');
  const [cellDialog, setCellDialog] = useState<{
    session: AttendanceSessionRecord;
    student: StudentRecord;
    entry: AttendanceSessionEntry;
  } | null>(null);
  const [cellCorrCode, setCellCorrCode] = useState<AttendanceCode>('P');
  const [cellCorrReason, setCellCorrReason] = useState<string>('');

  // Student Attendance Detail selector
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    studentIdParam ?? students[0]?.id ?? '',
  );

  // Corrections state
  const [corrFilter, setCorrFilter] = useState<'all' | 'Pending' | 'Approved' | 'Rejected'>('all');
  const [newCorrOpen, setNewCorrOpen] = useState(false);
  const [auditOpenReq, setAuditOpenReq] = useState<AttendanceCorrectionRequest | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{
    req: AttendanceCorrectionRequest;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [newCorrForm, setNewCorrForm] = useState({
    studentId: students[0]?.id ?? '',
    subjectCode: 'CS-301',
    date: todayISO,
    period: PERIOD_OPTIONS[0],
    fromCode: 'A' as AttendanceCode,
    toCode: 'P' as AttendanceCode,
    reason: '',
  });

  // Short Attendance state
  const [shortDeptFilter, setShortDeptFilter] = useState('all');
  const [waPreviewModal, setWaPreviewModal] = useState<{
    student: StudentRecord;
    text: string;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (studentIdParam) setSelectedStudentId(studentIdParam);
  }, [studentIdParam]);

  // Keep global campus synced into markCampus when switched
  useEffect(() => {
    if (campusId !== 'all') setMarkCampus(campusId);
  }, [campusId]);

  // Subject options matching program / department
  const subjectCatalog = useMemo(() => {
    const merged = new Map<string, string>();
    merged.set('CS-301', 'Algorithms & Complexity');
    merged.set('CS-304', 'Database Systems');
    for (const s of subjects) merged.set(s.code, s.name);
    for (const t of timetable) merged.set(t.courseCode, t.courseTitle);
    for (const sess of attendanceSessions) merged.set(sess.subjectCode, sess.subjectTitle);
    return Array.from(merged.entries()).map(([code, title]) => ({code, title}));
  }, [subjects, timetable, attendanceSessions]);

  const markSubjectTitle =
    subjectCatalog.find((s) => s.code === markSubject)?.title ?? markSubject;

  // Auto-match timetable entry for selected department / section / subject / period
  const matchedTimetableSlot = useMemo(() => {
    const periodHourMatch = markPeriod.match(/\((\d{2}):/);
    const hour = periodHourMatch ? Number(periodHourMatch[1]) : -1;
    return timetable.find(
      (t) =>
        (t.courseCode === markSubject || t.department === markDept) &&
        (t.campusId === markCampus) &&
        (hour === -1 || t.startHour === hour),
    );
  }, [timetable, markSubject, markDept, markCampus, markPeriod]);

  // Auto-filter students matching Mark Attendance context (with smart fallback so demos always show rows)
  const matchingStudents = useMemo(() => {
    const exact = students.filter(
      (s) =>
        s.campusId === markCampus &&
        s.department === markDept &&
        s.section === markSection &&
        s.status !== 'Inactive',
    );
    if (exact.length > 0) return exact;
    const deptOnly = students.filter(
      (s) => s.department === markDept && s.status !== 'Inactive',
    );
    if (deptOnly.length > 0) return deptOnly;
    return students.filter((s) => s.campusId === markCampus && s.status !== 'Inactive');
  }, [students, markCampus, markDept, markSection]);

  const filteredMarkStudents = useMemo(() => {
    const q = entrySearch.trim().toLowerCase();
    if (!q) return matchingStudents;
    return matchingStudents.filter((s) =>
      `${s.name} ${s.rollNo} ${s.admissionNo ?? ''}`.toLowerCase().includes(q),
    );
  }, [matchingStudents, entrySearch]);

  // Uniqueness key & duplicate detection
  const currentSessionKey = useMemo(
    () =>
      buildSessionKey({
        campusId: markCampus,
        department: markDept,
        program: markProgram,
        semester: markSemester,
        section: markSection,
        subjectCode: markSubject,
        date: markDate,
        period: markPeriod,
      }),
    [markCampus, markDept, markProgram, markSemester, markSection, markSubject, markDate, markPeriod],
  );

  const existingSession = useMemo(
    () => findSessionByKey(attendanceSessions, currentSessionKey),
    [attendanceSessions, currentSessionKey],
  );

  const futureBlocked = isFutureDate(markDate, todayISO) && !policy.allowFutureDemo;

  // Hydrate draftEntries when filters or existingSession change
  useEffect(() => {
    if (existingSession) {
      const next: Record<string, AttendanceSessionEntry> = {};
      for (const s of matchingStudents) {
        next[s.id] = existingSession.entries[s.id] ?? {
          studentId: s.id,
          status: 'P',
          remarks: '',
        };
      }
      setDraftEntries(next);
    } else {
      const next: Record<string, AttendanceSessionEntry> = {};
      for (const s of matchingStudents) {
        next[s.id] = {studentId: s.id, status: 'P', remarks: ''};
      }
      setDraftEntries(next);
    }
    setDirty(false);
    setEditingAuthorized(false);
    setFocusedRowIdx(0);
  }, [currentSessionKey, existingSession?.id, matchingStudents.length]);

  const isLocked = existingSession?.status === 'Locked';
  const isSubmitted = existingSession?.status === 'Submitted';
  const isReadOnly =
    futureBlocked || (isLocked && !editingAuthorized) || (isSubmitted && !editingAuthorized);

  const liveCounts = useMemo(
    () =>
      computeClassAttendanceLiveCounts(
        draftEntries,
        matchingStudents.map((s) => s.id),
        policy,
      ),
    [draftEntries, matchingStudents, policy],
  );

  const updateStudentMark = (studentId: string, status: AttendanceCode) => {
    if (isReadOnly) return;
    setDraftEntries((prev) => ({
      ...prev,
      [studentId]: {
        studentId,
        status,
        remarks: prev[studentId]?.remarks ?? '',
      },
    }));
    setDirty(true);
  };

  const updateStudentRemarks = (studentId: string, remarks: string) => {
    if (isReadOnly) return;
    setDraftEntries((prev) => ({
      ...prev,
      [studentId]: {
        studentId,
        status: prev[studentId]?.status ?? 'P',
        remarks,
      },
    }));
    setDirty(true);
  };

  const markAll = (code: AttendanceCode) => {
    if (isReadOnly) return;
    setDraftEntries((prev) => {
      const next = {...prev};
      for (const s of filteredMarkStudents) {
        next[s.id] = {
          studentId: s.id,
          status: code,
          remarks: prev[s.id]?.remarks ?? '',
        };
      }
      return next;
    });
    setDirty(true);
    onNotify(`Marked ${filteredMarkStudents.length} student(s) as ${CODE_META[code].label}.`, 'info');
  };

  const handleResetUnsaved = () => {
    if (existingSession) {
      setDraftEntries({...existingSession.entries});
    } else {
      const next: Record<string, AttendanceSessionEntry> = {};
      for (const s of matchingStudents) next[s.id] = {studentId: s.id, status: 'P', remarks: ''};
      setDraftEntries(next);
    }
    setDirty(false);
    onNotify('Reset unsaved changes.', 'info');
  };

  const persistMarkSession = (mode: 'draft' | 'submit' | 'lock' | 'unlock') => {
    if (futureBlocked && mode !== 'unlock') {
      onNotify('Future-date attendance is disabled. Enable Demo Mode toggle to test future dates.', 'error');
      return;
    }
    if (matchingStudents.length === 0) {
      onNotify('No students found for the selected class filters.', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    const nextStatus =
      mode === 'draft'
        ? 'Draft'
        : mode === 'lock'
          ? 'Locked'
          : mode === 'unlock'
            ? 'Submitted'
            : 'Submitted';

    const record: AttendanceSessionRecord = {
      id: existingSession?.id ?? `att-${Date.now()}`,
      key: currentSessionKey,
      campusId: markCampus,
      department: markDept,
      program: markProgram,
      session: markSession,
      semester: markSemester,
      section: markSection,
      subjectCode: markSubject,
      subjectTitle: markSubjectTitle,
      facultyName: markFaculty,
      date: markDate,
      period: markPeriod,
      status: nextStatus,
      entries: draftEntries,
      submittedAt:
        mode === 'submit' ? nowIso : existingSession?.submittedAt ?? (nextStatus !== 'Draft' ? nowIso : undefined),
      submittedBy:
        mode === 'submit' ? markFaculty : existingSession?.submittedBy ?? role,
      editedAt: existingSession && mode === 'submit' ? nowIso : existingSession?.editedAt,
      editedBy: existingSession && mode === 'submit' ? role : existingSession?.editedBy,
      lockedAt: mode === 'lock' ? nowIso : mode === 'unlock' ? undefined : existingSession?.lockedAt,
      lockedBy: mode === 'lock' ? role : mode === 'unlock' ? undefined : existingSession?.lockedBy,
      updatedAt: nowIso,
    };

    onSaveSession(record, mode);
    setDirty(false);
    setEditingAuthorized(false);
  };

  // Keyboard shortcuts on /attendance/mark
  useEffect(() => {
    if (path !== '/attendance/mark') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!isReadOnly) persistMarkSession('draft');
        return;
      }
      if (inInput) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (filteredMarkStudents.length === 0) return;

      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        setFocusedRowIdx((idx) => Math.min(filteredMarkStudents.length - 1, idx + 1));
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        setFocusedRowIdx((idx) => Math.max(0, idx - 1));
      } else if (!isReadOnly && ['p', 'a', 'l', 'e'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        const code = e.key.toUpperCase() as AttendanceCode;
        const stu = filteredMarkStudents[focusedRowIdx];
        if (stu) {
          updateStudentMark(stu.id, code);
          setFocusedRowIdx((idx) => Math.min(filteredMarkStudents.length - 1, idx + 1));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [path, filteredMarkStudents, focusedRowIdx, isReadOnly, draftEntries, markDate, policy.allowFutureDemo]);

  // Computed live metrics across all students
  const allStudentMetrics = useMemo(() => {
    return students.map((stu) => ({
      student: stu,
      metrics: computeStudentAttendanceMetrics(stu.id, attendanceSessions, policy),
    }));
  }, [students, attendanceSessions, policy]);

  const deptCompliance = useMemo(
    () => buildDepartmentCompliance(students, attendanceSessions, policy),
    [students, attendanceSessions, policy],
  );

  const dailyTrend = useMemo(
    () => buildDailyTrendData(attendanceSessions, policy),
    [attendanceSessions, policy],
  );

  const shortList = useMemo(() => {
    return allStudentMetrics
      .filter((x) => {
        if (shortDeptFilter !== 'all' && x.student.department !== shortDeptFilter) return false;
        return x.metrics.conducted > 0 && x.metrics.percentage < policy.thresholdPercent;
      })
      .sort((a, b) => a.metrics.percentage - b.metrics.percentage);
  }, [allStudentMetrics, shortDeptFilter, policy.thresholdPercent]);

  const subjectWiseShortage = useMemo(() => {
    const rows: Array<{
      student: StudentRecord;
      subjectCode: string;
      subjectTitle: string;
      conducted: number;
      percentage: number;
      needed: number;
    }> = [];
    for (const item of allStudentMetrics) {
      if (shortDeptFilter !== 'all' && item.student.department !== shortDeptFilter) continue;
      for (const sub of item.metrics.bySubject) {
        if (sub.isShort) {
          rows.push({
            student: item.student,
            subjectCode: sub.subjectCode,
            subjectTitle: sub.subjectTitle,
            conducted: sub.conducted,
            percentage: sub.percentage,
            needed: sub.additionalNeeded,
          });
        }
      }
    }
    return rows.sort((a, b) => a.percentage - b.percentage);
  }, [allStudentMetrics, shortDeptFilter]);

  // ==================== 1. MARK ATTENDANCE ====================
  if (path === '/attendance/mark') {
    return (
      <div className="space-y-5 pb-10">
        <PageHeader
          breadcrumbs={[
            {label: 'Attendance', onClick: () => onNavigate('/attendance/dashboard')},
            {label: 'Mark Attendance'},
          ]}
          title="Mark Attendance"
          description="Fast keyboard-first daily entry. Filter to auto-load enrolled students and matched timetable details."
          secondaryActions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                disabled={!dirty}
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={handleResetUnsaved}
              >
                Reset
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={isReadOnly}
                icon={<Save className="w-3.5 h-3.5" />}
                onClick={() => persistMarkSession('draft')}
              >
                Save Draft
              </Button>
            </div>
          }
          primaryAction={
            <Button
              variant="primary"
              disabled={isReadOnly}
              icon={<Send className="w-4 h-4" />}
              onClick={() => persistMarkSession('submit')}
            >
              {existingSession && isSubmitted ? 'Update Submitted' : 'Submit Attendance'}
            </Button>
          }
        />

        {/* Complete 10-field Filter Panel */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <FormField label="Campus">
              <SelectField
                value={markCampus}
                onChange={(e) => setMarkCampus(e.target.value as Exclude<CampusId, 'all'>)}
              >
                {CAMPUSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Department">
              <SelectField value={markDept} onChange={(e) => setMarkDept(e.target.value)}>
                {departmentOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Program">
              <SelectField value={markProgram} onChange={(e) => setMarkProgram(e.target.value)}>
                {Array.from(new Set([...programs.map((p) => p.name), ...students.map((s) => s.program)])).map(
                  (p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ),
                )}
              </SelectField>
            </FormField>
            <FormField label="Academic Session">
              <SelectField value={markSession} onChange={(e) => setMarkSession(e.target.value)}>
                <option value="2026–27">2026–27</option>
                <option value="2027–28">2027–28</option>
                <option value="2025–26">2025–26</option>
              </SelectField>
            </FormField>
            <FormField label="Semester">
              <SelectField value={markSemester} onChange={(e) => setMarkSemester(e.target.value)}>
                {['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Section">
              <SelectField value={markSection} onChange={(e) => setMarkSection(e.target.value)}>
                {['A', 'B', 'C'].map((sec) => (
                  <option key={sec} value={sec}>
                    Section {sec}
                  </option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Subject">
              <SelectField value={markSubject} onChange={(e) => setMarkSubject(e.target.value)}>
                {subjectCatalog.map((sub) => (
                  <option key={sub.code} value={sub.code}>
                    {sub.code} · {sub.title}
                  </option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Faculty">
              <SelectField value={markFaculty} onChange={(e) => setMarkFaculty(e.target.value)}>
                {facultyNames.map((fn) => (
                  <option key={fn} value={fn}>
                    {fn}
                  </option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Date">
              <TextInput
                type="date"
                value={markDate}
                onChange={(e) => setMarkDate(e.target.value)}
                className="font-mono"
              />
            </FormField>
            <FormField label="Period">
              <SelectField value={markPeriod} onChange={(e) => setMarkPeriod(e.target.value)}>
                {PERIOD_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </SelectField>
            </FormField>
          </div>

          {/* Timetable auto-match & Future Demo Toggle strip */}
          <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-3 text-[12px]">
            <div className="flex flex-wrap items-center gap-3 text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[var(--primary)]" />
                {matchedTimetableSlot ? (
                  <>
                    Published timetable match:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {matchedTimetableSlot.courseCode} · Room {matchedTimetableSlot.room} ·{' '}
                      {matchedTimetableSlot.instructor}
                    </strong>
                  </>
                ) : !timetablePublished ? (
                  'Timetable is currently an unpublished draft — publish in Timetable Builder to sync slots'
                ) : (
                  'No exact published timetable slot for this period — ad-hoc session ready'
                )}
              </span>
              {existingSession && (
                <StatusText
                  label={
                    existingSession.status === 'Locked'
                      ? 'Locked record loaded'
                      : existingSession.status === 'Submitted'
                        ? 'Already submitted (duplicate prevented)'
                        : 'Saved draft loaded'
                  }
                  tone={
                    existingSession.status === 'Locked'
                      ? 'warning'
                      : existingSession.status === 'Submitted'
                        ? 'info'
                        : 'neutral'
                  }
                />
              )}
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-secondary)] whitespace-nowrap">
              <input
                type="checkbox"
                checked={policy.allowFutureDemo}
                onChange={(e) => onPolicyChange({...policy, allowFutureDemo: e.target.checked})}
                className="rounded border-[var(--border-default)]"
              />
              Allow future-date demo entry
            </label>
          </div>
        </section>

        {/* Future date or Duplicate / Lock guard banners */}
        {futureBlocked && (
          <div className="bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-[#B91C1C] dark:text-[#F87171]">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Future attendance ({markDate}) is blocked. Select today or an earlier date, or explicitly enable the demo toggle above.
            </span>
          </div>
        )}

        {existingSession && (existingSession.status === 'Submitted' || existingSession.status === 'Locked') && (
          <div className="bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]">
            <div className="flex items-center gap-2 text-[var(--text-secondary)]">
              {existingSession.status === 'Locked' ? (
                <Lock className="w-4 h-4 text-[var(--warning)] shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[var(--primary)] shrink-0" />
              )}
              <span>
                Attendance for <strong className="text-[var(--text-primary)]">{markSubject}</strong> on{' '}
                <span className="font-mono">{markDate}</span> ({markPeriod}) is{' '}
                <strong className="text-[var(--text-primary)]">{existingSession.status}</strong>. Duplicate submission is blocked.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAuthorizedEditor && !editingAuthorized && !isLocked && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Edit3 className="w-3.5 h-3.5" />}
                  onClick={() => setEditingAuthorized(true)}
                >
                  Edit Authorized
                </Button>
              )}
              {isAdmin && isSubmitted && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Lock className="w-3.5 h-3.5" />}
                  onClick={() => persistMarkSession('lock')}
                >
                  Lock Attendance
                </Button>
              )}
              {isAdmin && isLocked && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Unlock className="w-3.5 h-3.5" />}
                  onClick={() => persistMarkSession('unlock')}
                >
                  Unlock
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Live Attendance Count Strip */}
        <StatStrip
          items={[
            {label: 'Present', value: String(liveCounts.present), deltaTone: 'positive'},
            {label: 'Absent', value: String(liveCounts.absent), deltaTone: liveCounts.absent > 0 ? 'negative' : 'neutral'},
            {label: 'Late', value: String(liveCounts.late), meta: `Weight ${policy.lateWeight}x`},
            {label: 'Excused', value: String(liveCounts.excused), meta: `Rule: ${policy.excusedRule}`},
            {label: 'Live Class %', value: formatPercent(liveCounts.liveRate), delta: dirty ? 'Unsaved changes' : `${liveCounts.total} students`, deltaTone: liveCounts.liveRate >= policy.thresholdPercent ? 'positive' : 'negative'},
          ]}
        />

        {/* Fast Entry Toolbar + Table */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-default)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={entrySearch}
                  onChange={(e) => setEntrySearch(e.target.value)}
                  placeholder="Search student or roll (/)"
                  className="w-full h-9 pl-9 pr-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[13px]"
                />
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={isReadOnly}
                icon={<CheckCheck className="w-3.5 h-3.5 text-[var(--success)]" />}
                onClick={() => markAll('P')}
              >
                Mark All Present
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={isReadOnly}
                icon={<XCircle className="w-3.5 h-3.5 text-[var(--danger)]" />}
                onClick={() => markAll('A')}
              >
                Mark All Absent
              </Button>
            </div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
              <Keyboard className="w-3.5 h-3.5" />
              <span>↑/↓ Move · P/A/L/E Mark · Ctrl+S Draft</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] min-w-[780px]">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 w-[125px]">Roll Number</th>
                  <th className="px-4 py-2.5">Student</th>
                  <th className="px-4 py-2.5 w-[340px]">Status (Present / Absent / Late / Excused)</th>
                  <th className="px-4 py-2.5">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredMarkStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-[var(--text-secondary)]">
                      No students match the selected filters or search query.
                    </td>
                  </tr>
                ) : (
                  filteredMarkStudents.map((stu, idx) => {
                    const entry = draftEntries[stu.id] ?? {studentId: stu.id, status: 'P', remarks: ''};
                    const isFocused = idx === focusedRowIdx;
                    return (
                      <tr
                        key={stu.id}
                        onClick={() => setFocusedRowIdx(idx)}
                        className={`transition-colors ${
                          isFocused
                            ? 'bg-[var(--primary-light)]/50 dark:bg-[#2563EB]/10'
                            : 'hover:bg-[var(--bg-hover)]/60'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-mono text-[12px] text-[var(--text-secondary)]">
                          {stu.rollNo}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={stu.name} src={stu.avatarUrl} size="xs" />
                            <div>
                              <p className="font-medium text-[var(--text-primary)]">{stu.name}</p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {stu.semester} · Sec {stu.section} · Current {stu.attendanceRate}%
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="inline-flex items-center gap-1.5" role="group" aria-label={`Attendance status for ${stu.name}`}>
                            {(['P', 'A', 'L', 'E'] as AttendanceCode[]).map((code) => {
                              const active = entry.status === code;
                              return (
                                <button
                                  key={code}
                                  type="button"
                                  disabled={isReadOnly}
                                  aria-pressed={active}
                                  aria-label={`${stu.name}: ${CODE_META[code].label}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFocusedRowIdx(idx);
                                    updateStudentMark(stu.id, code);
                                  }}
                                  className={`h-8 px-2.5 rounded-md border text-[12px] font-medium transition-colors ${
                                    active
                                      ? CODE_META[code].activeCls
                                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:bg-[var(--bg-hover)]'
                                  } ${isReadOnly ? 'opacity-60 cursor-not-allowed' : ''}`}
                                >
                                  {CODE_META[code].label}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            type="text"
                            disabled={isReadOnly}
                            value={entry.remarks}
                            onChange={(e) => updateStudentRemarks(stu.id, e.target.value)}
                            placeholder="Optional remark (e.g., medical note)"
                            className="w-full h-8 px-2.5 rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[12px] disabled:opacity-60"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // ==================== 2. ATTENDANCE REGISTER (MONTHLY GRID) ====================
  if (path === '/attendance/register') {
    const monthSessions = attendanceSessions
      .filter((s) => {
        if (s.status === 'Draft') return false;
        if (regMonth && !s.date.startsWith(regMonth)) return false;
        if (regDept !== 'all' && s.department !== regDept) return false;
        if (regSubject !== 'all' && s.subjectCode !== regSubject) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.period.localeCompare(b.period));

    const registerStudents = students.filter(
      (s) => (regDept === 'all' || s.department === regDept) && s.status !== 'Inactive',
    );

    const exportRegisterCsv = () => {
      const headers = [
        'Roll No',
        'Student',
        ...monthSessions.map((ms) => `${ms.date} ${ms.subjectCode}`),
        'Total',
        'Present',
        'Absent',
        'Late',
        'Excused',
        'Attendance %',
      ];
      const rows = registerStudents.map((stu) => {
        const m = computeStudentAttendanceMetrics(stu.id, monthSessions, policy);
        return [
          stu.rollNo,
          stu.name,
          ...monthSessions.map((ms) => ms.entries[stu.id]?.status ?? '—'),
          m.conducted,
          m.present,
          m.absent,
          m.late,
          m.excused,
          `${m.percentage.toFixed(1)}%`,
        ];
      });
      triggerBlobDownload(
        new Blob([buildCsvContent(headers, rows)], {type: 'text/csv;charset=utf-8;'}),
        `attendance-register-${regMonth}.csv`,
      );
      onNotify(`Exported attendance-register-${regMonth}.csv.`);
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[
            {label: 'Attendance', onClick: () => onNavigate('/attendance/dashboard')},
            {label: 'Attendance Register'},
          ]}
          title="Attendance Register"
          description="Monthly interactive matrix. Click any cell to inspect remarks or submit a correction request."
          secondaryActions={
            <Button variant="secondary" icon={<Download className="w-4 h-4" />} onClick={exportRegisterCsv}>
              Export CSV
            </Button>
          }
          primaryAction={
            <Button variant="primary" onClick={() => onNavigate('/attendance/mark')}>
              Mark Today
            </Button>
          }
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 flex flex-wrap items-end gap-3">
          <FormField label="Month">
            <TextInput
              type="month"
              value={regMonth}
              onChange={(e) => setRegMonth(e.target.value)}
              className="font-mono"
            />
          </FormField>
          <FormField label="Department">
            <SelectField value={regDept} onChange={(e) => setRegDept(e.target.value)}>
              <option value="all">All Departments</option>
              {departmentOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </SelectField>
          </FormField>
          <FormField label="Subject">
            <SelectField value={regSubject} onChange={(e) => setRegSubject(e.target.value)}>
              <option value="all">All Subjects</option>
              {subjectCatalog.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code} · {s.title}
                </option>
              ))}
            </SelectField>
          </FormField>
          <div className="ml-auto flex items-center gap-3 text-[12px] text-[var(--text-secondary)] pb-1">
            {(['P', 'A', 'L', 'E'] as AttendanceCode[]).map((c) => (
              <span key={c} className="inline-flex items-center gap-1">
                <span className={`w-5 h-5 rounded border text-[10px] font-semibold inline-flex items-center justify-center ${CODE_META[c].cellCls}`}>
                  {c}
                </span>
                {CODE_META[c].label}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="overflow-x-auto gv-scroll">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[var(--text-secondary)]">
                <tr>
                  <th className="sticky left-0 z-10 bg-[var(--bg-elevated)] px-4 py-2.5 min-w-[200px] border-r border-[var(--border-default)] font-medium">
                    Student
                  </th>
                  {monthSessions.map((ms) => (
                    <th key={ms.id} className="px-1.5 py-2 text-center min-w-[52px] font-normal">
                      <div className="font-mono text-[var(--text-primary)]">{ms.date.slice(5)}</div>
                      <div className="text-[10px] text-[var(--text-muted)]">{ms.subjectCode}</div>
                    </th>
                  ))}
                  <th className="px-2 py-2.5 text-center font-medium min-w-[44px] border-l border-[var(--border-default)]">Total</th>
                  <th className="px-1.5 py-2.5 text-center font-medium min-w-[34px]">P</th>
                  <th className="px-1.5 py-2.5 text-center font-medium min-w-[34px]">A</th>
                  <th className="px-1.5 py-2.5 text-center font-medium min-w-[34px]">L</th>
                  <th className="px-1.5 py-2.5 text-center font-medium min-w-[34px]">E</th>
                  <th className="sticky right-0 z-10 bg-[var(--bg-elevated)] px-3 py-2.5 text-right font-medium min-w-[66px] border-l border-[var(--border-default)]">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {registerStudents.length === 0 ? (
                  <tr>
                    <td colSpan={monthSessions.length + 7} className="p-8 text-center text-[var(--text-secondary)]">
                      No students in this filter.
                    </td>
                  </tr>
                ) : (
                  registerStudents.map((stu) => {
                    const stats = computeStudentAttendanceMetrics(stu.id, monthSessions, policy);
                    return (
                      <tr key={stu.id} className="hover:bg-[var(--bg-hover)]/40">
                        <td className="sticky left-0 z-10 bg-[var(--bg-surface)] px-4 py-2 border-r border-[var(--border-subtle)]">
                          <button
                            type="button"
                            onClick={() => onNavigate(`/attendance/students/${stu.id}`)}
                            className="flex items-center gap-2 text-left hover:text-[var(--primary)]"
                          >
                            <Avatar name={stu.name} src={stu.avatarUrl} size="xs" />
                            <div>
                              <p className="font-medium text-[var(--text-primary)]">{stu.name}</p>
                              <p className="font-mono text-[10px] text-[var(--text-muted)]">{stu.rollNo}</p>
                            </div>
                          </button>
                        </td>
                        {monthSessions.map((ms) => {
                          const entry = ms.entries[stu.id];
                          if (!entry) {
                            return (
                              <td key={ms.id} className="px-2 py-2 text-center text-[var(--text-muted)]">
                                —
                              </td>
                            );
                          }
                          return (
                            <td key={ms.id} className="px-1.5 py-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setCellDialog({session: ms, student: stu, entry});
                                  setCellCorrCode(entry.status === 'P' ? 'E' : 'P');
                                  setCellCorrReason('');
                                }}
                                aria-label={`${stu.name} ${ms.date} ${ms.subjectCode}: ${CODE_META[entry.status].label}`}
                                className={`w-8 h-8 rounded border text-[11px] font-semibold inline-flex items-center justify-center hover:ring-2 hover:ring-[var(--primary)]/40 ${CODE_META[entry.status].cellCls}`}
                              >
                                {entry.status}
                              </button>
                            </td>
                          );
                        })}
                        <td className="px-2 py-2 text-center font-mono border-l border-[var(--border-subtle)]">{stats.conducted}</td>
                        <td className="px-1.5 py-2 text-center font-mono text-[#16A34A]">{stats.present}</td>
                        <td className="px-1.5 py-2 text-center font-mono text-[#DC2626]">{stats.absent}</td>
                        <td className="px-1.5 py-2 text-center font-mono text-[#D97706]">{stats.late}</td>
                        <td className="px-1.5 py-2 text-center font-mono text-[#2563EB]">{stats.excused}</td>
                        <td className="sticky right-0 z-10 bg-[var(--bg-surface)] px-3 py-2 text-right font-mono font-medium border-l border-[var(--border-subtle)]">
                          <span className={stats.conducted > 0 && stats.isShort ? 'text-[var(--danger)]' : 'text-[var(--text-primary)]'}>
                            {stats.conducted > 0 ? formatPercent(stats.percentage, 1) : '—'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Cell inspection & correction dialog */}
        <Dialog
          open={Boolean(cellDialog)}
          onClose={() => setCellDialog(null)}
          title={cellDialog ? `${cellDialog.student.name} · ${cellDialog.session.date}` : 'Cell Details'}
          description={
            cellDialog
              ? `${cellDialog.session.subjectCode} (${cellDialog.session.subjectTitle}) · ${cellDialog.session.period} · ${cellDialog.session.facultyName}`
              : undefined
          }
          footer={
            <>
              <Button variant="secondary" onClick={() => setCellDialog(null)}>
                Close
              </Button>
              {isAuthorizedEditor && cellDialog && (
                <Button
                  variant="primary"
                  onClick={() => {
                    if (!cellCorrReason.trim()) {
                      onNotify('Provide a reason for the correction request.', 'error');
                      return;
                    }
                    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
                    onCreateCorrection({
                      id: `cor-${Date.now()}`,
                      sessionId: cellDialog.session.id,
                      studentId: cellDialog.student.id,
                      studentName: cellDialog.student.name,
                      rollNo: cellDialog.student.rollNo,
                      subjectCode: cellDialog.session.subjectCode,
                      subjectTitle: cellDialog.session.subjectTitle,
                      date: cellDialog.session.date,
                      period: cellDialog.session.period,
                      fromCode: cellDialog.entry.status,
                      toCode: cellCorrCode,
                      reason: cellCorrReason.trim(),
                      requestedBy: role,
                      requestedAt: nowStr,
                      status: 'Pending',
                      auditTrail: [
                        {
                          id: `aud-${Date.now()}`,
                          timestamp: nowStr,
                          actor: role,
                          action: 'Requested',
                          note: `Requested change ${cellDialog.entry.status} → ${cellCorrCode}`,
                        },
                      ],
                    });
                    setCellDialog(null);
                  }}
                >
                  Submit Correction Request
                </Button>
              )}
            </>
          }
        >
          {cellDialog && (
            <div className="space-y-4 text-[13px]">
              <div className="p-3 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <p className="text-[12px] text-[var(--text-muted)]">Recorded Status</p>
                  <p className="font-semibold mt-0.5">{CODE_META[cellDialog.entry.status].label} ({cellDialog.entry.status})</p>
                </div>
                <div className="text-right">
                  <p className="text-[12px] text-[var(--text-muted)]">Remarks</p>
                  <p className="mt-0.5">{cellDialog.entry.remarks || 'No remarks'}</p>
                </div>
              </div>
              {isAuthorizedEditor && (
                <>
                  <FormField label="Request New Status">
                    <SelectField
                      value={cellCorrCode}
                      onChange={(e) => setCellCorrCode(e.target.value as AttendanceCode)}
                    >
                      {(['P', 'A', 'L', 'E'] as AttendanceCode[])
                        .filter((c) => c !== cellDialog.entry.status)
                        .map((c) => (
                          <option key={c} value={c}>
                            {CODE_META[c].label} ({c})
                          </option>
                        ))}
                    </SelectField>
                  </FormField>
                  <FormField label="Reason for Correction" required>
                    <TextArea
                      rows={3}
                      value={cellCorrReason}
                      onChange={(e) => setCellCorrReason(e.target.value)}
                      placeholder="Explain medical note, event duty, or entry error..."
                    />
                  </FormField>
                </>
              )}
            </div>
          )}
        </Dialog>
      </div>
    );
  }

  // ==================== 3. STUDENT ATTENDANCE DETAILS ====================
  if (path === '/attendance/students' || path === '/attendance/students/:id') {
    if (path === '/attendance/students/:id' && studentIdParam && !students.some((s) => s.id === studentIdParam)) {
      return (
        <div className="py-16 max-w-lg mx-auto text-center space-y-4">
          <p className="text-[12px] font-mono font-semibold text-[var(--danger)]">Record Not Found</p>
          <h1 className="text-[22px] font-semibold">Student Attendance Record Not Found</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            No student attendance record matches ID <span className="font-mono text-[var(--text-primary)]">{studentIdParam}</span>.
          </p>
          <Button variant="primary" onClick={() => onNavigate('/attendance/students')}>View All Student Attendance</Button>
        </div>
      );
    }
    const stu = students.find((s) => s.id === (studentIdParam ?? selectedStudentId)) ?? students[0];
    const metrics = stu
      ? computeStudentAttendanceMetrics(stu.id, attendanceSessions, policy)
      : null;
    const stuHistory = stu
      ? attendanceSessions
          .filter((s) => s.status !== 'Draft' && Boolean(s.entries[stu.id]))
          .sort((a, b) => b.date.localeCompare(a.date))
      : [];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[
            {label: 'Attendance', onClick: () => onNavigate('/attendance/dashboard')},
            {label: 'Student Attendance Details'},
          ]}
          title={stu ? `${stu.name} · Attendance` : 'Student Attendance Details'}
          description="Subject-wise compliance, shortage recovery calculation, and complete daily attendance history."
          secondaryActions={
            <SelectField
              value={stu?.id ?? ''}
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                onNavigate(`/attendance/students/${e.target.value}`);
              }}
              className="!w-auto min-w-[220px]"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.rollNo} · {s.name}
                </option>
              ))}
            </SelectField>
          }
          primaryAction={
            stu && metrics ? (
              <Button
                variant="primary"
                icon={<Download className="w-4 h-4" />}
                onClick={() =>
                  triggerBlobDownload(
                    buildShortageWarningLetterPdfBlob(stu, metrics, policy, institutionName),
                    `attendance-summary-${stu.rollNo}.pdf`,
                  )
                }
              >
                Download PDF
              </Button>
            ) : undefined
          }
        />

        {stu && metrics && (
          <>
            <StatStrip
              items={[
                {label: 'Overall Attendance', value: metrics.conducted > 0 ? formatPercent(metrics.percentage, 1) : 'N/A', delta: metrics.isShort ? `Below ${policy.thresholdPercent}%` : 'Compliant', deltaTone: metrics.isShort ? 'negative' : 'positive'},
                {label: 'Classes Conducted', value: String(metrics.conducted)},
                {label: 'Present / Late / Excused', value: `${metrics.present} / ${metrics.late} / ${metrics.excused}`},
                {label: 'Absent', value: String(metrics.absent), deltaTone: metrics.absent > 0 ? 'negative' : 'neutral'},
                {label: 'Classes Needed', value: String(Number.isFinite(metrics.additionalNeeded) ? metrics.additionalNeeded : '—'), meta: `To hit ${policy.thresholdPercent}%`},
              ]}
            />

            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--border-default)]">
                <h2 className="text-[15px] font-semibold">Subject-wise Breakdown</h2>
              </div>
              {metrics.bySubject.length === 0 ? (
                <p className="p-6 text-[13px] text-[var(--text-secondary)]">
                  No classes conducted for {stu.name} yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {metrics.bySubject.map((sub) => (
                    <div key={sub.subjectCode} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]">
                      <div>
                        <p className="font-medium">
                          {sub.subjectCode} · {sub.subjectTitle}
                        </p>
                        <p className="text-[12px] text-[var(--text-secondary)] font-mono">
                          {sub.conducted} classes · {sub.present}P {sub.absent}A {sub.late}L {sub.excused}E
                          {sub.isShort && ` · Need ${sub.additionalNeeded} consecutive`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-28 h-2 rounded-full bg-[var(--bg-hover)] overflow-hidden">
                          <div
                            className="h-full"
                            style={{
                              width: `${Math.min(100, sub.percentage)}%`,
                              backgroundColor: sub.isShort ? '#DC2626' : '#16A34A',
                            }}
                          />
                        </div>
                        <span className={`font-mono font-semibold w-14 text-right ${sub.isShort ? 'text-[var(--danger)]' : ''}`}>
                          {formatPercent(sub.percentage, 1)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
              <div className="px-5 py-3.5 border-b border-[var(--border-default)]">
                <h2 className="text-[15px] font-semibold">Session Attendance Log</h2>
              </div>
              <table className="w-full text-left text-[13px] min-w-[660px]">
                <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Period</th>
                    <th className="px-4 py-2.5">Subject</th>
                    <th className="px-4 py-2.5">Faculty</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {stuHistory.map((sess) => {
                    const e = sess.entries[stu.id];
                    return (
                      <tr key={sess.id}>
                        <td className="px-4 py-2.5 font-mono text-[12px]">{sess.date}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px]">{sess.period}</td>
                        <td className="px-4 py-2.5">{sess.subjectCode} · {sess.subjectTitle}</td>
                        <td className="px-4 py-2.5 text-[var(--text-secondary)]">{sess.facultyName}</td>
                        <td className="px-4 py-2.5">
                          <StatusText
                            label={CODE_META[e.status].label}
                            tone={e.status === 'P' ? 'success' : e.status === 'A' ? 'danger' : e.status === 'L' ? 'warning' : 'info'}
                          />
                        </td>
                        <td className="px-4 py-2.5 text-[var(--text-secondary)]">{e.remarks || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    );
  }

  // ==================== 4. ATTENDANCE CORRECTION REQUESTS ====================
  if (path === '/attendance/corrections') {
    const filteredCorr =
      corrFilter === 'all' ? corrections : corrections.filter((c) => c.status === corrFilter);

    const columns: DataTableColumn<AttendanceCorrectionRequest>[] = [
      {
        key: 'student',
        label: 'Student',
        minWidth: 170,
        render: (r) => (
          <div>
            <p className="font-medium">{r.studentName}</p>
            <p className="text-[11px] font-mono text-[var(--text-secondary)]">{r.rollNo}</p>
          </div>
        ),
      },
      {
        key: 'class',
        label: 'Session',
        minWidth: 185,
        render: (r) => (
          <div className="text-[12px] whitespace-nowrap">
            <p className="font-medium">{r.subjectCode}</p>
            <p className="font-mono text-[var(--text-muted)]">{r.date} · {r.period}</p>
          </div>
        ),
      },
      {
        key: 'change',
        label: 'Before → After',
        minWidth: 185,
        render: (r) => (
          <span className="font-mono text-[12px] font-medium whitespace-nowrap">
            {CODE_META[r.fromCode].label} ({r.fromCode}) → {CODE_META[r.toCode].label} ({r.toCode})
          </span>
        ),
      },
      {key: 'reason', label: 'Reason', minWidth: 220, render: (r) => r.reason},
      {
        key: 'status',
        label: 'Status',
        minWidth: 110,
        render: (r) => (
          <StatusText
            label={r.status}
            tone={r.status === 'Approved' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warning'}
          />
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 240,
        render: (r) => (
          <div className="flex items-center gap-1.5">
            {r.status === 'Pending' && isAdmin && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />}
                  onClick={() => {
                    setReviewTarget({req: r, decision: 'Approved'});
                    setReviewNote('');
                  }}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<XCircle className="w-3.5 h-3.5 text-[var(--danger)]" />}
                  onClick={() => {
                    setReviewTarget({req: r, decision: 'Rejected'});
                    setReviewNote('');
                  }}
                >
                  Reject
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="ghost"
              icon={<History className="w-3.5 h-3.5" />}
              onClick={() => setAuditOpenReq(r)}
            >
              Audit
            </Button>
          </div>
        ),
      },
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[
            {label: 'Attendance', onClick: () => onNavigate('/attendance/dashboard')},
            {label: 'Correction Requests'},
          ]}
          title="Attendance Correction Requests"
          description="Request, review, approve, or reject attendance edits with full before/after values and audit trails."
          primaryAction={
            <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setNewCorrOpen(true)}>
              New Correction Request
            </Button>
          }
        />

        <div className="flex items-center gap-1 border-b border-[var(--border-default)]">
          {(['all', 'Pending', 'Approved', 'Rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setCorrFilter(tab)}
              className={`px-3.5 py-2 text-[13px] font-medium border-b-2 ${
                corrFilter === tab
                  ? 'border-[var(--primary)] text-[var(--primary)]'
                  : 'border-transparent text-[var(--text-secondary)]'
              }`}
            >
              {tab === 'all' ? `All (${corrections.length})` : `${tab} (${corrections.filter((c) => c.status === tab).length})`}
            </button>
          ))}
        </div>

        <DataTable
          tableId="att-corrections-v2"
          data={filteredCorr}
          columns={columns}
          searchPlaceholder="Search student, subject, or reason..."
          searchAccessor={(r) => `${r.studentName} ${r.rollNo} ${r.subjectCode} ${r.reason}`}
          exportFileName="attendance-corrections.csv"
        />

        {/* Create Correction Dialog */}
        <Dialog
          open={newCorrOpen}
          onClose={() => setNewCorrOpen(false)}
          title="Request Attendance Correction"
          footer={
            <>
              <Button variant="secondary" onClick={() => setNewCorrOpen(false)}>Cancel</Button>
              <Button
                variant="primary"
                onClick={() => {
                  const stu = students.find((s) => s.id === newCorrForm.studentId);
                  if (!stu || !newCorrForm.reason.trim()) {
                    onNotify('Select a student and enter a reason.', 'error');
                    return;
                  }
                  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
                  const subTitle =
                    subjectCatalog.find((s) => s.code === newCorrForm.subjectCode)?.title ?? newCorrForm.subjectCode;
                  onCreateCorrection({
                    id: `cor-${Date.now()}`,
                    studentId: stu.id,
                    studentName: stu.name,
                    rollNo: stu.rollNo,
                    subjectCode: newCorrForm.subjectCode,
                    subjectTitle: subTitle,
                    date: newCorrForm.date,
                    period: newCorrForm.period,
                    fromCode: newCorrForm.fromCode,
                    toCode: newCorrForm.toCode,
                    reason: newCorrForm.reason.trim(),
                    requestedBy: role,
                    requestedAt: nowStr,
                    status: 'Pending',
                    auditTrail: [
                      {
                        id: `aud-${Date.now()}`,
                        timestamp: nowStr,
                        actor: role,
                        action: 'Requested',
                        note: newCorrForm.reason.trim(),
                      },
                    ],
                  });
                  setNewCorrOpen(false);
                  setNewCorrForm({...newCorrForm, reason: ''});
                }}
              >
                Submit Request
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Student">
              <SelectField
                value={newCorrForm.studentId}
                onChange={(e) => setNewCorrForm({...newCorrForm, studentId: e.target.value})}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.rollNo} · {s.name}
                  </option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Subject">
              <SelectField
                value={newCorrForm.subjectCode}
                onChange={(e) => setNewCorrForm({...newCorrForm, subjectCode: e.target.value})}
              >
                {subjectCatalog.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} · {s.title}
                  </option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Date">
              <TextInput
                type="date"
                value={newCorrForm.date}
                onChange={(e) => setNewCorrForm({...newCorrForm, date: e.target.value})}
              />
            </FormField>
            <FormField label="Period">
              <SelectField
                value={newCorrForm.period}
                onChange={(e) => setNewCorrForm({...newCorrForm, period: e.target.value})}
              >
                {PERIOD_OPTIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Before Status">
              <SelectField
                value={newCorrForm.fromCode}
                onChange={(e) => setNewCorrForm({...newCorrForm, fromCode: e.target.value as AttendanceCode})}
              >
                {(['P', 'A', 'L', 'E'] as AttendanceCode[]).map((c) => (
                  <option key={c} value={c}>{CODE_META[c].label} ({c})</option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="After Status">
              <SelectField
                value={newCorrForm.toCode}
                onChange={(e) => setNewCorrForm({...newCorrForm, toCode: e.target.value as AttendanceCode})}
              >
                {(['P', 'A', 'L', 'E'] as AttendanceCode[]).map((c) => (
                  <option key={c} value={c}>{CODE_META[c].label} ({c})</option>
                ))}
              </SelectField>
            </FormField>
            <div className="sm:col-span-2">
              <FormField label="Reason" required>
                <TextArea
                  rows={3}
                  value={newCorrForm.reason}
                  onChange={(e) => setNewCorrForm({...newCorrForm, reason: e.target.value})}
                  placeholder="Provide medical slip reference or academic justification..."
                />
              </FormField>
            </div>
          </div>
        </Dialog>

        {/* Review Dialog */}
        <Dialog
          open={Boolean(reviewTarget)}
          onClose={() => setReviewTarget(null)}
          title={reviewTarget ? `${reviewTarget.decision === 'Approved' ? 'Approve' : 'Reject'} Correction` : 'Review'}
          description={
            reviewTarget
              ? `${reviewTarget.req.studentName} · ${reviewTarget.req.subjectCode} (${reviewTarget.req.date}): ${reviewTarget.req.fromCode} → ${reviewTarget.req.toCode}`
              : undefined
          }
          footer={
            <>
              <Button variant="secondary" onClick={() => setReviewTarget(null)}>Cancel</Button>
              {reviewTarget && (
                <Button
                  variant={reviewTarget.decision === 'Approved' ? 'primary' : 'danger'}
                  onClick={() => {
                    onReviewCorrection(
                      reviewTarget.req.id,
                      reviewTarget.decision,
                      reviewNote.trim() || `${reviewTarget.decision} by ${role}`,
                    );
                    setReviewTarget(null);
                  }}
                >
                  Confirm {reviewTarget.decision}
                </Button>
              )}
            </>
          }
        >
          <FormField label="Reviewer Note">
            <TextArea
              rows={3}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="Document verification note for the audit trail..."
            />
          </FormField>
        </Dialog>

        {/* Audit History Dialog */}
        <Dialog
          open={Boolean(auditOpenReq)}
          onClose={() => setAuditOpenReq(null)}
          title="Correction Audit History"
          description={auditOpenReq ? `${auditOpenReq.studentName} (${auditOpenReq.id}) · ${auditOpenReq.fromCode} → ${auditOpenReq.toCode}` : undefined}
        >
          {auditOpenReq && (
            <div className="space-y-3 border-l border-[var(--border-default)] pl-4 ml-1.5 text-[13px]">
              {auditOpenReq.auditTrail.map((a) => (
                <div key={a.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 w-2 h-2 rounded-full bg-[var(--primary)]" />
                  <p className="font-medium">{a.action} · {a.actor}</p>
                  {a.note && <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{a.note}</p>}
                  <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">{a.timestamp}</p>
                </div>
              ))}
            </div>
          )}
        </Dialog>
      </div>
    );
  }

  // ==================== 5. SHORT ATTENDANCE ====================
  if (path === '/attendance/shortage') {
    const exportRows = shortList.map((x) => ({
      rollNo: x.student.rollNo,
      name: x.student.name,
      department: x.student.department,
      program: x.student.program,
      conducted: x.metrics.conducted,
      present: x.metrics.present,
      absent: x.metrics.absent,
      late: x.metrics.late,
      excused: x.metrics.excused,
      percentage: x.metrics.percentage,
      threshold: policy.thresholdPercent,
      additionalNeeded: Number.isFinite(x.metrics.additionalNeeded) ? x.metrics.additionalNeeded : 0,
    }));

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[
            {label: 'Attendance', onClick: () => onNavigate('/attendance/dashboard')},
            {label: 'Short Attendance'},
          ]}
          title="Short Attendance"
          description={`Live shortage monitor using a ${policy.thresholdPercent}% minimum threshold with configurable late and excused rules.`}
          secondaryActions={
            <>
              <Button
                variant="secondary"
                icon={<Download className="w-4 h-4" />}
                onClick={() => {
                  triggerBlobDownload(buildShortageCsvBlob(exportRows), 'short-attendance-list.csv');
                  onNotify(`Exported ${exportRows.length} shortage record(s).`);
                }}
              >
                Export Shortage CSV
              </Button>
            </>
          }
          primaryAction={
            <Button
              variant="primary"
              icon={<FileText className="w-4 h-4" />}
              onClick={() => {
                triggerBlobDownload(
                  buildAttendanceReportPdfBlob(
                    'Short Attendance Report',
                    exportRows.map((r) => ({
                      rollNo: r.rollNo,
                      name: r.name,
                      department: r.department,
                      conducted: r.conducted,
                      percentage: r.percentage,
                      needed: r.additionalNeeded,
                      status: 'SHORT',
                    })),
                    policy,
                    institutionName,
                  ),
                  'short-attendance-report.pdf',
                );
                onNotify('Downloaded short-attendance-report.pdf.');
              }}
            >
              Download PDF Report
            </Button>
          }
        />

        {/* Configurable Policy Panel */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold mb-3">
            <Settings2 className="w-4 h-4 text-[var(--primary)]" />
            Attendance Rule Configuration (Live Recalculation)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <FormField label="Minimum Threshold (%)">
              <TextInput
                type="number"
                min={50}
                max={95}
                value={String(policy.thresholdPercent)}
                onChange={(e) => {
                  const val = Math.max(50, Math.min(95, Number(e.target.value) || 75));
                  onPolicyChange({...policy, thresholdPercent: val});
                }}
                className="font-mono"
              />
            </FormField>
            <FormField label="Late Attendance Credit">
              <SelectField
                value={String(policy.lateWeight)}
                onChange={(e) => onPolicyChange({...policy, lateWeight: Number(e.target.value)})}
              >
                <option value="1">1.0x (Count as full Present)</option>
                <option value="0.5">0.5x (Half credit)</option>
                <option value="0">0.0x (Count as Absent)</option>
              </SelectField>
            </FormField>
            <FormField label="Excused Absence Rule">
              <SelectField
                value={policy.excusedRule}
                onChange={(e) => onPolicyChange({...policy, excusedRule: e.target.value as ExcusedRule})}
              >
                <option value="present">Count as Present</option>
                <option value="exclude">Exclude from Conducted Total</option>
                <option value="absent">Count as Absent</option>
              </SelectField>
            </FormField>
            <FormField label="Department Filter">
              <SelectField value={shortDeptFilter} onChange={(e) => setShortDeptFilter(e.target.value)}>
                <option value="all">All Departments</option>
                {departmentOptions.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </SelectField>
            </FormField>
          </div>
        </section>

        <StatStrip
          items={[
            {label: 'At-Risk Students', value: String(shortList.length), deltaTone: shortList.length > 0 ? 'negative' : 'positive'},
            {label: 'Required Threshold', value: `${policy.thresholdPercent}%`},
            {label: 'Subject-wise Shortages', value: String(subjectWiseShortage.length), deltaTone: subjectWiseShortage.length > 0 ? 'negative' : 'neutral'},
            {label: 'Zero-Class Safe', value: String(allStudentMetrics.filter((x) => x.metrics.conducted === 0).length), meta: 'Skipped from division'},
          ]}
        />

        {/* At-Risk Students Table */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-[var(--border-default)]">
            <h2 className="text-[15px] font-semibold">At-Risk Students (Overall Below {policy.thresholdPercent}%)</h2>
          </div>
          <table className="w-full text-left text-[13px] min-w-[820px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-2.5">Student</th>
                <th className="px-4 py-2.5">Department</th>
                <th className="px-4 py-2.5 text-right">Conducted</th>
                <th className="px-4 py-2.5 text-right">Current %</th>
                <th className="px-4 py-2.5 text-right">Required %</th>
                <th className="px-4 py-2.5 text-right">Classes Needed</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {shortList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                    No students fall below {policy.thresholdPercent}% under the current attendance policy.
                  </td>
                </tr>
              ) : (
                shortList.map(({student: stu, metrics}) => (
                  <tr key={stu.id} className="hover:bg-[var(--bg-hover)]/40">
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/attendance/students/${stu.id}`)}
                        className="font-medium text-[var(--primary)] hover:underline text-left"
                      >
                        {stu.name}
                      </button>
                      <p className="text-[11px] font-mono text-[var(--text-muted)]">{stu.rollNo}</p>
                    </td>
                    <td className="px-4 py-2.5 text-[var(--text-secondary)]">{stu.department}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{metrics.conducted}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[var(--danger)]">
                      {formatPercent(metrics.percentage, 1)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">{policy.thresholdPercent}%</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold">
                      +{Number.isFinite(metrics.additionalNeeded) ? metrics.additionalNeeded : '—'} classes
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<FileText className="w-3.5 h-3.5" />}
                          onClick={() => {
                            triggerBlobDownload(
                              buildShortageWarningLetterPdfBlob(stu, metrics, policy, institutionName),
                              `warning-letter-${stu.rollNo}.pdf`,
                            );
                            onNotify(`Generated warning letter PDF for ${stu.name}.`);
                          }}
                        >
                          Warning PDF
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<MessageSquare className="w-3.5 h-3.5 text-[#16A34A]" />}
                          onClick={() =>
                            setWaPreviewModal({
                              student: stu,
                              text: buildWhatsAppReminderText(stu, metrics, policy, institutionName),
                            })
                          }
                        >
                          WhatsApp
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        {/* Subject-wise shortage breakdown */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-[var(--border-default)]">
            <h2 className="text-[15px] font-semibold">Subject-wise Shortages</h2>
          </div>
          <table className="w-full text-left text-[13px] min-w-[680px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-2.5">Student</th>
                <th className="px-4 py-2.5">Subject</th>
                <th className="px-4 py-2.5 text-right">Conducted</th>
                <th className="px-4 py-2.5 text-right">Current %</th>
                <th className="px-4 py-2.5 text-right">Consecutive Needed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {subjectWiseShortage.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[var(--text-secondary)]">
                    No subject-wise shortages detected.
                  </td>
                </tr>
              ) : (
                subjectWiseShortage.map((r) => (
                  <tr key={`${r.student.id}-${r.subjectCode}`}>
                    <td className="px-4 py-2.5 font-medium">{r.student.name} <span className="font-mono text-[11px] text-[var(--text-muted)]">({r.student.rollNo})</span></td>
                    <td className="px-4 py-2.5">{r.subjectCode} · {r.subjectTitle}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.conducted}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[var(--danger)] font-semibold">{formatPercent(r.percentage, 1)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">+{r.needed}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        {/* WhatsApp Reminder Preview Modal */}
        <Dialog
          open={Boolean(waPreviewModal)}
          onClose={() => setWaPreviewModal(null)}
          title="Prepare WhatsApp Attendance Reminder"
          description={waPreviewModal ? `Guardian: ${waPreviewModal.student.guardianName} (${waPreviewModal.student.guardianPhone})` : undefined}
          footer={
            <>
              <Button variant="secondary" onClick={() => setWaPreviewModal(null)}>Cancel</Button>
              {waPreviewModal && (
                <Button
                  variant="primary"
                  icon={<Send className="w-3.5 h-3.5" />}
                  onClick={() => {
                    onQueueWhatsAppReminder(waPreviewModal.student, waPreviewModal.text);
                    setWaPreviewModal(null);
                  }}
                >
                  Queue to WhatsApp Inbox
                </Button>
              )}
            </>
          }
        >
          {waPreviewModal && (
            <TextArea
              rows={5}
              value={waPreviewModal.text}
              onChange={(e) => setWaPreviewModal({...waPreviewModal, text: e.target.value})}
            />
          )}
        </Dialog>
      </div>
    );
  }

  // ==================== 6. ATTENDANCE REPORTS ====================
  if (path === '/attendance/reports') {
    const reportRows = allStudentMetrics.map((x) => ({
      rollNo: x.student.rollNo,
      name: x.student.name,
      department: x.student.department,
      conducted: x.metrics.conducted,
      percentage: x.metrics.conducted > 0 ? x.metrics.percentage : x.student.attendanceRate,
      needed: Number.isFinite(x.metrics.additionalNeeded) ? x.metrics.additionalNeeded : 0,
      status:
        (x.metrics.conducted > 0 ? x.metrics.percentage : x.student.attendanceRate) < policy.thresholdPercent
          ? 'SHORT'
          : 'OK',
    }));

    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            {label: 'Attendance', onClick: () => onNavigate('/attendance/dashboard')},
            {label: 'Attendance Reports'},
          ]}
          title="Attendance Reports"
          description="Department compliance analytics, daily trend line, and official PDF / CSV exports."
          secondaryActions={
            <Button
              variant="secondary"
              icon={<Download className="w-4 h-4" />}
              onClick={() => {
                const csv = buildCsvContent(
                  ['Roll No', 'Student', 'Department', 'Conducted', 'Attendance %', 'Status'],
                  reportRows.map((r) => [r.rollNo, r.name, r.department, r.conducted, `${r.percentage.toFixed(1)}%`, r.status]),
                );
                triggerBlobDownload(new Blob([csv], {type: 'text/csv;charset=utf-8;'}), 'attendance-report.csv');
                onNotify('Exported attendance-report.csv.');
              }}
            >
              Export CSV
            </Button>
          }
          primaryAction={
            <Button
              variant="primary"
              icon={<FileText className="w-4 h-4" />}
              onClick={() => {
                triggerBlobDownload(
                  buildAttendanceReportPdfBlob('Institutional Attendance Report', reportRows, policy, institutionName),
                  'institutional-attendance-report.pdf',
                );
                onNotify('Downloaded institutional-attendance-report.pdf.');
              }}
            >
              Download PDF Report
            </Button>
          }
        />

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-4">Department Compliance (%)</h2>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptCompliance} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="department" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="rate" name="Compliance %" radius={[4, 4, 0, 0]}>
                    {deptCompliance.map((d) => (
                      <Cell
                        key={d.department}
                        fill={d.rate < policy.thresholdPercent ? '#DC2626' : theme === 'dark' ? '#60A5FA' : '#2563EB'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-4">Daily Attendance Trend (%)</h2>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyTrend} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="shortDate" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis domain={[50, 100]} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="rate" name="Rate %" stroke="#2563EB" fill="#2563EB" fillOpacity={0.14} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 7. ATTENDANCE DASHBOARD (DEFAULT /attendance & /attendance/dashboard) ====================
  const submittedCount = attendanceSessions.filter((s) => s.status !== 'Draft').length;
  const draftCount = attendanceSessions.filter((s) => s.status === 'Draft').length;
  const pendingCorr = corrections.filter((c) => c.status === 'Pending').length;
  const avgRate = students.length
    ? students.reduce((acc, s) => acc + s.attendanceRate, 0) / students.length
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Attendance'}, {label: 'Attendance Dashboard'}]}
        title="Attendance Dashboard"
        description={`Real-time compliance across ${submittedCount} submitted/locked classes. Threshold: ${policy.thresholdPercent}%.`}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => onNavigate('/attendance/register')}>
              Monthly Register
            </Button>
            <Button variant="secondary" onClick={() => onNavigate('/attendance/corrections')}>
              Corrections ({pendingCorr})
            </Button>
          </div>
        }
        primaryAction={
          <Button variant="primary" icon={<Clock className="w-4 h-4" />} onClick={() => onNavigate('/attendance/mark')}>
            Mark Attendance
          </Button>
        }
      />

      <StatStrip
        items={[
          {label: 'Average Attendance', value: formatPercent(avgRate, 1), deltaTone: avgRate >= policy.thresholdPercent ? 'positive' : 'negative'},
          {label: 'Submitted / Locked', value: String(submittedCount), meta: `${draftCount} draft(s)`},
          {label: 'Short Attendance (<' + policy.thresholdPercent + '%)', value: String(shortList.length), deltaTone: shortList.length > 0 ? 'negative' : 'positive'},
          {label: 'Pending Corrections', value: String(pendingCorr), deltaTone: pendingCorr > 0 ? 'negative' : 'neutral'},
          {label: 'Active Rule', value: `L=${policy.lateWeight}x`, meta: `Excused: ${policy.excusedRule}`},
        ]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-4">Attendance by Department</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptCompliance} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                <CartesianGrid stroke={gridColor} vertical={false} />
                <XAxis dataKey="department" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="rate" name="Avg %" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-semibold">Recent Submitted Sessions</h2>
            <Button size="sm" variant="ghost" onClick={() => onNavigate('/attendance/register')}>
              Open Register
            </Button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
            {attendanceSessions.slice(0, 6).map((sess) => {
              const c = computeClassAttendanceLiveCounts(
                sess.entries,
                Object.keys(sess.entries),
                policy,
              );
              return (
                <div key={sess.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{sess.subjectCode} · {sess.subjectTitle}</p>
                    <p className="text-[12px] text-[var(--text-secondary)] font-mono">
                      {sess.date} · {sess.period} · {sess.facultyName}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold">{formatPercent(c.liveRate, 1)}</p>
                    <StatusText
                      label={sess.status}
                      tone={sess.status === 'Locked' ? 'info' : sess.status === 'Submitted' ? 'success' : 'warning'}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
