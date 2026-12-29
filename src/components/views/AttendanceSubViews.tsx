import {useMemo} from 'react';
import {Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {CheckCircle2, Download, XCircle} from 'lucide-react';
import type {AttendanceCorrection} from '../../data/phase1Data';
import type {StudentRecord, ThemeMode} from '../../types';
import {buildCsvContent, formatPercent} from '../../utils/campusLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {Button, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface AttendanceSubViewsProps {
  path: string;
  theme: ThemeMode;
  students: StudentRecord[];
  corrections: AttendanceCorrection[];
  onCorrectionsChange: (next: AttendanceCorrection[]) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function AttendanceSubViews({
  path,
  theme,
  students,
  corrections,
  onCorrectionsChange,
  onNavigate,
  onNotify,
}: AttendanceSubViewsProps) {
  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  const deptAttendance = useMemo(() => {
    const map = new Map<string, {sum: number; count: number}>();
    students.forEach((s) => {
      const cur = map.get(s.department) ?? {sum: 0, count: 0};
      map.set(s.department, {sum: cur.sum + s.attendanceRate, count: cur.count + 1});
    });
    return Array.from(map.entries()).map(([department, v]) => ({
      department,
      rate: Math.round(v.sum / Math.max(1, v.count)),
    }));
  }, [students]);

  const shortageStudents = useMemo(
    () => students.filter((s) => s.attendanceRate < 82).sort((a, b) => a.attendanceRate - b.attendanceRate),
    [students],
  );

  const exportAttendanceReport = () => {
    const csv = buildCsvContent(
      ['Roll No', 'Student', 'Department', 'Program', 'Attendance %', 'Status'],
      students.map((s) => [s.rollNo, s.name, s.department, s.program, s.attendanceRate, s.attendanceRate < 75 ? 'Shortage' : 'Compliant']),
    );
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'attendance-report.csv';
    link.click();
    URL.revokeObjectURL(url);
    onNotify('Exported attendance-report.csv.');
  };

  if (path === '/attendance/corrections') {
    const columns: DataTableColumn<AttendanceCorrection>[] = [
      {key: 'studentName', label: 'Student', minWidth: 170, render: (r) => (<div><p className="font-medium">{r.studentName}</p><p className="text-[11px] font-mono text-[var(--text-secondary)]">{r.rollNo}</p></div>)},
      {key: 'date', label: 'Date', minWidth: 110, render: (r) => <span className="font-mono text-[12px]">{r.date}</span>},
      {key: 'change', label: 'Change', minWidth: 100, render: (r) => <span className="font-mono text-[12px]">{r.fromCode} → {r.toCode}</span>},
      {key: 'reason', label: 'Reason', minWidth: 230, render: (r) => r.reason},
      {key: 'status', label: 'Status', minWidth: 110, render: (r) => <StatusText label={r.status} tone={r.status === 'Approved' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warning'} />},
      {
        key: 'actions',
        label: 'Review',
        minWidth: 180,
        render: (r) => (
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />}
              onClick={() => {
                onCorrectionsChange(corrections.map((c) => (c.id === r.id ? {...c, status: 'Approved'} : c)));
                onNotify(`Approved attendance correction for ${r.studentName}.`);
              }}
            >
              Approve
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<XCircle className="w-3.5 h-3.5 text-[var(--danger)]" />}
              onClick={() => {
                onCorrectionsChange(corrections.map((c) => (c.id === r.id ? {...c, status: 'Rejected'} : c)));
                onNotify(`Rejected correction for ${r.studentName}.`, 'info');
              }}
            >
              Reject
            </Button>
          </div>
        ),
      },
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Attendance', onClick: () => onNavigate('/attendance')}, {label: 'Attendance Corrections'}]}
          title="Attendance Corrections"
          description="Review faculty and medical leave requests to update recorded daily attendance."
        />
        <DataTable
          tableId="att-corrections"
          data={corrections}
          columns={columns}
          searchPlaceholder="Search student or reason..."
          searchAccessor={(r) => `${r.studentName} ${r.rollNo} ${r.reason}`}
          exportFileName="attendance-corrections.csv"
        />
      </div>
    );
  }

  if (path === '/attendance/shortage') {
    const columns: DataTableColumn<StudentRecord>[] = [
      {key: 'name', label: 'Student', minWidth: 180, render: (r) => <button type="button" onClick={() => onNavigate(`/students/${r.id}`)} className="font-medium text-[var(--primary)] hover:underline text-left">{r.name}</button>},
      {key: 'rollNo', label: 'Roll No', minWidth: 110, render: (r) => <span className="font-mono text-[12px]">{r.rollNo}</span>},
      {key: 'department', label: 'Department', minWidth: 140, render: (r) => r.department},
      {key: 'attendanceRate', label: 'Attendance', align: 'right', minWidth: 110, sortable: true, sortAccessor: (r) => r.attendanceRate, render: (r) => <StatusText label={formatPercent(r.attendanceRate)} tone={r.attendanceRate < 75 ? 'danger' : 'warning'} showIcon={false} />},
      {
        key: 'notice',
        label: 'Action',
        minWidth: 140,
        render: (r) => (
          <Button size="sm" variant="secondary" onClick={() => onNotify(`Shortage notice queued for ${r.name}.`)}>
            Send notice
          </Button>
        ),
      },
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Attendance', onClick: () => onNavigate('/attendance')}, {label: 'Short Attendance'}]}
          title="Short Attendance"
          description="Students below the 82% attendance watchlist and 75% exam eligibility cutoff."
        />
        <DataTable
          tableId="att-shortage"
          data={shortageStudents}
          columns={columns}
          searchPlaceholder="Search watchlist students..."
          searchAccessor={(r) => `${r.name} ${r.rollNo} ${r.department}`}
          exportFileName="short-attendance.csv"
        />
      </div>
    );
  }

  if (path === '/attendance/reports') {
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Attendance', onClick: () => onNavigate('/attendance')}, {label: 'Attendance Reports'}]}
          title="Attendance Reports"
          description="Export compliance sheets and inspect departmental attendance averages."
          primaryAction={<Button variant="primary" icon={<Download className="w-4 h-4" />} onClick={exportAttendanceReport}>Export CSV</Button>}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mb-4">Department Compliance (%)</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptAttendance} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                <CartesianGrid stroke={gridColor} vertical={false} />
                <XAxis dataKey="department" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis domain={[60, 100]} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                <Bar dataKey="rate" name="Avg %" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  // /attendance overview
  const avgRate = students.length ? students.reduce((s, a) => s + a.attendanceRate, 0) / students.length : 0;
  const pendingCorr = corrections.filter((c) => c.status === 'Pending').length;
  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Attendance'}, {label: 'Attendance Overview'}]}
        title="Attendance Overview"
        description="Track daily compliance rates, pending correction requests, and low-attendance alerts."
        secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/attendance/corrections')}>Corrections ({pendingCorr})</Button>}
        primaryAction={<Button variant="primary" onClick={() => onNavigate('/attendance/mark')}>Mark attendance</Button>}
      />
      <StatStrip
        items={[
          {label: 'Average attendance', value: formatPercent(avgRate), deltaTone: 'positive'},
          {label: 'Students tracked', value: String(students.length)},
          {label: 'Below 82% watchlist', value: String(shortageStudents.length), deltaTone: shortageStudents.length > 0 ? 'negative' : 'neutral'},
          {label: 'Pending corrections', value: String(pendingCorr)},
        ]}
      />
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mb-4">Attendance by Department</h2>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deptAttendance} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
              <CartesianGrid stroke={gridColor} vertical={false} />
              <XAxis dataKey="department" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
              <YAxis domain={[60, 100]} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
              <Bar dataKey="rate" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
