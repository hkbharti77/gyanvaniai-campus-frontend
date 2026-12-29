import type {AttendanceCode, StudentRecord} from '../types';
import type {
  AttendanceCorrectionRequest,
  AttendanceSessionEntry,
  AttendanceSessionRecord,
} from '../types/attendance';
import {buildSessionKey} from '../utils/attendanceLogic';

const SEED_DATES = [
  '2026-12-08',
  '2026-12-10',
  '2026-12-12',
  '2026-12-15',
  '2026-12-17',
  '2026-12-19',
  '2026-12-22',
  '2026-12-24',
  '2026-12-26',
  '2026-12-27',
];

export function buildInitialAttendanceSessions(students: StudentRecord[]): AttendanceSessionRecord[] {
  const sessions: AttendanceSessionRecord[] = [];
  const csStudents = students.filter((s) => s.department === 'Computer Science');
  const otherGroups = new Map<string, StudentRecord[]>();
  for (const stu of students) {
    if (stu.department === 'Computer Science') continue;
    const key = `${stu.campusId}|${stu.department}|${stu.program}|${stu.semester}|${stu.section}`;
    const arr = otherGroups.get(key) ?? [];
    arr.push(stu);
    otherGroups.set(key, arr);
  }

  // Build deterministic CS sessions across 2 subjects for rich register & shortage testing
  const csSubjects = [
    {code: 'CS-301', title: 'Algorithms & Complexity', period: 'P1 (09:00)', faculty: 'Dr. Kavita Rao'},
    {code: 'CS-304', title: 'Database Systems', period: 'P3 (11:00)', faculty: 'Prof. Nikhil Verma'},
  ];

  csSubjects.forEach((sub, sIdx) => {
    SEED_DATES.forEach((date, dIdx) => {
      const entries: Record<string, AttendanceSessionEntry> = {};
      csStudents.forEach((stu, stuIdx) => {
        // Make 2nd student intentionally low attendance (< 75%) so Short Attendance shines
        let code: AttendanceCode = 'P';
        let remarks = '';
        if (stu.attendanceRate < 80 || (stuIdx === 1 && sIdx === 0)) {
          if ((dIdx + stuIdx) % 3 === 0 || (dIdx + sIdx) % 4 === 1) {
            code = 'A';
            remarks = 'Unexcused absence';
          } else if (dIdx === 5) {
            code = 'L';
            remarks = 'Arrived 15 mins late';
          }
        } else if (dIdx === 3 && stuIdx === 2) {
          code = 'L';
          remarks = 'Lab transition delay';
        } else if (dIdx === 6 && stuIdx === 0) {
          code = 'E';
          remarks = 'Inter-college hackathon';
        } else if (dIdx === 4 && stuIdx === 3) {
          code = 'A';
          remarks = 'Fever reported';
        }
        entries[stu.id] = {studentId: stu.id, status: code, remarks};
      });
      const first = csStudents[0];
      if (!first) return;
      const key = buildSessionKey({
        campusId: first.campusId,
        department: first.department,
        program: first.program,
        semester: first.semester,
        section: first.section,
        subjectCode: sub.code,
        date,
        period: sub.period,
      });
      sessions.push({
        id: `att-cs-${sIdx}-${dIdx}`,
        key,
        campusId: first.campusId,
        department: first.department,
        program: first.program,
        session: '2026–27',
        semester: first.semester,
        section: first.section,
        subjectCode: sub.code,
        subjectTitle: sub.title,
        facultyName: sub.faculty,
        date,
        period: sub.period,
        status: dIdx < 6 ? 'Locked' : 'Submitted',
        submittedAt: `${date}T10:15:00Z`,
        submittedBy: sub.faculty,
        lockedAt: dIdx < 6 ? `${date}T17:00:00Z` : undefined,
        lockedBy: dIdx < 6 ? 'Campus Admin' : undefined,
        entries,
        updatedAt: `${date}T10:15:00Z`,
      });
    });
  });

  // Build deterministic sessions for other departments so department charts & register stay live
  let groupCounter = 0;
  for (const [, groupStudents] of otherGroups.entries()) {
    const first = groupStudents[0];
    if (!first) continue;
    const subCode = first.courses[0]?.code ?? `${first.department.slice(0, 2).toUpperCase()}-201`;
    const subTitle = first.courses[0]?.title ?? `${first.department} Core Studio`;
    const fac = first.courses[0]?.instructor ?? 'Dr. Meera Iyer';
    SEED_DATES.slice(2).forEach((date, dIdx) => {
      const entries: Record<string, AttendanceSessionEntry> = {};
      groupStudents.forEach((stu, stuIdx) => {
        let code: AttendanceCode = 'P';
        let remarks = '';
        if (stu.attendanceRate < 80 && dIdx % 2 === 0) {
          code = 'A';
          remarks = 'Absent - follow up required';
        } else if ((dIdx + stuIdx + groupCounter) % 7 === 0) {
          code = 'A';
          remarks = 'Personal leave';
        } else if ((dIdx + stuIdx) % 9 === 0) {
          code = 'L';
          remarks = 'Late by 10 min';
        }
        entries[stu.id] = {studentId: stu.id, status: code, remarks};
      });
      const key = buildSessionKey({
        campusId: first.campusId,
        department: first.department,
        program: first.program,
        semester: first.semester,
        section: first.section,
        subjectCode: subCode,
        date,
        period: 'P2 (10:00)',
      });
      sessions.push({
        id: `att-g${groupCounter}-${dIdx}`,
        key,
        campusId: first.campusId,
        department: first.department,
        program: first.program,
        session: '2026–27',
        semester: first.semester,
        section: first.section,
        subjectCode: subCode,
        subjectTitle: subTitle,
        facultyName: fac,
        date,
        period: 'P2 (10:00)',
        status: dIdx < 4 ? 'Locked' : 'Submitted',
        submittedAt: `${date}T11:10:00Z`,
        submittedBy: fac,
        lockedAt: dIdx < 4 ? `${date}T17:30:00Z` : undefined,
        lockedBy: dIdx < 4 ? 'Campus Admin' : undefined,
        entries,
        updatedAt: `${date}T11:10:00Z`,
      });
    });
    groupCounter += 1;
  }

  return sessions.sort((a, b) => b.date.localeCompare(a.date));
}

export function buildInitialCorrectionRequests(students: StudentRecord[]): AttendanceCorrectionRequest[] {
  const s1 = students[0];
  const s2 = students[1] ?? s1;
  const s3 = students[3] ?? s1;
  if (!s1) return [];
  return [
    {
      id: 'cor-201',
      studentId: s2.id,
      studentName: s2.name,
      rollNo: s2.rollNo,
      subjectCode: 'CS-301',
      subjectTitle: 'Algorithms & Complexity',
      date: '2026-12-24',
      period: 'P1 (09:00)',
      fromCode: 'A',
      toCode: 'E',
      reason: 'Medical certificate verified by Campus Clinic (viral fever).',
      requestedBy: 'Dr. Kavita Rao',
      requestedAt: '2026-12-25 10:12',
      status: 'Pending',
      auditTrail: [
        {
          id: 'aud-1',
          timestamp: '2026-12-25 10:12',
          actor: 'Dr. Kavita Rao',
          action: 'Requested',
          note: 'Attached clinic slip #MED-4418',
        },
      ],
    },
    {
      id: 'cor-202',
      studentId: s3.id,
      studentName: s3.name,
      rollNo: s3.rollNo,
      subjectCode: 'CS-301',
      subjectTitle: 'Algorithms & Complexity',
      date: '2026-12-17',
      period: 'P1 (09:00)',
      fromCode: 'A',
      toCode: 'P',
      reason: 'Student was representing campus at Smart India Hackathon briefing.',
      requestedBy: 'Prof. Nikhil Verma',
      requestedAt: '2026-12-18 09:40',
      reviewedBy: 'Campus Admin',
      reviewedAt: '2026-12-18 14:22',
      reviewNote: 'Confirmed with Placement Cell roster.',
      status: 'Approved',
      auditTrail: [
        {id: 'aud-2', timestamp: '2026-12-18 09:40', actor: 'Prof. Nikhil Verma', action: 'Requested'},
        {id: 'aud-3', timestamp: '2026-12-18 14:22', actor: 'Campus Admin', action: 'Approved', note: 'Confirmed with Placement Cell roster.'},
        {id: 'aud-4', timestamp: '2026-12-18 14:22', actor: 'System', action: 'Session Updated', note: 'Changed A → P in CS-301 register'},
      ],
    },
    {
      id: 'cor-203',
      studentId: s1.id,
      studentName: s1.name,
      rollNo: s1.rollNo,
      subjectCode: 'CS-304',
      subjectTitle: 'Database Systems',
      date: '2026-12-12',
      period: 'P3 (11:00)',
      fromCode: 'L',
      toCode: 'P',
      reason: 'Late arrival claim without supporting bus delay pass.',
      requestedBy: 'Dr. Kavita Rao',
      requestedAt: '2026-12-13 11:05',
      reviewedBy: 'Campus Admin',
      reviewedAt: '2026-12-14 09:15',
      reviewNote: 'No transit delay documentation provided.',
      status: 'Rejected',
      auditTrail: [
        {id: 'aud-5', timestamp: '2026-12-13 11:05', actor: 'Dr. Kavita Rao', action: 'Requested'},
        {id: 'aud-6', timestamp: '2026-12-14 09:15', actor: 'Campus Admin', action: 'Rejected', note: 'No transit delay documentation provided.'},
      ],
    },
  ];
}
