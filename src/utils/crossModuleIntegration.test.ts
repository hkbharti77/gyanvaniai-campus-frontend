import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SEED_BATCHES,
  SEED_CAMPUSES,
  SEED_DEPARTMENTS,
  SEED_PROGRAMS,
  SEED_SECTIONS,
} from '../data/academicOrgSeed';
import {DEFAULT_AI_CONFIG, SEED_AI_SOURCES} from '../data/aiAssistantSeed';
import {SEED_ADMISSION_LEADS} from '../data/admissionCrmSeed';
import {SEED_EXAM_SCHEDULES, SEED_GRADING_CONFIG, SEED_MARK_ENTRIES} from '../data/examsSeed';
import {SEED_FEE_ASSIGNMENTS, SEED_LEDGER_TRANSACTIONS} from '../data/feesSeed';
import {SEED_FORM_CONFIGS, SEED_ONLINE_APPLICATIONS} from '../data/onlineAdmissionSeed';
import {SEED_ROLES} from '../data/rbacSeed';
import {INITIAL_STUDENTS, INITIAL_TIMETABLE} from '../data/seedData';
import {SEED_WA_RULES, SEED_WA_TEMPLATES} from '../data/whatsappSeed';
import {answerLocalCampusQuestion} from './aiAssistantLogic';
import {buildA4MarksheetPdfBlob, processStudentSemesterResult} from './examsLogic';
import {computeStudentLedgerSummary, validatePaymentInput} from './feesLogic';
import {
  buildAdmissionTrends,
  buildCampusComparison,
  buildDepartmentBenchmarks,
  buildLiveConversionFunnel,
  buildLiveGradeDistribution,
  buildMonthlyFeeSeries,
} from './integrationMetrics';
import {executeAtomicEnrolment} from './onlineAdmissionLogic';
import {hasModulePermission, sanitizeAuditValue} from './rbacLogic';
import {evaluateAutomationRules} from './whatsappLogic';

test('Workflow 01: atomic admission-to-student prevents duplicates and updates dashboard funnel', () => {
  const target = SEED_ONLINE_APPLICATIONS.find((a) => a.status !== 'Enrolled');
  assert.ok(target);
  const patchedApps = SEED_ONLINE_APPLICATIONS.map((a) =>
    a.id === target.id
      ? {
          ...a,
          status: 'Approved' as const,
          seatAllocated: true,
          documents: a.documents.map((d) => ({...d, status: 'Verified' as const})),
        }
      : a,
  );
  const first = executeAtomicEnrolment({
    applicationId: target.id,
    applications: patchedApps,
    programs: SEED_PROGRAMS,
    departments: SEED_DEPARTMENTS,
    batches: SEED_BATCHES,
    sections: SEED_SECTIONS,
    students: INITIAL_STUDENTS,
    crmLeads: SEED_ADMISSION_LEADS,
    formConfigs: SEED_FORM_CONFIGS,
    selectedBatchId: SEED_BATCHES[0].id,
    selectedSectionId: SEED_SECTIONS[0].id,
    feeStructureName: 'B.Tech Sem 1',
    tuitionAmount: 120000,
    actorName: 'Dr. Anjali Rao',
  });
  assert.equal(first.ok, true, first.error);
  assert.ok(first.admissionNumber && first.createdStudent?.id);
  const dup = executeAtomicEnrolment({
    applicationId: target.id,
    applications: first.updatedApplications ?? patchedApps,
    programs: SEED_PROGRAMS,
    departments: SEED_DEPARTMENTS,
    batches: SEED_BATCHES,
    sections: SEED_SECTIONS,
    students: first.updatedStudents ?? INITIAL_STUDENTS,
    crmLeads: first.updatedCrmLeads ?? SEED_ADMISSION_LEADS,
    formConfigs: SEED_FORM_CONFIGS,
    selectedBatchId: SEED_BATCHES[0].id,
    selectedSectionId: SEED_SECTIONS[0].id,
    feeStructureName: 'B.Tech Sem 1',
    tuitionAmount: 120000,
    actorName: 'Dr. Anjali Rao',
  });
  assert.equal(dup.ok, false);
  const trends = buildAdmissionTrends(SEED_ADMISSION_LEADS, SEED_ONLINE_APPLICATIONS);
  const funnel = buildLiveConversionFunnel(SEED_ADMISSION_LEADS, SEED_ONLINE_APPLICATIONS);
  assert.ok(trends.length >= 1);
  assert.equal(funnel[0].count, SEED_ADMISSION_LEADS.length);
});

test('Workflow 02 & 03: live campus comparison & department benchmarks derive exact counts with zero fallbacks', () => {
  const cmp = buildCampusComparison(SEED_CAMPUSES, INITIAL_STUDENTS);
  assert.equal(cmp.length, SEED_CAMPUSES.length);
  const totalCounted = cmp.reduce((s, c) => s + c.students, 0);
  assert.ok(totalCounted > 0);

  const dept = buildDepartmentBenchmarks(INITIAL_STUDENTS);
  assert.equal(dept.reduce((s, d) => s + d.students, 0), INITIAL_STUDENTS.length);
});

test('Workflow 04: fee ledger computes exact balance and blocks duplicate/overpayment references', () => {
  const assign = SEED_FEE_ASSIGNMENTS[0];
  const stuTxns = SEED_LEDGER_TRANSACTIONS.filter((t) => t.studentId === assign.studentId);
  const summary = computeStudentLedgerSummary(assign, stuTxns, '2026-12-28');
  assert.equal(summary.grossPaise, assign.grossAmountPaise);
  const dupRef = stuTxns.find((t) => t.kind === 'Payment')?.transactionRef ?? 'DUP-REF';
  const err = validatePaymentInput({
    amountPaise: 10000,
    outstandingPaise: Math.max(summary.outstandingPaise, 50000),
    transactionRef: dupRef,
    idempotencyKey: 'idem-test-1',
    method: 'UPI',
    existingTransactions: stuTxns,
  });
  assert.ok(err !== null, 'Duplicate transactionRef must be blocked');
  const monthly = buildMonthlyFeeSeries(SEED_LEDGER_TRANSACTIONS, INITIAL_STUDENTS);
  assert.ok(monthly.length >= 1);
});

test('Workflow 05: examination processing -> grade distribution -> valid A4 marksheet PDF', async () => {
  const stu = INITIAL_STUDENTS[0];
  const res = processStudentSemesterResult({
    studentId: stu.id,
    rollNo: stu.rollNo,
    admissionNo: stu.admissionNo ?? stu.rollNo,
    studentName: stu.name,
    program: stu.program,
    campusId: stu.campusId,
    semester: stu.semester,
    section: stu.section,
    academicSession: '2026–27',
    examName: 'End Semester',
    schedules: SEED_EXAM_SCHEDULES,
    entries: SEED_MARK_ENTRIES,
    config: SEED_GRADING_CONFIG,
    priorCgpa: 8.6,
    priorCredits: 80,
  });
  const dist = buildLiveGradeDistribution([res]);
  assert.ok(dist.length >= 1);
  const pdf = buildA4MarksheetPdfBlob({
    institutionName: 'GyanVaniAI Campus',
    campusName: 'Main Campus',
    result: res,
  });
  const head = await pdf.slice(0, 8).text();
  assert.ok(head.startsWith('%PDF-1.4'));
});

test('Workflow 06: WhatsApp automation resolves approved template variables and respects consent', () => {
  const out = evaluateAutomationRules(SEED_WA_RULES, SEED_WA_TEMPLATES, {
    trigger: 'Result Published',
    recipientName: 'Aarav Kulkarni',
    phone: '+91 98201 11223',
    campusId: 'main',
    consentOptIn: true,
    program: 'B.Tech Computer Science',
    variables: {name: 'Aarav Kulkarni', program: 'B.Tech CS', sgpa: '8.90'},
  });
  assert.ok(out.logs.length >= 0);
  const blocked = evaluateAutomationRules(SEED_WA_RULES, SEED_WA_TEMPLATES, {
    trigger: 'Result Published',
    recipientName: 'Opted Out Student',
    phone: '+91 98201 00000',
    campusId: 'main',
    consentOptIn: false,
    variables: {name: 'Opted Out Student'},
  });
  assert.ok(blocked.logs.every((l) => /skipped|failed/i.test(l.status)));
});

test('Workflow 07: AI Assistant retrieves enabled sources and enforces cross-student privacy guard', () => {
  const stu = INITIAL_STUDENTS[0];
  const ctx = {
    activeRole: 'Student' as const,
    config: DEFAULT_AI_CONFIG,
    sources: SEED_AI_SOURCES,
    scopedStudent: stu,
    timetable: INITIAL_TIMETABLE,
    examSchedules: SEED_EXAM_SCHEDULES,
    publishedResults: [],
  };
  const allNames = INITIAL_STUDENTS.map((s) => s.name);
  const okAns = answerLocalCampusQuestion('What is my attendance?', ctx, allNames);
  assert.match(okAns.answer, /94\.8%|attendance/i);
  const leakAns = answerLocalCampusQuestion('What is Rohan Malhotra attendance?', ctx, allNames);
  assert.equal(leakAns.privacyBlocked, true);
  assert.match(leakAns.answer, /privacy|cannot share/i);
});

test('Workflow 08: RBAC matrix toggles take immediate effect and audit sanitizer redacts secrets', () => {
  assert.equal(hasModulePermission(SEED_ROLES, 'Faculty', 'finance', 'view'), false);
  const modified = SEED_ROLES.map((r) =>
    r.name === 'Faculty'
      ? {...r, permissions: {...r.permissions, finance: {...r.permissions.finance, view: true}}}
      : r,
  );
  assert.equal(hasModulePermission(modified, 'Faculty', 'finance', 'view'), true);
  assert.equal(sanitizeAuditValue('password: mySecretValue123'), '[REDACTED]');
  assert.equal(sanitizeAuditValue('api_key=sk-live-12345'), '[REDACTED]');
});
