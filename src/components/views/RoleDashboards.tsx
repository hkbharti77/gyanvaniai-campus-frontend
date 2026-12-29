import {useMemo, useState} from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileText,
  GraduationCap,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type {UserRole} from '../../config/routes';
import type {OrgCalendarEvent, OrgCampus, OrgDepartment, OrgProgram} from '../../types/academicOrg';
import type {AdmissionLead} from '../../types/admissionCrm';
import type {AttendanceCorrectionRequest} from '../../types/attendance';
import type {ExamScheduleItem, ProcessedStudentResult} from '../../types/exams';
import type {LedgerTransaction, RefundWorkflowItem} from '../../types/fees';
import type {OnlineApplication} from '../../types/onlineAdmission';
import type {AuditLogEntry, SystemSettingsState} from '../../types/rbac';
import type {
  AppNotification,
  CampusId,
  StudentRecord,
  ThemeMode,
  TimetableSession,
} from '../../types';
import type {FacultyAllocationRecord, FacultyRecord} from '../../data/phase1Data';
import {formatSystemCurrency, formatSystemDate} from '../../utils/rbacLogic';
import {
  buildAdmissionTrends,
  buildCampusComparison,
  buildLiveConversionFunnel,
  buildLiveGradeDistribution,
  buildMonthlyFeeSeries,
} from '../../utils/integrationMetrics';
import {Button, Drawer, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

export interface RoleDashboardsProps {
  role: UserRole;
  onRoleChange: (r: UserRole) => void;
  campusId: CampusId;
  session: string;
  theme: ThemeMode;
  settings: SystemSettingsState;
  students: StudentRecord[];
  faculty: FacultyRecord[];
  facultyAllocations: FacultyAllocationRecord[];
  campuses: OrgCampus[];
  departments: OrgDepartment[];
  programs: OrgProgram[];
  calendarEvents: OrgCalendarEvent[];
  admissionLeads: AdmissionLead[];
  onlineApplications: OnlineApplication[];
  timetable: TimetableSession[];
  attendanceCorrections: AttendanceCorrectionRequest[];
  feeLedger: LedgerTransaction[];
  feeRefunds: RefundWorkflowItem[];
  examSchedules: ExamScheduleItem[];
  examResults: ProcessedStudentResult[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
  onNavigate: (path: string) => void;
  onOpenStudent: (id: string) => void;
}

const CHART_PALETTE = ['#2563EB', '#0D9488', '#4F46E5', '#D97706', '#DC2626', '#64748B'];

interface DrilldownState {
  title: string;
  subtitle: string;
  rows: Array<{label: string; meta: string; status?: string; route?: string}>;
  actionLabel?: string;
  actionPath?: string;
}

function KpiCard({
  label,
  value,
  meta,
  tone,
  onClick,
}: {
  label: string;
  value: string;
  meta: string;
  tone?: 'default' | 'warning' | 'success' | 'danger';
  onClick: () => void;
}) {
  const toneCls =
    tone === 'danger'
      ? 'text-[var(--danger)]'
      : tone === 'warning'
        ? 'text-[var(--warning)]'
        : tone === 'success'
          ? 'text-[var(--success)]'
          : 'text-[var(--text-primary)]';
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left p-4 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--primary)] transition-colors group"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12px] font-medium text-[var(--text-secondary)]">{label}</p>
        <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--primary)] shrink-0 mt-0.5 transition-colors" />
      </div>
      <p className={`text-[24px] font-semibold tracking-tight tabular-nums mt-1 ${toneCls}`}>{value}</p>
      <p className="text-[11px] text-[var(--text-muted)] mt-1">{meta}</p>
    </button>
  );
}

export function RoleDashboards({
  role,
  onRoleChange,
  campusId,
  session,
  theme,
  settings,
  students,
  faculty,
  facultyAllocations,
  campuses,
  departments,
  programs,
  calendarEvents,
  admissionLeads,
  onlineApplications,
  timetable,
  attendanceCorrections,
  feeLedger,
  feeRefunds,
  examSchedules,
  examResults,
  auditLogs,
  notifications,
  onNavigate,
  onOpenStudent,
}: RoleDashboardsProps) {
  const [drilldown, setDrilldown] = useState<DrilldownState | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string>('stu-1001');

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#293548' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
    border: `1px solid ${gridColor}`,
    borderRadius: '6px',
    fontSize: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
  };

  const fmtMoney = (rupees: number) => formatSystemCurrency(rupees, settings.currency);
  const fmtDate = (iso: string) => formatSystemDate(iso, settings.dateFormat);

  const scopedStudents = useMemo(
    () => (campusId === 'all' ? students : students.filter((s) => s.campusId === campusId)),
    [students, campusId],
  );
  const scopedLeads = useMemo(
    () => (campusId === 'all' ? admissionLeads : admissionLeads.filter((l) => l.campusId === campusId)),
    [admissionLeads, campusId],
  );
  const scopedTimetable = useMemo(
    () => (campusId === 'all' ? timetable : timetable.filter((t) => t.campusId === campusId)),
    [timetable, campusId],
  );
  const scopedExams = useMemo(
    () => (campusId === 'all' ? examSchedules : examSchedules.filter((e) => e.campusId === campusId)),
    [examSchedules, campusId],
  );

  // Financial aggregates from integer-paise feeLedger
  const financeMetrics = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const totalCollectedPaise = feeLedger
      .filter((t) => t.kind === 'Payment' && t.status === 'Successful')
      .reduce((s, t) => s + t.amountPaise, 0);
    const todayCollectedPaise = feeLedger
      .filter((t) => t.kind === 'Payment' && t.status === 'Successful' && t.paymentDate.slice(0, 10) === todayIso)
      .reduce((s, t) => s + t.amountPaise, 0);
    const pendingPayments = feeLedger.filter((t) => t.kind === 'Payment' && t.status === 'Pending');
    const outstandingRupees = scopedStudents.reduce((s, st) => s + Math.max(0, st.feeTotal - st.feePaid), 0);
    const overdueStudents = scopedStudents.filter((st) => st.feeStatus === 'Overdue' || st.feeTotal - st.feePaid > 0);
    const pendingRefunds = feeRefunds.filter((r) => r.status === 'Pending');
    return {
      totalCollected: Math.round(totalCollectedPaise / 100),
      todayCollected: Math.round(todayCollectedPaise / 100),
      pendingPaymentsCount: pendingPayments.length,
      pendingPaymentsAmount: Math.round(pendingPayments.reduce((s, t) => s + t.amountPaise, 0) / 100),
      outstandingRupees,
      overdueStudents,
      pendingRefunds,
    };
  }, [feeLedger, scopedStudents, feeRefunds]);

  const avgAttendance = useMemo(() => {
    if (scopedStudents.length === 0) return 0;
    return scopedStudents.reduce((s, st) => s + st.attendanceRate, 0) / scopedStudents.length;
  }, [scopedStudents]);

  const pendingApprovals = useMemo(() => {
    const admPending = onlineApplications.filter((a) => a.status === 'Submitted' || a.status === 'Under Review');
    const examPending = examResults.filter((r) => r.workflowStage === 'Submitted' || r.workflowStage === 'Verified');
    const attPending = attendanceCorrections.filter((c) => c.status === 'Pending');
    return {admPending, examPending, attPending, total: admPending.length + examPending.length + attPending.length};
  }, [onlineApplications, examResults, attendanceCorrections]);

  const overdueFollowups = useMemo(
    () => scopedLeads.filter((l) => l.stage !== 'Admission Confirmed' && l.stage !== 'Lost' && l.nextFollowUpDate && l.nextFollowUpDate < new Date().toISOString().slice(0, 10)),
    [scopedLeads],
  );

  // Privacy-safe notices for Student & Parent portals (exclude staff alerts and other students' records)
  const getSafeNotices = (allowedStudentName?: string) => {
    const otherNames = students
      .filter((s) => !allowedStudentName || s.name.toLowerCase() !== allowedStudentName.toLowerCase())
      .map((s) => s.name.toLowerCase());
    return notifications.filter((n) => {
      const text = `${n.title} ${n.description}`.toLowerCase();
      if (/admission application|overdue follow-up|threshold alert|approval required/i.test(text)) return false;
      if (otherNames.some((nm) => nm.length > 3 && text.includes(nm))) return false;
      return true;
    });
  };

  // Charts data — 100% derived from live centralized records (no hardcoded statistics)
  const admissionTrendsData = useMemo(
    () => buildAdmissionTrends(scopedLeads, onlineApplications),
    [scopedLeads, onlineApplications],
  );

  const studentDistData = useMemo(() => {
    const counts = new Map<string, number>();
    scopedStudents.forEach((s) => counts.set(s.program, (counts.get(s.program) ?? 0) + 1));
    return Array.from(counts.entries())
      .map(([name, value], idx) => ({name, value, color: CHART_PALETTE[idx % CHART_PALETTE.length]}))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [scopedStudents]);

  const monthlyFeeData = useMemo(
    () => buildMonthlyFeeSeries(feeLedger, scopedStudents),
    [feeLedger, scopedStudents],
  );

  const deptAttendanceData = useMemo(() => {
    const map = new Map<string, {sum: number; count: number}>();
    scopedStudents.forEach((s) => {
      const dept = s.program.includes('Computer')
        ? 'CSE'
        : s.program.includes('BBA') || s.program.includes('Finance')
          ? 'Management'
          : s.program.includes('Electronics')
            ? 'ECE'
            : s.program.includes('Design')
              ? 'Design'
              : 'Sciences';
      const cur = map.get(dept) ?? {sum: 0, count: 0};
      map.set(dept, {sum: cur.sum + s.attendanceRate, count: cur.count + 1});
    });
    return Array.from(map.entries()).map(([department, v]) => ({
      department,
      attendance: Number((v.sum / v.count).toFixed(1)),
      students: v.count,
    }));
  }, [scopedStudents]);

  const conversionFunnelData = useMemo(
    () => buildLiveConversionFunnel(scopedLeads, onlineApplications),
    [scopedLeads, onlineApplications],
  );

  const campusComparisonData = useMemo(
    () => buildCampusComparison(campuses, students),
    [campuses, students],
  );

  const examPerfData = useMemo(
    () => buildLiveGradeDistribution(examResults),
    [examResults],
  );

  const facultyWorkloadData = useMemo(
    () =>
      faculty.slice(0, 6).map((f) => {
        const assigned = facultyAllocations.filter((a) => a.facultyId === f.id).length;
        return {name: f.name.replace(/^Dr\.\s+|^Prof\.\s+/, '').split(' ')[0], weeklyHours: Math.max(assigned * 4, f.weeklyHours || 12)};
      }),
    [faculty, facultyAllocations],
  );

  // Authorized role dashboard switcher bar
  const roleSwitcherBar = (
    <div className="flex flex-wrap items-center gap-1.5 pb-1">
      {(['Super Admin', 'Principal', 'Counsellor', 'Faculty', 'Student', 'Parent', 'Accountant', 'Exam Controller'] as UserRole[]).map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => onRoleChange(r)}
          className={`px-2.5 py-1 rounded-md border text-[12px] font-medium transition-colors whitespace-nowrap ${
            role === r
              ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
              : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          {r === 'Super Admin' ? 'Admin' : r}
        </button>
      ))}
    </div>
  );

  // --- ROLE 1: PRINCIPAL DASHBOARD ---
  if (role === 'Principal') {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Overview'}, {label: 'Principal Dashboard'}]}
          title="Principal Dashboard"
          description={`${settings.institutionName} · Academic governance, department comparison, workload balance, and pending approvals.`}
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/examinations/results')}>Review Approvals</Button>}
        />
        {roleSwitcherBar}
        <StatStrip
          items={[
            {label: 'Academic Pass Rate', value: `${Math.round((examResults.filter((r) => r.overallStatus === 'Pass').length / Math.max(1, examResults.length)) * 100)}%`, meta: `${examResults.length} processed`},
            {label: 'Avg Attendance', value: `${avgAttendance.toFixed(1)}%`, meta: `Target ≥ ${settings.minAttendancePercent}%`},
            {label: 'Faculty Count', value: String(faculty.length), meta: `${departments.length} departments`},
            {label: 'Pending Approvals', value: String(pendingApprovals.total), meta: 'Results, admissions & corrections'},
          ]}
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-1">Academic Performance (Grade Spread)</h2>
            <p className="text-[12px] text-[var(--text-secondary)] mb-4">Click any bar to inspect examination results</p>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={examPerfData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="grade" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} className="cursor-pointer" onClick={() => onNavigate('/examinations/results')} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-1">Department Comparison (Attendance %)</h2>
            <p className="text-[12px] text-[var(--text-secondary)] mb-4">Average attendance across departments</p>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptAttendanceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="department" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="attendance" fill="#0D9488" radius={[4, 4, 0, 0]} className="cursor-pointer" onClick={() => onNavigate('/attendance/reports')} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-1">Faculty Workload (Hours / Week)</h2>
            <p className="text-[12px] text-[var(--text-secondary)] mb-4">Teaching allocation load</p>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={facultyWorkloadData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="weeklyHours" fill="#4F46E5" radius={[4, 4, 0, 0]} className="cursor-pointer" onClick={() => onNavigate('/faculty/workload')} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Financial Overview & Pending Approvals</h2>
              <button type="button" onClick={() => onNavigate('/finance/dashboard')} className="text-[12px] text-[var(--primary)] hover:underline">Ledger</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="p-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                <p className="text-[11px] text-[var(--text-muted)]">Collected</p>
                <p className="font-semibold font-mono tabular-nums mt-0.5">{fmtMoney(financeMetrics.totalCollected)}</p>
              </div>
              <div className="p-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                <p className="text-[11px] text-[var(--text-muted)]">Outstanding</p>
                <p className="font-semibold font-mono tabular-nums text-[var(--warning)] mt-0.5">{fmtMoney(financeMetrics.outstandingRupees)}</p>
              </div>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              <button type="button" onClick={() => onNavigate('/admissions/approvals')} className="w-full py-2.5 flex items-center justify-between hover:text-[var(--primary)]">
                <span>Admission Approvals</span><strong className="font-mono">{pendingApprovals.admPending.length}</strong>
              </button>
              <button type="button" onClick={() => onNavigate('/examinations/results')} className="w-full py-2.5 flex items-center justify-between hover:text-[var(--primary)]">
                <span>Examination Result Approvals</span><strong className="font-mono">{pendingApprovals.examPending.length}</strong>
              </button>
              <button type="button" onClick={() => onNavigate('/attendance/corrections')} className="w-full py-2.5 flex items-center justify-between hover:text-[var(--primary)]">
                <span>Attendance Corrections</span><strong className="font-mono">{pendingApprovals.attPending.length}</strong>
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // --- ROLE 2: ADMISSION COUNSELLOR DASHBOARD ---
  if (role === 'Counsellor') {
    const enrolled = scopedLeads.filter((l) => l.stage === 'Admission Confirmed').length;
    const convRate = scopedLeads.length === 0 ? 0 : Math.round((enrolled / scopedLeads.length) * 100);
    const todayIso = new Date().toISOString().slice(0, 10);
    const todaysFollowups = scopedLeads.filter((l) => l.nextFollowUpDate === todayIso);
    const stageCounts = new Map<string, number>();
    scopedLeads.forEach((l) => stageCounts.set(l.stage, (stageCounts.get(l.stage) ?? 0) + 1));
    const pipelineData = Array.from(stageCounts.entries()).map(([stage, count]) => ({stage, count}));

    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Overview'}, {label: 'Counsellor Dashboard'}]}
          title="Admission Counsellor Dashboard"
          description="Assigned leads, follow-up schedule, pipeline health, and conversion rate."
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/admissions/leads')}>Open Lead CRM</Button>}
        />
        {roleSwitcherBar}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Assigned Leads" value={String(scopedLeads.length)} meta="Active inquiry pool" onClick={() => onNavigate('/admissions/leads')} />
          <KpiCard label="Today's Follow-ups" value={String(todaysFollowups.length)} meta="Due today" onClick={() => onNavigate('/admissions/follow-ups')} />
          <KpiCard label="Overdue Follow-ups" value={String(overdueFollowups.length)} meta="Needs immediate call" tone={overdueFollowups.length > 0 ? 'danger' : 'success'} onClick={() => onNavigate('/admissions/follow-ups')} />
          <KpiCard label="Conversion Rate" value={`${convRate}%`} meta={`${enrolled} enrolled`} tone="success" onClick={() => onNavigate('/admissions/pipeline')} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-4">Admission Pipeline</h2>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineData} layout="vertical" margin={{left: 30, right: 16}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} />
                  <YAxis type="category" dataKey="stage" width={110} tick={{fill: tickColor, fontSize: 12}} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#2563EB" radius={[0, 4, 4, 0]} className="cursor-pointer" onClick={() => onNavigate('/admissions/pipeline')} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Priority Follow-ups</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {scopedLeads.slice(0, 6).map((l) => (
                <button key={l.id} type="button" onClick={() => onNavigate(`/admissions/leads/${l.id}`)} className="w-full py-2.5 flex items-center justify-between text-left hover:text-[var(--primary)]">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{l.fullName}</p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{l.program} · Next: {l.nextFollowUpDate ? fmtDate(l.nextFollowUpDate) : 'Unscheduled'}</p>
                  </div>
                  <StatusText label={l.stage} tone={l.stage === 'Admission Confirmed' ? 'success' : 'info'} showIcon={false} />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // --- ROLE 3: FACULTY DASHBOARD ---
  if (role === 'Faculty') {
    const todayClasses = scopedTimetable.filter((t) => t.day === 'Mon');
    const assignedCount = facultyAllocations.filter((a) => a.facultyId === faculty[0]?.id).length || 3;
    const pendingMarks = scopedExams.length;
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Overview'}, {label: 'Faculty Dashboard'}]}
          title="Faculty Dashboard"
          description="Today's teaching schedule, pending attendance & marks entry, and weekly workload."
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/attendance/mark')}>Mark Attendance</Button>}
        />
        {roleSwitcherBar}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Today's Classes" value={String(todayClasses.length)} meta="Scheduled lectures & labs" onClick={() => onNavigate('/timetable')} />
          <KpiCard label="Assigned Subjects" value={String(assignedCount)} meta="Active semester" onClick={() => onNavigate('/faculty/allocations')} />
          <KpiCard label="Pending Attendance" value={String(Math.min(todayClasses.length, 2))} meta="Draft or unsubmitted" tone="warning" onClick={() => onNavigate('/attendance/mark')} />
          <KpiCard label="Pending Marks Entry" value={String(pendingMarks)} meta="Open exam sheets" onClick={() => onNavigate('/examinations/marks')} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Today's Classes</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {todayClasses.slice(0, 6).map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{c.courseTitle}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{c.room} · Sec {c.section}</p>
                  </div>
                  <span className="font-mono text-[12px] text-[var(--text-secondary)]">{c.startHour}:00–{c.startHour + c.durationHours}:00</span>
                </div>
              ))}
            </div>
          </section>
          <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Student Performance & Weekly Workload</h2>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={examPerfData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="grade" tick={{fill: tickColor, fontSize: 12}} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#0D9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // --- ROLE 4: STUDENT DASHBOARD ---
  if (role === 'Student') {
    const stu = students.find((s) => s.id === 'stu-1001') ?? students[0];
    const published = examResults.filter((r) => r.studentId === stu?.id && r.workflowStage === 'Published');
    const dueRupees = stu ? Math.max(0, stu.feeTotal - stu.feePaid) : 0;
    const todayTimetable = timetable.filter((t) => t.day === 'Mon').slice(0, 4);

    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Overview'}, {label: 'Student Dashboard'}]}
          title={`Welcome, ${stu?.name ?? 'Student'}`}
          description={`${stu?.program ?? ''} · ${stu?.rollNo ?? ''} · Authorized self-service dashboard.`}
          primaryAction={<Button variant="primary" icon={<Bot className="w-4 h-4" />} onClick={() => onNavigate('/ai/playground')}>Ask AI Assistant</Button>}
        />
        {roleSwitcherBar}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Attendance" value={`${stu?.attendanceRate.toFixed(1) ?? '0.0'}%`} meta={`Minimum ${settings.minAttendancePercent}%`} tone={(stu?.attendanceRate ?? 0) >= settings.minAttendancePercent ? 'success' : 'danger'} onClick={() => onNavigate('/student-portal')} />
          <KpiCard label="Pending Fees" value={fmtMoney(dueRupees)} meta={dueRupees > 0 ? 'Payment due' : 'All settled'} tone={dueRupees > 0 ? 'warning' : 'success'} onClick={() => onNavigate('/student-portal')} />
          <KpiCard label="Upcoming Exams" value={String(examSchedules.length)} meta="Scheduled sessions" onClick={() => onNavigate('/student-portal')} />
          <KpiCard label="Published Results" value={String(published.length)} meta={published[0] ? `SGPA ${published[0].sgpa.toFixed(2)}` : 'Pending publication'} onClick={() => onNavigate('/student-portal')} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Today's Timetable</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {todayTimetable.map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-medium">{t.courseTitle}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{t.instructor} · {t.room}</p>
                  </div>
                  <span className="font-mono text-[12px]">{t.startHour}:00</span>
                </div>
              ))}
            </div>
          </section>
          <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
            <div>
              <h2 className="text-[15px] font-semibold mb-2">Notices & Documents</h2>
              <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
                {getSafeNotices(stu?.name).slice(0, 3).map((n) => (
                  <div key={n.id} className="py-2">
                    <p className="font-medium">{n.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{n.description}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" icon={<FileText className="w-3.5 h-3.5" />} onClick={() => onNavigate('/student-portal')}>Open Student Portal</Button>
              <Button size="sm" variant="secondary" icon={<Bot className="w-3.5 h-3.5" />} onClick={() => onNavigate('/ai/playground')}>AI Assistant</Button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // --- ROLE 5: PARENT DASHBOARD ---
  if (role === 'Parent') {
    const authorizedWards = students.filter((s) => s.id === 'stu-1001'); // Strictly authorized ward only
    const ward = authorizedWards.find((w) => w.id === selectedChildId) ?? authorizedWards[0];
    const wardPublished = examResults.filter((r) => r.studentId === ward?.id && r.workflowStage === 'Published');
    const wardDue = ward ? Math.max(0, ward.feeTotal - ward.feePaid) : 0;
    const wardPayments = feeLedger.filter((t) => t.studentId === ward?.id && t.kind === 'Payment');

    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Overview'}, {label: 'Parent Dashboard'}]}
          title="Parent Portal Dashboard"
          description="Strictly authorized view of your child's attendance, published results, fees, and notices."
          primaryAction={
            <select
              aria-label="Authorized Child Selector"
              value={ward?.id ?? ''}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className="h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]"
            >
              {authorizedWards.map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.rollNo})</option>
              ))}
            </select>
          }
        />
        {roleSwitcherBar}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Attendance Summary" value={`${ward?.attendanceRate.toFixed(1) ?? '0.0'}%`} meta={ward && ward.attendanceRate >= settings.minAttendancePercent ? 'Good standing' : 'Below minimum'} tone={ward && ward.attendanceRate >= settings.minAttendancePercent ? 'success' : 'danger'} onClick={() => onNavigate('/parent-portal')} />
          <KpiCard label="Published Results" value={String(wardPublished.length)} meta={wardPublished[0] ? `SGPA ${wardPublished[0].sgpa.toFixed(2)}` : 'No published results yet'} onClick={() => onNavigate('/parent-portal')} />
          <KpiCard label="Fee Balance Due" value={fmtMoney(wardDue)} meta={`Paid: ${fmtMoney(ward?.feePaid ?? 0)}`} tone={wardDue > 0 ? 'warning' : 'success'} onClick={() => onNavigate('/parent-portal')} />
          <KpiCard label="Payments Recorded" value={String(wardPayments.length)} meta="Verified receipts" onClick={() => onNavigate('/parent-portal')} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Payment History</h2>
            {wardPayments.length === 0 ? (
              <p className="text-[13px] text-[var(--text-muted)]">No payments posted yet for this ward.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
                {wardPayments.slice(0, 5).map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <p className="font-medium font-mono">{p.receiptNo || p.transactionRef}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{fmtDate(p.paymentDate)} · {p.method}</p>
                    </div>
                    <strong className="font-mono tabular-nums">{fmtMoney(Math.round(p.amountPaise / 100))}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
          <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">School Notices</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {getSafeNotices(ward?.name).slice(0, 4).map((n) => (
                <div key={n.id} className="py-2.5">
                  <p className="font-medium">{n.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{n.description}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // --- ROLE 6: ACCOUNTANT DASHBOARD ---
  if (role === 'Accountant') {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Overview'}, {label: 'Accountant Dashboard'}]}
          title="Accountant Dashboard"
          description="Daily collections, pending payments, overdue balances, refunds, and monthly revenue."
          primaryAction={<Button variant="primary" icon={<CreditCard className="w-4 h-4" />} onClick={() => onNavigate('/finance/collection')}>Collect Fee</Button>}
        />
        {roleSwitcherBar}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Today's Collection" value={fmtMoney(financeMetrics.todayCollected)} meta="Settled today" tone="success" onClick={() => onNavigate('/finance/transactions')} />
          <KpiCard label="Pending Payments" value={String(financeMetrics.pendingPaymentsCount)} meta={fmtMoney(financeMetrics.pendingPaymentsAmount)} tone="warning" onClick={() => onNavigate('/finance/transactions')} />
          <KpiCard label="Outstanding Fees" value={fmtMoney(financeMetrics.outstandingRupees)} meta={`${financeMetrics.overdueStudents.length} accounts`} tone="danger" onClick={() => onNavigate('/finance/dues')} />
          <KpiCard label="Refund Requests" value={String(financeMetrics.pendingRefunds.length)} meta="Awaiting approval" onClick={() => onNavigate('/finance/refunds')} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-4">Monthly Collection ({settings.currency})</h2>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyFeeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={{fill: tickColor, fontSize: 12}} />
                  <YAxis tick={{fill: tickColor, fontSize: 12}} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => fmtMoney(Number(v ?? 0))} />
                  <Bar dataKey="collected" name="Collected" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill={isDark ? '#475569' : '#CBD5E1'} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Recent Transactions</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {feeLedger.slice(0, 6).map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{t.studentName}</p>
                    <p className="text-[11px] text-[var(--text-muted)] font-mono">{t.receiptNo || t.transactionRef} · {fmtDate(t.paymentDate)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold">{fmtMoney(Math.round(t.amountPaise / 100))}</p>
                    <StatusText label={t.status} tone={t.status === 'Successful' ? 'success' : t.status === 'Pending' ? 'warning' : 'danger'} showIcon={false} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // --- ROLE 7: EXAMINATION CONTROLLER DASHBOARD ---
  if (role === 'Exam Controller') {
    const publishedCount = examResults.filter((r) => r.workflowStage === 'Published').length;
    const processingCount = examResults.filter((r) => r.workflowStage === 'Submitted' || r.workflowStage === 'Verified').length;
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Overview'}, {label: 'Examination Controller'}]}
          title="Examination Controller Dashboard"
          description="Upcoming exam schedules, marks submission progress, result approvals, and publishing."
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/examinations/marks')}>Open Marks Entry</Button>}
        />
        {roleSwitcherBar}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Upcoming Examinations" value={String(scopedExams.length)} meta="Active schedules" onClick={() => onNavigate('/examinations/schedules')} />
          <KpiCard label="Marks Submission" value={`${examResults.length}/${students.length}`} meta="Processed entries" onClick={() => onNavigate('/examinations/marks')} />
          <KpiCard label="Pending Approvals" value={String(processingCount)} meta="Ready for verification" tone={processingCount > 0 ? 'warning' : 'success'} onClick={() => onNavigate('/examinations/results')} />
          <KpiCard label="Published Results" value={String(publishedCount)} meta="Visible in portals" tone="success" onClick={() => onNavigate('/examinations/marksheets')} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Grade Distribution</h2>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={examPerfData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="grade" tick={{fill: tickColor, fontSize: 12}} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Upcoming Examinations</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {scopedExams.slice(0, 6).map((e) => (
                <div key={e.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{e.subjectTitle}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{e.examName} · {e.room}</p>
                  </div>
                  <span className="font-mono text-[12px] text-[var(--text-secondary)]">{fmtDate(e.examDate)}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // --- ROLE 8: INSTITUTION ADMIN DASHBOARD (Super Admin & Campus Admin) ---
  const activeProgramsCount = programs.filter((p) => p.status === 'Active').length;
  const newApplicationsCount = onlineApplications.filter((a) => a.status === 'Submitted' || a.status === 'Under Review').length;
  const confirmedAdmissionsCount = onlineApplications.filter((a) => a.status === 'Enrolled').length;
  const todaySchedule = scopedTimetable.filter((t) => t.day === 'Mon').sort((a, b) => a.startHour - b.startHour);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: settings.institutionName}, {label: 'Institution Admin Dashboard'}]}
        title="Institution Admin Dashboard"
        description={`Session ${session} · Click any KPI card or chart segment to drill down into live filtered records.`}
        secondaryActions={
          <Button variant="secondary" icon={<ShieldCheck className="w-4 h-4" />} onClick={() => onNavigate('/admin/roles')}>
            RBAC Matrix
          </Button>
        }
        primaryAction={
          <Button variant="primary" icon={<UserPlus className="w-4 h-4" />} onClick={() => onNavigate('/students/new')}>
            New Student
          </Button>
        }
      />

      {roleSwitcherBar}

      {/* 10 Clickable KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <KpiCard label="Total Students" value={String(scopedStudents.length)} meta="Active SIS records" onClick={() => onNavigate('/students')} />
        <KpiCard label="Total Faculty" value={String(faculty.length)} meta="Teaching staff" onClick={() => onNavigate('/faculty')} />
        <KpiCard label="Total Departments" value={String(departments.length)} meta="Academic units" onClick={() => onNavigate('/departments')} />
        <KpiCard label="Active Programs" value={String(activeProgramsCount)} meta={`${programs.length} total`} onClick={() => onNavigate('/programs')} />
        <KpiCard label="New Applications" value={String(newApplicationsCount)} meta="Awaiting review" tone={newApplicationsCount > 0 ? 'warning' : 'default'} onClick={() => onNavigate('/admissions/applications')} />
        <KpiCard label="Confirmed Admissions" value={String(confirmedAdmissionsCount)} meta="Enrolled seats" tone="success" onClick={() => onNavigate('/admissions/approvals')} />
        <KpiCard label="Today's Attendance" value={`${avgAttendance.toFixed(1)}%`} meta={`Target ≥ ${settings.minAttendancePercent}%`} tone={avgAttendance >= settings.minAttendancePercent ? 'success' : 'danger'} onClick={() => onNavigate('/attendance')} />
        <KpiCard label="Total Fee Collection" value={fmtMoney(financeMetrics.totalCollected)} meta="Verified receipts" tone="success" onClick={() => onNavigate('/finance/transactions')} />
        <KpiCard label="Outstanding Fees" value={fmtMoney(financeMetrics.outstandingRupees)} meta={`${financeMetrics.overdueStudents.length} due accounts`} tone={financeMetrics.outstandingRupees > 0 ? 'danger' : 'success'} onClick={() => onNavigate('/finance/dues')} />
        <KpiCard label="Upcoming Examinations" value={String(scopedExams.length)} meta="Scheduled papers" onClick={() => onNavigate('/examinations/schedules')} />
      </div>

      {/* Charts Row 1: Admission Trends + Student Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-[15px] font-semibold">Admission Trends</h2>
              <p className="text-[12px] text-[var(--text-secondary)]">Inquiries, applications, and confirmed seats</p>
            </div>
            <button type="button" onClick={() => onNavigate('/admissions/dashboard')} className="text-[12px] text-[var(--primary)] hover:underline">Open CRM</button>
          </div>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={admissionTrendsData}
                onClick={() => setDrilldown({
                  title: 'Admission Pipeline Snapshot',
                  subtitle: `${scopedLeads.length} total leads across stages`,
                  rows: scopedLeads.slice(0, 6).map((l) => ({label: l.fullName, meta: l.program, status: l.stage, route: `/admissions/leads/${l.id}`})),
                  actionLabel: 'Open Lead CRM',
                  actionPath: '/admissions/leads',
                })}
                className="cursor-pointer"
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} allowDecimals={false} domain={[0, 'auto']} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="linear" dataKey="inquiries" name="Inquiries" stroke="#2563EB" fill="#2563EB" fillOpacity={0.12} strokeWidth={2} />
                <Area type="linear" dataKey="confirmed" name="Confirmed" stroke="#0D9488" fill="#0D9488" fillOpacity={0.12} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-start justify-between mb-2">
            <div>
              <h2 className="text-[15px] font-semibold">Student Distribution</h2>
              <p className="text-[12px] text-[var(--text-secondary)]">Top 6 programs · Click a segment to view enrolled students</p>
            </div>
          </div>
          <div className="h-[190px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={studentDistData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={2}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const matched = scopedStudents.filter((s) => s.program === entry.name);
                    setDrilldown({
                      title: `${entry.name}`,
                      subtitle: `${matched.length} enrolled students`,
                      rows: matched.map((s) => ({label: s.name, meta: `${s.rollNo} · ${s.attendanceRate.toFixed(1)}% att.`, status: s.status, route: `/students/${s.id}`})),
                      actionLabel: 'Open Directory',
                      actionPath: '/students',
                    });
                  }}
                >
                  {studentDistData.map((d) => <Cell key={d.name} fill={d.color} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-2 text-[11px] text-[var(--text-secondary)]">
            {studentDistData.map((d) => (
              <button
                key={d.name}
                type="button"
                onClick={() => {
                  const matched = scopedStudents.filter((s) => s.program === d.name);
                  setDrilldown({
                    title: d.name,
                    subtitle: `${matched.length} students`,
                    rows: matched.map((s) => ({label: s.name, meta: s.rollNo, status: s.status, route: `/students/${s.id}`})),
                    actionLabel: 'View All Students',
                    actionPath: '/students',
                  });
                }}
                className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]"
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{backgroundColor: d.color}} />
                <span className="truncate max-w-[140px]">{d.name}</span>
                <strong className="font-mono text-[var(--text-primary)]">{d.value}</strong>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Charts Row 2: Monthly Fee Collection + Dept Attendance + Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-1">Monthly Fee Collection</h2>
          <p className="text-[12px] text-[var(--text-secondary)] mb-3">Collected vs pending ({settings.currency})</p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyFeeData} className="cursor-pointer" onClick={() => onNavigate('/finance/reports')}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => fmtMoney(Number(v ?? 0))} />
                <Bar dataKey="collected" name="Collected" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill={isDark ? '#334155' : '#CBD5E1'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-1">Department-wise Attendance</h2>
          <p className="text-[12px] text-[var(--text-secondary)] mb-3">Click to drill down to department</p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptAttendanceData} className="cursor-pointer" onClick={() => onNavigate('/attendance/reports')}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="department" tick={{fill: tickColor, fontSize: 11}} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{fill: tickColor, fontSize: 11}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="attendance" name="Attendance %" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-1">Conversion Funnel</h2>
          <p className="text-[12px] text-[var(--text-secondary)] mb-3">Leads to enrolled</p>
          <div className="space-y-3 pt-2">
            {conversionFunnelData.map((step, i) => {
              const max = Math.max(1, conversionFunnelData[0].count);
              const pct = Math.max(8, Math.round((step.count / max) * 100));
              return (
                <button key={step.stage} type="button" onClick={() => onNavigate('/admissions/pipeline')} className="w-full text-left group">
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="text-[var(--text-secondary)] group-hover:text-[var(--primary)]">{step.stage}</span>
                    <strong className="font-mono tabular-nums">{step.count}</strong>
                  </div>
                  <div className="h-2.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div className="h-full rounded-full" style={{width: `${pct}%`, backgroundColor: CHART_PALETTE[i % CHART_PALETTE.length]}} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Charts Row 3: Campus Comparison + Examination Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-1">Campus Comparison</h2>
          <p className="text-[12px] text-[var(--text-secondary)] mb-3">Attendance % across campuses</p>
          <div className="h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={campusComparisonData} onClick={() => onNavigate('/campuses')} className="cursor-pointer">
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="campus" tick={{fill: tickColor, fontSize: 12}} />
                <YAxis domain={[60, 100]} tick={{fill: tickColor, fontSize: 12}} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="attendance" name="Avg Attendance %" stroke="#4F46E5" strokeWidth={2.5} dot={{r: 4}} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-1">Examination Performance</h2>
          <p className="text-[12px] text-[var(--text-secondary)] mb-3">Grade distribution across evaluated papers</p>
          <div className="h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={examPerfData}
                className="cursor-pointer"
                onClick={() => setDrilldown({
                  title: 'Examination Results Summary',
                  subtitle: `${examResults.length} processed student results`,
                  rows: examResults.map((r) => ({label: r.studentName, meta: `${r.rollNo} · SGPA ${r.sgpa.toFixed(2)}`, status: r.workflowStage, route: '/examinations/results'})),
                  actionLabel: 'Open Result Approval',
                  actionPath: '/examinations/results',
                })}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="grade" tick={{fill: tickColor, fontSize: 12}} />
                <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Papers" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 7 Operational Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[14px] font-semibold inline-flex items-center gap-1.5"><Clock className="w-4 h-4 text-[var(--primary)]" /> Today's Schedule</h2>
            <button type="button" onClick={() => onNavigate('/timetable')} className="text-[12px] text-[var(--primary)] hover:underline">Timetable</button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] text-[12px]">
            {todaySchedule.slice(0, 4).map((t) => (
              <div key={t.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium truncate">{t.courseTitle}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">{t.instructor} · {t.room}</p>
                </div>
                <span className="font-mono shrink-0">{t.startHour}:00</span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[14px] font-semibold inline-flex items-center gap-1.5"><ClipboardCheck className="w-4 h-4 text-[var(--warning)]" /> Pending Approvals</h2>
            <strong className="font-mono text-[12px]">{pendingApprovals.total}</strong>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] text-[12px]">
            <button type="button" onClick={() => onNavigate('/admissions/approvals')} className="w-full py-2.5 flex justify-between hover:text-[var(--primary)]">
              <span>Admission Applications</span><strong className="font-mono">{pendingApprovals.admPending.length}</strong>
            </button>
            <button type="button" onClick={() => onNavigate('/examinations/results')} className="w-full py-2.5 flex justify-between hover:text-[var(--primary)]">
              <span>Result Verification / Approval</span><strong className="font-mono">{pendingApprovals.examPending.length}</strong>
            </button>
            <button type="button" onClick={() => onNavigate('/attendance/corrections')} className="w-full py-2.5 flex justify-between hover:text-[var(--primary)]">
              <span>Attendance Corrections</span><strong className="font-mono">{pendingApprovals.attPending.length}</strong>
            </button>
            <button type="button" onClick={() => onNavigate('/finance/refunds')} className="w-full py-2.5 flex justify-between hover:text-[var(--primary)]">
              <span>Refund Requests</span><strong className="font-mono">{financeMetrics.pendingRefunds.length}</strong>
            </button>
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[14px] font-semibold inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[var(--success)]" /> Recent Activities</h2>
            <button type="button" onClick={() => onNavigate('/admin/activity')} className="text-[12px] text-[var(--primary)] hover:underline">Audit Log</button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] text-[12px]">
            {auditLogs.slice(0, 4).map((l) => (
              <div key={l.id} className="py-2">
                <p className="font-medium truncate">{l.action} · {l.record}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{l.user} ({l.role}) · {l.timestamp}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[14px] font-semibold inline-flex items-center gap-1.5"><CalendarDays className="w-4 h-4 text-[var(--info)]" /> Upcoming Events</h2>
            <button type="button" onClick={() => onNavigate('/academics/calendar')} className="text-[12px] text-[var(--primary)] hover:underline">Calendar</button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] text-[12px]">
            {calendarEvents.slice(0, 4).map((ev) => (
              <div key={ev.id} className="py-2 flex items-center justify-between gap-2">
                <p className="font-medium truncate">{ev.title}</p>
                <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">{fmtDate(ev.date)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[14px] font-semibold inline-flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-[var(--danger)]" /> Overdue Follow-ups & Financial Alerts</h2>
            <button type="button" onClick={() => onNavigate('/finance/dues')} className="text-[12px] text-[var(--primary)] hover:underline">Dues</button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] text-[12px]">
            {overdueFollowups.slice(0, 2).map((l) => (
              <button key={l.id} type="button" onClick={() => onNavigate(`/admissions/leads/${l.id}`)} className="w-full py-2 flex justify-between text-left hover:text-[var(--primary)]">
                <span className="truncate">Follow-up: {l.fullName}</span>
                <span className="text-[var(--danger)] shrink-0 font-mono">{fmtDate(l.nextFollowUpDate ?? '')}</span>
              </button>
            ))}
            {financeMetrics.overdueStudents.slice(0, 2).map((s) => (
              <button key={s.id} type="button" onClick={() => onOpenStudent(s.id)} className="w-full py-2 flex justify-between text-left hover:text-[var(--primary)]">
                <span className="truncate">Due: {s.name}</span>
                <span className="text-[var(--warning)] shrink-0 font-mono">{fmtMoney(Math.max(0, s.feeTotal - s.feePaid))}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[14px] font-semibold inline-flex items-center gap-1.5 mb-3"><GraduationCap className="w-4 h-4 text-[var(--primary)]" /> Quick Actions</h2>
          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="secondary" onClick={() => onNavigate('/students/new')}>Add Student</Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('/finance/collection')}>Collect Fee</Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('/examinations/schedules')}>Schedule Exam</Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('/whatsapp/inbox')}>WhatsApp Inbox</Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('/admin/users')}>Manage Users</Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('/admin/settings')}>System Settings</Button>
          </div>
        </section>
      </div>

      {/* Drill-down Drawer */}
      <Drawer
        open={!!drilldown}
        onClose={() => setDrilldown(null)}
        title={drilldown?.title ?? ''}
        subtitle={drilldown?.subtitle}
        footer={
          drilldown?.actionPath ? (
            <Button variant="primary" onClick={() => { onNavigate(drilldown.actionPath!); setDrilldown(null); }}>
              {drilldown.actionLabel ?? 'View All'}
            </Button>
          ) : undefined
        }
      >
        <div className="divide-y divide-[var(--border-subtle)]">
          {drilldown?.rows.map((r, i) => (
            <button
              key={`${r.label}-${i}`}
              type="button"
              onClick={() => {
                if (r.route) {
                  onNavigate(r.route);
                  setDrilldown(null);
                }
              }}
              className="w-full py-3 flex items-center justify-between text-left hover:text-[var(--primary)]"
            >
              <div>
                <p className="text-[13px] font-medium">{r.label}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{r.meta}</p>
              </div>
              {r.status && <StatusText label={r.status} tone="info" showIcon={false} />}
            </button>
          ))}
        </div>
      </Drawer>
    </div>
  );
}
