import * as XLSX from 'xlsx';
import type {CampusId, StudentRecord} from '../types';

export const SIS_IMPORT_FIELDS = [
  {key: 'name', label: 'Student Name', required: true},
  {key: 'email', label: 'Email Address', required: true},
  {key: 'phone', label: 'Mobile Number', required: true},
  {key: 'admissionNo', label: 'Admission Number', required: false},
  {key: 'rollNo', label: 'Roll Number', required: false},
  {key: 'program', label: 'Program', required: true},
  {key: 'department', label: 'Department', required: false},
  {key: 'semester', label: 'Semester', required: false},
  {key: 'section', label: 'Section', required: false},
  {key: 'campusId', label: 'Campus Code (main/north/science)', required: false},
  {key: 'guardianName', label: 'Guardian Name', required: false},
  {key: 'guardianPhone', label: 'Guardian Phone', required: false},
] as const;

export type SisImportFieldKey = (typeof SIS_IMPORT_FIELDS)[number]['key'];

export interface ValidatedImportRow {
  rowIndex: number;
  data: Record<SisImportFieldKey, string>;
  errors: string[];
  isDuplicate: boolean;
}

export interface ImportValidationResult {
  validRows: ValidatedImportRow[];
  failedRows: ValidatedImportRow[];
}

export function autoMapColumns(headers: string[]): Record<SisImportFieldKey, string> {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const find = (aliases: string[]) =>
    headers.find((h) => aliases.some((a) => norm(h) === a || norm(h).includes(a))) ?? '';
  return {
    name: find(['studentname', 'fullname', 'name']),
    email: find(['email', 'emailaddress']),
    phone: find(['mobile', 'phone', 'contact']),
    admissionNo: find(['admissionno', 'admissionnumber', 'admno']),
    rollNo: find(['rollno', 'rollnumber', 'roll']),
    program: find(['program', 'course']),
    department: find(['department', 'dept']),
    semester: find(['semester', 'sem']),
    section: find(['section', 'sec']),
    campusId: find(['campus', 'campusid', 'campuscode']),
    guardianName: find(['guardianname', 'parentname', 'fathername']),
    guardianPhone: find(['guardianphone', 'parentphone', 'fathermobile']),
  };
}

export function validateImportRows(
  rawRows: Array<Record<string, unknown>>,
  mapping: Record<SisImportFieldKey, string>,
  existingStudents: StudentRecord[],
): ImportValidationResult {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const existingEmails = new Set(existingStudents.map((s) => s.email.trim().toLowerCase()));
  const existingRolls = new Set(existingStudents.map((s) => s.rollNo.trim().toUpperCase()));
  const existingAdmissions = new Set(
    existingStudents.map((s) => (s.admissionNo ?? s.rollNo).trim().toUpperCase()),
  );

  const seenEmails = new Set<string>();
  const seenRolls = new Set<string>();

  const validRows: ValidatedImportRow[] = [];
  const failedRows: ValidatedImportRow[] = [];

  rawRows.forEach((raw, idx) => {
    const getVal = (key: SisImportFieldKey) => {
      const col = mapping[key];
      if (!col) return '';
      return String(raw[col] ?? '').trim();
    };

    const data: Record<SisImportFieldKey, string> = {
      name: getVal('name'),
      email: getVal('email'),
      phone: getVal('phone'),
      admissionNo: getVal('admissionNo'),
      rollNo: getVal('rollNo'),
      program: getVal('program'),
      department: getVal('department') || 'Computer Science',
      semester: getVal('semester') || 'Sem 1',
      section: getVal('section') || 'A',
      campusId: getVal('campusId').toLowerCase() || 'main',
      guardianName: getVal('guardianName') || 'Pending Record',
      guardianPhone: getVal('guardianPhone') || '—',
    };

    const errors: string[] = [];
    let isDuplicate = false;

    if (!data.name) errors.push('Missing student name');
    if (!emailRegex.test(data.email)) errors.push('Invalid email address');
    if (data.phone.replace(/\D/g, '').length < 10) errors.push('Phone must have at least 10 digits');
    if (!data.program) errors.push('Missing program');

    const normEmail = data.email.toLowerCase();
    const normRoll = data.rollNo.toUpperCase();
    const normAdm = data.admissionNo.toUpperCase();

    if (normEmail && (existingEmails.has(normEmail) || seenEmails.has(normEmail))) {
      errors.push('Duplicate email detected');
      isDuplicate = true;
    }
    if (normRoll && (existingRolls.has(normRoll) || seenRolls.has(normRoll))) {
      errors.push('Duplicate roll number detected');
      isDuplicate = true;
    }
    if (normAdm && existingAdmissions.has(normAdm)) {
      errors.push('Duplicate admission number detected');
      isDuplicate = true;
    }

    if (errors.length === 0) {
      if (normEmail) seenEmails.add(normEmail);
      if (normRoll) seenRolls.add(normRoll);
      validRows.push({rowIndex: idx + 2, data, errors, isDuplicate});
    } else {
      failedRows.push({rowIndex: idx + 2, data, errors, isDuplicate});
    }
  });

  return {validRows, failedRows};
}

export function buildStudentsFromValidRows(
  rows: ValidatedImportRow[],
  startIndex = 500,
): StudentRecord[] {
  const today = new Date().toISOString().slice(0, 10);
  return rows.map((row, idx) => {
    const seq = String(startIndex + idx + 1).padStart(4, '0');
    const campusRaw = row.data.campusId;
    const campusId: Exclude<CampusId, 'all'> =
      campusRaw === 'north' || campusRaw === 'science' ? campusRaw : 'main';
    const rollNo = row.data.rollNo || `GV-27-${seq}`;
    const admissionNo = row.data.admissionNo || `ADM-2027-${seq}`;
    return {
      id: `stu-imp-${Date.now()}-${idx}`,
      rollNo,
      admissionNo,
      registrationNo: `REG-27-${seq}`,
      name: row.data.name,
      email: row.data.email,
      phone: row.data.phone,
      campusId,
      program: row.data.program,
      department: row.data.department,
      semester: row.data.semester,
      section: row.data.section,
      batch: '2026–30',
      admissionSession: '2026–27',
      academicSession: '2026–27',
      admissionType: 'Regular',
      status: 'Active',
      attendanceRate: 100,
      gpa: 0,
      feeTotal: 6400,
      feePaid: 0,
      feeStatus: 'Pending',
      enrolledDate: today,
      guardianName: row.data.guardianName,
      guardianPhone: row.data.guardianPhone,
      guardianRelation: 'Parent',
      address: 'Bulk Import Record',
      dob: '2006-01-01',
      gender: '—',
      activities: [],
      documents: [],
      notes: [],
      courses: [],
      semesterHistory: [],
      activityLogs: [
        {
          id: `slog-${Date.now()}-${idx}`,
          timestamp: today,
          actor: 'Bulk Import',
          action: `Imported student record (${admissionNo})`,
          module: 'SIS Import',
        },
      ],
    };
  });
}

export function buildSisTemplateBlob(): Blob {
  const rows = [
    {
      'Student Name': 'Riya Deshpande',
      'Email Address': 'riya.deshpande@example.com',
      'Mobile Number': '+91 98450 44120',
      'Admission Number': 'ADM-2027-0601',
      'Roll Number': 'GV-27-0601',
      Program: 'B.Tech Computer Science',
      Department: 'Computer Science',
      Semester: 'Sem 1',
      Section: 'A',
      'Campus Code': 'main',
      'Guardian Name': 'Anand Deshpande',
      'Guardian Phone': '+91 98450 44121',
    },
    {
      'Student Name': 'Siddharth Verma',
      'Email Address': 'siddharth.verma@example.com',
      'Mobile Number': '+91 98201 77812',
      'Admission Number': 'ADM-2027-0602',
      'Roll Number': 'GV-27-0602',
      Program: 'M.Sc Data Science',
      Department: 'Computer Science',
      Semester: 'Sem 1',
      Section: 'A',
      'Campus Code': 'main',
      'Guardian Name': 'Rajeev Verma',
      'Guardian Phone': '+91 98201 77810',
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Students Template');
  const out = XLSX.write(wb, {type: 'array', bookType: 'xlsx'});
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function buildFailedRowsBlob(failedRows: ValidatedImportRow[]): Blob {
  const rows = failedRows.map((r) => ({
    'Excel Row': r.rowIndex,
    'Student Name': r.data.name,
    'Email Address': r.data.email,
    'Mobile Number': r.data.phone,
    Program: r.data.program,
    'Admission Number': r.data.admissionNo,
    'Roll Number': r.data.rollNo,
    Errors: r.errors.join('; '),
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Failed Rows');
  const out = XLSX.write(wb, {type: 'array', bookType: 'xlsx'});
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function parseSpreadsheetBuffer(buffer: ArrayBuffer): {
  headers: string[];
  rows: Array<Record<string, unknown>>;
} {
  const wb = XLSX.read(buffer, {type: 'array'});
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return {headers: [], rows: []};
  const ws = wb.Sheets[firstSheet];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {defval: ''});
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  return {headers, rows};
}

/**
 * Promotes selected students to targetSemester while preserving previous semester records in semesterHistory.
 */
export function promoteStudentsWithHistory(
  students: StudentRecord[],
  selectedIds: Set<string>,
  targetSemester: string,
  sessionLabel: string,
  actorName: string,
): StudentRecord[] {
  const today = new Date().toISOString().slice(0, 10);
  return students.map((stu) => {
    if (!selectedIds.has(stu.id)) return stu;
    const prevSem = stu.semester;
    if (prevSem === targetSemester) return stu;
    const historyEntry = {
      id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      semester: prevSem,
      session: stu.academicSession ?? sessionLabel,
      section: stu.section,
      gpa: stu.gpa,
      attendanceRate: stu.attendanceRate,
      promotedAt: today,
      promotedBy: actorName,
      status: 'Promoted' as const,
    };
    const logEntry = {
      id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: today,
      actor: actorName,
      action: `Promoted from ${prevSem} to ${targetSemester} (${sessionLabel})`,
      module: 'Student Promotion',
    };
    return {
      ...stu,
      semester: targetSemester,
      academicSession: sessionLabel,
      semesterHistory: [historyEntry, ...(stu.semesterHistory ?? [])],
      activityLogs: [logEntry, ...(stu.activityLogs ?? [])],
    };
  });
}

/**
 * Deterministic 21x21 QR-style matrix containing finder patterns + hash bits for non-sensitive demo IDs.
 */
export function generateDeterministicQrMatrix(payload: string, size = 21): boolean[][] {
  const matrix: boolean[][] = Array.from({length: size}, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({length: size}, () => Array(size).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        reserved[rr][cc] = true;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6);
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[rr][cc] = inOuter || inInner;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    reserved[6][i] = true;
    matrix[6][i] = i % 2 === 0;
    reserved[i][6] = true;
    matrix[i][6] = i % 2 === 0;
  }

  // Deterministic bit fill from payload hash
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (reserved[r][c]) continue;
      hash ^= (r * 31 + c * 17) ^ payload.charCodeAt((r + c) % Math.max(1, payload.length));
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (hash & 1) === 1;
    }
  }
  return matrix;
}

function pdfSafe(v: string): string {
  return String(v ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .slice(0, 100);
}

function compilePdfBlob(pageStreams: string[]): Blob {
  const objects: string[] = [];
  const pageIds: number[] = [];
  // 1=Catalog, 2=Pages, 3=Helvetica, 4=Helvetica-Bold
  let nextId = 5;
  const pageEntries: Array<{pageId: number; contentId: number; stream: string}> = [];

  for (const stream of pageStreams) {
    const pageId = nextId++;
    const contentId = nextId++;
    pageIds.push(pageId);
    pageEntries.push({pageId, contentId, stream});
  }

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>\nendobj`);
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj');

  for (const entry of pageEntries) {
    objects.push(
      `${entry.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /MediaBox [0 0 612 792] /Contents ${entry.contentId} 0 R >>\nendobj`,
    );
    objects.push(
      `${entry.contentId} 0 obj\n<< /Length ${entry.stream.length} >>\nstream\n${entry.stream}\nendstream\nendobj`,
    );
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new Blob([pdf], {type: 'application/pdf'});
}

/**
 * Generates printable Student ID Cards PDF (4 cards per page) with institution header, photo monogram, details & QR code.
 */
export function buildStudentIdCardsPdfBlob(
  cards: StudentRecord[],
  institutionName = 'GyanVaniAI Campus',
  sessionLabel = '2026–27',
): Blob {
  const streams: string[] = [];
  const perPage = 4;

  for (let p = 0; p < cards.length; p += perPage) {
    const chunk = cards.slice(p, p + perPage);
    const cmds: string[] = [];
    cmds.push('0.392 0.455 0.545 rg BT /F1 9 Tf 36 762 Td (' + pdfSafe(`${institutionName} - Printable Student ID Cards (${sessionLabel})`) + ') Tj ET');

    chunk.forEach((stu, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 36 + col * 280;
      const y = 550 - row * 225;
      const w = 258;
      const h = 175;
      const admNo = stu.admissionNo ?? stu.rollNo;
      const qrPayload = `GV-DEMO-ID|${admNo}`;
      const qr = generateDeterministicQrMatrix(qrPayload, 21);

      // Card border & header
      cmds.push('1 1 1 rg');
      cmds.push(`${x} ${y} ${w} ${h} re f`);
      cmds.push('0.796 0.835 0.882 RG 0.8 w');
      cmds.push(`${x} ${y} ${w} ${h} re S`);
      cmds.push('0.145 0.388 0.922 rg');
      cmds.push(`${x} ${y + h - 36} ${w} 36 re f`);

      cmds.push('1 1 1 rg');
      cmds.push(`BT /F2 10 Tf ${x + 12} ${y + h - 17} Td (${pdfSafe(institutionName)}) Tj ET`);
      cmds.push(`BT /F1 7 Tf ${x + 12} ${y + h - 28} Td (STUDENT IDENTITY CARD · ${pdfSafe(sessionLabel)}) Tj ET`);

      // Photo box
      cmds.push('0.937 0.965 1 rg');
      cmds.push(`${x + 12} ${y + 62} 52 62 re f`);
      cmds.push('0.796 0.835 0.882 RG 0.5 w');
      cmds.push(`${x + 12} ${y + 62} 52 62 re S`);
      const initials = stu.name.split(/\s+/).slice(0, 2).map((n) => n[0]?.toUpperCase() ?? '').join('');
      cmds.push('0.145 0.388 0.922 rg');
      cmds.push(`BT /F2 14 Tf ${x + 28} ${y + 88} Td (${pdfSafe(initials)}) Tj ET`);

      // Text info
      cmds.push('0.059 0.090 0.165 rg');
      cmds.push(`BT /F2 10 Tf ${x + 74} ${y + 114} Td (${pdfSafe(stu.name.slice(0, 24))}) Tj ET`);
      cmds.push('0.392 0.455 0.545 rg');
      cmds.push(`BT /F1 7.5 Tf ${x + 74} ${y + 100} Td (Adm: ${pdfSafe(admNo)}) Tj ET`);
      cmds.push(`BT /F1 7.5 Tf ${x + 74} ${y + 87} Td (${pdfSafe(stu.program.slice(0, 27))}) Tj ET`);
      cmds.push(`BT /F1 7.5 Tf ${x + 74} ${y + 74} Td (${pdfSafe(stu.semester)} · Sec ${pdfSafe(stu.section)}) Tj ET`);
      cmds.push(`BT /F1 7 Tf ${x + 12} ${y + 40} Td (Validity: Jun 2029) Tj ET`);
      cmds.push(`BT /F1 6.5 Tf ${x + 12} ${y + 26} Td (QR ID: ${pdfSafe(qrPayload)}) Tj ET`);

      // Vector QR code bottom-right
      const cell = 2.0;
      const qx = x + w - 12 - 21 * cell;
      const qy = y + 12;
      cmds.push('0.059 0.090 0.165 rg');
      for (let r = 0; r < 21; r += 1) {
        for (let c = 0; c < 21; c += 1) {
          if (!qr[r][c]) continue;
          const px = (qx + c * cell).toFixed(1);
          const py = (qy + (20 - r) * cell).toFixed(1);
          cmds.push(`${px} ${py} ${cell} ${cell} re f`);
        }
      }
    });

    streams.push(cmds.join('\n'));
  }

  return compilePdfBlob(streams.length ? streams : ['BT /F1 12 Tf 40 720 Td (No student cards selected) Tj ET']);
}

export function buildStudentProfilePdfBlob(
  stu: StudentRecord,
  campusName: string,
  institutionName = 'GyanVaniAI Campus',
): Blob {
  const rows: Array<[string, string]> = [
    ['Admission Number', stu.admissionNo ?? stu.rollNo],
    ['Roll Number', stu.rollNo],
    ['Student Name', stu.name],
    ['Status', stu.status],
    ['Program / Dept', `${stu.program} · ${stu.department}`],
    ['Campus / Semester / Sec', `${campusName} · ${stu.semester} · Sec ${stu.section}`],
    ['Batch / Session', `${stu.batch ?? '2026–30'} · ${stu.academicSession ?? '2026–27'}`],
    ['Email / Mobile', `${stu.email} · ${stu.phone}`],
    ['DOB / Gender / Blood', `${stu.dob} · ${stu.gender} · ${stu.bloodGroup ?? '—'}`],
    ['Guardian', `${stu.guardianName} (${stu.guardianRelation}) · ${stu.guardianPhone}`],
    ['Permanent Address', stu.address],
    ['Attendance / GPA', `${stu.attendanceRate}% · ${stu.gpa.toFixed(2)} GPA`],
    ['Fee Summary', `Paid $${stu.feePaid.toLocaleString()} of $${stu.feeTotal.toLocaleString()} (${stu.feeStatus})`],
    ['History Entries', `${(stu.semesterHistory ?? []).length} promoted semester record(s)`],
  ];

  const cmds: string[] = [];
  cmds.push('0.145 0.388 0.922 rg 36 742 540 52 re f');
  cmds.push('1 1 1 rg');
  cmds.push(`BT /F2 16 Tf 50 770 Td (${pdfSafe(institutionName + ' - Student Profile')}) Tj ET`);
  cmds.push(`BT /F1 10 Tf 50 754 Td (${pdfSafe('Official Academic Dossier · ' + stu.name + ' (' + (stu.admissionNo ?? stu.rollNo) + ')')}) Tj ET`);

  let y = 708;
  for (const [label, value] of rows) {
    cmds.push('0.392 0.455 0.545 rg');
    cmds.push(`BT /F2 9 Tf 46 ${y} Td (${pdfSafe(label)}) Tj ET`);
    cmds.push('0.059 0.090 0.165 rg');
    cmds.push(`BT /F1 9 Tf 205 ${y} Td (${pdfSafe(value)}) Tj ET`);
    cmds.push('0.886 0.910 0.941 RG 0.5 w');
    cmds.push(`36 ${y - 6} m 576 ${y - 6} l S`);
    y -= 24;
  }
  cmds.push('0.392 0.455 0.545 rg BT /F1 8 Tf 36 38 Td (Generated by GyanVaniAI Campus Student Information System.) Tj ET');
  return compilePdfBlob([cmds.join('\n')]);
}
