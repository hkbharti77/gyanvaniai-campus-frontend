import {useMemo, useState} from 'react';
import {Edit3, Eye, LayoutGrid, List, Search, Trash2, UserPlus} from 'lucide-react';
import type {CampusId, StudentRecord} from '../../types';
import {formatCurrency, formatPercent} from '../../utils/campusLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {Avatar, Button, ConfirmDialog, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

export function StudentsView({
  campusId,
  students,
  onOpenStudent,
  onEditStudent,
  onNewAdmission,
  onDeleteStudents,
  onUpdateStatus,
  onNotify,
}: {
  campusId: CampusId;
  students: StudentRecord[];
  onOpenStudent: (id: string) => void;
  onEditStudent?: (id: string) => void;
  onNewAdmission: () => void;
  onDeleteStudents: (ids: string[]) => void;
  onUpdateStatus: (ids: string[], status: StudentRecord['status']) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [gridSearch, setGridSearch] = useState('');
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(null);

  const scoped = useMemo(
    () => (campusId === 'all' ? students : students.filter((s) => s.campusId === campusId)),
    [students, campusId],
  );

  const gridFiltered = useMemo(() => {
    const q = gridSearch.trim().toLowerCase();
    if (!q) return scoped;
    return scoped.filter((s) =>
      `${s.name} ${s.admissionNo ?? s.rollNo} ${s.rollNo} ${s.program} ${s.phone} ${s.email}`.toLowerCase().includes(q),
    );
  }, [scoped, gridSearch]);

  const stats = useMemo(() => {
    const active = scoped.filter((s) => s.status === 'Active').length;
    const avgAtt = scoped.length ? scoped.reduce((sum, s) => sum + s.attendanceRate, 0) / scoped.length : 0;
    const outstanding = scoped.reduce((sum, s) => sum + Math.max(0, s.feeTotal - s.feePaid), 0);
    return {active, avgAtt, outstanding};
  }, [scoped]);

  const statusTone = (status: StudentRecord['status']) => {
    if (status === 'Active') return 'success';
    if (status === 'Probation' || status === 'Inactive') return 'danger';
    if (status === 'On Leave') return 'warning';
    return 'info';
  };

  const columns: DataTableColumn<StudentRecord>[] = [
    {
      key: 'name',
      label: 'Student',
      minWidth: 195,
      defaultWidth: 215,
      sortable: true,
      hideable: false,
      sortAccessor: (s) => s.name,
      csvAccessor: (s) => s.name,
      render: (s) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={s.name} src={s.avatarUrl} size="sm" />
          <div className="min-w-0">
            <p className="font-medium text-[var(--text-primary)] truncate">{s.name}</p>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">{s.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'admissionNo',
      label: 'Adm / Roll #',
      minWidth: 120,
      sortable: true,
      sortAccessor: (s) => s.admissionNo ?? s.rollNo,
      csvAccessor: (s) => `${s.admissionNo ?? s.rollNo} / ${s.rollNo}`,
      render: (s) => (
        <div className="font-mono text-[11px] whitespace-nowrap">
          <p className="text-[var(--text-primary)]">{s.admissionNo ?? s.rollNo}</p>
          <p className="text-[var(--text-muted)]">{s.rollNo}</p>
        </div>
      ),
    },
    {
      key: 'program',
      label: 'Program / Sem',
      minWidth: 165,
      sortable: true,
      sortAccessor: (s) => s.program,
      csvAccessor: (s) => `${s.program} ${s.semester} Sec ${s.section}`,
      render: (s) => (
        <div className="min-w-0">
          <p className="text-[var(--text-primary)] truncate">{s.program}</p>
          <p className="text-[11px] text-[var(--text-muted)] whitespace-nowrap">{s.semester} · Sec {s.section}</p>
        </div>
      ),
    },
    {
      key: 'phone',
      label: 'Mobile',
      minWidth: 125,
      csvAccessor: (s) => s.phone,
      render: (s) => <span className="font-mono text-[12px] text-[var(--text-secondary)] whitespace-nowrap">{s.phone}</span>,
    },
    {
      key: 'attendanceRate',
      label: 'Attendance',
      align: 'right',
      minWidth: 92,
      sortable: true,
      sortAccessor: (s) => s.attendanceRate,
      csvAccessor: (s) => `${s.attendanceRate}%`,
      render: (s) => (
        <span className={`font-mono tabular-nums whitespace-nowrap ${s.attendanceRate < 80 ? 'text-[var(--danger)] font-medium' : 'text-[var(--text-primary)]'}`}>
          {formatPercent(s.attendanceRate)}
        </span>
      ),
    },
    {
      key: 'outstanding',
      label: 'Outstanding',
      align: 'right',
      minWidth: 100,
      sortable: true,
      sortAccessor: (s) => Math.max(0, s.feeTotal - s.feePaid),
      csvAccessor: (s) => formatCurrency(Math.max(0, s.feeTotal - s.feePaid)),
      render: (s) => {
        const due = Math.max(0, s.feeTotal - s.feePaid);
        return (
          <span className={`font-mono tabular-nums whitespace-nowrap ${due > 0 ? 'text-[var(--warning)] font-medium' : 'text-[var(--text-secondary)]'}`}>
            {formatCurrency(due)}
          </span>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      minWidth: 90,
      sortable: true,
      sortAccessor: (s) => s.status,
      csvAccessor: (s) => s.status,
      render: (s) => <StatusText label={s.status} tone={statusTone(s.status)} showIcon={false} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Students'}, {label: 'Student Directory'}]}
        title="Student Directory"
        description="Searchable SIS directory supporting table and grid views, outstanding fee monitoring, and full profile management."
        secondaryActions={
          <div className="inline-flex items-center border border-[var(--border-default)] rounded-md p-0.5 bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`px-2.5 py-1 rounded text-[12px] font-medium inline-flex items-center gap-1.5 ${viewMode === 'table' ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              <List className="w-3.5 h-3.5" /> Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`px-2.5 py-1 rounded text-[12px] font-medium inline-flex items-center gap-1.5 ${viewMode === 'grid' ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Grid
            </button>
          </div>
        }
        primaryAction={
          <Button variant="primary" icon={<UserPlus className="w-4 h-4" />} onClick={onNewAdmission}>
            Add Student
          </Button>
        }
      />

      <StatStrip
        items={[
          {label: 'Total students', value: String(scoped.length)},
          {label: 'Active enrollment', value: String(stats.active)},
          {label: 'Avg attendance', value: formatPercent(stats.avgAtt)},
          {label: 'Outstanding fees', value: formatCurrency(stats.outstanding)},
        ]}
      />

      {viewMode === 'table' ? (
        <DataTable
          tableId="students-directory"
          data={scoped}
          columns={columns}
          searchPlaceholder="Search name, admission #, roll #, program, or phone..."
          searchAccessor={(s) => `${s.name} ${s.admissionNo ?? ''} ${s.rollNo} ${s.email} ${s.phone} ${s.program} ${s.department}`}
          exportFileName="gyanvani-students.csv"
          onRowClick={(s) => onOpenStudent(s.id)}
          filters={[
            {
              key: 'department',
              label: 'Department',
              options: ['Computer Science', 'Engineering', 'Business', 'Sciences', 'Design'].map((d) => ({value: d, label: d})),
              predicate: (s, v) => s.department === v,
            },
            {
              key: 'status',
              label: 'Status',
              options: ['Active', 'Probation', 'On Leave', 'Graduated', 'Inactive'].map((d) => ({value: d, label: d})),
              predicate: (s, v) => s.status === v,
            },
          ]}
          bulkActions={[
            {
              label: 'Set Active',
              onAction: (rows, clear) => {
                onUpdateStatus(rows.map((r) => r.id), 'Active');
                onNotify(`Restored ${rows.length} student(s) to Active.`);
                clear();
              },
            },
            {
              label: 'Deactivate',
              onAction: (rows, clear) => {
                onUpdateStatus(rows.map((r) => r.id), 'Inactive');
                onNotify(`Deactivated ${rows.length} student(s).`, 'info');
                clear();
              },
            },
            {
              label: 'Remove',
              variant: 'danger',
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onAction: (rows) => setPendingDeleteIds(rows.map((r) => r.id)),
            },
          ]}
          rowActions={[
            {label: 'Open profile', icon: <Eye className="w-3.5 h-3.5" />, onClick: (s) => onOpenStudent(s.id)},
            ...(onEditStudent ? [{label: 'Edit student', icon: <Edit3 className="w-3.5 h-3.5" />, onClick: (s: StudentRecord) => onEditStudent(s.id)}] : []),
            {
              label: 'Deactivate',
              onClick: (s) => {
                onUpdateStatus([s.id], s.status === 'Inactive' ? 'Active' : 'Inactive');
                onNotify(`${s.name} marked ${s.status === 'Inactive' ? 'Active' : 'Inactive'}.`, 'info');
              },
            },
            {
              label: 'Remove record',
              danger: true,
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onClick: (s) => setPendingDeleteIds([s.id]),
            },
          ]}
        />
      ) : (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={gridSearch}
              onChange={(e) => setGridSearch(e.target.value)}
              placeholder="Search student cards..."
              className="w-full h-9 pl-9 pr-3 text-[13px] rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {gridFiltered.map((s) => {
              const due = Math.max(0, s.feeTotal - s.feePaid);
              return (
                <div
                  key={s.id}
                  onClick={() => onOpenStudent(s.id)}
                  className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 cursor-pointer hover:border-[var(--primary)]/50 transition-colors space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={s.name} src={s.avatarUrl} size="lg" />
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">{s.name}</p>
                        <p className="font-mono text-[11px] text-[var(--text-muted)] truncate">{s.admissionNo ?? s.rollNo} · {s.rollNo}</p>
                      </div>
                    </div>
                    <StatusText label={s.status} tone={statusTone(s.status)} showIcon={false} />
                  </div>
                  <div className="text-[12px] text-[var(--text-secondary)] space-y-0.5">
                    <p className="truncate">{s.program}</p>
                    <p>{s.semester} · Sec {s.section} · <span className="font-mono">{s.phone}</span></p>
                  </div>
                  <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[12px] font-mono tabular-nums">
                    <span className={s.attendanceRate < 80 ? 'text-[var(--danger)]' : 'text-[var(--text-primary)]'}>
                      Att: {formatPercent(s.attendanceRate)}
                    </span>
                    <span className={due > 0 ? 'text-[var(--warning)]' : 'text-[var(--success)]'}>
                      Due: {formatCurrency(due)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteIds)}
        title="Remove student record(s)?"
        description={`This will remove ${pendingDeleteIds?.length ?? 0} selected student record(s) from the active directory.`}
        confirmLabel="Remove"
        onCancel={() => setPendingDeleteIds(null)}
        onConfirm={() => {
          if (pendingDeleteIds) {
            onDeleteStudents(pendingDeleteIds);
            onNotify(`Removed ${pendingDeleteIds.length} student record(s).`, 'info');
          }
          setPendingDeleteIds(null);
        }}
      />
    </div>
  );
}
