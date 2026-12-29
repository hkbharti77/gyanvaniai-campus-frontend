import * as XLSX from 'xlsx';
import type {UserRole} from '../config/routes';
import type {
  ExamScheduleItem,
  GradingConfig,
  ProcessedStudentResult,
  ResultWorkflowStage,
  StudentMarkEntry,
  SubjectResultRow,
} from '../types/exams';

export function timeToMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function timeRangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return timeToMinutes(aStart) < timeToMinutes(bEnd) && timeToMinutes(bStart) < timeToMinutes(aEnd);
}

export interface ScheduleConflict {
  kind: 'time' | 'marks' | 'room' | 'invigilator' | 'section';
  message: string;
}

export function detectExamScheduleOverlap(
  candidate: ExamScheduleItem,
  existing: ExamScheduleItem[],
): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  if (timeToMinutes(candidate.startTime) >= timeToMinutes(candidate.endTime)) {
    conflicts.push({kind: 'time', message: 'End time must be after start time.'});
  }
  if (candidate.maxMarks <= 0 || candidate.passingMarks < 0 || candidate.passingMarks > candidate.maxMarks) {
    conflicts.push({kind: 'marks', message: 'Passing marks must be between 0 and maximum marks.'});
  }

  for (const ex of existing) {
    if (ex.id === candidate.id) continue;
    if (ex.examDate !== candidate.examDate) continue;
    if (!timeRangesOverlap(candidate.startTime, candidate.endTime, ex.startTime, ex.endTime)) continue;

    if (ex.room.trim().toLowerCase() === candidate.room.trim().toLowerCase()) {
      conflicts.push({
        kind: 'room',
        message: `Room ${ex.room} is already booked for ${ex.subjectCode} (${ex.startTime}–${ex.endTime}).`,
      });
    }
    if (ex.invigilator.trim().toLowerCase() === candidate.invigilator.trim().toLowerCase()) {
      conflicts.push({
        kind: 'invigilator',
        message: `${ex.invigilator} is already assigned to invigilate ${ex.subjectCode} (${ex.startTime}–${ex.endTime}).`,
      });
    }
    if (
      ex.campusId === candidate.campusId &&
      ex.program === candidate.program &&
      ex.semester === candidate.semester &&
      ex.section === candidate.section
    ) {
      conflicts.push({
        kind: 'section',
        message: `${ex.semester} Sec ${ex.section} already has ${ex.subjectCode} scheduled (${ex.startTime}–${ex.endTime}).`,
      });
    }
  }
  return conflicts;
}

export function validateMarkComponent(value: number | null, max: number): {ok: boolean; error?: string} {
  if (value === null || value === undefined) return {ok: true};
  if (!Number.isFinite(value) || Number.isNaN(value)) return {ok: false, error: 'Marks must be a number.'};
  if (value < 0) return {ok: false, error: 'Marks cannot be negative.'};
  if (value > max) return {ok: false, error: `Marks (${value}) exceed maximum (${max}).`};
  return {ok: true};
}

export function lookupGradeBand(percentage: number, config: GradingConfig) {
  const rounded = Math.round(percentage * 100) / 100;
  const match = config.bands.find((b) => rounded >= b.minPercent && rounded <= b.maxPercent);
  if (match) return match;
  // Fallback safely to lowest band
  const sorted = [...config.bands].sort((a, b) => a.minPercent - b.minPercent);
  return sorted[0] ?? {id: 'f', minPercent: 0, maxPercent: 39.99, grade: 'F', gradePoint: 0, passing: false, label: 'Fail'};
}

/**
 * Evaluates a single student's marks row.
 * Missing (null) component marks stay Missing — NEVER coerced to 0 automatically.
 */
export function evaluateSubjectMark(
  entry: StudentMarkEntry,
  schedule: ExamScheduleItem,
  config: GradingConfig,
): SubjectResultRow {
  const maxTotal = schedule.internalMax + schedule.externalMax + schedule.practicalMax;

  if (entry.flag === 'Withheld') {
    return {
      scheduleId: schedule.id,
      subjectCode: schedule.subjectCode,
      subjectTitle: schedule.subjectTitle,
      facultyName: schedule.facultyName,
      credits: schedule.credits,
      internalMarks: entry.internalMarks,
      externalMarks: entry.externalMarks,
      practicalMarks: entry.practicalMarks,
      internalMax: schedule.internalMax,
      externalMax: schedule.externalMax,
      practicalMax: schedule.practicalMax,
      totalObtained: null,
      maxTotal,
      percentage: null,
      grade: 'WH',
      gradePoint: 0,
      passed: false,
      status: 'Withheld',
      reason: 'Result withheld by examination cell.',
    };
  }

  if (entry.flag === 'Absent') {
    return {
      scheduleId: schedule.id,
      subjectCode: schedule.subjectCode,
      subjectTitle: schedule.subjectTitle,
      facultyName: schedule.facultyName,
      credits: schedule.credits,
      internalMarks: entry.internalMarks,
      externalMarks: entry.externalMarks,
      practicalMarks: entry.practicalMarks,
      internalMax: schedule.internalMax,
      externalMax: schedule.externalMax,
      practicalMax: schedule.practicalMax,
      totalObtained: null,
      maxTotal,
      percentage: null,
      grade: 'AB',
      gradePoint: 0,
      passed: false,
      status: 'Absent',
      reason: 'Marked absent for examination.',
    };
  }

  const missingInternal = schedule.internalMax > 0 && entry.internalMarks === null;
  const missingExternal = schedule.externalMax > 0 && entry.externalMarks === null;
  const missingPractical = schedule.practicalMax > 0 && entry.practicalMarks === null;

  if (missingInternal || missingExternal || missingPractical) {
    const missingNames = [
      missingInternal ? 'Internal' : '',
      missingExternal ? 'External' : '',
      missingPractical ? 'Practical' : '',
    ].filter(Boolean);
    return {
      scheduleId: schedule.id,
      subjectCode: schedule.subjectCode,
      subjectTitle: schedule.subjectTitle,
      facultyName: schedule.facultyName,
      credits: schedule.credits,
      internalMarks: entry.internalMarks,
      externalMarks: entry.externalMarks,
      practicalMarks: entry.practicalMarks,
      internalMax: schedule.internalMax,
      externalMax: schedule.externalMax,
      practicalMax: schedule.practicalMax,
      totalObtained: null,
      maxTotal,
      percentage: null,
      grade: '—',
      gradePoint: 0,
      passed: false,
      status: 'Missing',
      reason: `Pending marks: ${missingNames.join(', ')}`,
    };
  }

  const iVal = schedule.internalMax > 0 ? entry.internalMarks! : 0;
  const eVal = schedule.externalMax > 0 ? entry.externalMarks! : 0;
  const pVal = schedule.practicalMax > 0 ? entry.practicalMarks! : 0;
  const totalObtained = Math.round((iVal + eVal + pVal) * 100) / 100;
  const percentage = maxTotal > 0 ? Math.round((totalObtained * 10000) / maxTotal) / 100 : 0;

  let failedComp: string | undefined;
  if (config.componentPassingRequired) {
    if (schedule.internalMax > 0 && (iVal * 100) / schedule.internalMax < config.minInternalPassPercent) {
      failedComp = `Internal below ${config.minInternalPassPercent}%`;
    } else if (schedule.externalMax > 0 && (eVal * 100) / schedule.externalMax < config.minExternalPassPercent) {
      failedComp = `External below ${config.minExternalPassPercent}%`;
    } else if (schedule.practicalMax > 0 && (pVal * 100) / schedule.practicalMax < config.minPracticalPassPercent) {
      failedComp = `Practical below ${config.minPracticalPassPercent}%`;
    }
  }

  const band = lookupGradeBand(percentage, config);
  const overallPassed = !failedComp && percentage >= config.overallPassPercent && band.passing;

  return {
    scheduleId: schedule.id,
    subjectCode: schedule.subjectCode,
    subjectTitle: schedule.subjectTitle,
    facultyName: schedule.facultyName,
    credits: schedule.credits,
    internalMarks: entry.internalMarks,
    externalMarks: entry.externalMarks,
    practicalMarks: entry.practicalMarks,
    internalMax: schedule.internalMax,
    externalMax: schedule.externalMax,
    practicalMax: schedule.practicalMax,
    totalObtained,
    maxTotal,
    percentage,
    grade: overallPassed ? band.grade : 'F',
    gradePoint: overallPassed ? band.gradePoint : 0,
    passed: overallPassed,
    status: overallPassed ? 'Pass' : 'Fail',
    reason: failedComp ?? (!overallPassed ? `Below passing threshold (${config.overallPassPercent}%)` : undefined),
  };
}

/**
 * Credit-weighted SGPA and cumulative CGPA calculation.
 */
export function processStudentSemesterResult(opts: {
  studentId: string;
  rollNo: string;
  admissionNo: string;
  studentName: string;
  program: string;
  campusId: 'main' | 'north' | 'science';
  semester: string;
  section: string;
  academicSession: string;
  examName: string;
  schedules: ExamScheduleItem[];
  entries: StudentMarkEntry[];
  config: GradingConfig;
  priorCgpa?: number;
  priorCredits?: number;
  existingResult?: ProcessedStudentResult;
}): ProcessedStudentResult {
  const subjects: SubjectResultRow[] = [];
  for (const sch of opts.schedules) {
    const entry = opts.entries.find((e) => e.scheduleId === sch.id && e.studentId === opts.studentId);
    if (!entry) continue;
    subjects.push(evaluateSubjectMark(entry, sch, opts.config));
  }

  let totalMaxMarks = 0;
  let totalObtainedMarks = 0;
  let totalCredits = 0;
  let earnedCredits = 0;
  let weightedPoints = 0;
  const backlogs: string[] = [];

  let hasWithheld = false;
  let hasMissing = false;
  let hasFailOrAbsent = false;

  for (const s of subjects) {
    totalCredits += s.credits;
    totalMaxMarks += s.maxTotal;
    if (s.totalObtained !== null) totalObtainedMarks += s.totalObtained;
    if (s.status === 'Withheld') hasWithheld = true;
    else if (s.status === 'Missing') hasMissing = true;
    else if (s.passed) {
      earnedCredits += s.credits;
      weightedPoints += s.credits * s.gradePoint;
    } else {
      hasFailOrAbsent = true;
      backlogs.push(s.subjectCode);
    }
  }

  const sgpa = totalCredits > 0 ? Math.round((weightedPoints / totalCredits) * 100) / 100 : 0;
  const priorCredits = opts.priorCredits ?? 0;
  const priorCgpa = opts.priorCgpa ?? 0;
  const cgpa =
    priorCredits + totalCredits > 0
      ? Math.round(((priorCgpa * priorCredits + sgpa * totalCredits) / (priorCredits + totalCredits)) * 100) / 100
      : sgpa;
  const percentage = totalMaxMarks > 0 ? Math.round((totalObtainedMarks * 10000) / totalMaxMarks) / 100 : 0;

  let overallStatus: ProcessedStudentResult['overallStatus'] = 'Pass';
  if (hasWithheld) overallStatus = 'Withheld';
  else if (hasMissing) overallStatus = 'Incomplete';
  else if (hasFailOrAbsent) overallStatus = 'Fail';

  return {
    id: opts.existingResult?.id ?? `res-${opts.studentId}-${opts.semester.replace(/\s+/g, '')}`,
    studentId: opts.studentId,
    rollNo: opts.rollNo,
    admissionNo: opts.admissionNo,
    studentName: opts.studentName,
    program: opts.program,
    campusId: opts.campusId,
    semester: opts.semester,
    section: opts.section,
    academicSession: opts.academicSession,
    examName: opts.examName,
    subjects,
    totalMaxMarks,
    totalObtainedMarks: Math.round(totalObtainedMarks * 100) / 100,
    percentage,
    totalCredits,
    earnedCredits,
    sgpa,
    cgpa,
    overallStatus,
    backlogs,
    workflowStage: opts.existingResult?.workflowStage ?? 'Draft',
    publishedAt: opts.existingResult?.publishedAt,
    publishedBy: opts.existingResult?.publishedBy,
    auditTrail: opts.existingResult?.auditTrail ?? [
      {
        id: `ea-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        actor: 'Examination Engine',
        fromStage: 'Init',
        toStage: 'Draft',
        note: 'Processed credit-weighted SGPA/CGPA from submitted marks.',
      },
    ],
  };
}

export const WORKFLOW_ORDER: ResultWorkflowStage[] = [
  'Draft',
  'Submitted',
  'Verified',
  'Approved',
  'Published',
];

export function canTransitionResultStage(
  from: ResultWorkflowStage,
  to: ResultWorkflowStage,
  role: UserRole,
): {ok: boolean; error?: string} {
  const fromIdx = WORKFLOW_ORDER.indexOf(from);
  const toIdx = WORKFLOW_ORDER.indexOf(to);
  if (toIdx !== fromIdx + 1) {
    return {ok: false, error: `Invalid workflow jump: ${from} → ${to}. Follow Draft → Submitted → Verified → Approved → Published.`};
  }
  if ((to === 'Approved' || to === 'Published') && role !== 'Super Admin' && role !== 'Campus Admin') {
    return {ok: false, error: `Only authorized administrators (Super Admin / Campus Admin) may transition results to ${to}.`};
  }
  return {ok: true};
}

export function exportMarksToExcelBlob(entries: StudentMarkEntry[], schedule: ExamScheduleItem): Blob {
  const rows = entries.map((e) => ({
    RollNo: e.rollNo,
    StudentName: e.studentName,
    Internal: e.internalMarks ?? '',
    External: e.externalMarks ?? '',
    Practical: e.practicalMarks ?? '',
    Flag: e.flag,
    Remarks: e.remarks,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, schedule.subjectCode.slice(0, 31));
  const out = XLSX.write(wb, {type: 'array', bookType: 'xlsx'});
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function parseMarksExcelFile(file: File): Promise<Array<{
  rollNo: string;
  internalMarks: number | null;
  externalMarks: number | null;
  practicalMarks: number | null;
  flag: StudentMarkEntry['flag'];
}>> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, {type: 'array'});
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  const toNumOrNull = (val: unknown): number | null => {
    if (val === '' || val === null || val === undefined) return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  };
  return raw.map((r) => ({
    rollNo: String(r.RollNo ?? r.rollNo ?? '').trim(),
    internalMarks: toNumOrNull(r.Internal ?? r.internalMarks),
    externalMarks: toNumOrNull(r.External ?? r.externalMarks),
    practicalMarks: toNumOrNull(r.Practical ?? r.practicalMarks),
    flag: (String(r.Flag ?? r.flag ?? 'Normal') === 'Absent'
      ? 'Absent'
      : String(r.Flag ?? r.flag ?? 'Normal') === 'Withheld'
        ? 'Withheld'
        : 'Normal'),
  }));
}

function pdfEsc(input: string): string {
  return String(input ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .slice(0, 105);
}

/**
 * Generates an A4 printable PDF marksheet (595 × 842 pt) with Institution branding,
 * subject credit/grade table, SGPA/CGPA, signature block, and prominent DEMO watermark.
 */
export function buildA4MarksheetPdfBlob(opts: {
  institutionName: string;
  campusName: string;
  result: ProcessedStudentResult;
}): Blob {
  const {institutionName, campusName, result} = opts;
  const c: string[] = [];

  // Diagonal DEMO watermark
  c.push('0.91 0.93 0.96 rg');
  c.push('q 0.766 0.643 -0.643 0.766 95 270 cm BT /F2 44 Tf 0 0 Td (DEMO MARKSHEET - UNOFFICIAL) Tj ET Q');

  // Header band (A4 width 595 pt)
  c.push('0.145 0.388 0.922 rg');
  c.push('32 762 531 60 re f');
  c.push('1 1 1 rg');
  c.push('44 776 34 34 re f');
  c.push('0.145 0.388 0.922 rg');
  c.push('BT /F2 14 Tf 51 788 Td (GV) Tj ET');

  c.push('1 1 1 rg');
  c.push(`BT /F2 15 Tf 90 798 Td (${pdfEsc(institutionName)}) Tj ET`);
  c.push(`BT /F1 9 Tf 90 783 Td (${pdfEsc(campusName + ' | Statement of Grades (A4)')}) Tj ET`);
  c.push('BT /F2 9 Tf 425 796 Td (OFFICIAL TRANSCRIPT) Tj ET');
  c.push(`BT /F1 8 Tf 425 783 Td (${pdfEsc(result.academicSession + ' | ' + result.semester)}) Tj ET`);

  // Demo banner
  c.push('0.996 0.953 0.780 rg');
  c.push('32 736 531 20 re f');
  c.push('0.706 0.325 0.035 rg');
  c.push('BT /F2 8 Tf 115 743 Td (WATERMARK: DEMO MARKSHEET GENERATED FOR EVALUATION - NOT AN OFFICIAL DEGREE CERTIFICATE) Tj ET');

  let y = 710;
  const infoRow = (l1: string, v1: string, l2: string, v2: string) => {
    c.push('0.392 0.455 0.545 rg');
    c.push(`BT /F2 8 Tf 40 ${y} Td (${pdfEsc(l1)}) Tj ET`);
    c.push('0.059 0.090 0.165 rg');
    c.push(`BT /F1 9 Tf 130 ${y} Td (${pdfEsc(v1)}) Tj ET`);
    c.push('0.392 0.455 0.545 rg');
    c.push(`BT /F2 8 Tf 315 ${y} Td (${pdfEsc(l2)}) Tj ET`);
    c.push('0.059 0.090 0.165 rg');
    c.push(`BT /F1 9 Tf 410 ${y} Td (${pdfEsc(v2)}) Tj ET`);
    c.push('0.886 0.910 0.941 RG 0.4 w');
    c.push(`32 ${y - 6} m 563 ${y - 6} l S`);
    y -= 18;
  };
  infoRow('Student Name', result.studentName, 'Roll Number', result.rollNo);
  infoRow('Admission No', result.admissionNo, 'Program', result.program);
  infoRow('Examination', result.examName, 'Semester / Sec', `${result.semester} / ${result.section}`);
  infoRow('Result Status', result.overallStatus, 'Published Date', result.publishedAt ?? 'Draft Preview');

  // Table header
  y -= 12;
  c.push('0.941 0.961 0.996 rg');
  c.push(`32 ${y - 6} 531 22 re f`);
  c.push('0.145 0.388 0.922 rg');
  c.push(`BT /F2 8 Tf 40 ${y} Td (CODE) Tj ET`);
  c.push(`BT /F2 8 Tf 95 ${y} Td (SUBJECT TITLE) Tj ET`);
  c.push(`BT /F2 8 Tf 305 ${y} Td (CR) Tj ET`);
  c.push(`BT /F2 8 Tf 340 ${y} Td (MARKS) Tj ET`);
  c.push(`BT /F2 8 Tf 410 ${y} Td (PCT) Tj ET`);
  c.push(`BT /F2 8 Tf 455 ${y} Td (GRD) Tj ET`);
  c.push(`BT /F2 8 Tf 490 ${y} Td (GP) Tj ET`);
  c.push(`BT /F2 8 Tf 522 ${y} Td (RESULT) Tj ET`);
  y -= 20;

  for (const s of result.subjects) {
    if (y < 140) break;
    c.push('0.059 0.090 0.165 rg');
    c.push(`BT /F2 8 Tf 40 ${y} Td (${pdfEsc(s.subjectCode)}) Tj ET`);
    c.push(`BT /F1 8 Tf 95 ${y} Td (${pdfEsc(s.subjectTitle.slice(0, 34))}) Tj ET`);
    c.push(`BT /F1 8 Tf 305 ${y} Td (${s.credits}) Tj ET`);
    c.push(`BT /F1 8 Tf 340 ${y} Td (${pdfEsc(s.totalObtained !== null ? `${s.totalObtained}/${s.maxTotal}` : s.status)}) Tj ET`);
    c.push(`BT /F1 8 Tf 410 ${y} Td (${pdfEsc(s.percentage !== null ? `${s.percentage.toFixed(1)}%` : '-')}) Tj ET`);
    c.push(`BT /F2 8 Tf 455 ${y} Td (${pdfEsc(s.grade)}) Tj ET`);
    c.push(`BT /F1 8 Tf 490 ${y} Td (${s.gradePoint}) Tj ET`);
    c.push(`BT /F2 8 Tf 522 ${y} Td (${pdfEsc(s.status)}) Tj ET`);
    c.push('0.886 0.910 0.941 RG 0.4 w');
    c.push(`32 ${y - 6} m 563 ${y - 6} l S`);
    y -= 18;
  }

  // Summary box
  y -= 14;
  c.push('0.973 0.980 0.988 rg');
  c.push(`32 ${y - 42} 531 58 re f`);
  c.push('0.059 0.090 0.165 rg');
  c.push(`BT /F2 10 Tf 44 ${y} Td (SGPA: ${result.sgpa.toFixed(2)}     CGPA: ${result.cgpa.toFixed(2)}     Earned Credits: ${result.earnedCredits}/${result.totalCredits}) Tj ET`);
  c.push(`BT /F1 9 Tf 44 ${y - 17} Td (Total Marks: ${result.totalObtainedMarks}/${result.totalMaxMarks} (${result.percentage.toFixed(2)}%)     Overall Result: ${result.overallStatus}) Tj ET`);
  c.push(`BT /F1 8 Tf 44 ${y - 32} Td (${pdfEsc('Backlog Subjects: ' + (result.backlogs.length ? result.backlogs.join(', ') : 'None'))}) Tj ET`);

  // Signature block
  c.push('0.392 0.455 0.545 RG 0.6 w');
  c.push('40 105 m 185 105 l S');
  c.push('405 105 m 555 105 l S');
  c.push('0.059 0.090 0.165 rg');
  c.push('BT /F2 8 Tf 68 92 Td (Prepared By) Tj ET');
  c.push('BT /F2 8 Tf 425 92 Td (Controller of Examinations) Tj ET');

  c.push('0.392 0.455 0.545 rg');
  c.push('BT /F1 7 Tf 32 42 Td (GyanVaniAI Campus · A4 Print Format · Generated under configured grading rules (Example 10-point CBCS scale). DEMO watermark applies.) Tj ET');

  const stream = c.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /MediaBox [0 0 595 842] /Contents 6 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj',
    `6 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], {type: 'application/pdf'});
}

export function computeExamReports(results: ProcessedStudentResult[]) {
  const subjectAgg = new Map<string, {code: string; title: string; faculty: string; count: number; passed: number; sumPct: number}>();
  const semAgg = new Map<string, {semester: string; count: number; passed: number; sumSgpa: number}>();
  const gradeCounts = new Map<string, number>();

  let passCount = 0;
  for (const r of results) {
    if (r.overallStatus === 'Pass') passCount += 1;
    const sem = semAgg.get(r.semester) ?? {semester: r.semester, count: 0, passed: 0, sumSgpa: 0};
    sem.count += 1;
    if (r.overallStatus === 'Pass') sem.passed += 1;
    sem.sumSgpa += r.sgpa;
    semAgg.set(r.semester, sem);

    for (const s of r.subjects) {
      const agg = subjectAgg.get(s.subjectCode) ?? {code: s.subjectCode, title: s.subjectTitle, faculty: s.facultyName, count: 0, passed: 0, sumPct: 0};
      agg.count += 1;
      if (s.passed) agg.passed += 1;
      if (s.percentage !== null) agg.sumPct += s.percentage;
      subjectAgg.set(s.subjectCode, agg);
      gradeCounts.set(s.grade, (gradeCounts.get(s.grade) ?? 0) + 1);
    }
  }

  return {
    passPercent: results.length ? Math.round((passCount * 1000) / results.length) / 10 : 0,
    failedStudents: results.filter((r) => r.overallStatus === 'Fail'),
    topPerformers: [...results].filter((r) => r.overallStatus === 'Pass').sort((a, b) => b.sgpa - a.sgpa).slice(0, 5),
    subjectPerformance: Array.from(subjectAgg.values()).map((x) => ({
      ...x,
      avgPercent: x.count ? Math.round((x.sumPct / x.count) * 10) / 10 : 0,
      passRate: x.count ? Math.round((x.passed * 1000) / x.count) / 10 : 0,
    })),
    semesterPerformance: Array.from(semAgg.values()).map((x) => ({
      ...x,
      avgSgpa: x.count ? Math.round((x.sumSgpa / x.count) * 100) / 100 : 0,
      passRate: x.count ? Math.round((x.passed * 1000) / x.count) / 10 : 0,
    })),
    gradeDistribution: Array.from(gradeCounts.entries()).map(([grade, count]) => ({grade, count})),
  };
}
