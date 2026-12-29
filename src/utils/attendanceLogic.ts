import type {AttendanceCode, AttendanceMap, StudentRecord} from '../types';
import type {
  AttendanceCorrectionRequest,
  AttendanceLiveCounts,
  AttendancePolicy,
  AttendanceSessionEntry,
  AttendanceSessionRecord,
  StudentAttendanceMetrics,
  SubjectAttendanceStat,
} from '../types/attendance';
import {buildCsvContent} from './campusLogic';
import {generateSimplePdfBlob} from './pdfGenerator';

export const PERIOD_OPTIONS = [
  'P1 (09:00)',
  'P2 (10:00)',
  'P3 (11:00)',
  'P4 (12:00)',
  'P5 (14:00)',
  'P6 (15:00)',
  'P7 (16:00)',
];

export function buildSessionKey(params: {
  campusId: string;
  department: string;
  program: string;
  semester: string;
  section: string;
  subjectCode: string;
  date: string;
  period: string;
}): string {
  return [
    params.campusId.trim().toLowerCase(),
    params.department.trim().toLowerCase(),
    params.program.trim().toLowerCase(),
    params.semester.trim().toLowerCase(),
    params.section.trim().toLowerCase(),
    params.subjectCode.trim().toLowerCase(),
    params.date.trim(),
    params.period.trim().toLowerCase(),
  ].join('|');
}

export function findSessionByKey(
  sessions: AttendanceSessionRecord[],
  key: string,
): AttendanceSessionRecord | undefined {
  return sessions.find((s) => s.key === key);
}

export function isFutureDate(dateISO: string, todayISO = new Date().toISOString().slice(0, 10)): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return false;
  return dateISO > todayISO;
}

export function computeCodeCredit(code: AttendanceCode, policy: AttendancePolicy): {attended: number; counted: number} {
  if (code === 'P') return {attended: 1, counted: 1};
  if (code === 'A') return {attended: 0, counted: 1};
  if (code === 'L') return {attended: Math.max(0, Math.min(1, policy.lateWeight)), counted: 1};
  // Excused ('E')
  if (policy.excusedRule === 'exclude') return {attended: 0, counted: 0};
  if (policy.excusedRule === 'absent') return {attended: 0, counted: 1};
  return {attended: 1, counted: 1};
}

/**
 * Exact formula for consecutive classes a student must attend without absence
 * to reach `thresholdPercent`:
 *   (effectivePresent + x) / (conducted + x) >= t
 *   x >= (t * conducted - effectivePresent) / (1 - t)
 * Safe for conducted === 0 and t >= 100.
 */
export function computeAdditionalConsecutiveClasses(
  effectivePresent: number,
  conducted: number,
  thresholdPercent: number,
): number {
  if (conducted <= 0) return 0;
  const t = Math.max(0, Math.min(1, thresholdPercent / 100));
  if (effectivePresent / conducted >= t) return 0;
  if (t >= 1) return Number.POSITIVE_INFINITY;
  const needed = Math.ceil((t * conducted - effectivePresent) / (1 - t));
  return Math.max(0, needed);
}

export function computeClassAttendanceLiveCounts(
  entries: Record<string, AttendanceSessionEntry>,
  studentIds: string[],
  policy: AttendancePolicy,
): AttendanceLiveCounts {
  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;
  let unmarked = 0;
  let attendedSum = 0;
  let countedSum = 0;

  for (const sid of studentIds) {
    const entry = entries[sid];
    if (!entry) {
      unmarked += 1;
      continue;
    }
    if (entry.status === 'P') present += 1;
    else if (entry.status === 'A') absent += 1;
    else if (entry.status === 'L') late += 1;
    else if (entry.status === 'E') excused += 1;
    const credit = computeCodeCredit(entry.status, policy);
    attendedSum += credit.attended;
    countedSum += credit.counted;
  }

  const liveRate = countedSum > 0 ? Math.round((attendedSum / countedSum) * 1000) / 10 : 0;
  return {
    total: studentIds.length,
    present,
    absent,
    late,
    excused,
    unmarked,
    liveRate,
  };
}

export function computeStudentAttendanceMetrics(
  studentId: string,
  sessions: AttendanceSessionRecord[],
  policy: AttendancePolicy,
): StudentAttendanceMetrics {
  const countedSessions = sessions.filter((s) => s.status === 'Submitted' || s.status === 'Locked');

  let conducted = 0;
  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;
  let effectivePresent = 0;
  let countedDenominator = 0;

  const subjectMap = new Map<
    string,
    {
      subjectCode: string;
      subjectTitle: string;
      conducted: number;
      present: number;
      absent: number;
      late: number;
      excused: number;
      effectivePresent: number;
      countedDenom: number;
    }
  >();

  for (const sess of countedSessions) {
    const entry = sess.entries[studentId];
    if (!entry) continue;

    conducted += 1;
    if (entry.status === 'P') present += 1;
    else if (entry.status === 'A') absent += 1;
    else if (entry.status === 'L') late += 1;
    else if (entry.status === 'E') excused += 1;

    const credit = computeCodeCredit(entry.status, policy);
    effectivePresent += credit.attended;
    countedDenominator += credit.counted;

    const key = sess.subjectCode;
    const cur = subjectMap.get(key) ?? {
      subjectCode: sess.subjectCode,
      subjectTitle: sess.subjectTitle,
      conducted: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      effectivePresent: 0,
      countedDenom: 0,
    };
    cur.conducted += 1;
    if (entry.status === 'P') cur.present += 1;
    else if (entry.status === 'A') cur.absent += 1;
    else if (entry.status === 'L') cur.late += 1;
    else if (entry.status === 'E') cur.excused += 1;
    cur.effectivePresent += credit.attended;
    cur.countedDenom += credit.counted;
    subjectMap.set(key, cur);
  }

  const percentage =
    countedDenominator > 0 ? Math.round((effectivePresent / countedDenominator) * 1000) / 10 : 0;
  const isShort = countedDenominator > 0 && percentage < policy.thresholdPercent;
  const additionalNeeded =
    countedDenominator > 0
      ? computeAdditionalConsecutiveClasses(effectivePresent, countedDenominator, policy.thresholdPercent)
      : 0;

  const bySubject: SubjectAttendanceStat[] = Array.from(subjectMap.values())
    .map((s) => {
      const pct = s.countedDenom > 0 ? Math.round((s.effectivePresent / s.countedDenom) * 1000) / 10 : 0;
      return {
        subjectCode: s.subjectCode,
        subjectTitle: s.subjectTitle,
        conducted: s.conducted,
        present: s.present,
        absent: s.absent,
        late: s.late,
        excused: s.excused,
        effectivePresent: Math.round(s.effectivePresent * 10) / 10,
        percentage: pct,
        isShort: s.countedDenom > 0 && pct < policy.thresholdPercent,
        additionalNeeded:
          s.countedDenom > 0
            ? computeAdditionalConsecutiveClasses(s.effectivePresent, s.countedDenom, policy.thresholdPercent)
            : 0,
      };
    })
    .sort((a, b) => a.percentage - b.percentage);

  return {
    studentId,
    conducted,
    present,
    absent,
    late,
    excused,
    effectivePresent: Math.round(effectivePresent * 10) / 10,
    percentage,
    isShort,
    additionalNeeded,
    bySubject,
  };
}

export function applyCorrectionToSessions(
  sessions: AttendanceSessionRecord[],
  req: AttendanceCorrectionRequest,
  actor: string,
): AttendanceSessionRecord[] {
  const nowIso = new Date().toISOString();
  return sessions.map((sess) => {
    const matches =
      (req.sessionId && sess.id === req.sessionId) ||
      (sess.date === req.date &&
        sess.subjectCode === req.subjectCode &&
        sess.period === req.period &&
        Boolean(sess.entries[req.studentId]));
    if (!matches) return sess;

    const existingEntry = sess.entries[req.studentId];
    return {
      ...sess,
      editedAt: nowIso,
      editedBy: actor,
      updatedAt: nowIso,
      entries: {
        ...sess.entries,
        [req.studentId]: {
          studentId: req.studentId,
          status: req.toCode,
          remarks: existingEntry?.remarks
            ? `${existingEntry.remarks} | Corr: ${req.fromCode}→${req.toCode}`
            : `Corrected ${req.fromCode}→${req.toCode} (${req.id})`,
        },
      },
    };
  });
}

export function syncStudentsAttendanceRates(
  students: StudentRecord[],
  sessions: AttendanceSessionRecord[],
  policy: AttendancePolicy,
): StudentRecord[] {
  return students.map((stu) => {
    const metrics = computeStudentAttendanceMetrics(stu.id, sessions, policy);
    if (metrics.conducted === 0) return stu;
    const byCode = new Map(metrics.bySubject.map((sub) => [sub.subjectCode, sub.percentage]));
    const updatedCourses = stu.courses.map((c) => {
      const next = byCode.get(c.code);
      return next !== undefined ? {...c, attendance: Math.round(next)} : c;
    });
    return {
      ...stu,
      attendanceRate: Math.round(metrics.percentage * 10) / 10,
      courses: updatedCourses,
    };
  });
}

export function syncSessionsToLegacyAttendanceMap(
  sessions: AttendanceSessionRecord[],
  existing: AttendanceMap,
): AttendanceMap {
  const next: AttendanceMap = {...existing};
  for (const sess of sessions) {
    if (sess.status === 'Draft') continue;
    for (const [studentId, entry] of Object.entries(sess.entries)) {
      next[`${sess.date}::${studentId}`] = entry.status;
    }
  }
  return next;
}

export function buildDepartmentCompliance(
  students: StudentRecord[],
  sessions: AttendanceSessionRecord[],
  policy: AttendancePolicy,
): Array<{department: string; rate: number; shortCount: number; students: number}> {
  const map = new Map<string, {sum: number; count: number; shortCount: number}>();
  for (const stu of students) {
    const metrics = computeStudentAttendanceMetrics(stu.id, sessions, policy);
    const rate = metrics.conducted > 0 ? metrics.percentage : stu.attendanceRate;
    const cur = map.get(stu.department) ?? {sum: 0, count: 0, shortCount: 0};
    cur.sum += rate;
    cur.count += 1;
    if (rate < policy.thresholdPercent) cur.shortCount += 1;
    map.set(stu.department, cur);
  }
  return Array.from(map.entries()).map(([department, v]) => ({
    department,
    rate: v.count > 0 ? Math.round((v.sum / v.count) * 10) / 10 : 0,
    shortCount: v.shortCount,
    students: v.count,
  }));
}

export function buildDailyTrendData(
  sessions: AttendanceSessionRecord[],
  policy: AttendancePolicy,
): Array<{date: string; shortDate: string; rate: number; present: number; absent: number; late: number}> {
  const submitted = sessions.filter((s) => s.status === 'Submitted' || s.status === 'Locked');
  const byDate = new Map<string, {attended: number; counted: number; present: number; absent: number; late: number}>();
  for (const sess of submitted) {
    const cur = byDate.get(sess.date) ?? {attended: 0, counted: 0, present: 0, absent: 0, late: 0};
    for (const entry of Object.values(sess.entries)) {
      const credit = computeCodeCredit(entry.status, policy);
      cur.attended += credit.attended;
      cur.counted += credit.counted;
      if (entry.status === 'P') cur.present += 1;
      else if (entry.status === 'A') cur.absent += 1;
      else if (entry.status === 'L') cur.late += 1;
    }
    byDate.set(sess.date, cur);
  }
  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({
      date,
      shortDate: date.slice(5),
      rate: v.counted > 0 ? Math.round((v.attended / v.counted) * 1000) / 10 : 0,
      present: v.present,
      absent: v.absent,
      late: v.late,
    }));
}

export function buildWhatsAppReminderText(
  student: StudentRecord,
  metric: StudentAttendanceMetrics,
  policy: AttendancePolicy,
  institutionName: string,
): string {
  const needed = Number.isFinite(metric.additionalNeeded)
    ? `${metric.additionalNeeded} consecutive class(es)`
    : 'regular attendance immediately';
  return `Dear ${student.guardianName || student.name}, this is an attendance alert from ${institutionName}. ${student.name} (${student.rollNo}) currently has ${metric.percentage.toFixed(1)}% attendance (${metric.effectivePresent}/${metric.conducted} classes), which is below the required ${policy.thresholdPercent}% minimum. Please ensure attendance for the next ${needed} to restore eligibility.`;
}

export function buildShortageWarningLetterPdfBlob(
  student: StudentRecord,
  metric: StudentAttendanceMetrics,
  policy: AttendancePolicy,
  institutionName: string,
): Blob {
  const lines = [
    `OFFICIAL ATTENDANCE SHORTAGE WARNING NOTICE`,
    `Institution: ${institutionName}`,
    `Issue Date: ${new Date().toISOString().slice(0, 10)}`,
    `------------------------------------------------------------`,
    `To: ${student.name} (Roll No: ${student.rollNo})`,
    `Guardian: ${student.guardianName} (${student.guardianPhone})`,
    `Program: ${student.program} | ${student.semester} | Section ${student.section}`,
    `Department: ${student.department}`,
    `------------------------------------------------------------`,
    `SUMMARY OF ATTENDANCE`,
    `Required Minimum Threshold: ${policy.thresholdPercent}%`,
    `Current Attendance: ${metric.percentage.toFixed(1)}%`,
    `Classes Conducted: ${metric.conducted}`,
    `Present: ${metric.present} | Late: ${metric.late} | Excused: ${metric.excused} | Absent: ${metric.absent}`,
    `Effective Present Credits: ${metric.effectivePresent}`,
    `Consecutive Classes Needed to Reach ${policy.thresholdPercent}%: ${Number.isFinite(metric.additionalNeeded) ? metric.additionalNeeded : 'N/A'}`,
    `------------------------------------------------------------`,
    `SUBJECT-WISE BREAKDOWN`,
    ...metric.bySubject.map(
      (s) =>
        `${s.subjectCode} ${s.subjectTitle}: ${s.percentage.toFixed(1)}% (${s.present}P/${s.absent}A/${s.late}L/${s.excused}E) ${s.isShort ? '[SHORT]' : '[OK]'}`,
    ),
    `------------------------------------------------------------`,
    `Action Required: Please meet your Faculty Advisor within 5 working days`,
    `and ensure consistent attendance in upcoming sessions to remain eligible`,
    `for end-semester examinations.`,
  ];
  return generateSimplePdfBlob(`Attendance Warning - ${student.rollNo}`, lines);
}

export function buildAttendanceReportPdfBlob(
  title: string,
  rows: Array<{rollNo: string; name: string; department: string; conducted: number; percentage: number; needed: number; status: string}>,
  policy: AttendancePolicy,
  institutionName: string,
): Blob {
  const lines = [
    title.toUpperCase(),
    `Institution: ${institutionName}`,
    `Generated: ${new Date().toISOString().slice(0, 10)}`,
    `Policy: Threshold ${policy.thresholdPercent}% | Late=${policy.lateWeight}x | Excused=${policy.excusedRule}`,
    `------------------------------------------------------------`,
    `ROLL        | STUDENT             | CLASSES | ATT %  | NEED | STATUS`,
    ...rows.map(
      (r) =>
        `${r.rollNo.padEnd(11)} | ${r.name.slice(0, 19).padEnd(19)} | ${String(r.conducted).padStart(7)} | ${r.percentage.toFixed(1).padStart(5)}% | ${String(r.needed).padStart(4)} | ${r.status}`,
    ),
  ];
  return generateSimplePdfBlob(title, lines);
}

export function buildShortageCsvBlob(
  rows: Array<{
    rollNo: string;
    name: string;
    department: string;
    program: string;
    conducted: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
    percentage: number;
    threshold: number;
    additionalNeeded: number;
  }>,
): Blob {
  const csv = buildCsvContent(
    [
      'Roll No',
      'Student Name',
      'Department',
      'Program',
      'Conducted',
      'Present',
      'Absent',
      'Late',
      'Excused',
      'Current %',
      'Required %',
      'Consecutive Classes Needed',
    ],
    rows.map((r) => [
      r.rollNo,
      r.name,
      r.department,
      r.program,
      r.conducted,
      r.present,
      r.absent,
      r.late,
      r.excused,
      `${r.percentage.toFixed(1)}%`,
      `${r.threshold}%`,
      r.additionalNeeded,
    ]),
  );
  return new Blob([csv], {type: 'text/csv;charset=utf-8;'});
}
