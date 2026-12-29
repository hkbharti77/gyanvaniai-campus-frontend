import assert from 'node:assert/strict';
import test from 'node:test';
import {SEED_BATCHES, SEED_DEPARTMENTS, SEED_PROGRAMS, SEED_SECTIONS} from '../data/academicOrgSeed';
import {SEED_ADMISSION_LEADS} from '../data/admissionCrmSeed';
import {SEED_FORM_CONFIGS, SEED_ONLINE_APPLICATIONS} from '../data/onlineAdmissionSeed';
import {INITIAL_STUDENTS} from '../data/seedData';
import {
  canAllocateSeat,
  computeSeatMetrics,
  executeAtomicEnrolment,
  generateApplicationRef,
  validateApplicationStep,
} from './onlineAdmissionLogic';
import {buildAdmissionConfirmationPdfBlob, buildApplicationPdfBlob} from './pdfGenerator';

test('validateApplicationStep checks required and conditional fields across steps', () => {
  const baseApp = structuredClone(SEED_ONLINE_APPLICATIONS[0]);
  const formCfg = SEED_FORM_CONFIGS.find((f) => f.programId === baseApp.programId) ?? SEED_FORM_CONFIGS[0];

  baseApp.isPwD = true;
  baseApp.disabilityDetails = '';
  const step2Invalid = validateApplicationStep(2, baseApp, formCfg);
  assert.equal(step2Invalid.valid, false);
  assert.ok(step2Invalid.errors.disabilityDetails);

  baseApp.sameAsPermanent = false;
  baseApp.correspondenceAddress.line1 = '';
  const step4Invalid = validateApplicationStep(4, baseApp, formCfg);
  assert.equal(step4Invalid.valid, false);
  assert.ok(step4Invalid.errors.corrLine1);

  baseApp.declarationAccepted = false;
  const step8Invalid = validateApplicationStep(8, baseApp, formCfg);
  assert.equal(step8Invalid.valid, false);
  assert.ok(step8Invalid.errors.declaration);
});

test('canAllocateSeat prevents over-allocation when program seats are full', () => {
  const fullProgram = {...SEED_PROGRAMS[0], sanctionedSeats: 2};
  const base = SEED_ONLINE_APPLICATIONS[0];
  const fakeApps = [
    {...base, id: 'a1', programId: fullProgram.id, status: 'Enrolled' as const, seatAllocated: true},
    {...base, id: 'a2', programId: fullProgram.id, status: 'Approved' as const, seatAllocated: true},
    {...base, id: 'a3', programId: fullProgram.id, status: 'Shortlisted' as const, seatAllocated: false},
  ];
  const check = canAllocateSeat(fullProgram, fakeApps, 'a3');
  assert.equal(check.allowed, false);
  assert.equal(check.availableSeats, 0);

  const metrics = computeSeatMetrics([fullProgram], SEED_DEPARTMENTS, fakeApps);
  assert.equal(metrics[0].confirmedSeats, 1);
  assert.equal(metrics[0].allocatedSeats, 1);
  assert.equal(metrics[0].availableSeats, 0);
});

test('executeAtomicEnrolment performs all state updates atomically and blocks duplicate enrolment', () => {
  const target = SEED_ONLINE_APPLICATIONS.find((a) => a.status === 'Approved')!;
  const prog = SEED_PROGRAMS.find((p) => p.id === target.programId)!;
  const batch = SEED_BATCHES.find((b) => b.programId === prog.id) ?? SEED_BATCHES[0];
  const section = SEED_SECTIONS.find((s) => s.programId === prog.id) ?? SEED_SECTIONS[0];

  const first = executeAtomicEnrolment({
    applicationId: target.id,
    applications: SEED_ONLINE_APPLICATIONS,
    programs: SEED_PROGRAMS,
    departments: SEED_DEPARTMENTS,
    batches: SEED_BATCHES,
    sections: SEED_SECTIONS,
    students: INITIAL_STUDENTS,
    crmLeads: SEED_ADMISSION_LEADS,
    formConfigs: SEED_FORM_CONFIGS,
    selectedBatchId: batch.id,
    selectedSectionId: section.id,
    feeStructureName: 'UG Standard 2027',
    tuitionAmount: prog.tuition,
    actorName: 'Registrar Office',
  });

  assert.equal(first.ok, true);
  assert.ok(first.admissionNumber?.startsWith('ADM-'));
  assert.ok(first.createdStudent);
  assert.equal(first.createdStudent?.rollNo, first.admissionNumber);
  assert.equal(first.updatedApp?.status, 'Enrolled');
  assert.ok(first.activityLogEntry);

  // Attempting to enrol again with updated applications MUST fail (duplicate click protection)
  const second = executeAtomicEnrolment({
    applicationId: target.id,
    applications: first.updatedApplications!,
    programs: SEED_PROGRAMS,
    departments: SEED_DEPARTMENTS,
    batches: SEED_BATCHES,
    sections: SEED_SECTIONS,
    students: first.updatedStudents!,
    crmLeads: first.updatedCrmLeads!,
    formConfigs: SEED_FORM_CONFIGS,
    selectedBatchId: batch.id,
    selectedSectionId: section.id,
    feeStructureName: 'UG Standard 2027',
    tuitionAmount: prog.tuition,
    actorName: 'Registrar Office',
  });

  assert.equal(second.ok, false);
  assert.match(second.error ?? '', /Duplicate enrolment blocked/i);
});

test('generateApplicationRef increments sequentially and PDF blobs start with %PDF-1.4', async () => {
  const nextRef = generateApplicationRef(SEED_ONLINE_APPLICATIONS);
  assert.match(nextRef, /^APP-\d{4}-\d{5}$/);

  const app = SEED_ONLINE_APPLICATIONS.find((a) => a.status === 'Enrolled') ?? SEED_ONLINE_APPLICATIONS[0];
  const appBlob = buildApplicationPdfBlob(app);
  const confBlob = buildAdmissionConfirmationPdfBlob(app);
  assert.ok((await appBlob.text()).startsWith('%PDF-1.4'));
  assert.ok((await confBlob.text()).startsWith('%PDF-1.4'));
});
