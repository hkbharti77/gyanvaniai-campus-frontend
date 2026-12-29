import React, {useMemo, useState} from 'react';
import {AlertTriangle, CalendarDays, List, Plus, Trash2} from 'lucide-react';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, DayOfWeek, TimetableSession} from '../../types';
import {detectTimetableConflict} from '../../utils/campusLogic';
import {FormField, SearchableSelect, TextInput} from '../ui/FormControls';
import {Button, Drawer, PageHeader} from '../ui/Primitives';

const DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16];

const TONE_CLASS: Record<TimetableSession['tone'], string> = {
  blue: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A] dark:bg-[#2563EB]/20 dark:border-[#60A5FA]/40 dark:text-[#DBEAFE]',
  indigo: 'bg-[#EEF2FF] border-[#C7D2FE] text-[#312E81] dark:bg-[#4F46E5]/20 dark:border-[#818CF8]/40 dark:text-[#E0E7FF]',
  teal: 'bg-[#F0FDFA] border-[#99F6E4] text-[#134E4A] dark:bg-[#0D9488]/20 dark:border-[#2DD4BF]/40 dark:text-[#CCFBF1]',
  amber: 'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F] dark:bg-[#D97706]/20 dark:border-[#FBBF24]/40 dark:text-[#FEF3C7]',
  slate: 'bg-[#F1F5F9] border-[#CBD5E1] text-[#1E293B] dark:bg-[#334155]/40 dark:border-[#475569] dark:text-[#E2E8F0]',
};

export function TimetableView({
  campusId,
  sessions,
  onSaveSession,
  onDeleteSession,
  onNotify,
}: {
  campusId: CampusId;
  sessions: TimetableSession[];
  onSaveSession: (session: TimetableSession) => void;
  onDeleteSession: (id: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [viewMode, setViewMode] = useState<'week' | 'agenda'>('week');
  const [department, setDepartment] = useState('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const emptyForm = {
    day: 'Mon' as DayOfWeek,
    startHour: 9,
    durationHours: 1,
    courseCode: '',
    courseTitle: '',
    instructor: 'Dr. Kavita Rao',
    room: 'B-204',
    campusId: (campusId === 'all' ? 'main' : campusId) as Exclude<CampusId, 'all'>,
    department: 'Computer Science',
    section: 'A',
    tone: 'blue' as TimetableSession['tone'],
  };
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);

  const scoped = useMemo(
    () =>
      sessions.filter((s) => {
        if (campusId !== 'all' && s.campusId !== campusId) return false;
        if (department !== 'all' && s.department !== department) return false;
        return true;
      }),
    [sessions, campusId, department],
  );

  const conflict = useMemo(
    () =>
      drawerOpen
        ? detectTimetableConflict({...form, id: editingId ?? undefined}, sessions)
        : null,
    [drawerOpen, form, editingId, sessions],
  );

  const openCreate = (day: DayOfWeek = 'Mon', hour = 9) => {
    setEditingId(null);
    setForm({...emptyForm, day, startHour: hour});
    setFormError(null);
    setDrawerOpen(true);
  };

  const openEdit = (sess: TimetableSession) => {
    setEditingId(sess.id);
    setForm({
      day: sess.day,
      startHour: sess.startHour,
      durationHours: sess.durationHours,
      courseCode: sess.courseCode,
      courseTitle: sess.courseTitle,
      instructor: sess.instructor,
      room: sess.room,
      campusId: sess.campusId,
      department: sess.department,
      section: sess.section,
      tone: sess.tone,
    });
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.courseCode.trim() || !form.courseTitle.trim() || !form.room.trim()) {
      setFormError('Course code, title, and room are required.');
      return;
    }
    if (conflict) {
      setFormError(conflict.message);
      return;
    }
    const next: TimetableSession = {
      ...form,
      id: editingId ?? `tt-${Date.now()}`,
      courseCode: form.courseCode.trim().toUpperCase(),
      courseTitle: form.courseTitle.trim(),
      room: form.room.trim(),
    };
    onSaveSession(next);
    setDrawerOpen(false);
    onNotify(editingId ? 'Schedule session updated.' : 'Session added to timetable.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Academic'}, {label: 'Timetable'}]}
        title="Timetable & Schedule"
        description="Weekly room calendar and daily agenda with real-time room and instructor conflict detection."
        secondaryActions={
          <div className="inline-flex items-center p-0.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)]">
            <button
              type="button"
              onClick={() => setViewMode('week')}
              aria-pressed={viewMode === 'week'}
              className={`h-8 px-3 rounded text-[13px] font-medium inline-flex items-center gap-1.5 ${
                viewMode === 'week'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Week grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              aria-pressed={viewMode === 'agenda'}
              className={`h-8 px-3 rounded text-[13px] font-medium inline-flex items-center gap-1.5 ${
                viewMode === 'agenda'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Schedule list
            </button>
          </div>
        }
        primaryAction={
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => openCreate()}>
            Add session
          </Button>
        }
      />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <select
          aria-label="Filter timetable by department"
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
        <p className="text-[12px] text-[var(--text-secondary)] tabular-nums">
          {scoped.length} scheduled session(s) · Click an empty slot to add
        </p>
      </div>

      {viewMode === 'week' ? (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto gv-scroll">
          <div className="min-w-[820px]">
            <div className="grid grid-cols-[76px_repeat(6,1fr)] border-b border-[var(--border-default)] bg-[var(--bg-elevated)]">
              <div className="px-3 py-2.5 text-[12px] font-medium text-[var(--text-muted)]">Time</div>
              {DAYS.map((day) => (
                <div
                  key={day}
                  className="px-3 py-2.5 text-[12px] font-semibold text-[var(--text-primary)] border-l border-[var(--border-default)]"
                >
                  {day}
                </div>
              ))}
            </div>

            {HOURS.map((hour) => (
              <div
                key={hour}
                className="grid grid-cols-[76px_repeat(6,1fr)] border-b border-[var(--border-subtle)] last:border-b-0 min-h-[72px]"
              >
                <div className="px-3 py-2 text-[12px] font-mono tabular-nums text-[var(--text-secondary)]">
                  {String(hour).padStart(2, '0')}:00
                </div>
                {DAYS.map((day) => {
                  const starting = scoped.filter((s) => s.day === day && s.startHour === hour);
                  const covered = scoped.some(
                    (s) => s.day === day && hour > s.startHour && hour < s.startHour + s.durationHours,
                  );
                  return (
                    <div
                      key={`${day}-${hour}`}
                      className="relative border-l border-[var(--border-subtle)] p-1.5"
                    >
                      {starting.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => openEdit(s)}
                          className={`w-full text-left p-2 rounded-md border text-[12px] transition-opacity hover:opacity-90 ${TONE_CLASS[s.tone]} ${
                            s.durationHours > 1 ? 'min-h-[124px]' : 'min-h-[58px]'
                          }`}
                        >
                          <p className="font-semibold truncate">{s.courseTitle}</p>
                          <p className="font-mono text-[11px] opacity-85">
                            {s.courseCode} · {s.room}
                          </p>
                          <p className="mt-1 text-[11px] opacity-80 truncate">{s.instructor}</p>
                        </button>
                      ))}
                      {starting.length === 0 && !covered && (
                        <button
                          type="button"
                          onClick={() => openCreate(day, hour)}
                          aria-label={`Add session on ${day} at ${hour}:00`}
                          className="w-full h-full min-h-[58px] rounded hover:bg-[var(--bg-hover)] transition-colors"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {DAYS.map((day) => {
            const list = scoped
              .filter((s) => s.day === day)
              .sort((a, b) => a.startHour - b.startHour);
            if (list.length === 0) return null;
            return (
              <section key={day} className="p-5">
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] mb-3">{day}</h3>
                <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] rounded-md">
                  {list.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => openEdit(s)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-hover)]"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                          {s.courseTitle} <span className="font-mono text-[12px] text-[var(--text-muted)]">({s.courseCode})</span>
                        </p>
                        <p className="text-[12px] text-[var(--text-secondary)]">
                          {s.instructor} · Room {s.room} · Sec {s.section}
                        </p>
                      </div>
                      <span className="text-[12px] font-mono tabular-nums text-[var(--text-primary)] shrink-0">
                        {String(s.startHour).padStart(2, '0')}:00–{String(s.startHour + s.durationHours).padStart(2, '0')}:00
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit class session' : 'Schedule class session'}
        subtitle="Automatic conflict check runs against rooms and faculty."
        footer={
          <div className="w-full flex items-center justify-between">
            <div>
              {editingId && (
                <Button
                  variant="danger"
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => {
                    onDeleteSession(editingId);
                    setDrawerOpen(false);
                    onNotify('Session removed from timetable.', 'info');
                  }}
                >
                  Delete
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" form="tt-form" disabled={Boolean(conflict)}>
                Save session
              </Button>
            </div>
          </div>
        }
      >
        <form id="tt-form" onSubmit={handleSubmit} className="space-y-4">
          {conflict && (
            <div
              role="alert"
              className="p-3 rounded-md border border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[13px] text-[var(--danger)] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{conflict.message}</span>
            </div>
          )}
          {formError && !conflict && (
            <p className="text-[12px] text-[var(--danger)]" role="alert">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Course code" htmlFor="tt-code" required>
              <TextInput
                id="tt-code"
                value={form.courseCode}
                onChange={(e) => setForm({...form, courseCode: e.target.value})}
                placeholder="CS-402"
              />
            </FormField>
            <FormField label="Room" htmlFor="tt-room" required>
              <TextInput
                id="tt-room"
                value={form.room}
                onChange={(e) => setForm({...form, room: e.target.value})}
                placeholder="B-204"
              />
            </FormField>
          </div>

          <FormField label="Course title" htmlFor="tt-title" required>
            <TextInput
              id="tt-title"
              value={form.courseTitle}
              onChange={(e) => setForm({...form, courseTitle: e.target.value})}
              placeholder="Distributed Systems"
            />
          </FormField>

          <FormField label="Instructor" htmlFor="tt-inst" required>
            <SearchableSelect
              id="tt-inst"
              value={form.instructor}
              onChange={(val) => setForm({...form, instructor: val})}
              options={[
                'Dr. Kavita Rao',
                'Prof. Arjun Mehta',
                'Dr. Priya Nair',
                'Dr. Vikram Seth',
                'Prof. Tara Menon',
                'Prof. Sanjay Nair',
                'Prof. Siddharth Jain',
                'Dr. Ritu Verma',
              ].map((i) => ({value: i, label: i}))}
            />
          </FormField>

          <div className="grid grid-cols-3 gap-3">
            <FormField label="Day" htmlFor="tt-day">
              <select
                id="tt-day"
                value={form.day}
                onChange={(e) => setForm({...form, day: e.target.value as DayOfWeek})}
                className="w-full h-9 px-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Start" htmlFor="tt-start">
              <select
                id="tt-start"
                value={form.startHour}
                onChange={(e) => setForm({...form, startHour: Number(e.target.value)})}
                className="w-full h-9 px-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Duration" htmlFor="tt-dur">
              <select
                id="tt-dur"
                value={form.durationHours}
                onChange={(e) => setForm({...form, durationHours: Number(e.target.value)})}
                className="w-full h-9 px-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                <option value={1}>1 hr</option>
                <option value={2}>2 hrs</option>
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Campus" htmlFor="tt-campus">
              <select
                id="tt-campus"
                value={form.campusId}
                onChange={(e) => setForm({...form, campusId: e.target.value as Exclude<CampusId, 'all'>})}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                {CAMPUSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Department" htmlFor="tt-dept">
              <select
                id="tt-dept"
                value={form.department}
                onChange={(e) => setForm({...form, department: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                {['Computer Science', 'Engineering', 'Business', 'Sciences', 'Design'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
