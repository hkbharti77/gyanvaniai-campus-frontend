import * as XLSX from 'xlsx';
import type {FacultyRecord} from '../data/phase1Data';
import type {DayOfWeek, TimetableSession} from '../types';
import type {
  ConflictItem,
  ManagedRoom,
  TimetableBreak,
  TimetableConfig,
  TimetablePeriod,
} from '../types/timetable';
import {generateSimplePdfBlob} from './pdfGenerator';

export const ALL_DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function parseTimeToMinutes(hhmm: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return Number.NaN;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return Number.NaN;
  return h * 60 + min;
}

export function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const a0 = parseTimeToMinutes(startA);
  const a1 = parseTimeToMinutes(endA);
  const b0 = parseTimeToMinutes(startB);
  const b1 = parseTimeToMinutes(endB);
  if ([a0, a1, b0, b1].some((v) => Number.isNaN(v))) return false;
  return a0 < b1 && b0 < a1;
}

export function getPeriodDurationHours(startTime: string, endTime: string): number {
  const s = parseTimeToMinutes(startTime);
  const e = parseTimeToMinutes(endTime);
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0;
  return Math.round(((e - s) / 60) * 100) / 100;
}

/**
 * Full 8-rule timetable conflict engine.
 * Blocks hard conflicts with clear human-readable explanations.
 */
export function detectPeriodConflicts(params: {
  candidate: Omit<TimetablePeriod, 'id'> & {id?: string};
  existingPeriods: TimetablePeriod[];
  breaks: TimetableBreak[];
  rooms: ManagedRoom[];
  faculty: FacultyRecord[];
}): ConflictItem[] {
  const {candidate, existingPeriods, breaks, rooms, faculty} = params;
  const conflicts: ConflictItem[] = [];

  // 1. Invalid time range
  const startMin = parseTimeToMinutes(candidate.startTime);
  const endMin = parseTimeToMinutes(candidate.endTime);
  if (Number.isNaN(startMin) || Number.isNaN(endMin) || endMin <= startMin) {
    conflicts.push({
      code: 'INVALID_TIME',
      severity: 'hard',
      message: `Invalid time range (${candidate.startTime}–${candidate.endTime}). End time must be after start time.`,
    });
    return conflicts;
  }

  // 2. Break period overlap (Tea / Lunch)
  for (const br of breaks) {
    if (timesOverlap(candidate.startTime, candidate.endTime, br.startTime, br.endTime)) {
      conflicts.push({
        code: 'BREAK_OVERLAP',
        severity: 'hard',
        message: `Overlaps with ${br.label} (${br.startTime}–${br.endTime}). Choose a teaching slot outside breaks.`,
      });
    }
  }

  const others = existingPeriods.filter((p) => p.id !== candidate.id);

  // 3. Same faculty overlapping time
  // 4. Same room overlapping time
  // 5. Same section overlapping time
  for (const p of others) {
    if (p.day !== candidate.day) continue;
    if (!timesOverlap(candidate.startTime, candidate.endTime, p.startTime, p.endTime)) continue;

    if (p.facultyName.trim().toLowerCase() === candidate.facultyName.trim().toLowerCase()) {
      conflicts.push({
        code: 'FACULTY_OVERLAP',
        severity: 'hard',
        message: `${candidate.facultyName} is already teaching ${p.subjectCode} (${p.section}) from ${p.startTime}–${p.endTime} on ${p.day}.`,
      });
    }
    if (p.roomCode.trim().toLowerCase() === candidate.roomCode.trim().toLowerCase()) {
      conflicts.push({
        code: 'ROOM_OVERLAP',
        severity: 'hard',
        message: `Room ${candidate.roomCode} is already booked for ${p.subjectCode} (${p.facultyName}) from ${p.startTime}–${p.endTime} on ${p.day}.`,
      });
    }
    if (
      p.department.toLowerCase() === candidate.department.toLowerCase() &&
      p.semester.toLowerCase() === candidate.semester.toLowerCase() &&
      p.section.toLowerCase() === candidate.section.toLowerCase() &&
      p.campusId === candidate.campusId
    ) {
      conflicts.push({
        code: 'SECTION_OVERLAP',
        severity: 'hard',
        message: `${candidate.department} ${candidate.semester} Sec ${candidate.section} already has ${p.subjectCode} from ${p.startTime}–${p.endTime} on ${p.day}.`,
      });
    }
  }

  // 6. Room capacity & status
  const room = rooms.find(
    (r) => r.roomNumber.trim().toLowerCase() === candidate.roomCode.trim().toLowerCase(),
  );
  if (room) {
    if (room.status === 'Maintenance') {
      conflicts.push({
        code: 'ROOM_MAINTENANCE',
        severity: 'hard',
        message: `Room ${room.roomNumber} is currently under Maintenance and cannot be scheduled.`,
      });
    }
    if (candidate.expectedStudents && candidate.expectedStudents > room.capacity) {
      conflicts.push({
        code: 'ROOM_CAPACITY',
        severity: 'hard',
        message: `Room ${room.roomNumber} capacity (${room.capacity} seats) is exceeded by expected class size (${candidate.expectedStudents}).`,
      });
    }
  }

  // 7. Faculty unavailability
  const fac = faculty.find(
    (f) => f.name.trim().toLowerCase() === candidate.facultyName.trim().toLowerCase(),
  );
  if (fac) {
    if (fac.status === 'Inactive' || fac.status === 'On Leave') {
      conflicts.push({
        code: 'FACULTY_UNAVAILABLE',
        severity: 'hard',
        message: `${fac.name} is currently marked ${fac.status} and is unavailable for scheduling.`,
      });
    }
    // 8. Faculty workload exceeded
    const assignedHours = others
      .filter((p) => p.facultyName.trim().toLowerCase() === fac.name.trim().toLowerCase())
      .reduce((acc, p) => acc + getPeriodDurationHours(p.startTime, p.endTime), 0);
    const nextTotal = assignedHours + getPeriodDurationHours(candidate.startTime, candidate.endTime);
    if (fac.maxHours > 0 && nextTotal > fac.maxHours) {
      conflicts.push({
        code: 'FACULTY_WORKLOAD',
        severity: 'hard',
        message: `Scheduling exceeds ${fac.name}'s maximum weekly workload (${nextTotal.toFixed(1)}h / ${fac.maxHours}h).`,
      });
    }
  }

  return conflicts;
}

export function getAvailableFacultyForSlot(
  day: DayOfWeek,
  startTime: string,
  endTime: string,
  faculty: FacultyRecord[],
  periods: TimetablePeriod[],
  excludePeriodId?: string,
): FacultyRecord[] {
  return faculty.filter((fac) => {
    if (fac.status === 'Inactive' || fac.status === 'On Leave') return false;
    const busy = periods.some(
      (p) =>
        p.id !== excludePeriodId &&
        p.day === day &&
        p.facultyName.trim().toLowerCase() === fac.name.trim().toLowerCase() &&
        timesOverlap(startTime, endTime, p.startTime, p.endTime),
    );
    return !busy;
  });
}

export function getAvailableRoomsForSlot(
  day: DayOfWeek,
  startTime: string,
  endTime: string,
  rooms: ManagedRoom[],
  periods: TimetablePeriod[],
  excludePeriodId?: string,
): ManagedRoom[] {
  return rooms.filter((room) => {
    if (room.status === 'Maintenance') return false;
    const busy = periods.some(
      (p) =>
        p.id !== excludePeriodId &&
        p.day === day &&
        p.roomCode.trim().toLowerCase() === room.roomNumber.trim().toLowerCase() &&
        timesOverlap(startTime, endTime, p.startTime, p.endTime),
    );
    return !busy;
  });
}

export function convertPeriodToLegacySession(p: TimetablePeriod): TimetableSession {
  const startMin = parseTimeToMinutes(p.startTime);
  const endMin = parseTimeToMinutes(p.endTime);
  const startHour = Number.isNaN(startMin) ? 9 : Math.floor(startMin / 60);
  const durationHours =
    Number.isNaN(startMin) || Number.isNaN(endMin) || endMin <= startMin
      ? 1
      : Math.max(1, Math.round((endMin - startMin) / 60));
  return {
    id: p.id,
    day: p.day,
    startHour,
    durationHours,
    courseCode: p.subjectCode,
    courseTitle: p.subjectTitle,
    instructor: p.facultyName,
    room: p.roomCode,
    campusId: p.campusId,
    department: p.department,
    section: p.section,
    tone: p.tone,
  };
}

export function copyPreviousWeekPeriods(
  periods: TimetablePeriod[],
  newEffectiveDate: string,
): TimetablePeriod[] {
  return periods.map((p, idx) => ({
    ...p,
    id: `tp-copy-${Date.now()}-${idx}`,
    effectiveDate: newEffectiveDate,
  }));
}

export function computeRoomUtilization(roomNumber: string, periods: TimetablePeriod[], maxWeeklySlots = 36): number {
  const used = periods
    .filter((p) => p.roomCode.trim().toLowerCase() === roomNumber.trim().toLowerCase())
    .reduce((sum, p) => sum + getPeriodDurationHours(p.startTime, p.endTime), 0);
  if (maxWeeklySlots <= 0) return 0;
  return Math.min(100, Math.round((used / maxWeeklySlots) * 100));
}

export function buildTimetablePdfBlob(
  title: string,
  periods: TimetablePeriod[],
  config: TimetableConfig,
  institutionName: string,
): Blob {
  const dayOrder = new Map(ALL_DAYS.map((d, i) => [d, i]));
  const sorted = [...periods].sort(
    (a, b) =>
      (dayOrder.get(a.day) ?? 9) - (dayOrder.get(b.day) ?? 9) ||
      a.startTime.localeCompare(b.startTime),
  );
  const lines = [
    title.toUpperCase(),
    `Institution: ${institutionName}`,
    `Status: ${config.status} | Week: ${config.weekLabel}`,
    `Working Days: ${config.workingDays.join(', ')}`,
    `Breaks: ${config.breaks.map((b) => `${b.label} (${b.startTime}-${b.endTime})`).join(' | ')}`,
    `------------------------------------------------------------`,
    `DAY | TIME        | SUBJECT  | TYPE      | FACULTY            | ROOM  | SEC`,
    ...sorted.map(
      (p) =>
        `${p.day.padEnd(3)} | ${p.startTime}-${p.endTime} | ${p.subjectCode.slice(0, 8).padEnd(8)} | ${p.sessionType.padEnd(9)} | ${p.facultyName.slice(0, 18).padEnd(18)} | ${p.roomCode.padEnd(5)} | ${p.section}`,
    ),
  ];
  return generateSimplePdfBlob(title, lines);
}

export function buildTimetableExcelBlob(periods: TimetablePeriod[], config: TimetableConfig): Blob {
  const rows = periods.map((p) => ({
    Day: p.day,
    'Start Time': p.startTime,
    'End Time': p.endTime,
    Type: p.sessionType,
    'Subject Code': p.subjectCode,
    'Subject Title': p.subjectTitle,
    Faculty: p.facultyName,
    Room: p.roomCode,
    Department: p.department,
    Program: p.program,
    Semester: p.semester,
    Section: p.section,
    'Academic Session': p.academicSession,
    'Effective Date': p.effectiveDate,
    Status: config.status,
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{Note: 'No periods scheduled'}]);
  XLSX.utils.book_append_sheet(wb, ws, 'Timetable');
  const buf = XLSX.write(wb, {bookType: 'xlsx', type: 'array'});
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
