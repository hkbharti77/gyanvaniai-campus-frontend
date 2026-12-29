import type {OnlineApplication} from '../types/onlineAdmission';

function sanitizePdfText(input: string): string {
  return String(input ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .slice(0, 110);
}

function buildSimplePdf(title: string, subtitle: string, rows: Array<[string, string]>, footer: string): Blob {
  const commands: string[] = [];

  // Header bar
  commands.push('0.145 0.388 0.922 rg'); // #2563EB
  commands.push('36 742 540 52 re f');
  commands.push('1 1 1 rg');
  commands.push('BT /F2 17 Tf 50 770 Td (' + sanitizePdfText(title) + ') Tj ET');
  commands.push('BT /F1 10 Tf 50 754 Td (' + sanitizePdfText(subtitle) + ') Tj ET');

  // Content rows
  let y = 716;
  commands.push('0.059 0.090 0.165 rg'); // #0F172A
  for (const [label, value] of rows) {
    if (y < 76) break;
    if (label === 'SECTION') {
      y -= 6;
      commands.push('0.941 0.961 0.996 rg');
      commands.push(`36 ${y - 5} 540 19 re f`);
      commands.push('0.145 0.388 0.922 rg');
      commands.push(`BT /F2 10 Tf 46 ${y} Td (${sanitizePdfText(value)}) Tj ET`);
      y -= 20;
      commands.push('0.059 0.090 0.165 rg');
      continue;
    }

    commands.push('0.392 0.455 0.545 rg');
    commands.push(`BT /F2 9 Tf 46 ${y} Td (${sanitizePdfText(label)}) Tj ET`);
    commands.push('0.059 0.090 0.165 rg');
    commands.push(`BT /F1 9 Tf 205 ${y} Td (${sanitizePdfText(value || '-')}) Tj ET`);
    commands.push('0.886 0.910 0.941 RG 0.5 w');
    commands.push(`36 ${y - 5} m 576 ${y - 5} l S`);
    y -= 18;
  }

  // Footer
  commands.push('0.392 0.455 0.545 rg');
  commands.push(`BT /F1 8 Tf 36 38 Td (${sanitizePdfText(footer)}) Tj ET`);

  const streamContent = commands.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /MediaBox [0 0 612 792] /Contents 6 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj',
    `6 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], {type: 'application/pdf'});
}

export function buildApplicationPdfBlob(app: OnlineApplication): Blob {
  const rows: Array<[string, string]> = [
    ['SECTION', 'APPLICATION SUMMARY'],
    ['Reference Number', app.referenceNo],
    ['Status', app.status],
    ['Program', `${app.programName} (${app.programLevel})`],
    ['Campus / Session', `${app.campusId.toUpperCase()} · ${app.session}`],
    ['Category / Entry', `${app.quotaCategory} · ${app.entryMode}`],
    ['Submitted On', app.submittedAt ?? 'Draft (Not yet submitted)'],
    ['SECTION', 'APPLICANT DETAILS'],
    ['Full Name', app.fullName],
    ['Date of Birth / Gender', `${app.dob} · ${app.gender}`],
    ['Email', app.email],
    ['Mobile', app.mobile],
    ['Nationality', app.nationality],
    ['SECTION', 'PARENT & GUARDIAN'],
    ['Father Name / Mobile', `${app.fatherName} (${app.fatherMobile})`],
    ['Mother Name / Mobile', `${app.motherName} (${app.motherMobile || '-'})`],
    ['Annual Family Income', app.annualIncome || '-'],
    ['SECTION', 'ADDRESS'],
    ['Permanent Address', `${app.permanentAddress.line1}, ${app.permanentAddress.city}, ${app.permanentAddress.state} ${app.permanentAddress.pinCode}`],
    ['SECTION', 'ACADEMIC QUALIFICATIONS'],
    ['Class 10', `${app.class10.boardOrUniversity} (${app.class10.passingYear}) - ${app.class10.percentage}%`],
    ['Class 12 / Diploma', `${app.class12.boardOrUniversity} (${app.class12.passingYear}) - ${app.class12.percentage}%`],
    ...(app.hasGraduation || app.programLevel === 'PG' || app.programLevel === 'PhD'
      ? [['Graduation', `${app.graduation.boardOrUniversity} (${app.graduation.passingYear}) - ${app.graduation.percentage}%`] as [string, string]]
      : []),
    ['SECTION', 'DOCUMENTS & FEE PAYMENT'],
    ['Uploaded Documents', `${app.documents.length} file(s) attached (${app.documents.filter((d) => d.status === 'Verified').length} verified)`],
    ['Application Fee', app.feePayment?.paid ? `PAID $${app.feePayment.amount} (${app.feePayment.method} - Demo)` : `PENDING $${app.applicationFeeAmount}`],
    ['Payment Ref', app.feePayment?.transactionRef ?? '-'],
  ];

  return buildSimplePdf(
    'GyanVaniAI Campus - Online Application Form',
    `Applicant Copy · Ref ${app.referenceNo} · Academic Session ${app.session}`,
    rows,
    'Generated by GyanVaniAI Campus Online Admission System. Payments marked DEMO are simulated for evaluation.',
  );
}

export function buildAdmissionConfirmationPdfBlob(app: OnlineApplication): Blob {
  const rows: Array<[string, string]> = [
    ['SECTION', 'ADMISSION CONFIRMATION'],
    ['Admission Number', app.admissionNumber ?? 'PENDING'],
    ['Application Ref', app.referenceNo],
    ['Student Name', app.fullName],
    ['Enrolment Status', app.status],
    ['Confirmed On', app.enrolledAt ?? new Date().toISOString().slice(0, 10)],
    ['Authorized Officer', app.enrolledBy ?? 'Admissions Office'],
    ['SECTION', 'ACADEMIC ASSIGNMENT'],
    ['Program', `${app.programName} (${app.programLevel})`],
    ['Campus', app.campusId.toUpperCase()],
    ['Batch', app.assignedBatchName ?? '-'],
    ['Section', app.assignedSectionName ?? '-'],
    ['Academic Session', app.session],
    ['SECTION', 'FEE STRUCTURE ASSIGNMENT'],
    ['Fee Structure', app.assignedFeeStructure ?? 'Standard Tuition Schedule'],
    ['Annual Tuition', app.assignedTuitionAmount ? `$${app.assignedTuitionAmount.toLocaleString()}` : '-'],
    ['Application Fee Ref', app.feePayment?.transactionRef ?? '-'],
    ['SECTION', 'VERIFICATION SUMMARY'],
    ['Documents Verified', `${app.documents.filter((d) => d.status === 'Verified').length} of ${app.documents.length} verified`],
    ['Applicant Email', app.email],
    ['Contact Number', app.mobile],
    ['Guardian', app.fatherName || app.guardianName],
  ];

  return buildSimplePdf(
    'GyanVaniAI Campus - Admission Confirmation Letter',
    `Official Enrolment Record · Admission No: ${app.admissionNumber ?? 'PENDING'}`,
    rows,
    'Welcome to GyanVaniAI Campus. Please present this confirmation PDF and original certificates during campus onboarding.',
  );
}

export function generateSimplePdfBlob(title: string, lines: string[]): Blob {
  const rows: Array<[string, string]> = lines.map((line, i) => {
    const idx = line.indexOf(':');
    if (line.startsWith('---')) return ['SECTION', ''];
    if (i === 0) return ['SECTION', line];
    if (idx > 0 && idx < 38) return [line.slice(0, idx), line.slice(idx + 1).trim()];
    return ['', line];
  });
  return buildSimplePdf(
    title,
    'GyanVaniAI Campus · Attendance Management System',
    rows,
    'Generated by GyanVaniAI Campus Attendance Management. Verified digital institutional record.',
  );
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
