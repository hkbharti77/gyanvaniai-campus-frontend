import assert from 'node:assert/strict';
import test from 'node:test';
import {INITIAL_STUDENTS} from '../data/seedData';
import {
  buildStudentIdCardsPdfBlob,
  buildStudentProfilePdfBlob,
  generateDeterministicQrMatrix,
  promoteStudentsWithHistory,
  validateImportRows,
} from './sisLogic';

test('validateImportRows detects required errors, invalid emails, and duplicates', () => {
  const existing = INITIAL_STUDENTS.slice(0, 2);
  const rawRows = [
    {name: 'Fresh Student', email: 'fresh.student@example.com', phone: '+91 98111 22233', program: 'B.Tech CS'},
    {name: existing[0].name, email: existing[0].email, phone: '+91 98111 22244', program: 'B.Tech CS'},
    {name: '', email: 'bad-email', phone: '123', program: ''},
    {name: 'Intra File Dup', email: 'fresh.student@example.com', phone: '+91 98111 22255', program: 'B.Tech CS'},
  ];
  const mapping = {
    name: 'name',
    email: 'email',
    phone: 'phone',
    admissionNo: '',
    rollNo: '',
    program: 'program',
    department: '',
    semester: '',
    section: '',
    campusId: '',
    guardianName: '',
    guardianPhone: '',
  };
  const result = validateImportRows(rawRows, mapping, existing);
  assert.equal(result.validRows.length, 1);
  assert.equal(result.failedRows.length, 3);
  assert.equal(result.failedRows[0].isDuplicate, true);
  assert.equal(result.failedRows[2].isDuplicate, true);
  assert.ok(result.failedRows[1].errors.length >= 3);
});

test('promoteStudentsWithHistory preserves previous semester snapshot', () => {
  const target = INITIAL_STUDENTS[0];
  const promoted = promoteStudentsWithHistory(
    [target],
    new Set([target.id]),
    'Sem 6',
    '2027–28',
    'Academic Registrar',
  );
  assert.equal(promoted[0].semester, 'Sem 6');
  assert.equal(promoted[0].academicSession, '2027–28');
  assert.equal(promoted[0].semesterHistory?.length, 1);
  assert.equal(promoted[0].semesterHistory?.[0].semester, target.semester);
  assert.equal(promoted[0].semesterHistory?.[0].gpa, target.gpa);
});

test('QR matrix and ID Card / Profile PDF blobs generate cleanly', async () => {
  const qr = generateDeterministicQrMatrix('GV-DEMO-ID|ADM-2027-0101', 21);
  assert.equal(qr.length, 21);
  assert.equal(qr[0].length, 21);
  assert.equal(qr[0][0], true); // Top-left finder corner

  const cardsPdf = buildStudentIdCardsPdfBlob(INITIAL_STUDENTS.slice(0, 5), 'GyanVaniAI Campus', '2026–27');
  assert.ok((await cardsPdf.text()).startsWith('%PDF-1.4'));

  const profPdf = buildStudentProfilePdfBlob(INITIAL_STUDENTS[0], 'Main Campus', 'GyanVaniAI Campus');
  assert.ok((await profPdf.text()).startsWith('%PDF-1.4'));
});
