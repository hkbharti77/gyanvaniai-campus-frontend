import type {
  AdmissionDraft,
  AttendanceCode,
  AttendanceMap,
  FeeStatus,
  TimetableSession,
} from '../types';

export type SortDirection = 'asc' | 'desc';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function computeFeeStatus(feeTotal: number, feePaid: number, overdue = false): FeeStatus {
  if (feeTotal <= 0 || feePaid >= feeTotal) return 'Paid';
  if (overdue && feePaid < feeTotal) return 'Overdue';
  if (feePaid > 0 && feePaid < feeTotal) return 'Partial';
  return 'Pending';
}

export function sortRecords<T>(
  items: T[],
  accessor: ((row: T) => string | number | boolean | null | undefined) | undefined,
  direction: SortDirection,
): T[] {
  if (!accessor) return items;
  const copy = [...items];
  copy.sort((a, b) => {
    const av = accessor(a);
    const bv = accessor(b);
    if (av == null && bv == null) return 0;
    if (av == null) return direction === 'asc' ? -1 : 1;
    if (bv == null) return direction === 'asc' ? 1 : -1;
    if (typeof av === 'number' && typeof bv === 'number') {
      return direction === 'asc' ? av - bv : bv - av;
    }
    const as = String(av).toLowerCase();
    const bs = String(bv).toLowerCase();
    if (as < bs) return direction === 'asc' ? -1 : 1;
    if (as > bs) return direction === 'asc' ? 1 : -1;
    return 0;
  });
  return copy;
}

export function paginateRecords<T>(
  items: T[],
  page: number,
  pageSize: number,
): {items: T[]; totalPages: number; currentPage: number; startIndex: number; endIndex: number} {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * safePageSize;
  const endIndex = Math.min(items.length, startIndex + safePageSize);
  return {
    items: items.slice(startIndex, endIndex),
    totalPages,
    currentPage,
    startIndex,
    endIndex,
  };
}

export function escapeCsvCell(value: unknown): string {
  const raw = value == null ? '' : String(value);
  if (raw.includes('"') || raw.includes(',') || raw.includes('\n') || raw.includes('\r')) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function buildCsvContent(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\n');
}

export function cycleAttendanceCode(current: AttendanceCode): AttendanceCode {
  const order: AttendanceCode[] = ['P', 'A', 'L', 'E'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}

export function computeAttendanceSummary(
  studentIds: string[],
  dates: string[],
  map: AttendanceMap,
): {
  present: number;
  absent: number;
  late: number;
  excused: number;
  totalCells: number;
  attendanceRate: number;
} {
  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;

  for (const date of dates) {
    for (const studentId of studentIds) {
      const code = map[`${date}::${studentId}`] ?? 'P';
      if (code === 'P') present += 1;
      else if (code === 'A') absent += 1;
      else if (code === 'L') late += 1;
      else if (code === 'E') excused += 1;
    }
  }

  const totalCells = present + absent + late + excused;
  const effectivePresent = present + late * 0.5 + excused;
  const attendanceRate = totalCells === 0 ? 0 : (effectivePresent / totalCells) * 100;

  return {present, absent, late, excused, totalCells, attendanceRate};
}

export interface TimetableConflict {
  type: 'room' | 'instructor';
  conflictingSessionId: string;
  message: string;
}

export function detectTimetableConflict(
  candidate: Omit<TimetableSession, 'id'> & {id?: string},
  existing: TimetableSession[],
): TimetableConflict | null {
  const candStart = candidate.startHour;
  const candEnd = candidate.startHour + candidate.durationHours;

  for (const session of existing) {
    if (candidate.id && session.id === candidate.id) continue;
    if (session.day !== candidate.day) continue;
    if (session.campusId !== candidate.campusId) continue;

    const sessStart = session.startHour;
    const sessEnd = session.startHour + session.durationHours;
    const overlaps = candStart < sessEnd && sessStart < candEnd;
    if (!overlaps) continue;

    if (session.room.trim().toLowerCase() === candidate.room.trim().toLowerCase()) {
      return {
        type: 'room',
        conflictingSessionId: session.id,
        message: `Room ${session.room} is already booked for ${session.courseCode} (${sessStart}:00–${sessEnd}:00).`,
      };
    }

    if (session.instructor.trim().toLowerCase() === candidate.instructor.trim().toLowerCase()) {
      return {
        type: 'instructor',
        conflictingSessionId: session.id,
        message: `${session.instructor} is already teaching ${session.courseCode} (${sessStart}:00–${sessEnd}:00).`,
      };
    }
  }

  return null;
}

export function validateAdmissionStep(
  step: number,
  draft: AdmissionDraft,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (step === 0) {
    if (!draft.firstName.trim()) errors.firstName = 'First name is required.';
    if (!draft.lastName.trim()) errors.lastName = 'Last name is required.';
    if (!draft.email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!emailRegex.test(draft.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!draft.phone.trim()) {
      errors.phone = 'Phone number is required.';
    } else if (draft.phone.replace(/\D/g, '').length < 7) {
      errors.phone = 'Enter a valid phone number.';
    }
    if (!draft.dob) errors.dob = 'Date of birth is required.';
    if (!draft.gender) errors.gender = 'Please select gender.';
  } else if (step === 1) {
    if (!draft.campusId) errors.campusId = 'Select a campus.';
    if (!draft.department) errors.department = 'Select a department.';
    if (!draft.program) errors.program = 'Select a program.';
    if (!draft.section) errors.section = 'Select a section.';
    if (!draft.previousSchool.trim()) errors.previousSchool = 'Previous institution is required.';
  } else if (step === 2) {
    if (!draft.guardianName.trim()) errors.guardianName = 'Guardian name is required.';
    if (!draft.guardianRelation) errors.guardianRelation = 'Select relationship.';
    if (!draft.guardianPhone.trim()) {
      errors.guardianPhone = 'Emergency phone is required.';
    } else if (draft.guardianPhone.replace(/\D/g, '').length < 7) {
      errors.guardianPhone = 'Enter a valid emergency phone.';
    }
    if (draft.guardianEmail.trim() && !emailRegex.test(draft.guardianEmail.trim())) {
      errors.guardianEmail = 'Enter a valid guardian email.';
    }
  }

  return errors;
}

export function getDependentPrograms(department: string): string[] {
  const map: Record<string, string[]> = {
    'Computer Science': ['B.Tech Computer Science', 'M.Sc Data Science', 'BCA Honors'],
    Engineering: ['B.Tech Mechanical', 'B.Tech Civil', 'B.Tech Electronics'],
    Business: ['BBA Finance & Analytics', 'MBA General Management', 'B.Com Honors'],
    Sciences: ['B.Sc Biotechnology', 'B.Sc Applied Physics', 'M.Sc Chemistry'],
    Design: ['B.Des Product Design', 'B.Des Interaction Design'],
  };
  return map[department] ?? ['B.Tech Computer Science'];
}

export function getDependentSections(campusId: string): string[] {
  if (campusId === 'north') return ['N-A', 'N-B'];
  if (campusId === 'science') return ['S-A', 'S-B', 'S-C'];
  return ['A', 'B', 'C'];
}
