import type {StudentRecord} from '../types';
import type {OrgBatch, OrgDepartment, OrgProgram, OrgSection} from '../types/academicOrg';
import type {AdmissionLead} from '../types/admissionCrm';
import type {
  AdmissionDocType,
  ApplicationFormConfig,
  ApplicationStatus,
  OnlineApplication,
  ProgramSeatMetrics,
} from '../types/onlineAdmission';
import {ALL_ADMISSION_DOC_TYPES} from '../types/onlineAdmission';

export interface StepValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function getRequiredDocTypes(
  formConfig: ApplicationFormConfig,
  app: Pick<OnlineApplication, 'quotaCategory' | 'programLevel' | 'hasGraduation'>,
): AdmissionDocType[] {
  return ALL_ADMISSION_DOC_TYPES.filter((docType) => {
    const mode = formConfig.documentRequirements[docType];
    if (mode !== 'required') return false;
    if (docType === 'Category Certificate' && app.quotaCategory === 'General') {
      return false;
    }
    if (
      docType === 'Graduation Marksheet' &&
      app.programLevel !== 'PG' &&
      app.programLevel !== 'PhD' &&
      !app.hasGraduation
    ) {
      return false;
    }
    return true;
  });
}

export function getMissingRequiredDocs(
  app: OnlineApplication,
  formConfig: ApplicationFormConfig,
): AdmissionDocType[] {
  const required = getRequiredDocTypes(formConfig, app);
  const uploadedTypes = new Set(app.documents.map((d) => d.docType));
  return required.filter((dt) => !uploadedTypes.has(dt));
}

export function validateApplicationStep(
  step: number,
  app: OnlineApplication,
  formConfig: ApplicationFormConfig,
): StepValidationResult {
  const errors: Record<string, string> = {};
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneDigits = (v: string) => v.replace(/\D/g, '');

  if (step === 1) {
    if (!app.campusId) errors.campusId = 'Select a campus.';
    if (!app.programId) errors.programId = 'Select a program.';
    if (!app.session) errors.session = 'Academic session is required.';
    if (app.hasEntranceScore && !app.entranceExamName.trim()) {
      errors.entranceExamName = 'Enter entrance exam name.';
    }
    if (app.hasEntranceScore && !app.entranceScore.trim()) {
      errors.entranceScore = 'Enter entrance score or rank.';
    }
  } else if (step === 2) {
    if (app.fullName.trim().length < 2) errors.fullName = 'Enter applicant full name.';
    if (!app.dob) errors.dob = 'Date of birth is required.';
    if (!emailRegex.test(app.email.trim())) errors.email = 'Enter a valid email address.';
    if (phoneDigits(app.mobile).length < 10) errors.mobile = 'Enter a valid 10-digit mobile number.';
    if (!app.nationality.trim()) errors.nationality = 'Nationality is required.';
    if (app.isPwD && !app.disabilityDetails.trim()) {
      errors.disabilityDetails = 'Specify accommodation or disability details.';
    }
  } else if (step === 3) {
    if (!app.fatherName.trim()) errors.fatherName = "Father's name is required.";
    if (phoneDigits(app.fatherMobile).length < 10) errors.fatherMobile = "Enter valid father's mobile number.";
    if (!app.motherName.trim()) errors.motherName = "Mother's name is required.";
    if (app.hasLocalGuardian) {
      if (!app.guardianName.trim()) errors.guardianName = 'Local guardian name is required.';
      if (phoneDigits(app.guardianMobile).length < 10) errors.guardianMobile = 'Enter valid guardian mobile number.';
    }
  } else if (step === 4) {
    if (!app.permanentAddress.line1.trim()) errors.permLine1 = 'Street address is required.';
    if (!app.permanentAddress.city.trim()) errors.permCity = 'City is required.';
    if (!app.permanentAddress.state.trim()) errors.permState = 'State is required.';
    if (!app.permanentAddress.pinCode.trim()) errors.permPin = 'PIN / postal code is required.';
    if (!app.sameAsPermanent) {
      if (!app.correspondenceAddress.line1.trim()) errors.corrLine1 = 'Correspondence street address is required.';
      if (!app.correspondenceAddress.city.trim()) errors.corrCity = 'Correspondence city is required.';
      if (!app.correspondenceAddress.pinCode.trim()) errors.corrPin = 'Correspondence PIN code is required.';
    }
  } else if (step === 5) {
    if (!app.class10.boardOrUniversity.trim()) errors.c10Board = 'Class 10 board is required.';
    if (!app.class10.passingYear.trim()) errors.c10Year = 'Passing year is required.';
    const c10Pct = Number(app.class10.percentage);
    if (!app.class10.percentage || Number.isNaN(c10Pct) || c10Pct < 0 || c10Pct > 100) {
      errors.c10Pct = 'Enter percentage between 0 and 100.';
    }
    if (!app.class12.boardOrUniversity.trim()) errors.c12Board = 'Class 12 / Diploma board is required.';
    if (!app.class12.passingYear.trim()) errors.c12Year = 'Passing year is required.';
    const c12Pct = Number(app.class12.percentage);
    if (!app.class12.percentage || Number.isNaN(c12Pct) || c12Pct < 0 || c12Pct > 100) {
      errors.c12Pct = 'Enter percentage between 0 and 100.';
    }
    if (app.programLevel === 'PG' || app.programLevel === 'PhD' || app.hasGraduation) {
      if (!app.graduation.boardOrUniversity.trim()) errors.gradBoard = 'Graduation university is required.';
      const gPct = Number(app.graduation.percentage);
      if (!app.graduation.percentage || Number.isNaN(gPct) || gPct < 0 || gPct > 100) {
        errors.gradPct = 'Enter valid graduation percentage.';
      }
    }
  } else if (step === 6) {
    const missing = getMissingRequiredDocs(app, formConfig);
    if (missing.length > 0) {
      errors.documents = `Upload required documents: ${missing.join(', ')}.`;
    }
  } else if (step === 7) {
    if (app.applicationFeeAmount > 0 && !app.feePayment?.paid) {
      errors.payment = 'Complete the demo application fee payment to proceed.';
    }
  } else if (step === 8) {
    if (!app.declarationAccepted) {
      errors.declaration = 'Confirm the applicant declaration before submitting.';
    }
  }

  return {valid: Object.keys(errors).length === 0, errors};
}

export function generateApplicationRef(existing: Pick<OnlineApplication, 'referenceNo'>[]): string {
  const year = new Date().getFullYear() + 1;
  const maxSeq = existing.reduce((max, item) => {
    const match = item.referenceNo.match(/(\d+)$/);
    const num = match ? Number(match[1]) : 0;
    return Math.max(max, num);
  }, 1000);
  return `APP-${year}-${String(maxSeq + 1).padStart(5, '0')}`;
}

export function generateAdmissionNumber(
  existingApps: Pick<OnlineApplication, 'admissionNumber'>[],
  existingStudents: Pick<StudentRecord, 'rollNo'>[],
): string {
  const year = new Date().getFullYear() + 1;
  let maxSeq = 100;
  for (const a of existingApps) {
    if (!a.admissionNumber) continue;
    const m = a.admissionNumber.match(/(\d+)$/);
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  for (const s of existingStudents) {
    const m = s.rollNo.match(/(\d+)$/);
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  return `ADM-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
}

export function computeSeatMetrics(
  programs: OrgProgram[],
  departments: OrgDepartment[],
  applications: OnlineApplication[],
): ProgramSeatMetrics[] {
  return programs.map((prog) => {
    const dept = departments.find((d) => d.id === prog.departmentId);
    const campusId = (dept?.campusId ?? 'main') as Exclude<'main' | 'north' | 'science', never>;
    const progApps = applications.filter((a) => a.programId === prog.id && a.status !== 'Rejected' && a.status !== 'Draft');
    const confirmedSeats = progApps.filter((a) => a.status === 'Enrolled').length;
    // Allocated seats are non-enrolled apps currently holding a seat reservation (Approved or seatAllocated flag)
    const allocatedSeats = progApps.filter(
      (a) => a.status !== 'Enrolled' && (a.seatAllocated || a.status === 'Approved'),
    ).length;
    const waitingListCount = progApps.filter((a) => a.status === 'Waitlisted').length;
    const availableSeats = Math.max(0, prog.sanctionedSeats - confirmedSeats - allocatedSeats);

    return {
      programId: prog.id,
      programName: prog.name,
      programCode: prog.code,
      campusId,
      departmentName: dept?.name ?? 'General',
      totalSeats: prog.sanctionedSeats,
      allocatedSeats,
      confirmedSeats,
      availableSeats,
      waitingListCount,
      tuition: prog.tuition,
    };
  });
}

export function canAllocateSeat(
  program: OrgProgram,
  applications: OnlineApplication[],
  targetAppId: string,
): {allowed: boolean; reason?: string; availableSeats: number} {
  const target = applications.find((a) => a.id === targetAppId);
  if (!target) {
    return {allowed: false, reason: 'Application not found.', availableSeats: 0};
  }
  if (target.status === 'Enrolled') {
    return {allowed: false, reason: 'Applicant is already enrolled with a confirmed seat.', availableSeats: 0};
  }
  if (target.seatAllocated || target.status === 'Approved') {
    return {allowed: true, availableSeats: 0};
  }

  const progApps = applications.filter((a) => a.programId === program.id && a.status !== 'Rejected' && a.status !== 'Draft');
  const confirmed = progApps.filter((a) => a.status === 'Enrolled').length;
  const allocated = progApps.filter((a) => a.status !== 'Enrolled' && (a.seatAllocated || a.status === 'Approved')).length;
  const available = Math.max(0, program.sanctionedSeats - confirmed - allocated);

  if (available <= 0) {
    return {
      allowed: false,
      reason: `No seats available in ${program.name} (${confirmed} confirmed, ${allocated} allocated of ${program.sanctionedSeats}). Place on waitlist instead.`,
      availableSeats: 0,
    };
  }
  return {allowed: true, availableSeats: available};
}

export interface AtomicEnrolmentInput {
  applicationId: string;
  applications: OnlineApplication[];
  programs: OrgProgram[];
  departments: OrgDepartment[];
  batches: OrgBatch[];
  sections: OrgSection[];
  students: StudentRecord[];
  crmLeads: AdmissionLead[];
  formConfigs: ApplicationFormConfig[];
  selectedBatchId: string;
  selectedSectionId: string;
  feeStructureName: string;
  tuitionAmount: number;
  actorName: string;
}

export interface AtomicEnrolmentResult {
  ok: boolean;
  error?: string;
  admissionNumber?: string;
  updatedApplications?: OnlineApplication[];
  createdStudent?: StudentRecord;
  updatedStudents?: StudentRecord[];
  updatedCrmLeads?: AdmissionLead[];
  activityLogEntry?: {
    id: string;
    actor: string;
    action: string;
    target: string;
    module: string;
    timestamp: string;
  };
  updatedApp?: OnlineApplication;
}

/**
 * Performs the 10-step atomic enrolment workflow purely without mutating inputs.
 * Guards against duplicate clicks, missing verified docs, unpaid fees, and seat over-allocation.
 */
export function executeAtomicEnrolment(input: AtomicEnrolmentInput): AtomicEnrolmentResult {
  const {
    applicationId,
    applications,
    programs,
    departments,
    batches,
    sections,
    students,
    crmLeads,
    formConfigs,
    selectedBatchId,
    selectedSectionId,
    feeStructureName,
    tuitionAmount,
    actorName,
  } = input;

  const app = applications.find((a) => a.id === applicationId);
  if (!app) return {ok: false, error: 'Application record not found.'};

  // Idempotency / duplicate enrolment guard
  if (app.status === 'Enrolled' || app.admissionNumber || app.enrolledStudentId) {
    return {
      ok: false,
      error: `Duplicate enrolment blocked: ${app.fullName} is already enrolled (${app.admissionNumber ?? 'confirmed'}).`,
    };
  }

  // Step 1: Validate application requirements
  if (app.status === 'Draft' || app.status === 'Rejected') {
    return {ok: false, error: `Cannot enrol application in "${app.status}" status.`};
  }
  const formCfg = formConfigs.find((f) => f.slug === app.formSlug || f.programId === app.programId);
  if (formCfg) {
    const missingDocs = getMissingRequiredDocs(app, formCfg);
    if (missingDocs.length > 0) {
      return {ok: false, error: `Missing required documents: ${missingDocs.join(', ')}.`};
    }
    const requiredTypes = new Set(getRequiredDocTypes(formCfg, app));
    const unverified = app.documents.filter(
      (d) => requiredTypes.has(d.docType) && d.status !== 'Verified',
    );
    if (unverified.length > 0) {
      return {
        ok: false,
        error: `Verify required documents before enrolment: ${unverified.map((d) => d.docType).join(', ')}.`,
      };
    }
  }
  if (app.applicationFeeAmount > 0 && !app.feePayment?.paid) {
    return {ok: false, error: 'Application fee must be paid before confirming enrolment.'};
  }
  if (!selectedBatchId || !selectedSectionId) {
    return {ok: false, error: 'Select both an academic batch and section before enrolling.'};
  }

  // Step 2: Verify seat availability
  const program = programs.find((p) => p.id === app.programId);
  if (!program) return {ok: false, error: 'Linked program configuration not found.'};
  const seatCheck = canAllocateSeat(program, applications, app.id);
  if (!seatCheck.allowed) {
    return {ok: false, error: seatCheck.reason};
  }

  const department = departments.find((d) => d.id === app.departmentId || d.id === program.departmentId);
  const batch = batches.find((b) => b.id === selectedBatchId);
  const section = sections.find((s) => s.id === selectedSectionId);
  if (!batch || !section) {
    return {ok: false, error: 'Selected batch or section no longer exists.'};
  }

  // Step 3: Generate unique admission number
  const admissionNumber = generateAdmissionNumber(applications, students);
  const studentId = `stu-adm-${Date.now()}`;
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  // Step 4, 5, 6: Create student record with campus, program, batch, section, and fee structure
  const createdStudent: StudentRecord = {
    id: studentId,
    rollNo: admissionNumber,
    name: app.fullName,
    email: app.email,
    phone: app.mobile,
    campusId: app.campusId,
    program: app.programName,
    department: department?.name ?? 'General',
    semester: 'Semester 1',
    section: section.name,
    status: 'Active',
    attendanceRate: 100,
    gpa: 0,
    feeTotal: tuitionAmount,
    feePaid: 0,
    feeStatus: 'Pending',
    enrolledDate: today,
    guardianName: app.fatherName || app.guardianName,
    guardianPhone: app.fatherMobile || app.guardianMobile,
    guardianRelation: app.fatherName ? 'Father' : app.guardianRelation || 'Guardian',
    address: `${app.permanentAddress.line1}, ${app.permanentAddress.city}, ${app.permanentAddress.state} ${app.permanentAddress.pinCode}`,
    dob: app.dob,
    gender: app.gender,
    activities: [],
    documents: app.documents.map((d) => ({
      id: d.id,
      name: d.fileName,
      type: d.docType === 'Passport Photograph' || d.docType === 'Signature' ? 'ID Proof' : 'Transcript',
      size: d.fileSize,
      uploadedAt: d.uploadedAt,
      status: d.status === 'Verified' ? 'Verified' : 'Pending Review',
      previewDataUrl: d.previewDataUrl,
    })),
    notes: [
      {
        id: `sn-${Date.now()}`,
        author: actorName,
        date: today,
        category: 'General',
        content: `Enrolled via Online Admission (${app.referenceNo}). Assigned ${batch.name} / ${section.name}. Fee structure: ${feeStructureName}.`,
      },
    ],
    courses: [],
  };

  // Step 7: Update matching CRM lead
  const normEmail = app.email.trim().toLowerCase();
  const normMobile = app.mobile.replace(/\D/g, '').slice(-10);
  const updatedCrmLeads = crmLeads.map((lead) => {
    const matches =
      (app.linkedLeadId && lead.id === app.linkedLeadId) ||
      (normEmail && lead.email.trim().toLowerCase() === normEmail) ||
      (normMobile.length === 10 && lead.mobile.replace(/\D/g, '').slice(-10) === normMobile);
    if (!matches) return lead;
    return {
      ...lead,
      stage: 'Admission Confirmed' as const,
      applicationNo: app.referenceNo,
      applicationFeePaid: true,
      convertedStudentId: studentId,
      timeline: [
        {
          id: `tl-${Date.now()}`,
          type: 'application' as const,
          title: 'Enrolment Confirmed',
          detail: `Admission No. ${admissionNumber} issued. Assigned to ${batch.name} · ${section.name}.`,
          author: actorName,
          timestamp: today,
        },
        ...lead.timeline,
      ],
    };
  });

  // Step 8: Update application (seat metrics derive live so seats decrease atomically)
  const updatedApp: OnlineApplication = {
    ...app,
    status: 'Enrolled',
    seatAllocated: true,
    seatAllocatedAt: app.seatAllocatedAt ?? today,
    admissionNumber,
    enrolledStudentId: studentId,
    assignedBatchId: batch.id,
    assignedBatchName: batch.name,
    assignedSectionId: section.id,
    assignedSectionName: section.name,
    assignedFeeStructure: feeStructureName,
    assignedTuitionAmount: tuitionAmount,
    enrolledAt: today,
    enrolledBy: actorName,
    updatedAt: today,
    timeline: [
      {
        id: `atl-${Date.now()}`,
        title: 'Admission Confirmed & Enrolled',
        detail: `Issued ${admissionNumber}. Created student record, assigned ${batch.name} / ${section.name} and fee structure "${feeStructureName}".`,
        actor: actorName,
        timestamp: today,
        tone: 'success',
      },
      ...app.timeline,
    ],
  };

  const updatedApplications = applications.map((a) => (a.id === app.id ? updatedApp : a));

  // Step 9: Create activity log entry
  const activityLogEntry = {
    id: `act-${Date.now()}`,
    actor: actorName,
    action: `Confirmed enrolment for ${app.fullName} (${admissionNumber})`,
    target: `${app.referenceNo} · ${app.programName} · ${section.name}`,
    module: 'Online Admissions',
    timestamp: `${today} ${nowIso.slice(11, 16)}`,
  };

  return {
    ok: true,
    admissionNumber,
    updatedApp,
    updatedApplications,
    createdStudent,
    updatedStudents: [createdStudent, ...students],
    updatedCrmLeads,
    activityLogEntry,
  };
}

export function computeApplicationDashboardStats(applications: OnlineApplication[]) {
  const byStatus: Record<ApplicationStatus, number> = {
    Draft: 0,
    Submitted: 0,
    'Under Review': 0,
    'Documents Pending': 0,
    'Documents Verified': 0,
    Shortlisted: 0,
    Waitlisted: 0,
    Approved: 0,
    Rejected: 0,
    Enrolled: 0,
  };

  let feeCollected = 0;
  let pendingDocsCount = 0;

  for (const app of applications) {
    byStatus[app.status] += 1;
    if (app.feePayment?.paid) {
      feeCollected += app.feePayment.amount;
    }
    pendingDocsCount += app.documents.filter(
      (d) => d.status === 'Pending' || d.status === 'Resubmission Requested',
    ).length;
  }

  const submittedTotal = applications.filter((a) => a.status !== 'Draft').length;
  const enrolmentRate = submittedTotal > 0 ? Math.round((byStatus.Enrolled / submittedTotal) * 100) : 0;

  return {
    total: applications.length,
    submittedTotal,
    byStatus,
    feeCollected,
    pendingDocsCount,
    enrolmentRate,
  };
}
