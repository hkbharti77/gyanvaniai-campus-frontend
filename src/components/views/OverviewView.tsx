import {useMemo} from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {ArrowRight, Plus, UserPlus} from 'lucide-react';
import {ENROLLMENT_TREND, REVENUE_TREND} from '../../data/seedData';
import type {
  CampusId,
  CrmLead,
  RouteId,
  StudentRecord,
  ThemeMode,
  TimetableSession,
  TransactionRecord,
} from '../../types';
import {formatCurrency, formatPercent} from '../../utils/campusLogic';
import {Button, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

export function OverviewView({
  campusId,
  session,
  theme,
  students,
  leads,
  transactions,
  timetable,
  onNavigate,
  onOpenStudent,
}: {
  campusId: CampusId;
  session: string;
  theme: ThemeMode;
  students: StudentRecord[];
  leads: CrmLead[];
  transactions: TransactionRecord[];
  timetable: TimetableSession[];
  onNavigate: (r: RouteId) => void;
  onOpenStudent: (id: string) => void;
}) {
  const filteredStudents = useMemo(
    () => (campusId === 'all' ? students : students.filter((s) => s.campusId === campusId)),
    [students, campusId],
  );
  const filteredLeads = useMemo(
    () => (campusId === 'all' ? leads : leads.filter((l) => l.campusId === campusId)),
    [leads, campusId],
  );
  const filteredTxns = useMemo(
    () => (campusId === 'all' ? transactions : transactions.filter((t) => t.campusId === campusId)),
    [transactions, campusId],
  );
  const todaySchedule = useMemo(() => {
    const daySessions = timetable.filter((t) => t.day === 'Mon');
    return (campusId === 'all' ? daySessions : daySessions.filter((t) => t.campusId === campusId)).sort(
      (a, b) => a.startHour - b.startHour,
    );
  }, [timetable, campusId]);

  const metrics = useMemo(() => {
    const activeCount = filteredStudents.filter((s) => s.status === 'Active' || s.status === 'Probation').length;
    const avgAttendance =
      filteredStudents.length === 0
        ? 0
        : filteredStudents.reduce((acc, s) => acc + s.attendanceRate, 0) / filteredStudents.length;
    const pendingBalance = filteredStudents.reduce((acc, s) => acc + Math.max(0, s.feeTotal - s.feePaid), 0);
    const settledSum = filteredTxns
      .filter((t) => t.status === 'Settled')
      .reduce((acc, t) => acc + t.amount, 0);
    const openLeads = filteredLeads.filter((l) => l.stage !== 'Enrolled' && l.stage !== 'Lost').length;
    return {activeCount, avgAttendance, pendingBalance, settledSum, openLeads};
  }, [filteredStudents, filteredLeads, filteredTxns]);

  const actionItems = useMemo(() => {
    const overdue = filteredStudents.filter((s) => s.feeStatus === 'Overdue');
    const lowAttendance = filteredStudents.filter((s) => s.attendanceRate < 80);
    const readyToEnroll = filteredLeads.filter((l) => l.stage === 'Applied');
    return {overdue, lowAttendance, readyToEnroll};
  }, [filteredStudents, filteredLeads]);

  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const primaryStroke = theme === 'dark' ? '#60A5FA' : '#2563EB';
  const secondaryStroke = theme === 'dark' ? '#818CF8' : '#4F46E5';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#1E293B' : '#FFFFFF',
    border: `1px solid ${gridColor}`,
    borderRadius: '6px',
    fontSize: '12px',
    color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Campus'}, {label: 'Overview'}]}
        title="Campus Overview"
        description={`Academic session ${session} · Enrollment health, attendance performance, fee collections, and priority follow-ups.`}
        secondaryActions={
          <Button variant="secondary" onClick={() => onNavigate('analytics')}>
            View analytics
          </Button>
        }
        primaryAction={
          <Button variant="primary" icon={<UserPlus className="w-4 h-4" />} onClick={() => onNavigate('admissions')}>
            New admission
          </Button>
        }
      />

      <StatStrip
        items={[
          {
            label: 'Active students',
            value: String(metrics.activeCount),
            delta: `${filteredStudents.length} total records`,
            deltaTone: 'neutral',
            meta: 'Across selected campus scope',
          },
          {
            label: 'Average attendance',
            value: formatPercent(metrics.avgAttendance),
            delta: metrics.avgAttendance >= 90 ? 'On target' : 'Watchlist',
            deltaTone: metrics.avgAttendance >= 90 ? 'positive' : 'negative',
            meta: 'Target threshold: 90.0%',
          },
          {
            label: 'Collected this term',
            value: formatCurrency(metrics.settledSum),
            delta: `${formatCurrency(metrics.pendingBalance)} due`,
            deltaTone: metrics.pendingBalance > 0 ? 'negative' : 'positive',
            meta: 'Settled tuition and campus fees',
          },
          {
            label: 'Open CRM inquiries',
            value: String(metrics.openLeads),
            delta: `${actionItems.readyToEnroll.length} applied`,
            deltaTone: 'neutral',
            meta: 'Pending counselor follow-up',
          },
        ]}
      />

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Enrollment trajectory</h2>
              <p className="text-[12px] text-[var(--text-secondary)]">Actual vs target student enrollment (Jul–Dec 2026)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="text-[12px] font-medium text-[var(--primary)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              Directory <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ENROLLMENT_TREND} margin={{top: 6, right: 12, left: -12, bottom: 0}}>
                <defs>
                  <linearGradient id="enrollFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={primaryStroke} stopOpacity={0.18} />
                    <stop offset="95%" stopColor={primaryStroke} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis domain={[1000, 1400]} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="enrolled"
                  name="Enrolled"
                  stroke={primaryStroke}
                  strokeWidth={2}
                  fill="url(#enrollFill)"
                />
                <Area
                  type="monotone"
                  dataKey="target"
                  name="Target"
                  stroke={secondaryStroke}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Fee collections</h2>
              <p className="text-[12px] text-[var(--text-secondary)]">Collected vs pending balances (USD)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-[12px] font-medium text-[var(--primary)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              Ledger <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={REVENUE_TREND} margin={{top: 6, right: 8, left: -8, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{fill: tickColor, fontSize: 12}}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val: unknown) => formatCurrency(Number(val ?? 0))}
                />
                <Bar dataKey="collected" name="Collected" fill={primaryStroke} radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill={theme === 'dark' ? '#334155' : '#CBD5E1'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Operational Split: Action Required + Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Action required</h2>
              <p className="text-[12px] text-[var(--text-secondary)]">Accounts, attendance alerts, and ready applicants</p>
            </div>
            <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
              {actionItems.overdue.length + actionItems.lowAttendance.length + actionItems.readyToEnroll.length} items
            </span>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {actionItems.overdue.map((s) => (
              <div key={`ov-${s.id}`} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--bg-hover)] transition-colors">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenStudent(s.id)}
                    className="text-[13px] font-medium text-[var(--text-primary)] hover:text-[var(--primary)] truncate block"
                  >
                    {s.name} · {s.rollNo}
                  </button>
                  <p className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                    Overdue balance: {formatCurrency(s.feeTotal - s.feePaid)}
                  </p>
                </div>
                <StatusText label="Fee Overdue" tone="danger" />
              </div>
            ))}
            {actionItems.lowAttendance.map((s) => (
              <div key={`att-${s.id}`} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--bg-hover)] transition-colors">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenStudent(s.id)}
                    className="text-[13px] font-medium text-[var(--text-primary)] hover:text-[var(--primary)] truncate block"
                  >
                    {s.name} · {s.program}
                  </button>
                  <p className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                    Current attendance: {formatPercent(s.attendanceRate)} (below 80%)
                  </p>
                </div>
                <StatusText label="Attendance Alert" tone="warning" />
              </div>
            ))}
            {actionItems.readyToEnroll.map((l) => (
              <div key={`ld-${l.id}`} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--bg-hover)] transition-colors">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('crm')}
                    className="text-[13px] font-medium text-[var(--text-primary)] hover:text-[var(--primary)] truncate block"
                  >
                    {l.name} · {l.programInterest}
                  </button>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    Application submitted · Counselor: {l.counselor}
                  </p>
                </div>
                <StatusText label="Review Application" tone="info" />
              </div>
            ))}
            {actionItems.overdue.length === 0 &&
              actionItems.lowAttendance.length === 0 &&
              actionItems.readyToEnroll.length === 0 && (
                <div className="px-5 py-10 text-center text-[13px] text-[var(--text-secondary)]">
                  All campus queues are clear for the selected scope.
                </div>
              )}
          </div>
        </section>

        <section className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Monday schedule</h2>
              <p className="text-[12px] text-[var(--text-secondary)]">Upcoming sessions across rooms</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="text-[12px] font-medium text-[var(--primary)] hover:underline whitespace-nowrap"
            >
              Open timetable
            </button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {todaySchedule.length === 0 ? (
              <div className="px-5 py-10 text-center space-y-3">
                <p className="text-[13px] text-[var(--text-secondary)]">
                  No Monday sessions scheduled for this campus.
                </p>
                <Button size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => onNavigate('timetable')}>
                  Schedule session
                </Button>
              </div>
            ) : (
              todaySchedule.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                      {item.courseTitle}
                    </p>
                    <p className="text-[12px] text-[var(--text-secondary)] truncate">
                      {item.courseCode} · {item.instructor} · Room {item.room}
                    </p>
                  </div>
                  <span className="text-[12px] font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
                    {String(item.startHour).padStart(2, '0')}:00–{String(item.startHour + item.durationHours).padStart(2, '0')}:00
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
