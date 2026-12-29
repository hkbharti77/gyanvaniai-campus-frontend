import {useMemo, useRef, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import type {StudentRecord, ThemeMode} from '../../types';
import type {OrgBatch, OrgDepartment, OrgProgram, OrgSection} from '../../types/academicOrg';
import type {AdmissionLead} from '../../types/admissionCrm';
import {
  ALL_ADMISSION_DOC_TYPES,
  APPLICATION_STATUSES,
  type AdmissionDocStatus,
  type AdmissionDocType,
  type ApplicationDocumentItem,
  type ApplicationFormConfig,
  type ApplicationStatus,
  type DocRequirementMode,
  type OnlineApplication,
} from '../../types/onlineAdmission';
import {
  canAllocateSeat,
  computeApplicationDashboardStats,
  computeSeatMetrics,
  executeAtomicEnrolment,
} from '../../utils/onlineAdmissionLogic';
import {
  buildAdmissionConfirmationPdfBlob,
  buildApplicationPdfBlob,
  triggerBlobDownload,
} from '../../utils/pdfGenerator';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {Button, PageHeader, StatStrip, StatusText} from '../ui/Primitives';
import {FieldGroup, SelectField, TextAreaField, TextInput} from '../ui/FormControls';

function appStatusTone(status: ApplicationStatus): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'Enrolled' || status === 'Approved' || status === 'Documents Verified') return 'success';
  if (status === 'Rejected') return 'danger';
  if (status === 'Documents Pending' || status === 'Waitlisted') return 'warning';
  if (status === 'Draft') return 'neutral';
  return 'info';
}

function docTone(status: AdmissionDocStatus): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'Verified') return 'success';
  if (status === 'Rejected') return 'danger';
  if (status === 'Resubmission Requested') return 'warning';
  return 'info';
}

interface OnlineAdmissionAdminModuleProps {
  path: string;
  applicationId?: string;
  theme: ThemeMode;
  role: string;
  applications: OnlineApplication[];
  onApplicationsChange: (next: OnlineApplication[]) => void;
  formConfigs: ApplicationFormConfig[];
  onFormConfigsChange: (next: ApplicationFormConfig[]) => void;
  programs: OrgProgram[];
  departments: OrgDepartment[];
  batches: OrgBatch[];
  sections: OrgSection[];
  students: StudentRecord[];
  crmLeads: AdmissionLead[];
  onAtomicEnrolCommit: (bundle: {
    applications: OnlineApplication[];
    students: StudentRecord[];
    crmLeads: AdmissionLead[];
    activityLogEntry: {id: string; actor: string; action: string; target: string; module: string; timestamp: string};
  }) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function OnlineAdmissionAdminModule({
  path,
  applicationId,
  theme,
  role,
  applications,
  onApplicationsChange,
  formConfigs,
  onFormConfigsChange,
  programs,
  departments,
  batches,
  sections,
  students,
  crmLeads,
  onAtomicEnrolCommit,
  onNavigate,
  onNotify,
}: OnlineAdmissionAdminModuleProps) {
  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  const [statusFilter, setStatusFilter] = useState<'all' | ApplicationStatus>('all');
  const [previewDoc, setPreviewDoc] = useState<{title: string; url?: string; fileName: string} | null>(null);
  const [rejectModal, setRejectModal] = useState<{
    appId: string;
    docId: string;
    docName: string;
    mode: 'Rejected' | 'Resubmission Requested';
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedFormId, setSelectedFormId] = useState<string>(formConfigs[0]?.id ?? '');
  const [enrolSelection, setEnrolSelection] = useState<Record<string, {batchId: string; sectionId: string; feeStructure: string}>>({});
  const inFlightEnrolRef = useRef<Set<string>>(new Set());

  const stats = useMemo(() => computeApplicationDashboardStats(applications), [applications]);
  const seatMetrics = useMemo(
    () => computeSeatMetrics(programs, departments, applications),
    [programs, departments, applications],
  );

  const canApprove = role === 'Super Admin' || role === 'Campus Admin';

  const updateApp = (appId: string, updater: (a: OnlineApplication) => OnlineApplication) => {
    onApplicationsChange(applications.map((a) => (a.id === appId ? updater(a) : a)));
  };

  const handleDocReview = (
    appId: string,
    docId: string,
    nextStatus: AdmissionDocStatus,
    note?: string,
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    updateApp(appId, (app) => {
      const nextDocs = app.documents.map((d) =>
        d.id === docId
          ? {
              ...d,
              status: nextStatus,
              reviewNote: note ?? d.reviewNote,
              reviewedBy: role,
              reviewedAt: today,
            }
          : d,
      );
      const allVerified = nextDocs.length > 0 && nextDocs.every((d) => d.status === 'Verified');
      const hasProblem = nextDocs.some((d) => d.status === 'Rejected' || d.status === 'Resubmission Requested');
      const nextAppStatus: ApplicationStatus =
        app.status === 'Enrolled' || app.status === 'Approved'
          ? app.status
          : hasProblem
            ? 'Documents Pending'
            : allVerified
              ? 'Documents Verified'
              : app.status;
      return {
        ...app,
        status: nextAppStatus,
        documents: nextDocs,
        updatedAt: today,
        timeline: [
          {
            id: `atl-doc-${Date.now()}`,
            title: `Document ${nextStatus}`,
            detail: note ? note : `Updated review status to ${nextStatus}.`,
            actor: role,
            timestamp: today,
            tone: nextStatus === 'Verified' ? 'success' : 'warning',
          },
          ...app.timeline,
        ],
      };
    });
    onNotify(`Document marked as ${nextStatus}.`, nextStatus === 'Verified' ? 'success' : 'info');
  };

  const handleReplaceDoc = (appId: string, docType: AdmissionDocType, file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const today = new Date().toISOString().slice(0, 10);
      const newItem: ApplicationDocumentItem = {
        id: `adm-doc-${Date.now()}`,
        docType,
        fileName: file.name,
        fileSize: file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`,
        mimeType: file.type || 'application/octet-stream',
        previewDataUrl: typeof reader.result === 'string' ? reader.result : undefined,
        uploadedAt: today,
        status: 'Pending',
      };
      updateApp(appId, (app) => ({
        ...app,
        documents: [...app.documents.filter((d) => d.docType !== docType), newItem],
        updatedAt: today,
        timeline: [
          {id: `atl-up-${Date.now()}`, title: `Uploaded ${docType}`, detail: file.name, actor: role, timestamp: today, tone: 'info'},
          ...app.timeline,
        ],
      }));
      onNotify(`Uploaded ${file.name} for ${docType}.`);
    };
    reader.readAsDataURL(file);
  };

  const handleAllocateSeat = (app: OnlineApplication) => {
    const program = programs.find((p) => p.id === app.programId);
    if (!program) return;
    const check = canAllocateSeat(program, applications, app.id);
    if (!check.allowed) {
      onNotify(check.reason ?? 'No seats available.', 'error');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    updateApp(app.id, (prev) => ({
      ...prev,
      status: prev.status === 'Enrolled' ? 'Enrolled' : 'Approved',
      seatAllocated: true,
      seatAllocatedAt: today,
      waitlistRank: undefined,
      updatedAt: today,
      timeline: [
        {id: `atl-seat-${Date.now()}`, title: 'Seat Allocated & Approved', detail: `Reserved seat in ${program.name}.`, actor: role, timestamp: today, tone: 'success'},
        ...prev.timeline,
      ],
    }));
    onNotify(`Allocated seat to ${app.fullName} in ${program.name}.`);
  };

  const handleWaitlist = (app: OnlineApplication) => {
    const existingWaitlisted = applications.filter((a) => a.programId === app.programId && a.status === 'Waitlisted').length;
    const today = new Date().toISOString().slice(0, 10);
    updateApp(app.id, (prev) => ({
      ...prev,
      status: 'Waitlisted',
      seatAllocated: false,
      waitlistRank: existingWaitlisted + 1,
      updatedAt: today,
      timeline: [
        {id: `atl-wl-${Date.now()}`, title: `Moved to Waitlist (#${existingWaitlisted + 1})`, detail: 'Awaiting seat availability.', actor: role, timestamp: today, tone: 'warning'},
        ...prev.timeline,
      ],
    }));
    onNotify(`${app.fullName} placed on waitlist (#${existingWaitlisted + 1}).`, 'info');
  };

  const handleReleaseSeat = (app: OnlineApplication) => {
    const today = new Date().toISOString().slice(0, 10);
    updateApp(app.id, (prev) => ({
      ...prev,
      status: 'Shortlisted',
      seatAllocated: false,
      seatAllocatedAt: undefined,
      updatedAt: today,
      timeline: [
        {id: `atl-rel-${Date.now()}`, title: 'Seat Released', detail: 'Returned reserved seat back to available pool.', actor: role, timestamp: today, tone: 'info'},
        ...prev.timeline,
      ],
    }));
    onNotify(`Released reserved seat for ${app.fullName}.`, 'info');
  };

  const handleAtomicEnrol = (app: OnlineApplication) => {
    if (!canApprove) {
      onNotify('Only Super Admin or Campus Admin can confirm final enrolment.', 'error');
      return;
    }
    if (inFlightEnrolRef.current.has(app.id)) {
      onNotify('Enrolment already in progress. Ignoring duplicate click.', 'warning' as 'info');
      return;
    }
    inFlightEnrolRef.current.add(app.id);

    try {
      const prog = programs.find((p) => p.id === app.programId);
      const defaultBatch = batches.find((b) => b.programId === app.programId) ?? batches[0];
      const defaultSection = sections.find((s) => s.programId === app.programId) ?? sections[0];
      const sel = enrolSelection[app.id] ?? {
        batchId: defaultBatch?.id ?? '',
        sectionId: defaultSection?.id ?? '',
        feeStructure: `${prog?.level ?? 'UG'} Standard 2026–27`,
      };

      const res = executeAtomicEnrolment({
        applicationId: app.id,
        applications,
        programs,
        departments,
        batches,
        sections,
        students,
        crmLeads,
        formConfigs,
        selectedBatchId: sel.batchId,
        selectedSectionId: sel.sectionId,
        feeStructureName: sel.feeStructure,
        tuitionAmount: prog?.tuition ?? 6000,
        actorName: `${role} (Admissions Office)`,
      });

      if (!res.ok || !res.updatedApplications || !res.updatedStudents || !res.updatedCrmLeads || !res.activityLogEntry || !res.updatedApp) {
        onNotify(res.error ?? 'Unable to confirm enrolment.', 'error');
        return;
      }

      onAtomicEnrolCommit({
        applications: res.updatedApplications,
        students: res.updatedStudents,
        crmLeads: res.updatedCrmLeads,
        activityLogEntry: res.activityLogEntry,
      });

      triggerBlobDownload(
        buildAdmissionConfirmationPdfBlob(res.updatedApp),
        `${res.admissionNumber}_confirmation.pdf`,
      );
      onNotify(`Enrolled ${app.fullName} (${res.admissionNumber}). Student, CRM lead, seats, and PDF updated atomically.`);
    } finally {
      setTimeout(() => inFlightEnrolRef.current.delete(app.id), 400);
    }
  };

  // ==================== SHARED MODALS ====================
  const sharedOverlays = (
    <>
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setPreviewDoc(null)}>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg max-w-xl w-full p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold truncate">{previewDoc.title}</p>
                <p className="text-[12px] font-mono text-[var(--text-muted)] truncate">{previewDoc.fileName}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setPreviewDoc(null)}>Close</Button>
            </div>
            {previewDoc.url ? (
              previewDoc.url.startsWith('data:application/pdf') ? (
                <iframe title={previewDoc.fileName} src={previewDoc.url} className="w-full h-[420px] rounded border border-[var(--border-default)]" />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.fileName} className="w-full max-h-[420px] object-contain rounded border border-[var(--border-default)] bg-[var(--bg-canvas)]" />
              )
            ) : (
              <div className="p-10 text-center border border-dashed border-[var(--border-default)] rounded text-[13px] text-[var(--text-secondary)]">
                No visual preview stored for this file.
              </div>
            )}
          </div>
        </div>
      )}

      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setRejectModal(null)}>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg max-w-md w-full p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-[16px] font-semibold">
              {rejectModal.mode === 'Rejected' ? 'Reject Document' : 'Request Resubmission'}
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Provide a clear reason for <span className="font-mono text-[var(--text-primary)]">{rejectModal.docName}</span>. This note is shown on the applicant status tracker.
            </p>
            <FieldGroup label="Reason / Instructions" required>
              <TextAreaField
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Stamp is cropped or image is unreadable."
              />
            </FieldGroup>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => {setRejectModal(null); setRejectReason('');}}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (!rejectReason.trim()) {
                    onNotify('A reason is required.', 'error');
                    return;
                  }
                  handleDocReview(rejectModal.appId, rejectModal.docId, rejectModal.mode, rejectReason.trim());
                  setRejectModal(null);
                  setRejectReason('');
                }}
              >
                Confirm {rejectModal.mode === 'Rejected' ? 'Rejection' : 'Request'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  // ==================== 1. APPLICATION DASHBOARD ====================
  if (path === '/admissions/application-dashboard') {
    const statusChartData = APPLICATION_STATUSES.map((st) => ({
      name: st,
      count: stats.byStatus[st],
    })).filter((d) => d.count > 0 || ['Submitted', 'Under Review', 'Approved', 'Enrolled'].includes(d.name));

    return (
      <div className="space-y-6">
        {sharedOverlays}
        <PageHeader
          breadcrumbs={[{label: 'Admissions'}, {label: 'Application Dashboard'}]}
          title="Application Dashboard"
          description="Live overview of online intake applications, document verification queue, demo fee revenue, and seat confirmation rate."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/apply/fall-2027-btech')}>Open Public Form</Button>}
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/admissions/approvals')}>Approval Queue</Button>}
        />
        <StatStrip
          items={[
            {label: 'Total Applications', value: String(stats.total)},
            {label: 'Submitted / Active', value: String(stats.submittedTotal)},
            {label: 'Pending Documents', value: String(stats.pendingDocsCount)},
            {label: 'Approved / Enrolled', value: `${stats.byStatus.Approved} / ${stats.byStatus.Enrolled}`},
            {label: 'Demo App Fee Revenue', value: `$${stats.feeCollected.toLocaleString()}`},
          ]}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[16px] font-semibold mb-4">Applications by Status</h2>
            <div className="h-[270px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChartData} margin={{top: 8, right: 12, left: -12, bottom: 20}}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" tick={{fill: tickColor, fontSize: 11}} axisLine={false} tickLine={false} angle={-18} textAnchor="end" interval={0} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {statusChartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.name === 'Enrolled' || entry.name === 'Approved'
                            ? '#16A34A'
                            : entry.name === 'Rejected'
                              ? '#DC2626'
                              : entry.name === 'Waitlisted' || entry.name === 'Documents Pending'
                                ? '#D97706'
                                : theme === 'dark' ? '#60A5FA' : '#2563EB'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3">
            <h2 className="text-[16px] font-semibold">Administration Workflows</h2>
            <div className="divide-y divide-[var(--border-subtle)]">
              {[
                {label: 'All Applications', path: '/admissions/applications', meta: `${applications.length} total records`},
                {label: 'Application Form Builder', path: '/admissions/forms', meta: `${formConfigs.length} program forms`},
                {label: 'Document Verification', path: '/admissions/documents', meta: `${stats.pendingDocsCount} awaiting review`},
                {label: 'Seat Allocation', path: '/admissions/seats', meta: `${seatMetrics.reduce((s, m) => s + m.availableSeats, 0)} seats open`},
                {label: 'Admission Approval', path: '/admissions/approvals', meta: `${stats.byStatus.Approved} ready to enrol`},
                {label: 'Applicant Status Tracker', path: '/application-status', meta: 'Public lookup portal'},
              ].map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:text-[var(--primary)]"
                >
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-primary)]">{item.label}</p>
                    <p className="text-[12px] text-[var(--text-secondary)]">{item.meta}</p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 2. ALL APPLICATIONS ====================
  if (path === '/admissions/applications') {
    const filtered = statusFilter === 'all' ? applications : applications.filter((a) => a.status === statusFilter);
    const columns: DataTableColumn<OnlineApplication>[] = [
      {
        key: 'referenceNo',
        label: 'Reference',
        minWidth: 140,
        sortable: true,
        sortAccessor: (r) => r.referenceNo,
        render: (r) => <span className="font-mono text-[12px] text-[var(--primary)]">{r.referenceNo}</span>,
      },
      {
        key: 'fullName',
        label: 'Applicant',
        minWidth: 185,
        sortable: true,
        sortAccessor: (r) => r.fullName,
        render: (r) => (
          <div>
            <p className="font-medium text-[var(--text-primary)]">{r.fullName || 'Unnamed Draft'}</p>
            <p className="text-[12px] text-[var(--text-secondary)]">{r.email || '—'}</p>
          </div>
        ),
      },
      {key: 'programName', label: 'Program', minWidth: 175, render: (r) => r.programName},
      {
        key: 'docs',
        label: 'Docs',
        minWidth: 95,
        render: (r) => (
          <span className="font-mono text-[12px] tabular-nums">
            {r.documents.filter((d) => d.status === 'Verified').length}/{r.documents.length} verified
          </span>
        ),
      },
      {
        key: 'fee',
        label: 'App Fee',
        minWidth: 100,
        render: (r) => (
          <StatusText
            label={r.feePayment?.paid ? `Paid $${r.feePayment.amount}` : 'Pending'}
            tone={r.feePayment?.paid ? 'success' : 'warning'}
            showIcon={false}
          />
        ),
      },
      {
        key: 'status',
        label: 'Status',
        minWidth: 150,
        sortable: true,
        sortAccessor: (r) => r.status,
        render: (r) => <StatusText label={r.status} tone={appStatusTone(r.status)} />,
      },
      {
        key: 'open',
        label: 'Action',
        minWidth: 110,
        render: (r) => (
          <Button size="sm" variant="secondary" onClick={() => onNavigate(`/admissions/applications/${r.id}`)}>
            Open
          </Button>
        ),
      },
    ];

    return (
      <div className="space-y-5">
        {sharedOverlays}
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/application-dashboard')}, {label: 'All Applications'}]}
          title="All Applications"
          description="Filter, review, verify documents, download PDFs, and approve online admission applications."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/admissions/approvals')}>Admission Approval</Button>}
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => onNavigate('/apply/fall-2027-btech')}>Open Intake Form</Button>}
        />
        <div className="flex flex-wrap gap-1.5">
          {(['all', ...APPLICATION_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-md text-[12px] font-medium border whitespace-nowrap ${
                statusFilter === st
                  ? 'border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {st === 'all' ? `All (${applications.length})` : `${st} (${stats.byStatus[st]})`}
            </button>
          ))}
        </div>
        <DataTable
          tableId="online-applications"
          data={filtered}
          columns={columns}
          searchPlaceholder="Search ref #, applicant, email, or program..."
          searchAccessor={(r) => `${r.referenceNo} ${r.fullName} ${r.email} ${r.programName}`}
          exportFileName="online-applications.csv"
        />
      </div>
    );
  }

  // ==================== 3. APPLICATION DETAILS ====================
  if (path === '/admissions/applications/:id') {
    const app = applications.find((a) => a.id === applicationId);
    if (!app) {
      return (
        <div className="py-16 max-w-lg mx-auto text-center space-y-4">
          <p className="text-[12px] font-mono font-semibold text-[var(--danger)]">Record Not Found</p>
          <h1 className="text-[22px] font-semibold">Application Not Found</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            No online application matches ID <span className="font-mono text-[var(--text-primary)]">{applicationId}</span>.
          </p>
          <Button variant="primary" onClick={() => onNavigate('/admissions/applications')}>Back to Applications</Button>
        </div>
      );
    }
    const prog = programs.find((p) => p.id === app.programId);
    const progBatches = batches.filter((b) => b.programId === app.programId);
    const progSections = sections.filter((s) => s.programId === app.programId);
    const currentSel = enrolSelection[app.id] ?? {
      batchId: progBatches[0]?.id ?? batches[0]?.id ?? '',
      sectionId: progSections[0]?.id ?? sections[0]?.id ?? '',
      feeStructure: `${app.programLevel} Standard 2026–27`,
    };

    return (
      <div className="space-y-5">
        {sharedOverlays}
        <PageHeader
          breadcrumbs={[
            {label: 'Admissions', onClick: () => onNavigate('/admissions/application-dashboard')},
            {label: 'Applications', onClick: () => onNavigate('/admissions/applications')},
            {label: app.referenceNo},
          ]}
          title={`${app.fullName || 'Applicant Draft'} (${app.referenceNo})`}
          description={`${app.programName} · ${app.campusId.toUpperCase()} Campus · Session ${app.session}`}
          secondaryActions={
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={() => triggerBlobDownload(buildApplicationPdfBlob(app), `${app.referenceNo}.pdf`)}
              >
                Application PDF
              </Button>
              {app.status === 'Enrolled' && (
                <Button
                  size="sm"
                  variant="primary"
                  icon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => triggerBlobDownload(buildAdmissionConfirmationPdfBlob(app), `${app.admissionNumber ?? app.referenceNo}_confirmation.pdf`)}
                >
                  Confirmation PDF
                </Button>
              )}
            </div>
          }
          primaryAction={
            app.status !== 'Enrolled' ? (
              <SelectField
                value={app.status}
                onChange={(e) => {
                  const next = e.target.value as ApplicationStatus;
                  if (next === 'Enrolled') {
                    handleAtomicEnrol(app);
                    return;
                  }
                  const today = new Date().toISOString().slice(0, 10);
                  updateApp(app.id, (prev) => ({
                    ...prev,
                    status: next,
                    updatedAt: today,
                    timeline: [{id: `atl-st-${Date.now()}`, title: `Status changed to ${next}`, detail: `Updated by ${role}.`, actor: role, timestamp: today, tone: 'info'}, ...prev.timeline],
                  }));
                  onNotify(`Status updated to ${next}.`);
                }}
              >
                {APPLICATION_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
              </SelectField>
            ) : undefined
          }
        />

        <StatStrip
          items={[
            {label: 'Status', value: app.status},
            {label: 'Admission No.', value: app.admissionNumber ?? 'Not Issued'},
            {label: 'App Fee (Demo)', value: app.feePayment?.paid ? `Paid $${app.feePayment.amount}` : 'Pending'},
            {label: 'Seat Status', value: app.status === 'Enrolled' ? 'Confirmed' : app.seatAllocated ? 'Allocated' : app.waitlistRank ? `Waitlist #${app.waitlistRank}` : 'Unallocated'},
          ]}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            {/* Personal, Parent, Academics */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 gap-5 text-[13px]">
              <div>
                <h3 className="font-semibold text-[14px] mb-2">Personal & Contact</h3>
                <p className="text-[var(--text-secondary)]">Email: <span className="text-[var(--text-primary)]">{app.email}</span></p>
                <p className="text-[var(--text-secondary)]">Mobile: <span className="text-[var(--text-primary)]">{app.mobile}</span></p>
                <p className="text-[var(--text-secondary)]">DOB / Gender: <span className="text-[var(--text-primary)]">{app.dob} · {app.gender}</span></p>
                <p className="text-[var(--text-secondary)]">Quota / Mode: <span className="text-[var(--text-primary)]">{app.quotaCategory} · {app.entryMode}</span></p>
              </div>
              <div>
                <h3 className="font-semibold text-[14px] mb-2">Parent / Guardian</h3>
                <p className="text-[var(--text-secondary)]">Father: <span className="text-[var(--text-primary)]">{app.fatherName} ({app.fatherMobile})</span></p>
                <p className="text-[var(--text-secondary)]">Mother: <span className="text-[var(--text-primary)]">{app.motherName}</span></p>
                <p className="text-[var(--text-secondary)]">City / State: <span className="text-[var(--text-primary)]">{app.permanentAddress.city}, {app.permanentAddress.state}</span></p>
              </div>
              <div className="sm:col-span-2 pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <p className="text-[11px] uppercase text-[var(--text-muted)]">Class 10</p>
                  <p className="font-semibold mt-0.5">{app.class10.percentage}%</p>
                  <p className="text-[12px] text-[var(--text-secondary)]">{app.class10.boardOrUniversity} · {app.class10.passingYear}</p>
                </div>
                <div className="p-3 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <p className="text-[11px] uppercase text-[var(--text-muted)]">Class 12 / Diploma</p>
                  <p className="font-semibold mt-0.5">{app.class12.percentage}%</p>
                  <p className="text-[12px] text-[var(--text-secondary)]">{app.class12.boardOrUniversity} · {app.class12.passingYear}</p>
                </div>
                <div className="p-3 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <p className="text-[11px] uppercase text-[var(--text-muted)]">Entrance / UG</p>
                  <p className="font-semibold mt-0.5">{app.hasEntranceScore ? app.entranceScore : app.hasGraduation ? `${app.graduation.percentage}%` : '—'}</p>
                  <p className="text-[12px] text-[var(--text-secondary)]">{app.hasEntranceScore ? app.entranceExamName : app.hasGraduation ? app.graduation.boardOrUniversity : 'Not required'}</p>
                </div>
              </div>
            </div>

            {/* Documents review card */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
                <h3 className="text-[14px] font-semibold">Uploaded Documents ({app.documents.length})</h3>
                <label className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--primary)] cursor-pointer hover:underline">
                  <Upload className="w-3.5 h-3.5" /> Add Document
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    onChange={(e) => handleReplaceDoc(app.id, 'Other Documents', e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {app.documents.map((d) => (
                  <div key={d.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium">{d.docType}</p>
                        <p className="text-[12px] font-mono text-[var(--text-secondary)] truncate">{d.fileName} · {d.fileSize}</p>
                        {d.reviewNote && <p className="text-[12px] text-[var(--warning)] mt-0.5">Note: {d.reviewNote}</p>}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <StatusText label={d.status} tone={docTone(d.status)} showIcon={false} />
                      <Button size="sm" variant="ghost" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setPreviewDoc({title: d.docType, url: d.previewDataUrl, fileName: d.fileName})}>
                        Preview
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => handleDocReview(app.id, d.id, 'Verified')}>Verify</Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setRejectModal({appId: app.id, docId: d.id, docName: d.docType, mode: 'Resubmission Requested'})}
                      >
                        Resubmit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setRejectModal({appId: app.id, docId: d.id, docName: d.docType, mode: 'Rejected'})}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
                {app.documents.length === 0 && (
                  <p className="p-5 text-[13px] text-[var(--text-muted)]">No documents uploaded yet.</p>
                )}
              </div>
            </div>
          </div>

          {/* Right rail: Atomic Enrolment + Timeline */}
          <div className="space-y-5">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
                <h3 className="text-[14px] font-semibold">Admission Approval & Enrolment</h3>
              </div>
              {app.status === 'Enrolled' ? (
                <div className="p-3.5 rounded-md border border-[var(--success)]/40 bg-[var(--success)]/5 text-[13px] space-y-1">
                  <p className="font-semibold text-[var(--success)]">Confirmed & Enrolled</p>
                  <p className="font-mono">{app.admissionNumber}</p>
                  <p className="text-[var(--text-secondary)]">{app.assignedBatchName} · {app.assignedSectionName}</p>
                  <p className="text-[var(--text-secondary)]">Fee: {app.assignedFeeStructure}</p>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Download className="w-3.5 h-3.5" />}
                    onClick={() => triggerBlobDownload(buildAdmissionConfirmationPdfBlob(app), `${app.admissionNumber}_confirmation.pdf`)}
                  >
                    Confirmation PDF
                  </Button>
                </div>
              ) : (
                <>
                  {!canApprove && (
                    <div className="p-2.5 rounded border border-[var(--warning)]/40 bg-[var(--warning)]/5 text-[12px] flex items-center gap-2 text-[var(--warning)]">
                      <Lock className="w-3.5 h-3.5 shrink-0" /> Switch role to Super Admin or Campus Admin to enrol.
                    </div>
                  )}
                  <FieldGroup label="Assign Batch">
                    <SelectField
                      value={currentSel.batchId}
                      onChange={(e) => setEnrolSelection((p) => ({...p, [app.id]: {...currentSel, batchId: e.target.value}}))}
                    >
                      {(progBatches.length ? progBatches : batches).map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </SelectField>
                  </FieldGroup>
                  <FieldGroup label="Assign Section">
                    <SelectField
                      value={currentSel.sectionId}
                      onChange={(e) => setEnrolSelection((p) => ({...p, [app.id]: {...currentSel, sectionId: e.target.value}}))}
                    >
                      {(progSections.length ? progSections : sections).map((s) => (
                        <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                      ))}
                    </SelectField>
                  </FieldGroup>
                  <FieldGroup label="Fee Structure">
                    <TextInput
                      value={currentSel.feeStructure}
                      onChange={(e) => setEnrolSelection((p) => ({...p, [app.id]: {...currentSel, feeStructure: e.target.value}}))}
                    />
                  </FieldGroup>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    Annual Tuition: <span className="font-mono font-medium text-[var(--text-primary)]">${(prog?.tuition ?? 6000).toLocaleString()}</span>
                  </p>
                  <div className="flex flex-col gap-2">
                    {!app.seatAllocated && (
                      <Button size="sm" variant="secondary" onClick={() => handleAllocateSeat(app)}>Allocate Seat</Button>
                    )}
                    <Button
                      variant="primary"
                      disabled={!canApprove}
                      icon={<CheckCircle2 className="w-4 h-4" />}
                      onClick={() => handleAtomicEnrol(app)}
                    >
                      Confirm Enrolment (Atomic)
                    </Button>
                  </div>
                </>
              )}
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
              <h3 className="text-[14px] font-semibold mb-3">Activity Timeline</h3>
              <div className="space-y-3 border-l border-[var(--border-default)] pl-3.5 ml-1">
                {app.timeline.map((ev) => (
                  <div key={ev.id} className="relative">
                    <span className="absolute -left-[19px] top-1.5 w-2 h-2 rounded-full bg-[var(--primary)]" />
                    <p className="text-[13px] font-medium">{ev.title}</p>
                    <p className="text-[12px] text-[var(--text-secondary)]">{ev.detail}</p>
                    <p className="text-[11px] font-mono text-[var(--text-muted)]">{ev.timestamp} · {ev.actor}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 4. APPLICATION FORM BUILDER ====================
  if (path === '/admissions/forms') {
    const activeCfg = formConfigs.find((f) => f.id === selectedFormId) ?? formConfigs[0];
    const updateCfg = (patch: Partial<ApplicationFormConfig>) => {
      onFormConfigsChange(formConfigs.map((f) => (f.id === activeCfg.id ? {...f, ...patch} : f)));
    };
    const updateDocReq = (docType: AdmissionDocType, mode: DocRequirementMode) => {
      updateCfg({documentRequirements: {...activeCfg.documentRequirements, [docType]: mode}});
      onNotify(`Set "${docType}" to ${mode} for ${activeCfg.programName}.`, 'info');
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/application-dashboard')}, {label: 'Application Form Builder'}]}
          title="Application Form Builder"
          description="Configure live public intake links, application fees, and required/optional documents per program."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/application-status')}>Status Tracker</Button>}
          primaryAction={<Button variant="primary" icon={<ExternalLink className="w-4 h-4" />} onClick={() => onNavigate(`/apply/${activeCfg.slug}`)}>Preview Live Form</Button>}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
            {formConfigs.map((f) => {
              const count = applications.filter((a) => a.formSlug === f.slug).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFormId(f.id)}
                  className={`w-full p-4 text-left transition-colors ${f.id === activeCfg.id ? 'bg-[var(--primary-light)]' : 'hover:bg-[var(--bg-hover)]'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-semibold text-[var(--text-primary)]">{f.programName}</p>
                    <StatusText label={f.status} tone={f.status === 'Live' ? 'success' : 'neutral'} showIcon={false} />
                  </div>
                  <p className="font-mono text-[11px] text-[var(--text-muted)] mt-1">/apply/{f.slug}</p>
                  <p className="text-[12px] text-[var(--text-secondary)] mt-1">{count} application(s) · Fee ${f.applicationFee}</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold">{activeCfg.programName} Configuration</h2>
              <Button size="sm" variant="secondary" onClick={() => onNavigate(`/apply/${activeCfg.slug}`)}>Open Form</Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <FieldGroup label="Form Title">
                  <TextInput value={activeCfg.title} onChange={(e) => updateCfg({title: e.target.value})} />
                </FieldGroup>
              </div>
              <FieldGroup label="Form Status">
                <SelectField value={activeCfg.status} onChange={(e) => updateCfg({status: e.target.value as ApplicationFormConfig['status']})}>
                  <option value="Live">Live</option>
                  <option value="Draft">Draft</option>
                  <option value="Closed">Closed</option>
                </SelectField>
              </FieldGroup>
              <FieldGroup label="Application Fee ($ Demo)">
                <TextInput type="number" value={String(activeCfg.applicationFee)} onChange={(e) => updateCfg({applicationFee: Number(e.target.value) || 0})} />
              </FieldGroup>
              <FieldGroup label="Open Date">
                <TextInput type="date" value={activeCfg.openDate} onChange={(e) => updateCfg({openDate: e.target.value})} />
              </FieldGroup>
              <FieldGroup label="Close Date">
                <TextInput type="date" value={activeCfg.closeDate} onChange={(e) => updateCfg({closeDate: e.target.value})} />
              </FieldGroup>
            </div>
            <FieldGroup label="Applicant Instructions">
              <TextAreaField rows={2} value={activeCfg.instructions} onChange={(e) => updateCfg({instructions: e.target.value})} />
            </FieldGroup>

            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
              <h3 className="text-[14px] font-semibold">Document Requirements by Program</h3>
              <p className="text-[12px] text-[var(--text-secondary)]">Changes immediately affect Step 6 of the public application form and enrolment checks.</p>
              <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] rounded-md">
                {ALL_ADMISSION_DOC_TYPES.map((dt) => (
                  <div key={dt} className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-[13px]">{dt}</span>
                    <div className="flex items-center gap-1">
                      {(['required', 'optional', 'hidden'] as DocRequirementMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => updateDocReq(dt, mode)}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize border ${
                            activeCfg.documentRequirements[dt] === mode
                              ? 'border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]'
                              : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 5. DOCUMENT VERIFICATION ====================
  if (path === '/admissions/documents') {
    const flatDocs = applications.flatMap((app) =>
      app.documents.map((doc) => ({
        id: `${app.id}::${doc.id}`,
        appId: app.id,
        referenceNo: app.referenceNo,
        applicant: app.fullName,
        program: app.programName,
        doc,
      })),
    );
    const columns: DataTableColumn<(typeof flatDocs)[number]>[] = [
      {key: 'referenceNo', label: 'Ref', minWidth: 130, render: (r) => <span className="font-mono text-[12px] text-[var(--primary)]">{r.referenceNo}</span>},
      {key: 'applicant', label: 'Applicant', minWidth: 150, render: (r) => <span className="font-medium">{r.applicant}</span>},
      {key: 'docType', label: 'Document Type', minWidth: 170, render: (r) => r.doc.docType},
      {key: 'fileName', label: 'File', minWidth: 160, render: (r) => <span className="font-mono text-[12px]">{r.doc.fileName}</span>},
      {key: 'status', label: 'Status', minWidth: 140, render: (r) => <StatusText label={r.doc.status} tone={docTone(r.doc.status)} showIcon={false} />},
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 280,
        render: (r) => (
          <div className="flex flex-wrap items-center gap-1">
            <Button size="sm" variant="ghost" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setPreviewDoc({title: r.doc.docType, url: r.doc.previewDataUrl, fileName: r.doc.fileName})}>
              Preview
            </Button>
            {r.doc.previewDataUrl && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = r.doc.previewDataUrl!;
                  a.download = r.doc.fileName;
                  a.click();
                }}
              >
                Save
              </Button>
            )}
            <label className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-default)] text-[12px] cursor-pointer hover:bg-[var(--bg-hover)]">
              <RefreshCw className="w-3 h-3" /> Replace
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => handleReplaceDoc(r.appId, r.doc.docType, e.target.files?.[0] ?? null)} />
            </label>
            <Button size="sm" variant="secondary" icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />} onClick={() => handleDocReview(r.appId, r.doc.id, 'Verified')}>
              Verify
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRejectModal({appId: r.appId, docId: r.doc.id, docName: `${r.applicant} — ${r.doc.docType}`, mode: 'Resubmission Requested'})}>
              Resubmit
            </Button>
            <Button size="sm" variant="ghost" icon={<XCircle className="w-3.5 h-3.5 text-[var(--danger)]" />} onClick={() => setRejectModal({appId: r.appId, docId: r.doc.id, docName: `${r.applicant} — ${r.doc.docType}`, mode: 'Rejected'})}>
              Reject
            </Button>
          </div>
        ),
      },
    ];
    return (
      <div className="space-y-5">
        {sharedOverlays}
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/application-dashboard')}, {label: 'Document Verification'}]}
          title="Document Verification"
          description="Preview, replace, download, verify, reject with reason, or request resubmission of applicant documents."
        />
        <DataTable
          tableId="online-doc-queue"
          data={flatDocs}
          columns={columns}
          searchPlaceholder="Search applicant, ref, or document type..."
          searchAccessor={(r) => `${r.referenceNo} ${r.applicant} ${r.doc.docType} ${r.doc.fileName}`}
          exportFileName="document-verification.csv"
        />
      </div>
    );
  }

  // ==================== 6. SEAT ALLOCATION ====================
  if (path === '/admissions/seats') {
    const allocatable = applications.filter(
      (a) => a.status !== 'Draft' && a.status !== 'Rejected' && a.status !== 'Enrolled',
    );
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/application-dashboard')}, {label: 'Seat Allocation'}]}
          title="Seat Allocation"
          description="Live seat inventory calculated directly from approved and enrolled applications. Over-allocation is strictly prevented."
        />
        <StatStrip
          items={[
            {label: 'Total Seats', value: String(seatMetrics.reduce((s, m) => s + m.totalSeats, 0))},
            {label: 'Allocated Seats', value: String(seatMetrics.reduce((s, m) => s + m.allocatedSeats, 0))},
            {label: 'Confirmed Seats', value: String(seatMetrics.reduce((s, m) => s + m.confirmedSeats, 0))},
            {label: 'Available Seats', value: String(seatMetrics.reduce((s, m) => s + m.availableSeats, 0))},
            {label: 'Waiting List', value: String(seatMetrics.reduce((s, m) => s + m.waitingListCount, 0))},
          ]}
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-[13px] min-w-[720px]">
            <thead className="bg-[var(--bg-canvas)] border-b border-[var(--border-default)] text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3 text-left">Program</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Allocated</th>
                <th className="px-4 py-3 text-right">Confirmed</th>
                <th className="px-4 py-3 text-right">Available</th>
                <th className="px-4 py-3 text-right">Waitlist</th>
                <th className="px-4 py-3 text-left w-44">Utilization</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
              {seatMetrics.map((m) => {
                const used = m.allocatedSeats + m.confirmedSeats;
                const pct = m.totalSeats > 0 ? Math.min(100, Math.round((used / m.totalSeats) * 100)) : 0;
                return (
                  <tr key={m.programId}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[var(--text-primary)]">{m.programName}</p>
                      <p className="text-[12px] text-[var(--text-secondary)]">{m.departmentName} · {m.programCode}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{m.totalSeats}</td>
                    <td className="px-4 py-3 text-right font-mono text-[var(--primary)]">{m.allocatedSeats}</td>
                    <td className="px-4 py-3 text-right font-mono text-[var(--success)]">{m.confirmedSeats}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{m.availableSeats}</td>
                    <td className="px-4 py-3 text-right font-mono text-[var(--warning)]">{m.waitingListCount}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-[var(--bg-hover)] rounded-full overflow-hidden">
                          <div className={`h-full ${pct >= 95 ? 'bg-[var(--danger)]' : 'bg-[var(--primary)]'}`} style={{width: `${pct}%`}} />
                        </div>
                        <span className="font-mono text-[11px] w-9 text-right">{pct}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-default)]">
            <h2 className="text-[15px] font-semibold">Manage Applicant Seat Offers</h2>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {allocatable.map((app) => (
              <div key={app.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-medium">{app.fullName} <span className="font-mono text-[12px] text-[var(--text-muted)]">({app.referenceNo})</span></p>
                  <p className="text-[12px] text-[var(--text-secondary)]">{app.programName} · Status: {app.status}{app.waitlistRank ? ` (#${app.waitlistRank})` : ''}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {app.seatAllocated ? (
                    <Button size="sm" variant="secondary" onClick={() => handleReleaseSeat(app)}>Release Seat</Button>
                  ) : (
                    <>
                      <Button size="sm" variant="primary" onClick={() => handleAllocateSeat(app)}>Allocate Seat</Button>
                      <Button size="sm" variant="ghost" onClick={() => handleWaitlist(app)}>Waitlist</Button>
                    </>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => onNavigate(`/admissions/applications/${app.id}`)}>View</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ==================== 7. ADMISSION APPROVAL (/admissions/approvals) ====================
  const approvalQueue = applications.filter(
    (a) => a.status === 'Approved' || a.status === 'Documents Verified' || a.status === 'Shortlisted' || a.status === 'Enrolled',
  );

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/application-dashboard')}, {label: 'Admission Approval'}]}
        title="Admission Approval & Atomic Enrolment"
        description="Confirming enrolment validates requirements, checks seats, generates an admission number, creates a student record, assigns batch/section & fees, updates the CRM lead, logs activity, and downloads the confirmation PDF atomically."
      />

      {!canApprove && (
        <div className="p-4 rounded-md border border-[var(--warning)]/50 bg-[var(--warning)]/5 flex items-center gap-2.5 text-[13px] text-[var(--warning)]">
          <Lock className="w-4 h-4 shrink-0" />
          Current preview role ({role}) is read-only for enrolment confirmation. Switch to Super Admin or Campus Admin in the top bar.
        </div>
      )}

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
        {approvalQueue.map((app) => {
          const progBatches = batches.filter((b) => b.programId === app.programId);
          const progSections = sections.filter((s) => s.programId === app.programId);
          const prog = programs.find((p) => p.id === app.programId);
          const sel = enrolSelection[app.id] ?? {
            batchId: progBatches[0]?.id ?? batches[0]?.id ?? '',
            sectionId: progSections[0]?.id ?? sections[0]?.id ?? '',
            feeStructure: `${app.programLevel} Standard 2026–27`,
          };

          return (
            <div key={app.id} className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[14px] font-semibold">{app.fullName}</p>
                  <span className="font-mono text-[12px] text-[var(--text-muted)]">{app.referenceNo}</span>
                  <StatusText label={app.status} tone={appStatusTone(app.status)} showIcon={false} />
                </div>
                <p className="text-[12px] text-[var(--text-secondary)] mt-1">
                  {app.programName} · Tuition ${(prog?.tuition ?? 6000).toLocaleString()} · Docs {app.documents.filter((d) => d.status === 'Verified').length}/{app.documents.length} verified · Fee {app.feePayment?.paid ? 'Paid (Demo)' : 'Pending'}
                </p>
                {app.admissionNumber && (
                  <p className="font-mono text-[12px] text-[var(--success)] mt-1">
                    Issued: {app.admissionNumber} · {app.assignedBatchName} / {app.assignedSectionName}
                  </p>
                )}
              </div>

              {app.status === 'Enrolled' ? (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Download className="w-3.5 h-3.5" />}
                    onClick={() => triggerBlobDownload(buildAdmissionConfirmationPdfBlob(app), `${app.admissionNumber}_confirmation.pdf`)}
                  >
                    Confirmation PDF
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => onNavigate(`/students/${app.enrolledStudentId ?? ''}`)}>
                    View Student
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
                  <SelectField
                    className="!w-auto min-w-[165px]"
                    value={sel.batchId}
                    onChange={(e) => setEnrolSelection((p) => ({...p, [app.id]: {...sel, batchId: e.target.value}}))}
                  >
                    {(progBatches.length ? progBatches : batches).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </SelectField>
                  <SelectField
                    className="!w-auto min-w-[130px]"
                    value={sel.sectionId}
                    onChange={(e) => setEnrolSelection((p) => ({...p, [app.id]: {...sel, sectionId: e.target.value}}))}
                  >
                    {(progSections.length ? progSections : sections).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </SelectField>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!canApprove}
                    icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={() => handleAtomicEnrol(app)}
                  >
                    Confirm Enrolment
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
