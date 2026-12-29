import {useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Moon,
  Save,
  Search,
  ShieldAlert,
  Sun,
  Upload,
} from 'lucide-react';
import type {OrgCampus, OrgProgram} from '../../types/academicOrg';
import {
  ALL_ADMISSION_DOC_TYPES,
  type AdmissionDocType,
  type ApplicationFormConfig,
  type OnlineApplication,
} from '../../types/onlineAdmission';
import {createBlankApplication} from '../../data/onlineAdmissionSeed';
import {
  generateApplicationRef,
  getRequiredDocTypes,
  validateApplicationStep,
} from '../../utils/onlineAdmissionLogic';
import {
  buildAdmissionConfirmationPdfBlob,
  buildApplicationPdfBlob,
  triggerBlobDownload,
} from '../../utils/pdfGenerator';
import {Button, StatusText} from '../ui/Primitives';
import {FieldGroup, SelectField, TextAreaField, TextInput} from '../ui/FormControls';

const STEPS = [
  {id: 1, label: 'Program'},
  {id: 2, label: 'Personal'},
  {id: 3, label: 'Guardian'},
  {id: 4, label: 'Address'},
  {id: 5, label: 'Academics'},
  {id: 6, label: 'Documents'},
  {id: 7, label: 'App Fee'},
  {id: 8, label: 'Review'},
];

function statusTone(status: OnlineApplication['status']): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'Enrolled' || status === 'Approved' || status === 'Documents Verified') return 'success';
  if (status === 'Rejected') return 'danger';
  if (status === 'Documents Pending' || status === 'Waitlisted') return 'warning';
  if (status === 'Draft') return 'neutral';
  return 'info';
}

interface PublicAdmissionPortalProps {
  mode: 'form' | 'status';
  formSlug?: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  formConfigs: ApplicationFormConfig[];
  campuses: OrgCampus[];
  programs: OrgProgram[];
  applications: OnlineApplication[];
  onUpsertApplication: (app: OnlineApplication) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function PublicAdmissionPortal({
  mode,
  formSlug,
  theme,
  onToggleTheme,
  formConfigs,
  campuses,
  programs,
  applications,
  onUpsertApplication,
  onNavigate,
  onNotify,
}: PublicAdmissionPortalProps) {
  const matchedFormConfig = useMemo(
    () => (formSlug ? formConfigs.find((f) => f.slug === formSlug) : formConfigs[0]),
    [formConfigs, formSlug],
  );
  const isMissingFormSlug = mode === 'form' && Boolean(formSlug) && !matchedFormConfig;
  const activeFormConfig = matchedFormConfig ?? formConfigs[0];

  // Resume saved draft state
  const savedDrafts = useMemo(
    () => applications.filter((a) => a.status === 'Draft'),
    [applications],
  );

  const [draft, setDraft] = useState<OnlineApplication>(() => {
    const existingDraft = applications.find((a) => a.status === 'Draft' && a.formSlug === activeFormConfig.slug);
    if (existingDraft) return existingDraft;
    return createBlankApplication(activeFormConfig, generateApplicationRef(applications));
  });
  const [step, setStep] = useState<number>(draft.currentStep || 1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedApp, setSubmittedApp] = useState<OnlineApplication | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'Demo Card' | 'Demo UPI' | 'Demo NetBanking'>('Demo UPI');
  const [processingPay, setProcessingPay] = useState(false);
  const [previewDocUrl, setPreviewDocUrl] = useState<{name: string; url: string} | null>(null);

  // Status Tracker state
  const [trackQuery, setTrackQuery] = useState('APP-2027-01001');
  const trackedApp = useMemo(() => {
    const q = trackQuery.trim().toLowerCase();
    if (!q) return null;
    return applications.find(
      (a) => a.referenceNo.toLowerCase() === q || a.email.toLowerCase() === q || (a.admissionNumber && a.admissionNumber.toLowerCase() === q),
    ) ?? null;
  }, [applications, trackQuery]);

  const updateDraft = (patch: Partial<OnlineApplication>) => {
    setDraft((prev) => ({...prev, ...patch, updatedAt: new Date().toISOString().slice(0, 10)}));
  };

  const handleSaveDraft = (silent = false) => {
    const saved: OnlineApplication = {...draft, currentStep: step, updatedAt: new Date().toISOString().slice(0, 10)};
    onUpsertApplication(saved);
    if (!silent) {
      onNotify(`Draft saved (${saved.referenceNo}). You can resume anytime using this reference.`, 'success');
    }
  };

  const handleResumeDraft = (target: OnlineApplication) => {
    setDraft(target);
    setStep(target.currentStep || 1);
    setSubmittedApp(null);
    setErrors({});
    onNotify(`Resumed draft ${target.referenceNo}.`, 'info');
  };

  const handleNext = () => {
    const res = validateApplicationStep(step, draft, activeFormConfig);
    if (!res.valid) {
      setErrors(res.errors);
      onNotify('Please complete all highlighted required fields before continuing.', 'error');
      return;
    }
    setErrors({});
    const nextStep = Math.min(8, step + 1);
    setStep(nextStep);
    onUpsertApplication({...draft, currentStep: nextStep});
  };

  const handleFileUpload = (docType: AdmissionDocType, file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onNotify('File exceeds 5 MB limit.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
      const newDoc = {
        id: `udoc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        docType,
        fileName: file.name,
        fileSize: file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`,
        mimeType: file.type || 'application/octet-stream',
        previewDataUrl: dataUrl,
        uploadedAt: new Date().toISOString().slice(0, 10),
        status: 'Pending' as const,
      };
      setDraft((prev) => ({
        ...prev,
        documents: [...prev.documents.filter((d) => d.docType !== docType), newDoc],
      }));
      onNotify(`Uploaded ${file.name} for ${docType}.`);
    };
    reader.readAsDataURL(file);
  };

  const handleDemoPayment = () => {
    setProcessingPay(true);
    setTimeout(() => {
      const refPrefix = paymentMethod === 'Demo UPI' ? 'DEMO-UPI' : paymentMethod === 'Demo Card' ? 'DEMO-CRD' : 'DEMO-NB';
      const txnRef = `${refPrefix}-${Math.floor(100000 + Math.random() * 899999)}`;
      const today = new Date().toISOString().slice(0, 10);
      const updated: OnlineApplication = {
        ...draft,
        feePayment: {
          paid: true,
          amount: draft.applicationFeeAmount,
          method: paymentMethod,
          transactionRef: txnRef,
          paidAt: today,
          gatewayLabel: 'Demo Payment Service',
        },
        timeline: [
          {
            id: `atl-pay-${Date.now()}`,
            title: 'Application Fee Paid (Demo)',
            detail: `Simulated $${draft.applicationFeeAmount} payment via ${paymentMethod} (${txnRef}).`,
            actor: 'Demo Payment Service',
            timestamp: today,
            tone: 'success',
          },
          ...draft.timeline,
        ],
      };
      setDraft(updated);
      onUpsertApplication(updated);
      setProcessingPay(false);
      onNotify(`Demo payment confirmed (${txnRef}).`);
    }, 650);
  };

  const handleSubmitFinal = () => {
    const res = validateApplicationStep(8, draft, activeFormConfig);
    if (!res.valid) {
      setErrors(res.errors);
      return;
    }
    for (let s = 1; s <= 7; s += 1) {
      const check = validateApplicationStep(s, draft, activeFormConfig);
      if (!check.valid) {
        setStep(s);
        setErrors(check.errors);
        onNotify(`Please complete Step ${s} (${STEPS[s - 1].label}) before final submission.`, 'error');
        return;
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    const finalized: OnlineApplication = {
      ...draft,
      status: 'Submitted',
      submittedAt: today,
      updatedAt: today,
      currentStep: 8,
      timeline: [
        {
          id: `atl-sub-${Date.now()}`,
          title: 'Application Submitted',
          detail: `Submitted online application ${draft.referenceNo} for ${draft.programName}.`,
          actor: draft.fullName || 'Applicant',
          timestamp: today,
          tone: 'success',
        },
        ...draft.timeline,
      ],
    };
    onUpsertApplication(finalized);
    setSubmittedApp(finalized);
    onNotify(`Application ${finalized.referenceNo} submitted successfully!`);
  };

  const headerBar = (
    <header className="sticky top-0 z-20 h-16 bg-[var(--bg-surface)] border-b border-[var(--border-default)]">
      <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/admissions/forms')}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <span className="w-8 h-8 rounded-md bg-[var(--primary)] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[var(--text-primary)] leading-tight truncate">GyanVaniAI Campus</p>
            <p className="text-[11px] text-[var(--text-secondary)] leading-tight truncate">Online Admissions Portal</p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant={mode === 'form' ? 'primary' : 'secondary'}
            onClick={() => onNavigate(`/apply/${activeFormConfig.slug}`)}
          >
            Apply Online
          </Button>
          <Button
            size="sm"
            variant={mode === 'status' ? 'primary' : 'secondary'}
            onClick={() => onNavigate('/application-status')}
          >
            Track Status
          </Button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="w-8 h-8 rounded-md border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Button size="sm" variant="ghost" onClick={() => onNavigate('/admissions/application-dashboard')}>
            Admin
          </Button>
        </div>
      </div>
    </header>
  );

  if (isMissingFormSlug) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-8 text-center space-y-4">
          <p className="text-[12px] font-mono font-semibold text-[var(--danger)]">404 · Form Not Found</p>
          <h1 className="text-[22px] font-semibold">Application Form Unavailable</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            No active admission form matches <span className="font-mono text-[var(--text-primary)]">/apply/{formSlug}</span>.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Button variant="primary" onClick={() => onNavigate(`/apply/${formConfigs[0]?.slug ?? 'fall-2027-ug'}`)}>Open Active Form</Button>
            <Button variant="secondary" onClick={() => onNavigate('/application-status')}>Track Status</Button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== STATUS TRACKER ====================
  if (mode === 'status') {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        {headerBar}
        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div>
            <h1 className="text-[24px] font-semibold tracking-tight">Application Status Tracking</h1>
            <p className="text-[14px] text-[var(--text-secondary)] mt-1">
              Enter your Application Reference Number, email address, or issued Admission Number to check live review progress.
            </p>
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={trackQuery}
                  onChange={(e) => setTrackQuery(e.target.value)}
                  placeholder="e.g. APP-2027-01001 or tanvi.agarwal@example.com"
                  className="w-full h-10 pl-9 pr-3 text-[13px] rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)]"
                />
              </div>
              <Button variant="primary" onClick={() => onNotify(trackedApp ? `Loaded ${trackedApp.referenceNo}.` : 'No matching application found.', trackedApp ? 'info' : 'error')}>
                Check Status
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 text-[12px] text-[var(--text-secondary)]">
              <span>Quick try:</span>
              {['APP-2027-01001', 'APP-2027-01002', 'APP-2027-01004', 'APP-2027-01005'].map((ref) => (
                <button
                  key={ref}
                  type="button"
                  onClick={() => setTrackQuery(ref)}
                  className="font-mono text-[var(--primary)] hover:underline"
                >
                  {ref}
                </button>
              ))}
            </div>
          </div>

          {trackedApp ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
              <div className="px-6 py-5 border-b border-[var(--border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[12px] text-[var(--text-secondary)]">{trackedApp.referenceNo}</p>
                  <h2 className="text-[18px] font-semibold mt-0.5">{trackedApp.fullName || 'Unnamed Draft'}</h2>
                  <p className="text-[13px] text-[var(--text-secondary)]">{trackedApp.programName} · {trackedApp.campusId.toUpperCase()} Campus · Session {trackedApp.session}</p>
                </div>
                <div className="flex flex-col items-start sm:items-end gap-2">
                  <StatusText label={trackedApp.status} tone={statusTone(trackedApp.status)} />
                  {trackedApp.admissionNumber && (
                    <span className="font-mono text-[12px] text-[var(--success)] font-medium">
                      Admission No: {trackedApp.admissionNumber}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] border-b border-[var(--border-default)] text-[13px]">
                <div className="p-4">
                  <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Submitted</p>
                  <p className="font-mono mt-1">{trackedApp.submittedAt ?? 'Draft'}</p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Documents</p>
                  <p className="tabular-nums mt-1">{trackedApp.documents.filter((d) => d.status === 'Verified').length} / {trackedApp.documents.length} verified</p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">App Fee (Demo)</p>
                  <p className="mt-1">{trackedApp.feePayment?.paid ? `Paid ($${trackedApp.feePayment.amount})` : 'Pending'}</p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Seat Status</p>
                  <p className="mt-1">{trackedApp.status === 'Enrolled' ? 'Confirmed' : trackedApp.seatAllocated ? 'Allocated' : trackedApp.waitlistRank ? `Waitlist #${trackedApp.waitlistRank}` : 'Pending'}</p>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Download className="w-3.5 h-3.5" />}
                    onClick={() => triggerBlobDownload(buildApplicationPdfBlob(trackedApp), `${trackedApp.referenceNo}.pdf`)}
                  >
                    Download Application PDF
                  </Button>
                  {trackedApp.status === 'Enrolled' && (
                    <Button
                      size="sm"
                      variant="primary"
                      icon={<Download className="w-3.5 h-3.5" />}
                      onClick={() => triggerBlobDownload(buildAdmissionConfirmationPdfBlob(trackedApp), `${trackedApp.admissionNumber ?? trackedApp.referenceNo}_confirmation.pdf`)}
                    >
                      Admission Confirmation PDF
                    </Button>
                  )}
                  {trackedApp.status === 'Draft' && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        onNavigate(`/apply/${trackedApp.formSlug}`);
                      }}
                    >
                      Continue Draft Application
                    </Button>
                  )}
                </div>

                {trackedApp.documents.some((d) => d.status === 'Resubmission Requested' || d.status === 'Rejected') && (
                  <div className="p-3.5 rounded-md border border-[var(--warning)]/40 bg-[var(--warning)]/5 text-[13px]">
                    <p className="font-semibold text-[var(--warning)]">Action required on documents</p>
                    <ul className="mt-1 space-y-1 text-[var(--text-secondary)]">
                      {trackedApp.documents
                        .filter((d) => d.status === 'Resubmission Requested' || d.status === 'Rejected')
                        .map((d) => (
                          <li key={d.id}>
                            <span className="font-medium text-[var(--text-primary)]">{d.docType}</span>: {d.reviewNote ?? 'Please re-upload a legible scan.'}
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

                <div>
                  <h3 className="text-[13px] font-semibold text-[var(--text-primary)] mb-3">Application Activity Timeline</h3>
                  <div className="space-y-3 border-l border-[var(--border-default)] pl-4 ml-1.5">
                    {trackedApp.timeline.map((ev) => (
                      <div key={ev.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 w-2 h-2 rounded-full bg-[var(--primary)]" />
                        <p className="text-[13px] font-medium">{ev.title}</p>
                        <p className="text-[12px] text-[var(--text-secondary)]">{ev.detail}</p>
                        <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">{ev.timestamp} · {ev.actor}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-8 text-center text-[13px] text-[var(--text-secondary)]">
              No application found for <span className="font-mono text-[var(--text-primary)]">{trackQuery}</span>. Check your reference number or start a new application.
            </div>
          )}
        </main>
      </div>
    );
  }

  // ==================== CONFIRMATION SCREEN ====================
  if (submittedApp) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        {headerBar}
        <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-full bg-[var(--success)]/10 text-[var(--success)] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-[24px] font-semibold tracking-tight">Application Submitted Successfully</h1>
              <p className="text-[14px] text-[var(--text-secondary)] mt-1">
                We have received your application for <strong>{submittedApp.programName}</strong>.
              </p>
            </div>
            <div className="border border-[var(--border-default)] rounded-md p-4 bg-[var(--bg-canvas)] inline-block text-left min-w-[280px]">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Application Reference Number</p>
              <p className="font-mono text-[20px] font-semibold text-[var(--primary)] mt-1">{submittedApp.referenceNo}</p>
              <p className="text-[12px] text-[var(--text-secondary)] mt-2">
                Demo Payment Ref: <span className="font-mono">{submittedApp.feePayment?.transactionRef ?? 'N/A'}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                variant="primary"
                icon={<Download className="w-4 h-4" />}
                onClick={() => triggerBlobDownload(buildApplicationPdfBlob(submittedApp), `${submittedApp.referenceNo}.pdf`)}
              >
                Download Application PDF
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setTrackQuery(submittedApp.referenceNo);
                  onNavigate('/application-status');
                }}
              >
                Track Application Status
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ==================== 8-STEP PUBLIC FORM ====================
  const visibleDocTypes = ALL_ADMISSION_DOC_TYPES.filter(
    (dt) => activeFormConfig.documentRequirements[dt] !== 'hidden',
  );
  const requiredDocTypes = new Set(getRequiredDocTypes(activeFormConfig, draft));

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-14">
      {headerBar}

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        {/* Form header & draft controls */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[12px] text-[var(--primary)] font-medium">
              Ref: {draft.referenceNo} · Session {draft.session}
            </p>
            <h1 className="text-[24px] font-semibold tracking-tight mt-0.5">{activeFormConfig.title}</h1>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">{activeFormConfig.instructions}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" variant="secondary" icon={<Save className="w-3.5 h-3.5" />} onClick={() => handleSaveDraft(false)}>
              Save as Draft
            </Button>
          </div>
        </div>

        {/* Continue later drafts bar */}
        {savedDrafts.length > 0 && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md px-4 py-2.5 flex flex-wrap items-center gap-3 text-[12px]">
            <span className="font-medium text-[var(--text-secondary)]">Continue saved draft:</span>
            {savedDrafts.slice(0, 3).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => handleResumeDraft(d)}
                className={`font-mono px-2 py-0.5 rounded border ${d.id === draft.id ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-light)]' : 'border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'}`}
              >
                {d.referenceNo} · Step {d.currentStep}
              </button>
            ))}
          </div>
        )}

        {/* 8-Step Progress Indicator */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-3 overflow-x-auto">
          <ol className="flex items-center justify-between min-w-[660px] gap-1">
            {STEPS.map((s) => {
              const active = step === s.id;
              const completed = step > s.id;
              return (
                <li key={s.id} className="flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (s.id <= step) {
                        setStep(s.id);
                        setErrors({});
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-colors ${
                      active
                        ? 'bg-[var(--primary-light)] text-[var(--primary)]'
                        : completed
                          ? 'text-[var(--success)] hover:bg-[var(--bg-hover)]'
                          : 'text-[var(--text-muted)] cursor-default'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 border ${
                        active
                          ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                          : completed
                            ? 'bg-[var(--success)] text-white border-[var(--success)]'
                            : 'border-[var(--border-default)] text-[var(--text-muted)]'
                      }`}
                    >
                      {completed ? '✓' : s.id}
                    </span>
                    <span className="text-[12px] font-medium whitespace-nowrap">{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Step Card */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6">
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-[18px] font-semibold">Step 1: Program Selection</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldGroup label="Campus" required error={errors.campusId}>
                  <SelectField
                    value={draft.campusId}
                    onChange={(e) => updateDraft({campusId: e.target.value as Exclude<OnlineApplication['campusId'], never>})}
                  >
                    {campuses.filter((c) => c.status === 'Active').map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                    ))}
                  </SelectField>
                </FieldGroup>
                <FieldGroup label="Program" required error={errors.programId}>
                  <SelectField
                    value={draft.programId}
                    onChange={(e) => {
                      const p = programs.find((pr) => pr.id === e.target.value);
                      if (!p) return;
                      updateDraft({
                        programId: p.id,
                        programName: p.name,
                        programLevel: p.level,
                        departmentId: p.departmentId,
                        hasGraduation: p.level === 'PG' || p.level === 'PhD',
                      });
                    }}
                  >
                    {programs.filter((p) => p.status === 'Active').map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.level})</option>
                    ))}
                  </SelectField>
                </FieldGroup>
                <FieldGroup label="Academic Session" required error={errors.session}>
                  <TextInput value={draft.session} onChange={(e) => updateDraft({session: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Admission Category / Quota" required>
                  <SelectField
                    value={draft.quotaCategory}
                    onChange={(e) => updateDraft({quotaCategory: e.target.value as OnlineApplication['quotaCategory']})}
                  >
                    {['General', 'OBC', 'SC', 'ST', 'EWS', 'Management'].map((q) => (
                      <option key={q} value={q}>{q}</option>
                    ))}
                  </SelectField>
                </FieldGroup>
                <FieldGroup label="Entry Mode">
                  <SelectField
                    value={draft.entryMode}
                    onChange={(e) => updateDraft({entryMode: e.target.value as OnlineApplication['entryMode']})}
                  >
                    <option value="Regular">Regular First Year</option>
                    <option value="Lateral Entry">Lateral Entry (Diploma Holders)</option>
                  </SelectField>
                </FieldGroup>
                <div className="flex items-center pt-6">
                  <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.hasEntranceScore}
                      onChange={(e) => updateDraft({hasEntranceScore: e.target.checked})}
                      className="rounded border-[var(--border-default)]"
                    />
                    I have a national/state entrance exam score (JEE, CAT, GMAT, GATE, KCET)
                  </label>
                </div>
              </div>
              {draft.hasEntranceScore && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[var(--border-subtle)]">
                  <FieldGroup label="Entrance Exam Name" required error={errors.entranceExamName}>
                    <TextInput placeholder="e.g. JEE Main / CAT / GATE" value={draft.entranceExamName} onChange={(e) => updateDraft({entranceExamName: e.target.value})} />
                  </FieldGroup>
                  <FieldGroup label="Score / Percentile / Rank" required error={errors.entranceScore}>
                    <TextInput placeholder="e.g. 96.2 Percentile" value={draft.entranceScore} onChange={(e) => updateDraft({entranceScore: e.target.value})} />
                  </FieldGroup>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h2 className="text-[18px] font-semibold">Step 2: Personal Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldGroup label="Full Legal Name" required error={errors.fullName}>
                  <TextInput value={draft.fullName} onChange={(e) => updateDraft({fullName: e.target.value})} placeholder="As per Class 10 certificate" />
                </FieldGroup>
                <FieldGroup label="Date of Birth" required error={errors.dob}>
                  <TextInput type="date" value={draft.dob} onChange={(e) => updateDraft({dob: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Gender" required>
                  <SelectField value={draft.gender} onChange={(e) => updateDraft({gender: e.target.value as OnlineApplication['gender']})}>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </SelectField>
                </FieldGroup>
                <FieldGroup label="Email Address" required error={errors.email}>
                  <TextInput type="email" value={draft.email} onChange={(e) => updateDraft({email: e.target.value})} placeholder="applicant@example.com" />
                </FieldGroup>
                <FieldGroup label="Mobile Number" required error={errors.mobile}>
                  <TextInput value={draft.mobile} onChange={(e) => updateDraft({mobile: e.target.value})} placeholder="+91 98XXXXXXXX" />
                </FieldGroup>
                <FieldGroup label="Alternate Mobile">
                  <TextInput value={draft.alternateMobile} onChange={(e) => updateDraft({alternateMobile: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Nationality" required error={errors.nationality}>
                  <TextInput value={draft.nationality} onChange={(e) => updateDraft({nationality: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Blood Group">
                  <SelectField value={draft.bloodGroup} onChange={(e) => updateDraft({bloodGroup: e.target.value})}>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => <option key={b} value={b}>{b}</option>)}
                  </SelectField>
                </FieldGroup>
              </div>
              <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isPwD}
                  onChange={(e) => updateDraft({isPwD: e.target.checked})}
                  className="rounded border-[var(--border-default)]"
                />
                Person with Disability (PwD) / requires campus accessibility accommodation
              </label>
              {draft.isPwD && (
                <FieldGroup label="Accommodation / Disability Details" required error={errors.disabilityDetails}>
                  <TextAreaField rows={2} value={draft.disabilityDetails} onChange={(e) => updateDraft({disabilityDetails: e.target.value})} />
                </FieldGroup>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-[18px] font-semibold">Step 3: Parent & Guardian Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FieldGroup label="Father's Name" required error={errors.fatherName}>
                  <TextInput value={draft.fatherName} onChange={(e) => updateDraft({fatherName: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Occupation">
                  <TextInput value={draft.fatherOccupation} onChange={(e) => updateDraft({fatherOccupation: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Mobile Number" required error={errors.fatherMobile}>
                  <TextInput value={draft.fatherMobile} onChange={(e) => updateDraft({fatherMobile: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Mother's Name" required error={errors.motherName}>
                  <TextInput value={draft.motherName} onChange={(e) => updateDraft({motherName: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Occupation">
                  <TextInput value={draft.motherOccupation} onChange={(e) => updateDraft({motherOccupation: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Mobile Number">
                  <TextInput value={draft.motherMobile} onChange={(e) => updateDraft({motherMobile: e.target.value})} />
                </FieldGroup>
                <FieldGroup label="Annual Family Income">
                  <TextInput placeholder="e.g. $30,000" value={draft.annualIncome} onChange={(e) => updateDraft({annualIncome: e.target.value})} />
                </FieldGroup>
              </div>
              <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.hasLocalGuardian}
                  onChange={(e) => updateDraft({hasLocalGuardian: e.target.checked})}
                  className="rounded border-[var(--border-default)]"
                />
                Add a local guardian for campus city contact
              </label>
              {draft.hasLocalGuardian && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--border-subtle)]">
                  <FieldGroup label="Guardian Name" required error={errors.guardianName}>
                    <TextInput value={draft.guardianName} onChange={(e) => updateDraft({guardianName: e.target.value})} />
                  </FieldGroup>
                  <FieldGroup label="Relationship">
                    <TextInput placeholder="e.g. Uncle / Aunt" value={draft.guardianRelation} onChange={(e) => updateDraft({guardianRelation: e.target.value})} />
                  </FieldGroup>
                  <FieldGroup label="Guardian Mobile" required error={errors.guardianMobile}>
                    <TextInput value={draft.guardianMobile} onChange={(e) => updateDraft({guardianMobile: e.target.value})} />
                  </FieldGroup>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <h2 className="text-[18px] font-semibold">Step 4: Address Information</h2>
              <div className="space-y-3">
                <p className="text-[13px] font-semibold text-[var(--text-secondary)]">Permanent Address</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldGroup label="Address Line 1" required error={errors.permLine1}>
                    <TextInput value={draft.permanentAddress.line1} onChange={(e) => updateDraft({permanentAddress: {...draft.permanentAddress, line1: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="Address Line 2">
                    <TextInput value={draft.permanentAddress.line2} onChange={(e) => updateDraft({permanentAddress: {...draft.permanentAddress, line2: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="City" required error={errors.permCity}>
                    <TextInput value={draft.permanentAddress.city} onChange={(e) => updateDraft({permanentAddress: {...draft.permanentAddress, city: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="District">
                    <TextInput value={draft.permanentAddress.district} onChange={(e) => updateDraft({permanentAddress: {...draft.permanentAddress, district: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="State" required error={errors.permState}>
                    <TextInput value={draft.permanentAddress.state} onChange={(e) => updateDraft({permanentAddress: {...draft.permanentAddress, state: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="PIN / Postal Code" required error={errors.permPin}>
                    <TextInput value={draft.permanentAddress.pinCode} onChange={(e) => updateDraft({permanentAddress: {...draft.permanentAddress, pinCode: e.target.value}})} />
                  </FieldGroup>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.sameAsPermanent}
                  onChange={(e) => updateDraft({sameAsPermanent: e.target.checked})}
                  className="rounded border-[var(--border-default)]"
                />
                Correspondence address is the same as permanent address
              </label>
              {!draft.sameAsPermanent && (
                <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
                  <p className="text-[13px] font-semibold text-[var(--text-secondary)]">Correspondence Address</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FieldGroup label="Address Line 1" required error={errors.corrLine1}>
                      <TextInput value={draft.correspondenceAddress.line1} onChange={(e) => updateDraft({correspondenceAddress: {...draft.correspondenceAddress, line1: e.target.value}})} />
                    </FieldGroup>
                    <FieldGroup label="City" required error={errors.corrCity}>
                      <TextInput value={draft.correspondenceAddress.city} onChange={(e) => updateDraft({correspondenceAddress: {...draft.correspondenceAddress, city: e.target.value}})} />
                    </FieldGroup>
                    <FieldGroup label="State">
                      <TextInput value={draft.correspondenceAddress.state} onChange={(e) => updateDraft({correspondenceAddress: {...draft.correspondenceAddress, state: e.target.value}})} />
                    </FieldGroup>
                    <FieldGroup label="PIN / Postal Code" required error={errors.corrPin}>
                      <TextInput value={draft.correspondenceAddress.pinCode} onChange={(e) => updateDraft({correspondenceAddress: {...draft.correspondenceAddress, pinCode: e.target.value}})} />
                    </FieldGroup>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6">
              <h2 className="text-[18px] font-semibold">Step 5: Academic Qualifications</h2>
              <div>
                <p className="text-[13px] font-semibold text-[var(--text-secondary)] mb-3">Class 10 / Secondary</p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <FieldGroup label="Board" required error={errors.c10Board}>
                    <TextInput placeholder="CBSE / ICSE / State" value={draft.class10.boardOrUniversity} onChange={(e) => updateDraft({class10: {...draft.class10, boardOrUniversity: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="School">
                    <TextInput value={draft.class10.schoolOrCollege} onChange={(e) => updateDraft({class10: {...draft.class10, schoolOrCollege: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="Passing Year" required error={errors.c10Year}>
                    <TextInput placeholder="2024" value={draft.class10.passingYear} onChange={(e) => updateDraft({class10: {...draft.class10, passingYear: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="Percentage (%)" required error={errors.c10Pct}>
                    <TextInput placeholder="92.4" value={draft.class10.percentage} onChange={(e) => updateDraft({class10: {...draft.class10, percentage: e.target.value}})} />
                  </FieldGroup>
                </div>
              </div>
              <div className="pt-4 border-t border-[var(--border-subtle)]">
                <p className="text-[13px] font-semibold text-[var(--text-secondary)] mb-3">Class 12 / Senior Secondary / Diploma</p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <FieldGroup label="Board" required error={errors.c12Board}>
                    <TextInput placeholder="CBSE / ISC / PUC" value={draft.class12.boardOrUniversity} onChange={(e) => updateDraft({class12: {...draft.class12, boardOrUniversity: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="School / College">
                    <TextInput value={draft.class12.schoolOrCollege} onChange={(e) => updateDraft({class12: {...draft.class12, schoolOrCollege: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="Passing Year" required error={errors.c12Year}>
                    <TextInput placeholder="2026" value={draft.class12.passingYear} onChange={(e) => updateDraft({class12: {...draft.class12, passingYear: e.target.value}})} />
                  </FieldGroup>
                  <FieldGroup label="Percentage (%)" required error={errors.c12Pct}>
                    <TextInput placeholder="89.5" value={draft.class12.percentage} onChange={(e) => updateDraft({class12: {...draft.class12, percentage: e.target.value}})} />
                  </FieldGroup>
                </div>
              </div>
              {(draft.programLevel === 'PG' || draft.programLevel === 'PhD' || draft.hasGraduation) && (
                <div className="pt-4 border-t border-[var(--border-subtle)]">
                  <p className="text-[13px] font-semibold text-[var(--text-secondary)] mb-3">Graduation / Undergraduate Degree</p>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <FieldGroup label="University" required error={errors.gradBoard}>
                      <TextInput value={draft.graduation.boardOrUniversity} onChange={(e) => updateDraft({graduation: {...draft.graduation, boardOrUniversity: e.target.value}})} />
                    </FieldGroup>
                    <FieldGroup label="College">
                      <TextInput value={draft.graduation.schoolOrCollege} onChange={(e) => updateDraft({graduation: {...draft.graduation, schoolOrCollege: e.target.value}})} />
                    </FieldGroup>
                    <FieldGroup label="Passing Year">
                      <TextInput value={draft.graduation.passingYear} onChange={(e) => updateDraft({graduation: {...draft.graduation, passingYear: e.target.value}})} />
                    </FieldGroup>
                    <FieldGroup label="Percentage / CGPA Equiv %" required error={errors.gradPct}>
                      <TextInput value={draft.graduation.percentage} onChange={(e) => updateDraft({graduation: {...draft.graduation, percentage: e.target.value}})} />
                    </FieldGroup>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-[18px] font-semibold">Step 6: Document Upload</h2>
                  <p className="text-[13px] text-[var(--text-secondary)]">Requirements are dynamically configured for {activeFormConfig.programName}.</p>
                </div>
                <span className="text-[12px] font-mono text-[var(--text-secondary)]">{draft.documents.length} uploaded</span>
              </div>
              {errors.documents && (
                <div className="p-3 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/5 text-[13px] text-[var(--danger)]">
                  {errors.documents}
                </div>
              )}
              <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] rounded-md">
                {visibleDocTypes.map((docType) => {
                  const uploaded = draft.documents.find((d) => d.docType === docType);
                  const isReq = requiredDocTypes.has(docType);
                  return (
                    <div key={docType} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <FileText className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium">
                            {docType} {isReq && <span className="text-[var(--danger)]">*</span>}
                          </p>
                          {uploaded ? (
                            <p className="text-[12px] font-mono text-[var(--success)] truncate">
                              {uploaded.fileName} · {uploaded.fileSize}
                            </p>
                          ) : (
                            <p className="text-[12px] text-[var(--text-muted)]">
                              {isReq ? 'Required document' : 'Optional document'} · JPG, PNG, or PDF (max 5 MB)
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {uploaded?.previewDataUrl && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setPreviewDocUrl({name: uploaded.fileName, url: uploaded.previewDataUrl!})}
                          >
                            Preview
                          </Button>
                        )}
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-default)] text-[12px] font-medium cursor-pointer hover:bg-[var(--bg-hover)] whitespace-nowrap">
                          <Upload className="w-3.5 h-3.5" />
                          {uploaded ? 'Replace' : 'Upload'}
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            className="hidden"
                            onChange={(e) => handleFileUpload(docType, e.target.files?.[0] ?? null)}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 7 && (
            <div className="space-y-5">
              <h2 className="text-[18px] font-semibold">Step 7: Application Fee</h2>
              <div className="p-4 rounded-md border border-[var(--warning)]/50 bg-[var(--warning)]/5 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-[var(--warning)] shrink-0 mt-0.5" />
                <div className="text-[13px]">
                  <p className="font-semibold text-[var(--text-primary)]">DEMO PAYMENT SERVICE — No real money is charged</p>
                  <p className="text-[var(--text-secondary)] mt-0.5">
                    Online payment checkout is running in clearly labelled demo mode until a production payment gateway backend is connected.
                  </p>
                </div>
              </div>

              <div className="border border-[var(--border-default)] rounded-md p-5 space-y-4">
                <div className="flex items-center justify-between text-[14px]">
                  <span>Application Processing Fee ({draft.programName})</span>
                  <span className="font-mono font-semibold text-[18px] tabular-nums">${draft.applicationFeeAmount.toFixed(2)}</span>
                </div>

                {draft.feePayment?.paid ? (
                  <div className="p-4 rounded-md border border-[var(--success)]/40 bg-[var(--success)]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-[var(--success)]">Payment Confirmed (Demo Payment Service)</p>
                      <p className="text-[12px] font-mono text-[var(--text-secondary)] mt-0.5">
                        Ref: {draft.feePayment.transactionRef} · {draft.feePayment.method} · {draft.feePayment.paidAt}
                      </p>
                    </div>
                    <StatusText label="Paid" tone="success" />
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(['Demo UPI', 'Demo Card', 'Demo NetBanking'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`p-3 rounded-md border text-[13px] font-medium text-left transition-colors ${
                            paymentMethod === m
                              ? 'border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]'
                              : 'border-[var(--border-default)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                    {errors.payment && <p className="text-[12px] text-[var(--danger)]">{errors.payment}</p>}
                    <Button variant="primary" onClick={handleDemoPayment} disabled={processingPay}>
                      {processingPay ? 'Processing demo payment…' : `Pay $${draft.applicationFeeAmount.toFixed(2)} (Demo)`}
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}

          {step === 8 && (
            <div className="space-y-5">
              <h2 className="text-[18px] font-semibold">Step 8: Review & Submission</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                {[
                  {title: '1. Program Selection', jump: 1, lines: [draft.programName, `${draft.campusId.toUpperCase()} Campus · ${draft.session}`, `${draft.quotaCategory} · ${draft.entryMode}`]},
                  {title: '2. Personal Info', jump: 2, lines: [draft.fullName, `${draft.email} · ${draft.mobile}`, `DOB: ${draft.dob} · ${draft.gender}`]},
                  {title: '3. Guardian', jump: 3, lines: [`Father: ${draft.fatherName} (${draft.fatherMobile})`, `Mother: ${draft.motherName}`, draft.hasLocalGuardian ? `Local: ${draft.guardianName}` : 'No local guardian']},
                  {title: '4. Address', jump: 4, lines: [draft.permanentAddress.line1, `${draft.permanentAddress.city}, ${draft.permanentAddress.state} ${draft.permanentAddress.pinCode}`]},
                  {title: '5. Academics', jump: 5, lines: [`Class 10: ${draft.class10.boardOrUniversity} (${draft.class10.percentage}%)`, `Class 12: ${draft.class12.boardOrUniversity} (${draft.class12.percentage}%)`]},
                  {title: '6 & 7. Documents & Fee', jump: 6, lines: [`${draft.documents.length} document(s) uploaded`, draft.feePayment?.paid ? `Fee PAID (Demo) · ${draft.feePayment.transactionRef}` : 'Fee pending']},
                ].map((sec) => (
                  <div key={sec.title} className="p-4 border border-[var(--border-default)] rounded-md space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-[var(--text-primary)]">{sec.title}</p>
                      <button type="button" onClick={() => setStep(sec.jump)} className="text-[12px] text-[var(--primary)] hover:underline">
                        Edit
                      </button>
                    </div>
                    {sec.lines.map((l, i) => (
                      <p key={i} className="text-[var(--text-secondary)] truncate">{l || '—'}</p>
                    ))}
                  </div>
                ))}
              </div>
              <div className="p-4 border border-[var(--border-default)] rounded-md bg-[var(--bg-canvas)] space-y-2">
                <label className="flex items-start gap-2.5 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.declarationAccepted}
                    onChange={(e) => updateDraft({declarationAccepted: e.target.checked})}
                    className="mt-1 rounded border-[var(--border-default)]"
                  />
                  <span>
                    I declare that all information and uploaded documents provided in this application are true and accurate. I understand that any misrepresentation may lead to cancellation of admission.
                  </span>
                </label>
                {errors.declaration && <p className="text-[12px] text-[var(--danger)]">{errors.declaration}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => triggerBlobDownload(buildApplicationPdfBlob(draft), `${draft.referenceNo}_draft.pdf`)}
                >
                  Preview Draft PDF
                </Button>
              </div>
            </div>
          )}

          {/* Footer navigation */}
          <div className="mt-8 pt-4 border-t border-[var(--border-default)] flex items-center justify-between gap-3">
            <Button
              variant="secondary"
              icon={<ArrowLeft className="w-4 h-4" />}
              disabled={step === 1}
              onClick={() => {
                setErrors({});
                setStep((s) => Math.max(1, s - 1));
              }}
            >
              Previous
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => handleSaveDraft(false)}>Save & Continue Later</Button>
              {step < 8 ? (
                <Button variant="primary" icon={<ArrowRight className="w-4 h-4" />} onClick={handleNext}>
                  Save & Next
                </Button>
              ) : (
                <Button variant="primary" icon={<CheckCircle2 className="w-4 h-4" />} onClick={handleSubmitFinal}>
                  Submit Application
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Inline preview dialog */}
      {previewDocUrl && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setPreviewDocUrl(null)}>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg max-w-xl w-full p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <p className="text-[14px] font-semibold truncate">{previewDocUrl.name}</p>
              <Button size="sm" variant="ghost" onClick={() => setPreviewDocUrl(null)}>Close</Button>
            </div>
            {previewDocUrl.url.startsWith('data:application/pdf') ? (
              <iframe title={previewDocUrl.name} src={previewDocUrl.url} className="w-full h-[420px] rounded border border-[var(--border-default)]" />
            ) : (
              <img src={previewDocUrl.url} alt={previewDocUrl.name} className="w-full max-h-[420px] object-contain rounded border border-[var(--border-default)] bg-[var(--bg-canvas)]" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
