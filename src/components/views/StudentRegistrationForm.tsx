import React, {useState} from 'react';
import {ArrowLeft, Save} from 'lucide-react';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, StudentRecord} from '../../types';
import {FileUploadDropzone, FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Button, PageHeader} from '../ui/Primitives';

interface StudentRegistrationFormProps {
  mode: 'create' | 'edit';
  initialStudent?: StudentRecord;
  campusId: CampusId;
  session: string;
  onSave: (student: StudentRecord) => void;
  onCancel: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function StudentRegistrationForm({
  mode,
  initialStudent,
  campusId,
  session,
  onSave,
  onCancel,
  onNotify,
}: StudentRegistrationFormProps) {
  const defaultCampus: Exclude<CampusId, 'all'> =
    initialStudent?.campusId ?? (campusId === 'all' ? 'main' : campusId);
  const seq = String(Math.floor(1000 + Math.random() * 8999));

  const [form, setForm] = useState({
    // Personal
    name: initialStudent?.name ?? '',
    admissionNo: initialStudent?.admissionNo ?? initialStudent?.rollNo ?? `ADM-2027-${seq}`,
    rollNo: initialStudent?.rollNo ?? `GV-27-${seq}`,
    registrationNo: initialStudent?.registrationNo ?? `REG-27-${seq}`,
    avatarUrl: initialStudent?.avatarUrl ?? '',
    dob: initialStudent?.dob ?? '2006-05-14',
    gender: initialStudent?.gender ?? 'Female',
    bloodGroup: initialStudent?.bloodGroup ?? 'O+',
    nationality: initialStudent?.nationality ?? 'Indian',
    category: initialStudent?.category ?? 'General',
    email: initialStudent?.email ?? '',
    phone: initialStudent?.phone ?? '',
    // Academic
    campusId: defaultCampus,
    department: initialStudent?.department ?? 'Computer Science',
    program: initialStudent?.program ?? 'B.Tech Computer Science',
    admissionSession: initialStudent?.admissionSession ?? session,
    academicSession: initialStudent?.academicSession ?? session,
    batch: initialStudent?.batch ?? '2026–30',
    semester: initialStudent?.semester ?? 'Sem 1',
    section: initialStudent?.section ?? 'A',
    enrolledDate: initialStudent?.enrolledDate ?? new Date().toISOString().slice(0, 10),
    admissionType: (initialStudent?.admissionType ?? 'Regular') as 'Regular' | 'Lateral Entry' | 'Transfer',
    previousQualification: initialStudent?.previousQualification ?? 'Grade 12 CBSE',
    // Guardian
    fatherName: initialStudent?.fatherName ?? '',
    motherName: initialStudent?.motherName ?? '',
    guardianName: initialStudent?.guardianName ?? '',
    guardianOccupation: initialStudent?.guardianOccupation ?? '',
    guardianPhone: initialStudent?.guardianPhone ?? '',
    guardianEmail: initialStudent?.guardianEmail ?? '',
    guardianRelation: initialStudent?.guardianRelation ?? 'Father',
    guardianPortalAccess: initialStudent?.guardianPortalAccess ?? true,
    // Address
    address: initialStudent?.address ?? '',
    currentAddress: initialStudent?.currentAddress ?? initialStudent?.address ?? '',
    sameAsPermanent: initialStudent?.sameAsPermanent ?? true,
    country: initialStudent?.country ?? 'India',
    state: initialStudent?.state ?? 'Karnataka',
    district: initialStudent?.district ?? 'Bengaluru Urban',
    city: initialStudent?.city ?? 'Bengaluru',
    pinCode: initialStudent?.pinCode ?? '560001',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const setField = <K extends keyof typeof form>(key: K, val: (typeof form)[K]) => {
    setForm((prev) => ({...prev, [key]: val}));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (form.name.trim().length < 2) nextErrors.name = 'Student name is required.';
    if (!form.admissionNo.trim()) nextErrors.admissionNo = 'Admission number is required.';
    if (!form.rollNo.trim()) nextErrors.rollNo = 'Roll number is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (form.phone.replace(/\D/g, '').length < 10) nextErrors.phone = 'Enter a valid 10-digit mobile number.';
    if (!form.guardianName.trim() && !form.fatherName.trim()) {
      nextErrors.guardianName = 'Enter guardian or father name.';
    }
    if (!form.address.trim()) nextErrors.address = 'Permanent address is required.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      onNotify('Please fix the highlighted required fields.', 'error');
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const record: StudentRecord = {
      id: initialStudent?.id ?? `stu-${Date.now()}`,
      name: form.name.trim(),
      admissionNo: form.admissionNo.trim(),
      rollNo: form.rollNo.trim(),
      registrationNo: form.registrationNo.trim(),
      avatarUrl: form.avatarUrl || undefined,
      dob: form.dob,
      gender: form.gender,
      bloodGroup: form.bloodGroup,
      nationality: form.nationality,
      category: form.category,
      email: form.email.trim(),
      phone: form.phone.trim(),
      campusId: form.campusId,
      department: form.department,
      program: form.program,
      admissionSession: form.admissionSession,
      academicSession: form.academicSession,
      batch: form.batch,
      semester: form.semester,
      section: form.section,
      enrolledDate: form.enrolledDate,
      admissionType: form.admissionType,
      previousQualification: form.previousQualification,
      fatherName: form.fatherName.trim(),
      motherName: form.motherName.trim(),
      guardianName: (form.guardianName || form.fatherName).trim(),
      guardianOccupation: form.guardianOccupation.trim(),
      guardianPhone: form.guardianPhone.trim() || '—',
      guardianEmail: form.guardianEmail.trim(),
      guardianRelation: form.guardianRelation,
      guardianPortalAccess: form.guardianPortalAccess,
      address: form.address.trim(),
      currentAddress: form.sameAsPermanent ? form.address.trim() : form.currentAddress.trim(),
      sameAsPermanent: form.sameAsPermanent,
      country: form.country,
      state: form.state,
      district: form.district,
      city: form.city,
      pinCode: form.pinCode,
      status: initialStudent?.status ?? 'Active',
      attendanceRate: initialStudent?.attendanceRate ?? 100,
      gpa: initialStudent?.gpa ?? 0,
      feeTotal: initialStudent?.feeTotal ?? 6400,
      feePaid: initialStudent?.feePaid ?? 0,
      feeStatus: initialStudent?.feeStatus ?? 'Pending',
      activities: initialStudent?.activities ?? [],
      documents: initialStudent?.documents ?? [],
      notes: initialStudent?.notes ?? [],
      courses: initialStudent?.courses ?? [],
      semesterHistory: initialStudent?.semesterHistory ?? [],
      activityLogs: [
        {
          id: `slog-${Date.now()}`,
          timestamp: today,
          actor: 'Admissions / Registrar',
          action: mode === 'create' ? `Registered new student (${form.admissionNo})` : 'Updated student registration profile',
          module: 'Student Information System',
        },
        ...(initialStudent?.activityLogs ?? []),
      ],
    };

    onSave(record);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-12">
      <PageHeader
        breadcrumbs={[
          {label: 'Students', onClick: onCancel},
          {label: mode === 'create' ? 'Add Student' : `Edit ${initialStudent?.name ?? ''}`},
        ]}
        title={mode === 'create' ? 'Add Student' : `Edit Student — ${initialStudent?.name ?? ''}`}
        description="Complete student registration across personal, academic, guardian, and address records."
        secondaryActions={
          <Button variant="secondary" icon={<ArrowLeft className="w-4 h-4" />} onClick={onCancel}>
            Cancel
          </Button>
        }
        primaryAction={
          <Button variant="primary" type="submit" icon={<Save className="w-4 h-4" />}>
            {mode === 'create' ? 'Register Student' : 'Save Changes'}
          </Button>
        }
      />

      {/* Section 1: Personal Information */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-5">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
          1. Personal Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Student Name" required error={errors.name}>
            <TextInput value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="Full legal name" />
          </FormField>
          <FormField label="Admission Number" required error={errors.admissionNo}>
            <TextInput value={form.admissionNo} onChange={(e) => setField('admissionNo', e.target.value)} className="font-mono" />
          </FormField>
          <FormField label="Roll Number" required error={errors.rollNo}>
            <TextInput value={form.rollNo} onChange={(e) => setField('rollNo', e.target.value)} className="font-mono" />
          </FormField>
          <FormField label="Registration Number">
            <TextInput value={form.registrationNo} onChange={(e) => setField('registrationNo', e.target.value)} className="font-mono" />
          </FormField>
          <FormField label="Date of Birth">
            <TextInput type="date" value={form.dob} onChange={(e) => setField('dob', e.target.value)} />
          </FormField>
          <FormField label="Gender">
            <SelectField value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </SelectField>
          </FormField>
          <FormField label="Blood Group">
            <SelectField value={form.bloodGroup} onChange={(e) => setField('bloodGroup', e.target.value)}>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => <option key={bg} value={bg}>{bg}</option>)}
            </SelectField>
          </FormField>
          <FormField label="Nationality">
            <TextInput value={form.nationality} onChange={(e) => setField('nationality', e.target.value)} />
          </FormField>
          <FormField label="Category">
            <SelectField value={form.category} onChange={(e) => setField('category', e.target.value)}>
              {['General', 'OBC', 'SC', 'ST', 'EWS'].map((c) => <option key={c} value={c}>{c}</option>)}
            </SelectField>
          </FormField>
          <FormField label="Email Address" required error={errors.email}>
            <TextInput type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} />
          </FormField>
          <FormField label="Mobile Number" required error={errors.phone}>
            <TextInput value={form.phone} onChange={(e) => setField('phone', e.target.value)} placeholder="+91 98XXXXXXXX" />
          </FormField>
          <div className="md:col-span-3">
            <FormField label="Student Photograph">
              <FileUploadDropzone
                label="Upload passport-size photograph (JPG/PNG)"
                accept="image/*"
                previewUrl={form.avatarUrl || undefined}
                previewName="Student Photograph"
                onClear={() => setField('avatarUrl', '')}
                onFilesSelected={(files) => {
                  if (files[0]?.dataUrl) setField('avatarUrl', files[0].dataUrl);
                }}
              />
            </FormField>
          </div>
        </div>
      </section>

      {/* Section 2: Academic Information */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-5">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
          2. Academic Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Campus">
            <SelectField value={form.campusId} onChange={(e) => setField('campusId', e.target.value as Exclude<CampusId, 'all'>)}>
              {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectField>
          </FormField>
          <FormField label="Department">
            <SelectField value={form.department} onChange={(e) => setField('department', e.target.value)}>
              {['Computer Science', 'Engineering', 'Business', 'Sciences', 'Design'].map((d) => <option key={d} value={d}>{d}</option>)}
            </SelectField>
          </FormField>
          <FormField label="Program">
            <TextInput value={form.program} onChange={(e) => setField('program', e.target.value)} />
          </FormField>
          <FormField label="Admission Session">
            <TextInput value={form.admissionSession} onChange={(e) => setField('admissionSession', e.target.value)} />
          </FormField>
          <FormField label="Academic Session">
            <TextInput value={form.academicSession} onChange={(e) => setField('academicSession', e.target.value)} />
          </FormField>
          <FormField label="Batch">
            <TextInput value={form.batch} onChange={(e) => setField('batch', e.target.value)} placeholder="2026–30" />
          </FormField>
          <FormField label="Semester">
            <SelectField value={form.semester} onChange={(e) => setField('semester', e.target.value)}>
              {['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'].map((s) => <option key={s} value={s}>{s}</option>)}
            </SelectField>
          </FormField>
          <FormField label="Section">
            <TextInput value={form.section} onChange={(e) => setField('section', e.target.value)} placeholder="A" />
          </FormField>
          <FormField label="Admission Date">
            <TextInput type="date" value={form.enrolledDate} onChange={(e) => setField('enrolledDate', e.target.value)} />
          </FormField>
          <FormField label="Admission Type">
            <SelectField value={form.admissionType} onChange={(e) => setField('admissionType', e.target.value as 'Regular' | 'Lateral Entry' | 'Transfer')}>
              <option value="Regular">Regular</option>
              <option value="Lateral Entry">Lateral Entry</option>
              <option value="Transfer">Transfer</option>
            </SelectField>
          </FormField>
          <div className="md:col-span-2">
            <FormField label="Previous Qualification">
              <TextInput value={form.previousQualification} onChange={(e) => setField('previousQualification', e.target.value)} />
            </FormField>
          </div>
        </div>
      </section>

      {/* Section 3: Guardian Information */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-5">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
          3. Guardian Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Father's Name">
            <TextInput value={form.fatherName} onChange={(e) => setField('fatherName', e.target.value)} />
          </FormField>
          <FormField label="Mother's Name">
            <TextInput value={form.motherName} onChange={(e) => setField('motherName', e.target.value)} />
          </FormField>
          <FormField label="Primary Guardian Name" required error={errors.guardianName}>
            <TextInput value={form.guardianName} onChange={(e) => setField('guardianName', e.target.value)} />
          </FormField>
          <FormField label="Occupation">
            <TextInput value={form.guardianOccupation} onChange={(e) => setField('guardianOccupation', e.target.value)} />
          </FormField>
          <FormField label="Contact Number">
            <TextInput value={form.guardianPhone} onChange={(e) => setField('guardianPhone', e.target.value)} />
          </FormField>
          <FormField label="Guardian Email">
            <TextInput type="email" value={form.guardianEmail} onChange={(e) => setField('guardianEmail', e.target.value)} />
          </FormField>
          <FormField label="Relationship">
            <SelectField value={form.guardianRelation} onChange={(e) => setField('guardianRelation', e.target.value)}>
              {['Father', 'Mother', 'Uncle', 'Aunt', 'Sibling', 'Legal Guardian'].map((r) => <option key={r} value={r}>{r}</option>)}
            </SelectField>
          </FormField>
          <div className="md:col-span-2 flex items-center pt-5">
            <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={form.guardianPortalAccess}
                onChange={(e) => setField('guardianPortalAccess', e.target.checked)}
                className="accent-[var(--primary)]"
              />
              Authorize Parent / Guardian Portal access for attendance, timetable, and fee alerts
            </label>
          </div>
        </div>
      </section>

      {/* Section 4: Address Information */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-5">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
          4. Address Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="Permanent Address" required error={errors.address}>
            <TextArea rows={2} value={form.address} onChange={(e) => setField('address', e.target.value)} />
          </FormField>
          <div className="space-y-2">
            <FormField label="Current Address">
              <TextArea
                rows={2}
                disabled={form.sameAsPermanent}
                value={form.sameAsPermanent ? form.address : form.currentAddress}
                onChange={(e) => setField('currentAddress', e.target.value)}
              />
            </FormField>
            <label className="inline-flex items-center gap-2 text-[12px] text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={form.sameAsPermanent}
                onChange={(e) => setField('sameAsPermanent', e.target.checked)}
                className="accent-[var(--primary)]"
              />
              Same as Permanent Address
            </label>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <FormField label="Country"><TextInput value={form.country} onChange={(e) => setField('country', e.target.value)} /></FormField>
          <FormField label="State"><TextInput value={form.state} onChange={(e) => setField('state', e.target.value)} /></FormField>
          <FormField label="District"><TextInput value={form.district} onChange={(e) => setField('district', e.target.value)} /></FormField>
          <FormField label="City"><TextInput value={form.city} onChange={(e) => setField('city', e.target.value)} /></FormField>
          <FormField label="PIN Code"><TextInput value={form.pinCode} onChange={(e) => setField('pinCode', e.target.value)} /></FormField>
        </div>
      </section>
    </form>
  );
}
