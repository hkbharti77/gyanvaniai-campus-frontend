import {useMemo, useState} from 'react';
import {Plus} from 'lucide-react';
import type {RoomRecord, SubstitutionRecord} from '../../data/phase1Data';
import type {TimetableSession} from '../../types';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {DateInput, FormField, TextInput} from '../ui/FormControls';
import {Button, Drawer, PageHeader, StatusText} from '../ui/Primitives';

interface TimetableSubViewsProps {
  path: string;
  sessions: TimetableSession[];
  rooms: RoomRecord[];
  substitutions: SubstitutionRecord[];
  onSubstitutionsChange: (next: SubstitutionRecord[]) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function TimetableSubViews({
  path,
  sessions,
  rooms,
  substitutions,
  onSubstitutionsChange,
  onNavigate,
  onNotify,
}: TimetableSubViewsProps) {
  const instructors = useMemo(() => Array.from(new Set(sessions.map((s) => s.instructor))), [sessions]);
  const classes = useMemo(() => Array.from(new Set(sessions.map((s) => `${s.department} · Sec ${s.section}`))), [sessions]);

  const [selectedInstructor, setSelectedInstructor] = useState(instructors[0] ?? '');
  const [selectedClass, setSelectedClass] = useState(classes[0] ?? '');
  const [subDrawerOpen, setSubDrawerOpen] = useState(false);
  const [subDate, setSubDate] = useState('2026-12-31');
  const [subCourse, setSubCourse] = useState('CS-301');
  const [subOrig, setSubOrig] = useState('Dr. Kavita Rao');
  const [subNext, setSubNext] = useState('Prof. Arjun Mehta');

  if (path === '/timetable/faculty') {
    const filtered = sessions.filter((s) => s.instructor === selectedInstructor);
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Timetable', onClick: () => onNavigate('/timetable')}, {label: 'Faculty Timetable'}]}
          title="Faculty Timetable"
          description="Inspect weekly teaching slots assigned to an individual faculty member."
          primaryAction={
            <select
              value={selectedInstructor}
              onChange={(e) => setSelectedInstructor(e.target.value)}
              className="h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
            >
              {instructors.map((ins) => (
                <option key={ins} value={ins}>{ins}</option>
              ))}
            </select>
          }
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {filtered.length === 0 ? (
            <p className="p-6 text-[13px] text-[var(--text-secondary)]">No sessions assigned.</p>
          ) : (
            filtered.map((s) => (
              <div key={s.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-[14px] font-medium text-[var(--text-primary)]">{s.courseCode} · {s.courseTitle}</p>
                  <p className="text-[12px] text-[var(--text-secondary)]">{s.department} · Section {s.section} · Room {s.room}</p>
                </div>
                <span className="font-mono text-[12px] text-[var(--text-primary)]">{s.day} · {String(s.startHour).padStart(2, '0')}:00–{String(s.startHour + s.durationHours).padStart(2, '0')}:00</span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (path === '/timetable/classes') {
    const filtered = sessions.filter((s) => `${s.department} · Sec ${s.section}` === selectedClass);
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Timetable', onClick: () => onNavigate('/timetable')}, {label: 'Class Timetable'}]}
          title="Class Timetable"
          description="View scheduled lectures and labs for a specific department section."
          primaryAction={
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
            >
              {classes.map((cl) => (
                <option key={cl} value={cl}>{cl}</option>
              ))}
            </select>
          }
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {filtered.map((s) => (
            <div key={s.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-[14px] font-medium text-[var(--text-primary)]">{s.courseCode} · {s.courseTitle}</p>
                <p className="text-[12px] text-[var(--text-secondary)]">{s.instructor} · Room {s.room}</p>
              </div>
              <span className="font-mono text-[12px] text-[var(--text-primary)]">{s.day} · {String(s.startHour).padStart(2, '0')}:00–{String(s.startHour + s.durationHours).padStart(2, '0')}:00</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (path === '/timetable/rooms') {
    const columns: DataTableColumn<RoomRecord>[] = [
      {key: 'code', label: 'Room', minWidth: 110, render: (r) => <span className="font-mono font-medium">{r.code}</span>},
      {key: 'building', label: 'Building', minWidth: 140, render: (r) => r.building},
      {key: 'campus', label: 'Campus', minWidth: 130, render: (r) => r.campus},
      {key: 'type', label: 'Type', minWidth: 130, render: (r) => r.type},
      {key: 'capacity', label: 'Seats', align: 'right', minWidth: 80, sortable: true, sortAccessor: (r) => r.capacity, render: (r) => r.capacity},
      {
        key: 'utilization',
        label: 'Utilization',
        minWidth: 160,
        render: (r) => (
          <div className="flex items-center gap-2.5">
            <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-hover)] overflow-hidden">
              <div className="h-full bg-[var(--primary)]" style={{width: `${r.utilization}%`}} />
            </div>
            <span className="font-mono text-[12px] w-9 text-right">{r.utilization}%</span>
          </div>
        ),
      },
      {key: 'status', label: 'Status', minWidth: 110, render: (r) => <StatusText label={r.status} tone={r.status === 'Available' ? 'success' : 'warning'} />},
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Timetable', onClick: () => onNavigate('/timetable')}, {label: 'Rooms'}]}
          title="Rooms"
          description="Lecture halls, computer labs, and studio capacities with live utilization metrics."
        />
        <DataTable
          tableId="timetable-rooms"
          data={rooms}
          columns={columns}
          searchPlaceholder="Search room codes or buildings..."
          searchAccessor={(r) => `${r.code} ${r.building} ${r.campus} ${r.type}`}
          exportFileName="rooms.csv"
        />
      </div>
    );
  }

  // /timetable/substitutions
  const columns: DataTableColumn<SubstitutionRecord>[] = [
    {key: 'date', label: 'Date', minWidth: 110, render: (r) => <span className="font-mono text-[12px]">{r.date}</span>},
    {key: 'slot', label: 'Slot', minWidth: 110, render: (r) => <span className="font-mono text-[12px]">{r.slot}</span>},
    {key: 'courseCode', label: 'Course', minWidth: 100, render: (r) => <span className="font-medium">{r.courseCode}</span>},
    {key: 'originalFaculty', label: 'Absent Faculty', minWidth: 160, render: (r) => r.originalFaculty},
    {key: 'substituteFaculty', label: 'Substitute', minWidth: 160, render: (r) => r.substituteFaculty},
    {key: 'room', label: 'Room', minWidth: 90, render: (r) => r.room},
    {key: 'status', label: 'Status', minWidth: 110, render: (r) => <StatusText label={r.status} tone={r.status === 'Confirmed' ? 'success' : 'warning'} />},
    {
      key: 'confirm',
      label: 'Action',
      minWidth: 120,
      render: (r) =>
        r.status === 'Pending' ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              onSubstitutionsChange(substitutions.map((s) => (s.id === r.id ? {...s, status: 'Confirmed'} : s)));
              onNotify(`Confirmed substitution for ${r.courseCode}.`);
            }}
          >
            Confirm
          </Button>
        ) : (
          <span className="text-[12px] text-[var(--text-muted)]">Done</span>
        ),
    },
  ];

  const handleAddSub = () => {
    onSubstitutionsChange([
      {
        id: `sub-${Date.now()}`,
        date: subDate,
        slot: '11:00–12:00',
        courseCode: subCourse.trim() || 'CS-301',
        originalFaculty: subOrig,
        substituteFaculty: subNext,
        room: 'B-204',
        status: 'Pending',
      },
      ...substitutions,
    ]);
    onNotify(`Added substitution request for ${subCourse}.`);
    setSubDrawerOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Timetable', onClick: () => onNavigate('/timetable')}, {label: 'Substitutions'}]}
        title="Substitutions"
        description="Assign cover faculty for planned leave or rescheduled lecture slots."
        primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setSubDrawerOpen(true)}>Add substitution</Button>}
      />
      <DataTable
        tableId="timetable-subs"
        data={substitutions}
        columns={columns}
        searchPlaceholder="Search courses or faculty..."
        searchAccessor={(r) => `${r.courseCode} ${r.originalFaculty} ${r.substituteFaculty}`}
        exportFileName="substitutions.csv"
      />
      <Drawer
        open={subDrawerOpen}
        onClose={() => setSubDrawerOpen(false)}
        title="Schedule substitution"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSubDrawerOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleAddSub}>Save request</Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Date"><DateInput value={subDate} onChange={(e) => setSubDate(e.target.value)} /></FormField>
          <FormField label="Course code"><TextInput value={subCourse} onChange={(e) => setSubCourse(e.target.value)} /></FormField>
          <FormField label="Absent faculty"><TextInput value={subOrig} onChange={(e) => setSubOrig(e.target.value)} /></FormField>
          <FormField label="Substitute faculty"><TextInput value={subNext} onChange={(e) => setSubNext(e.target.value)} /></FormField>
        </div>
      </Drawer>
    </div>
  );
}
