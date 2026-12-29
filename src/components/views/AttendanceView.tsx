import {useMemo, useState} from 'react';
import {CheckCheck, Download, Save, Search} from 'lucide-react';
import {ATTENDANCE_DATES} from '../../data/seedData';
import type {AttendanceCode, AttendanceMap, CampusId, StudentRecord} from '../../types';
import {
  buildCsvContent,
  computeAttendanceSummary,
  cycleAttendanceCode,
  formatPercent,
} from '../../utils/campusLogic';
import {Avatar, Button, PageHeader, StatStrip} from '../ui/Primitives';

const CODE_STYLE: Record<AttendanceCode, string> = {
  P: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0] dark:bg-[#16A34A]/20 dark:text-[#4ADE80] dark:border-[#16A34A]/40',
  A: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA] dark:bg-[#DC2626]/20 dark:text-[#F87171] dark:border-[#DC2626]/40',
  L: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] dark:bg-[#D97706]/20 dark:text-[#FBBF24] dark:border-[#D97706]/40',
  E: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD] dark:bg-[#0284C7]/20 dark:text-[#38BDF8] dark:border-[#0284C7]/40',
};

const CODE_LABEL: Record<AttendanceCode, string> = {
  P: 'Present',
  A: 'Absent',
  L: 'Late',
  E: 'Excused',
};

export function AttendanceView({
  campusId,
  students,
  attendance,
  onSaveAttendance,
  onNotify,
}: {
  campusId: CampusId;
  students: StudentRecord[];
  attendance: AttendanceMap;
  onSaveAttendance: (next: AttendanceMap) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [draft, setDraft] = useState<AttendanceMap>(attendance);
  const [department, setDepartment] = useState('all');
  const [search, setSearch] = useState('');
  const [dirty, setDirty] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (campusId !== 'all' && s.campusId !== campusId) return false;
      if (department !== 'all' && s.department !== department) return false;
      if (q && !`${s.name} ${s.rollNo}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [students, campusId, department, search]);

  const summary = useMemo(
    () =>
      computeAttendanceSummary(
        filteredStudents.map((s) => s.id),
        ATTENDANCE_DATES,
        draft,
      ),
    [filteredStudents, draft],
  );

  const toggleCell = (date: string, studentId: string) => {
    const key = `${date}::${studentId}`;
    const current = draft[key] ?? 'P';
    setDraft((prev) => ({...prev, [key]: cycleAttendanceCode(current)}));
    setDirty(true);
  };

  const markDayAllPresent = (date: string) => {
    setDraft((prev) => {
      const next = {...prev};
      for (const s of filteredStudents) next[`${date}::${s.id}`] = 'P';
      return next;
    });
    setDirty(true);
  };

  const markAllPresent = () => {
    setDraft((prev) => {
      const next = {...prev};
      for (const date of ATTENDANCE_DATES) {
        for (const s of filteredStudents) next[`${date}::${s.id}`] = 'P';
      }
      return next;
    });
    setDirty(true);
  };

  const handleSave = () => {
    onSaveAttendance(draft);
    setDirty(false);
    onNotify('Attendance register saved.');
  };

  const handleExport = () => {
    const headers = ['Roll ID', 'Student', 'Department', ...ATTENDANCE_DATES];
    const rows = filteredStudents.map((s) => [
      s.rollNo,
      s.name,
      s.department,
      ...ATTENDANCE_DATES.map((d) => draft[`${d}::${s.id}`] ?? 'P'),
    ]);
    const csv = buildCsvContent(headers, rows);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gyanvani-attendance.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Academic'}, {label: 'Attendance'}]}
        title="Attendance Register"
        description="Click any cell to cycle status: P (Present), A (Absent), L (Late), E (Excused). Save to persist changes."
        secondaryActions={
          <>
            <Button variant="secondary" icon={<CheckCheck className="w-4 h-4" />} onClick={markAllPresent}>
              Mark all present
            </Button>
            <Button variant="secondary" icon={<Download className="w-4 h-4" />} onClick={handleExport}>
              Export
            </Button>
          </>
        }
        primaryAction={
          <Button
            variant={dirty ? 'primary' : 'secondary'}
            disabled={!dirty}
            icon={<Save className="w-4 h-4" />}
            onClick={handleSave}
          >
            {dirty ? 'Save changes' : 'Saved'}
          </Button>
        }
      />

      <StatStrip
        items={[
          {label: 'Present marks', value: String(summary.present), deltaTone: 'positive', meta: 'Selected register window'},
          {label: 'Absent marks', value: String(summary.absent), deltaTone: summary.absent > 0 ? 'negative' : 'neutral'},
          {label: 'Late / Excused', value: `${summary.late} / ${summary.excused}`, meta: 'Late weighted at 0.5x'},
          {label: 'Register rate', value: formatPercent(summary.attendanceRate), delta: dirty ? 'Unsaved edits' : 'Synced', deltaTone: dirty ? 'negative' : 'positive'},
        ]}
      />

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
        {/* Toolbar */}
        <div className="px-4 py-3 border-b border-[var(--border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or roll ID..."
                className="w-full h-9 pl-9 pr-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[13px] text-[var(--text-primary)]"
              />
            </div>
            <select
              aria-label="Filter by department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
            >
              <option value="all">All departments</option>
              {['Computer Science', 'Engineering', 'Business', 'Sciences', 'Design'].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3 text-[12px] text-[var(--text-secondary)]">
            {(['P', 'A', 'L', 'E'] as AttendanceCode[]).map((code) => (
              <span key={code} className="inline-flex items-center gap-1.5">
                <span className={`w-5 h-5 rounded border text-[11px] font-semibold inline-flex items-center justify-center ${CODE_STYLE[code]}`}>
                  {code}
                </span>
                <span>{CODE_LABEL[code]}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Matrix Grid */}
        <div className="overflow-x-auto gv-scroll">
          <table className="w-full border-collapse text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="sticky left-0 z-10 bg-[var(--bg-elevated)] px-3 sm:px-4 py-2.5 font-medium min-w-[164px] sm:min-w-[220px] border-r border-[var(--border-default)]">
                  Student
                </th>
                {ATTENDANCE_DATES.map((date) => {
                  const shortDate = date.slice(5);
                  return (
                    <th key={date} className="px-3 py-2.5 text-center font-medium min-w-[84px]">
                      <div className="flex flex-col items-center gap-1">
                        <span className="font-mono tabular-nums text-[var(--text-primary)]">{shortDate}</span>
                        <button
                          type="button"
                          onClick={() => markDayAllPresent(date)}
                          className="text-[10px] text-[var(--primary)] hover:underline font-normal"
                        >
                          All P
                        </button>
                      </div>
                    </th>
                  );
                })}
                <th className="px-4 py-2.5 text-right font-medium min-w-[80px]">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={ATTENDANCE_DATES.length + 2} className="px-4 py-12 text-center text-[var(--text-secondary)]">
                    No students match the selected department or search query.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((stu) => {
                  const rowSummary = computeAttendanceSummary([stu.id], ATTENDANCE_DATES, draft);
                  return (
                    <tr key={stu.id} className="hover:bg-[var(--bg-hover)]/60">
                      <td className="sticky left-0 z-10 bg-[var(--bg-surface)] px-4 py-2.5 border-r border-[var(--border-subtle)]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar name={stu.name} src={stu.avatarUrl} size="xs" />
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)] truncate">{stu.name}</p>
                            <p className="text-[11px] font-mono text-[var(--text-muted)]">{stu.rollNo}</p>
                          </div>
                        </div>
                      </td>
                      {ATTENDANCE_DATES.map((date) => {
                        const code = draft[`${date}::${stu.id}`] ?? 'P';
                        return (
                          <td key={date} className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => toggleCell(date, stu.id)}
                              aria-label={`${stu.name} on ${date}: ${CODE_LABEL[code]}. Click to change.`}
                              className={`w-9 h-9 rounded-md border text-[12px] font-semibold transition-colors ${CODE_STYLE[code]}`}
                            >
                              {code}
                            </button>
                          </td>
                        );
                      })}
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-primary)]">
                        {formatPercent(rowSummary.attendanceRate, 0)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
