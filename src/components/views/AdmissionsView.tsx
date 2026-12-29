import {useEffect, useState} from 'react';
import {Check, Save, Trash2} from 'lucide-react';
import {CAMPUSES} from '../../data/seedData';
import type {AdmissionDraft, CampusId, StudentRecord} from '../../types';
import {
  getDependentPrograms,
  getDependentSections,
  validateAdmissionStep,
} from '../../utils/campusLogic';
import {
  DateInput,
  FileUploadDropzone,
  FormField,
  MultiSelect,
  SearchableSelect,
  TextArea,
  TextInput,
} from '../ui/FormControls';
import {Button, ConfirmDialog, PageHeader} from '../ui/Primitives';

const DRAFT_KEY = 'gv-admission-draft';

const STEPS = [
  {title: 'Personal details', desc: 'Identity and contact'},
  {title: 'Academic track', desc: 'Campus, program & history'},
  {title: 'Guardian contact', desc: 'Emergency contact details'},
  {title: 'Documents', desc: 'Transcripts & verification'},
  {title: 'Review & submit', desc: 'Confirm enrollment record'},
];

function createEmptyDraft(defaultCampus: CampusId): AdmissionDraft {
  return {
    step: 0,
    updatedAt: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dob: '',
    gender: '',
    address: '',
    campusId: (defaultCampus === 'all' ? 'main' : defaultCampus) as Exclude<CampusId, 'all'>,
    department: 'Computer Science',
    program: 'B.Tech Computer Science',
    section: defaultCampus === 'north' ? 'N-A' : defaultCampus === 'science' ? 'S-A' : 'A',
    previousSchool: '',
    priorScore: '',
    activities: [],
    guardianName: '',
    guardianRelation: 'Father',
    guardianPhone: '',
    guardianEmail: '',
    documents: [],
  };
}

export function AdmissionsView({
  campusId,
  onSubmitStudent,
  onCancel,
  onNotify,
}: {
  campusId: CampusId;
  onSubmitStudent: (student: StudentRecord) => void;
  onCancel: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [draft, setDraft] = useState<AdmissionDraft>(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) return JSON.parse(raw) as AdmissionDraft;
    } catch {
      // ignore
    }
    return createEmptyDraft(campusId);
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(DRAFT_KEY));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    setErrors({});
  }, [draft.step]);

  const update = <K extends keyof AdmissionDraft>(key: K, value: AdmissionDraft[K]) => {
    setDraft((prev) => ({...prev, [key]: value}));
    setIsDirty(true);
    if (errors[key as string]) {
      setErrors((prev) => {
        const next = {...prev};
        delete next[key as string];
        return next;
      });
    }
  };

  const programOptions = getDependentPrograms(draft.department);
  const sectionOptions = getDependentSections(draft.campusId);

  const handleSaveDraft = () => {
    const stamped = {...draft, updatedAt: new Date().toISOString()};
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(stamped));
      setHasSavedDraft(true);
      setIsDirty(false);
      onNotify('Admission draft saved locally.');
    } catch {
      onNotify('Unable to save draft.', 'error');
    }
  };

  const handleClearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    setDraft(createEmptyDraft(campusId));
    setHasSavedDraft(false);
    setIsDirty(false);
    setErrors({});
    onNotify('Draft cleared.', 'info');
  };

  const handleNext = () => {
    const stepErrors = validateAdmissionStep(draft.step, draft);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setDraft((prev) => ({...prev, step: Math.min(STEPS.length - 1, prev.step + 1)}));
  };

  const handleSubmit = async () => {
    // Re-validate core steps before finalizing
    for (let s = 0; s <= 2; s += 1) {
      const stepErrors = validateAdmissionStep(s, draft);
      if (Object.keys(stepErrors).length > 0) {
        setDraft((prev) => ({...prev, step: s}));
        setErrors(stepErrors);
        onNotify('Please complete all required fields.', 'error');
        return;
      }
    }

    setSubmitting(true);
    await new Promise((resolve) => window.setTimeout(resolve, 650));

    const num = Math.floor(300 + Math.random() * 650);
    const feeTotal = draft.department === 'Business' ? 7200 : draft.department === 'Design' ? 5900 : 6400;
    const newStudent: StudentRecord = {
      id: `stu-${Date.now()}`,
      rollNo: `GV-26-0${num}`,
      name: `${draft.firstName.trim()} ${draft.lastName.trim()}`,
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      avatarUrl: draft.photoPreview,
      campusId: draft.campusId,
      program: draft.program,
      department: draft.department,
      semester: 'Sem 1',
      section: draft.section,
      status: 'Active',
      attendanceRate: 100,
      gpa: 0,
      feeTotal,
      feePaid: 0,
      feeStatus: 'Pending',
      enrolledDate: new Date().toISOString().slice(0, 10),
      guardianName: draft.guardianName.trim(),
      guardianPhone: draft.guardianPhone.trim(),
      guardianRelation: draft.guardianRelation,
      address: draft.address.trim() || 'Pending campus verification',
      dob: draft.dob,
      gender: draft.gender,
      activities: draft.activities,
      documents: draft.documents.map((d, i) => ({
        id: `doc-${Date.now()}-${i}`,
        name: d.name,
        type: d.type,
        size: d.size,
        uploadedAt: new Date().toISOString().slice(0, 10),
        status: 'Pending Review',
        previewDataUrl: d.previewDataUrl,
      })),
      notes: [
        {
          id: `note-${Date.now()}`,
          author: 'Admissions Desk',
          date: new Date().toISOString().slice(0, 10),
          category: 'Academic',
          content: `Admitted from ${draft.previousSchool}${draft.priorScore ? ` (Prior score: ${draft.priorScore})` : ''}.`,
        },
      ],
      courses: [],
    };

    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    setSubmitting(false);
    setIsDirty(false);
    onSubmitStudent(newStudent);
  };

  return (
    <div className="space-y-6 pb-20 sm:pb-6">
      <PageHeader
        breadcrumbs={[
          {label: 'Admissions'},
          {label: 'New Admission'},
        ]}
        title="New Student Admission"
        description="Complete the multi-step enrollment form. Progress can be saved as a draft at any time."
        secondaryActions={
          <>
            {hasSavedDraft && (
              <Button variant="ghost" size="sm" icon={<Trash2 className="w-3.5 h-3.5" />} onClick={handleClearDraft}>
                Clear draft
              </Button>
            )}
            <Button variant="secondary" icon={<Save className="w-4 h-4" />} onClick={handleSaveDraft}>
              Save draft
            </Button>
          </>
        }
      />

      {/* Horizontal Stepper */}
      <ol aria-label="Admission steps" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {STEPS.map((st, idx) => {
          const isCurrent = draft.step === idx;
          const isDone = draft.step > idx;
          return (
            <li key={st.title}>
              <button
                type="button"
                onClick={() => {
                  if (idx <= draft.step) setDraft((prev) => ({...prev, step: idx}));
                }}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  isCurrent
                    ? 'border-[var(--primary)] bg-[var(--primary-light)]'
                    : isDone
                      ? 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] opacity-75 cursor-default'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${
                      isDone
                        ? 'bg-[var(--success)] text-white'
                        : isCurrent
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                          : 'border border-[var(--border-default)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {isDone ? <Check className="w-3 h-3" /> : idx + 1}
                  </span>
                  <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                    {st.title}
                  </span>
                </div>
                <p className="mt-1 pl-7 text-[11px] text-[var(--text-secondary)] truncate hidden sm:block">
                  {st.desc}
                </p>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Main Logical Section Card */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 sm:p-6 max-w-4xl">
        {draft.step === 0 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Personal details</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">Legal student name, contact details, and profile photograph.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="First name" htmlFor="adm-first" required error={errors.firstName}>
                <TextInput
                  id="adm-first"
                  error={Boolean(errors.firstName)}
                  value={draft.firstName}
                  onChange={(e) => update('firstName', e.target.value)}
                  placeholder="e.g. Kavya"
                />
              </FormField>
              <FormField label="Last name" htmlFor="adm-last" required error={errors.lastName}>
                <TextInput
                  id="adm-last"
                  error={Boolean(errors.lastName)}
                  value={draft.lastName}
                  onChange={(e) => update('lastName', e.target.value)}
                  placeholder="e.g. Sharma"
                />
              </FormField>
              <FormField label="Email address" htmlFor="adm-email" required error={errors.email}>
                <TextInput
                  id="adm-email"
                  type="email"
                  error={Boolean(errors.email)}
                  value={draft.email}
                  onChange={(e) => update('email', e.target.value)}
                  placeholder="kavya.sharma@example.com"
                />
              </FormField>
              <FormField label="Phone number" htmlFor="adm-phone" required error={errors.phone}>
                <TextInput
                  id="adm-phone"
                  error={Boolean(errors.phone)}
                  value={draft.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  placeholder="+91 98450 00000"
                />
              </FormField>
              <FormField label="Date of birth" htmlFor="adm-dob" required error={errors.dob}>
                <DateInput
                  id="adm-dob"
                  error={Boolean(errors.dob)}
                  value={draft.dob}
                  onChange={(e) => update('dob', e.target.value)}
                />
              </FormField>
              <FormField label="Gender" htmlFor="adm-gender" required error={errors.gender}>
                <select
                  id="adm-gender"
                  value={draft.gender}
                  onChange={(e) => update('gender', e.target.value)}
                  className={`w-full h-9 px-3 rounded-md border bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)] ${
                    errors.gender ? 'border-[var(--danger)]' : 'border-[var(--border-default)]'
                  }`}
                >
                  <option value="">Select gender</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </FormField>
            </div>

            <FormField label="Residential address" htmlFor="adm-addr">
              <TextArea
                id="adm-addr"
                rows={2}
                value={draft.address}
                onChange={(e) => update('address', e.target.value)}
                placeholder="Street, city, postal code"
              />
            </FormField>

            <FormField label="Profile photo (optional)" hint="JPEG or PNG, displayed on student ID and directory.">
              <FileUploadDropzone
                label="Upload student portrait"
                accept="image/*"
                previewUrl={draft.photoPreview}
                previewName="student-portrait"
                onClear={() => update('photoPreview', undefined)}
                onFilesSelected={(files) => {
                  if (files[0]?.dataUrl) update('photoPreview', files[0].dataUrl);
                }}
              />
            </FormField>
          </div>
        )}

        {draft.step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Academic track</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">Campus selection updates available sections; department updates available programs.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Campus" htmlFor="adm-campus" required error={errors.campusId}>
                <SearchableSelect
                  id="adm-campus"
                  value={draft.campusId}
                  onChange={(val) => {
                    const nextCampus = val as Exclude<CampusId, 'all'>;
                    const validSections = getDependentSections(nextCampus);
                    setDraft((prev) => ({
                      ...prev,
                      campusId: nextCampus,
                      section: validSections[0] ?? 'A',
                    }));
                    setIsDirty(true);
                  }}
                  options={CAMPUSES.map((c) => ({value: c.id, label: c.name, sublabel: c.city}))}
                />
              </FormField>

              <FormField label="Section" htmlFor="adm-section" required error={errors.section}>
                <select
                  id="adm-section"
                  value={draft.section}
                  onChange={(e) => update('section', e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
                >
                  {sectionOptions.map((sec) => (
                    <option key={sec} value={sec}>
                      Section {sec}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Department" htmlFor="adm-dept" required error={errors.department}>
                <SearchableSelect
                  id="adm-dept"
                  value={draft.department}
                  onChange={(val) => {
                    const validPrograms = getDependentPrograms(val);
                    setDraft((prev) => ({
                      ...prev,
                      department: val,
                      program: validPrograms[0] ?? '',
                    }));
                    setIsDirty(true);
                  }}
                  options={['Computer Science', 'Engineering', 'Business', 'Sciences', 'Design'].map((d) => ({
                    value: d,
                    label: d,
                  }))}
                />
              </FormField>

              <FormField label="Program" htmlFor="adm-program" required error={errors.program}>
                <SearchableSelect
                  id="adm-program"
                  value={draft.program}
                  onChange={(val) => update('program', val)}
                  options={programOptions.map((p) => ({value: p, label: p}))}
                />
              </FormField>

              <FormField label="Previous institution" htmlFor="adm-school" required error={errors.previousSchool}>
                <TextInput
                  id="adm-school"
                  error={Boolean(errors.previousSchool)}
                  value={draft.previousSchool}
                  onChange={(e) => update('previousSchool', e.target.value)}
                  placeholder="High school or college name"
                />
              </FormField>

              <FormField label="Prior percentage / GPA" htmlFor="adm-score">
                <TextInput
                  id="adm-score"
                  value={draft.priorScore}
                  onChange={(e) => update('priorScore', e.target.value)}
                  placeholder="e.g. 92.4% or 3.7"
                />
              </FormField>
            </div>

            <FormField label="Extracurricular activities (multi-select)">
              <MultiSelect
                values={draft.activities}
                onChange={(vals) => update('activities', vals)}
                options={[
                  'Robotics Club',
                  'ACM Chapter',
                  'Debate Union',
                  'Design Collective',
                  'Finance Society',
                  'Sports Council',
                  'Astronomy Club',
                ]}
                placeholder="Select student clubs or interests"
              />
            </FormField>
          </div>
        )}

        {draft.step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Guardian & emergency contact</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">Used for academic advisories, fee notifications, and emergency alerts.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Guardian full name" htmlFor="adm-gname" required error={errors.guardianName}>
                <TextInput
                  id="adm-gname"
                  error={Boolean(errors.guardianName)}
                  value={draft.guardianName}
                  onChange={(e) => update('guardianName', e.target.value)}
                  placeholder="e.g. Rajesh Sharma"
                />
              </FormField>

              <FormField label="Relationship" htmlFor="adm-grel" required error={errors.guardianRelation}>
                <select
                  id="adm-grel"
                  value={draft.guardianRelation}
                  onChange={(e) => update('guardianRelation', e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
                >
                  {['Father', 'Mother', 'Legal Guardian', 'Sibling', 'Spouse'].map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Emergency phone" htmlFor="adm-gphone" required error={errors.guardianPhone}>
                <TextInput
                  id="adm-gphone"
                  error={Boolean(errors.guardianPhone)}
                  value={draft.guardianPhone}
                  onChange={(e) => update('guardianPhone', e.target.value)}
                  placeholder="+91 98450 11200"
                />
              </FormField>

              <FormField label="Guardian email (optional)" htmlFor="adm-gemail" error={errors.guardianEmail}>
                <TextInput
                  id="adm-gemail"
                  type="email"
                  error={Boolean(errors.guardianEmail)}
                  value={draft.guardianEmail}
                  onChange={(e) => update('guardianEmail', e.target.value)}
                  placeholder="guardian@example.com"
                />
              </FormField>
            </div>
          </div>
        )}

        {draft.step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Supporting documents</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">Upload transcripts, government ID, or transfer certificates. Documents can also be uploaded later.</p>
            </div>

            <FileUploadDropzone
              label="Upload transcripts, ID proof, or certificates"
              multiple
              onFilesSelected={(files) => {
                update('documents', [
                  ...draft.documents,
                  ...files.map((f) => ({
                    name: f.name,
                    size: f.size,
                    type: 'Transcript' as const,
                    previewDataUrl: f.dataUrl,
                  })),
                ]);
              }}
            />

            {draft.documents.length > 0 && (
              <ul className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] rounded-md">
                {draft.documents.map((doc, i) => (
                  <li key={`${doc.name}-${i}`} className="px-4 py-3 flex items-center justify-between gap-3 text-[13px]">
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--text-primary)] truncate">{doc.name}</p>
                      <p className="text-[12px] text-[var(--text-secondary)]">{doc.size} · Ready</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${doc.name}`}
                      onClick={() => update('documents', draft.documents.filter((_, idx) => idx !== i))}
                      className="text-[var(--text-muted)] hover:text-[var(--danger)] p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {draft.step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Review & submit</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">Verify details before creating the student record in the active directory.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 text-[13px] pt-2">
              <div className="space-y-2 pb-4 border-b border-[var(--border-subtle)]">
                <p className="text-[12px] font-semibold text-[var(--text-muted)]">Personal</p>
                <p className="font-medium text-[var(--text-primary)]">
                  {draft.firstName} {draft.lastName}
                </p>
                <p className="text-[var(--text-secondary)]">{draft.email} · {draft.phone}</p>
                <p className="text-[var(--text-secondary)]">{draft.dob} · {draft.gender}</p>
              </div>

              <div className="space-y-2 pb-4 border-b border-[var(--border-subtle)]">
                <p className="text-[12px] font-semibold text-[var(--text-muted)]">Academic</p>
                <p className="font-medium text-[var(--text-primary)]">{draft.program}</p>
                <p className="text-[var(--text-secondary)]">
                  {CAMPUSES.find((c) => c.id === draft.campusId)?.name} · {draft.department} · Sec {draft.section}
                </p>
                <p className="text-[var(--text-secondary)]">Prior: {draft.previousSchool}</p>
              </div>

              <div className="space-y-2">
                <p className="text-[12px] font-semibold text-[var(--text-muted)]">Guardian</p>
                <p className="font-medium text-[var(--text-primary)]">
                  {draft.guardianName} ({draft.guardianRelation})
                </p>
                <p className="text-[var(--text-secondary)]">{draft.guardianPhone}</p>
              </div>

              <div className="space-y-2">
                <p className="text-[12px] font-semibold text-[var(--text-muted)]">Attachments & Activities</p>
                <p className="text-[var(--text-primary)]">{draft.documents.length} document(s) attached</p>
                <p className="text-[var(--text-secondary)]">
                  {draft.activities.length ? draft.activities.join(' · ') : 'No clubs selected'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Footer Actions */}
        <div className="hidden sm:flex items-center justify-between gap-3 pt-6 mt-6 border-t border-[var(--border-default)]">
          <Button
            variant="secondary"
            onClick={() => (isDirty ? setConfirmCancel(true) : onCancel())}
          >
            Cancel
          </Button>
          <div className="flex items-center gap-2">
            {draft.step > 0 && (
              <Button
                variant="secondary"
                onClick={() => setDraft((prev) => ({...prev, step: Math.max(0, prev.step - 1)}))}
              >
                Previous
              </Button>
            )}
            {draft.step < STEPS.length - 1 ? (
              <Button variant="primary" onClick={handleNext}>
                Save and continue
              </Button>
            ) : (
              <Button variant="primary" loading={submitting} onClick={handleSubmit}>
                Submit admission
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Action Bar */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)] border-t border-[var(--border-default)] px-4 py-3 flex items-center justify-between gap-2">
        {draft.step > 0 ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setDraft((prev) => ({...prev, step: Math.max(0, prev.step - 1)}))}
          >
            Back
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => (isDirty ? setConfirmCancel(true) : onCancel())}>
            Cancel
          </Button>
        )}
        {draft.step < STEPS.length - 1 ? (
          <Button variant="primary" size="sm" onClick={handleNext}>
            Continue
          </Button>
        ) : (
          <Button variant="primary" size="sm" loading={submitting} onClick={handleSubmit}>
            Submit
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Leave admission form?"
        description="You have unsaved changes. Save as draft first or discard your progress."
        confirmLabel="Discard changes"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          onCancel();
        }}
      />
    </div>
  );
}
