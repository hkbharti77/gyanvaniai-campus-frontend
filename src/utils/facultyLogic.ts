import type {FacultyAllocationRecord, FacultyRecord} from '../data/phase1Data';
import type {TimetableSession} from '../types';
import type {OrgSubject} from '../types/academicOrg';

export interface AllocationConflictResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Prevents duplicate faculty-subject-section assignments or assigning the exact same subject+section+semester to two different faculty members.
 */
export function checkAllocationConflict(
  existing: FacultyAllocationRecord[],
  candidate: Omit<FacultyAllocationRecord, 'id'>,
): AllocationConflictResult {
  const norm = (s: string) => s.trim().toLowerCase();
  for (const row of existing) {
    const sameOffering =
      norm(row.session) === norm(candidate.session) &&
      norm(row.program) === norm(candidate.program) &&
      norm(row.semester) === norm(candidate.semester) &&
      norm(row.section) === norm(candidate.section) &&
      norm(row.subjectCode) === norm(candidate.subjectCode);

    if (sameOffering && row.facultyId === candidate.facultyId) {
      return {
        allowed: false,
        reason: `Duplicate assignment: ${candidate.subjectCode} for ${candidate.program} ${candidate.semester} Sec ${candidate.section} is already assigned to this faculty member.`,
      };
    }
    if (sameOffering && row.facultyId !== candidate.facultyId) {
      return {
        allowed: false,
        reason: `Conflict detected: ${candidate.subjectCode} (${candidate.semester} Sec ${candidate.section}) is already assigned to another faculty member.`,
      };
    }
  }
  return {allowed: true};
}

export interface FacultyWorkloadSummary {
  totalAssignedHours: number;
  totalMaxHours: number;
  totalAssignedPeriods: number;
  totalAvailablePeriods: number;
  remainingCapacityHours: number;
  overloadedFaculty: FacultyRecord[];
  unassignedSubjects: OrgSubject[];
}

export function computeWorkloadMetrics(
  faculty: FacultyRecord[],
  allocations: FacultyAllocationRecord[],
  allSubjects: OrgSubject[],
): FacultyWorkloadSummary {
  const activeFaculty = faculty.filter((f) => f.status !== 'Inactive');
  let totalAssignedHours = 0;
  let totalMaxHours = 0;
  let totalAssignedPeriods = 0;
  const overloadedFaculty: FacultyRecord[] = [];

  for (const f of activeFaculty) {
    const fAllocs = allocations.filter((a) => a.facultyId === f.id);
    const allocHours = fAllocs.reduce((s, a) => s + a.theoryHours + a.practicalHours, 0);
    const effectiveHours = fAllocs.length > 0 ? Math.max(f.weeklyHours, allocHours) : f.weeklyHours;
    const allocPeriods = fAllocs.reduce((s, a) => s + a.weeklyPeriods, 0);

    totalAssignedHours += effectiveHours;
    totalMaxHours += f.maxHours;
    totalAssignedPeriods += allocPeriods > 0 ? allocPeriods : Math.round(effectiveHours);

    if (effectiveHours > f.maxHours) {
      overloadedFaculty.push(f);
    }
  }

  const assignedCodes = new Set(allocations.map((a) => a.subjectCode.trim().toUpperCase()));
  const assignedNames = new Set(
    activeFaculty.flatMap((f) => f.subjects.map((s) => s.trim().toLowerCase())),
  );
  const unassignedSubjects = allSubjects.filter(
    (sub) =>
      !assignedCodes.has(sub.code.trim().toUpperCase()) &&
      !assignedNames.has(sub.name.trim().toLowerCase()),
  );

  const remainingCapacityHours = Math.max(0, totalMaxHours - totalAssignedHours);
  const totalAvailablePeriods = Math.max(0, totalMaxHours - totalAssignedPeriods);

  return {
    totalAssignedHours,
    totalMaxHours,
    totalAssignedPeriods,
    totalAvailablePeriods,
    remainingCapacityHours,
    overloadedFaculty,
    unassignedSubjects,
  };
}

function pdfClean(v: string): string {
  return String(v ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .slice(0, 100);
}

export function buildFacultySchedulePdfBlob(
  member: FacultyRecord,
  sessions: TimetableSession[],
  allocations: FacultyAllocationRecord[],
): Blob {
  const lines: Array<[string, string]> = [
    ['Faculty Member', `${member.name} (${member.empId})`],
    ['Department / Role', `${member.department} · ${member.designation}`],
    ['Weekly Load', `${member.weeklyHours} / ${member.maxHours} hrs`],
    ['Class Teacher', member.classTeacherOf || 'None assigned'],
  ];

  const streamCmds: string[] = [
    '0.145 0.388 0.922 rg 36 742 540 52 re f',
    '1 1 1 rg',
    'BT /F2 16 Tf 50 770 Td (GyanVaniAI Campus - Faculty Teaching Schedule) Tj ET',
    `BT /F1 10 Tf 50 754 Td (${pdfClean(member.name + ' · ' + member.empId + ' · ' + member.department)}) Tj ET`,
  ];

  let y = 710;
  for (const [k, v] of lines) {
    streamCmds.push(`0.392 0.455 0.545 rg BT /F2 9 Tf 46 ${y} Td (${pdfClean(k)}) Tj ET`);
    streamCmds.push(`0.059 0.090 0.165 rg BT /F1 9 Tf 190 ${y} Td (${pdfClean(v)}) Tj ET`);
    streamCmds.push(`0.886 0.910 0.941 RG 0.5 w 36 ${y - 5} m 576 ${y - 5} l S`);
    y -= 20;
  }

  y -= 10;
  streamCmds.push(`0.145 0.388 0.922 rg BT /F2 10 Tf 46 ${y} Td (ASSIGNED SUBJECTS & TIMETABLE SLOTS) Tj ET`);
  y -= 18;

  for (const a of allocations) {
    if (y < 70) break;
    streamCmds.push(`0.059 0.090 0.165 rg BT /F1 8.5 Tf 46 ${y} Td (${pdfClean(`${a.subjectCode} ${a.subjectName} · ${a.program} ${a.semester} Sec ${a.section} (${a.weeklyPeriods} periods/wk)`)}) Tj ET`);
    y -= 15;
  }
  for (const s of sessions) {
    if (y < 70) break;
    streamCmds.push(`0.392 0.455 0.545 rg BT /F1 8.5 Tf 46 ${y} Td (${pdfClean(`${s.day} ${s.startHour}:00 (${s.durationHours}h) — ${s.courseCode} ${s.courseTitle} · Room ${s.room} · Sec ${s.section}`)}) Tj ET`);
    y -= 15;
  }

  const stream = streamCmds.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /MediaBox [0 0 612 792] /Contents 6 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj',
    `6 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const o of objects) {
    offsets.push(pdf.length);
    pdf += `${o}\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], {type: 'application/pdf'});
}
