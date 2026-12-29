import {useMemo, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Download,
  Edit3,
  FilePlus2,
  GitMerge,
  MessageCircle,
  PhoneCall,
  Plus,
  Send,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  ADMISSION_SOURCES,
  ADMISSION_STAGES,
  LOST_DISQUALIFIED_REASONS,
  type AdmissionLead,
  type AdmissionPriority,
  type AdmissionSource,
  type AdmissionStage,
  type CounsellorProfile,
  type LeadFollowUp,
} from '../../types/admissionCrm';
import type {OrgCampus, OrgProgram} from '../../types/academicOrg';
import type {CampusId, StudentRecord, ThemeMode} from '../../types';
import {
  canTransitionStage,
  checkDuplicateOnCreate,
  computeCampusConversionReport,
  computeCounsellorPerformance,
  computeDashboardKpis,
  computeLostReasons,
  computeMonthlyTrends,
  computeProgramReport,
  computeSourcePerformance,
  findDuplicateLeads,
  isFollowUpOverdue,
  mergeDuplicateLeads,
} from '../../utils/admissionCrmLogic';
import {buildCsvContent} from '../../utils/campusLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {DateInput, FileUploadDropzone, FormField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Dialog, Drawer, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface AdmissionCrmModuleProps {
  path: string;
  leadId?: string;
  theme: ThemeMode;
  campusId: CampusId;
  campuses: OrgCampus[];
  programs: OrgProgram[];
  leads: AdmissionLead[];
  onLeadsChange: (next: AdmissionLead[]) => void;
  counsellors: CounsellorProfile[];
  onCounsellorsChange: (next: CounsellorProfile[]) => void;
  onConvertLeadToStudent: (lead: AdmissionLead, student: StudentRecord) => void;
  onSendWhatsApp: (lead: AdmissionLead, message: string) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const STAGE_TONE: Record<AdmissionStage, 'neutral' | 'info' | 'warning' | 'success' | 'danger'> = {
  'New Enquiry': 'neutral',
  Contacted: 'info',
  Interested: 'info',
  'Counselling Scheduled': 'info',
  'Application Started': 'warning',
  'Application Submitted': 'warning',
  'Documents Verified': 'success',
  'Admission Confirmed': 'success',
  Lost: 'danger',
  Disqualified: 'danger',
};

const TODAY_ISO = '2026-12-28';

function nowStamp(): string {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function AdmissionCrmModule({
  path,
  leadId,
  theme,
  campusId,
  campuses,
  programs,
  leads,
  onLeadsChange,
  counsellors,
  onCounsellorsChange,
  onConvertLeadToStudent,
  onSendWhatsApp,
  onNavigate,
  onNotify,
}: AdmissionCrmModuleProps) {
  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  const scopedLeads = useMemo(
    () =>
      leads.filter((l) => !l.archived && (campusId === 'all' || l.campusId === campusId)),
    [leads, campusId],
  );

  const duplicates = useMemo(() => findDuplicateLeads(leads), [leads]);
  const kpis = useMemo(() => computeDashboardKpis(scopedLeads, TODAY_ISO), [scopedLeads]);

  // Drawers & Modals state
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [leadFormOpen, setLeadFormOpen] = useState(false);
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<Record<string, string>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<AdmissionStage | null>(null);

  // Lost / Disqualified Reason Modal
  const [reasonModal, setReasonModal] = useState<{lead: AdmissionLead; toStage: AdmissionStage} | null>(null);
  const [selectedReason, setSelectedReason] = useState(LOST_DISQUALIFIED_REASONS[0]);

  // Log Call & WhatsApp Composer modals
  const [callModalLead, setCallModalLead] = useState<AdmissionLead | null>(null);
  const [callSummary, setCallSummary] = useState('');
  const [waModalLead, setWaModalLead] = useState<AdmissionLead | null>(null);
  const [waText, setWaText] = useState('Hello! Following up on your admission enquiry at GyanVaniAI Campus.');

  // Merge duplicates dialog
  const [mergeOpen, setMergeOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<string | undefined>();

  // Lead Detail sub-inputs
  const [noteText, setNoteText] = useState('');
  const [fuDate, setFuDate] = useState('2027-01-04');
  const [fuTime, setFuTime] = useState('11:00');
  const [fuChannel, setFuChannel] = useState<LeadFollowUp['channel']>('Call');
  const [fuNote, setFuNote] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [calMode, setCalMode] = useState<'month' | 'week' | 'agenda'>('agenda');

  // Counsellor creation modal
  const [cnsDrawer, setCnsDrawer] = useState(false);
  const [cnsName, setCnsName] = useState('');
  const [cnsEmail, setCnsEmail] = useState('');
  const [cnsSpecialty, setCnsSpecialty] = useState('Computer Science & AI');
  const [cnsTarget, setCnsTarget] = useState('10');

  const emptyForm = {
    fullName: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    dob: '2006-06-15',
    gender: 'Female' as AdmissionLead['gender'],
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    campusId: campuses[0]?.id ?? 'main',
    program: programs[0]?.name ?? 'B.Tech Computer Science',
    previousQualification: 'Grade 12 CBSE',
    percentage: '85',
    session: '2026–27',
    source: 'Website' as AdmissionSource,
    counsellorId: counsellors[0]?.id ?? 'cns-1',
    priority: 'Normal' as AdmissionPriority,
    stage: 'New Enquiry' as AdmissionStage,
    nextFollowUpDate: '2027-01-05',
    notes: '',
    communicationConsent: true,
  };
  const [form, setForm] = useState(emptyForm);

  const campusLabel = (id: string) => campuses.find((c) => c.id === id)?.name ?? id;
  const counsellorLabel = (id: string) => counsellors.find((c) => c.id === id)?.name ?? 'Unassigned';

  const openAddLead = () => {
    setEditingLeadId(null);
    setForm(emptyForm);
    setFormErr({});
    setLeadFormOpen(true);
  };

  const openEditLead = (lead: AdmissionLead) => {
    setEditingLeadId(lead.id);
    setForm({
      fullName: lead.fullName,
      mobile: lead.mobile,
      alternateMobile: lead.alternateMobile,
      email: lead.email,
      dob: lead.dob,
      gender: lead.gender,
      state: lead.state,
      district: lead.district,
      city: lead.city,
      campusId: lead.campusId,
      program: lead.program,
      previousQualification: lead.previousQualification,
      percentage: String(lead.percentage),
      session: lead.session,
      source: lead.source,
      counsellorId: lead.counsellorId,
      priority: lead.priority,
      stage: lead.stage,
      nextFollowUpDate: lead.nextFollowUpDate,
      notes: lead.notes,
      communicationConsent: lead.communicationConsent,
    });
    setFormErr({});
    setLeadFormOpen(true);
  };

  const saveLead = () => {
    const errs: Record<string, string> = {};
    if (!form.fullName.trim()) errs.fullName = 'Full name is required.';
    if (form.mobile.replace(/\D/g, '').length < 7) errs.mobile = 'Enter a valid mobile number.';
    if (!form.email.includes('@')) errs.email = 'Enter a valid email address.';
    const dup = checkDuplicateOnCreate(leads, form.mobile, form.email, editingLeadId ?? undefined);
    if (dup) {
      errs.mobile = `Duplicate detected: matches ${dup.fullName} (${dup.email}). Use Merge Duplicates instead.`;
    }
    setFormErr(errs);
    if (Object.keys(errs).length > 0) return;

    const stamp = nowStamp();
    if (editingLeadId) {
      onLeadsChange(
        leads.map((l) =>
          l.id !== editingLeadId
            ? l
            : {
                ...l,
                ...form,
                percentage: Number(form.percentage) || 0,
                timeline: [
                  {id: `tl-${Date.now()}`, type: 'system', title: 'Lead edited', detail: 'Updated contact/enquiry fields.', author: 'Admissions Desk', timestamp: stamp},
                  ...l.timeline,
                ],
              },
        ),
      );
      onNotify(`Updated lead ${form.fullName}.`);
    } else {
      const created: AdmissionLead = {
        id: `adm-${Date.now()}`,
        ...form,
        percentage: Number(form.percentage) || 0,
        archived: false,
        createdAt: TODAY_ISO,
        timeline: [
          {id: `tl-${Date.now()}`, type: 'system', title: 'Enquiry created', detail: `Captured via ${form.source}.`, author: 'Admissions Desk', timestamp: stamp},
        ],
        followUps: form.nextFollowUpDate
          ? [{id: `fu-${Date.now()}`, date: form.nextFollowUpDate, time: '11:00', channel: 'Call', note: 'Initial enquiry follow-up', completed: false}]
          : [],
        tasks: [],
        documents: [],
      };
      onLeadsChange([created, ...leads]);
      onNotify(`Added lead ${created.fullName}.`);
    }
    setLeadFormOpen(false);
  };

  const applyStageChange = (lead: AdmissionLead, toStage: AdmissionStage, lostReason?: string) => {
    const check = canTransitionStage(lead.stage, toStage);
    if (!check.allowed) {
      onNotify(check.blockedReason ?? 'Stage transition blocked by approval rules.', 'error');
      return;
    }
    if (check.requiresReason && !lostReason) {
      setSelectedReason(LOST_DISQUALIFIED_REASONS[0]);
      setReasonModal({lead, toStage});
      return;
    }
    const stamp = nowStamp();
    onLeadsChange(
      leads.map((l) =>
        l.id !== lead.id
          ? l
          : {
              ...l,
              stage: toStage,
              lostReason: check.requiresReason ? lostReason : l.lostReason,
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  type: 'stage',
                  title: `Stage changed to ${toStage}`,
                  detail: lostReason ? `Reason: ${lostReason}` : `Moved from ${lead.stage}.`,
                  author: 'Admissions Desk',
                  timestamp: stamp,
                },
                ...l.timeline,
              ],
            },
      ),
    );
    onNotify(`Moved ${lead.fullName} to ${toStage}.`);
  };

  const handleMergeGroup = (primary: AdmissionLead, secondary: AdmissionLead) => {
    const merged = mergeDuplicateLeads(primary, secondary, nowStamp());
    onLeadsChange(
      leads
        .filter((l) => l.id !== secondary.id)
        .map((l) => (l.id === primary.id ? merged : l)),
    );
    onNotify(`Merged duplicate ${secondary.fullName} into ${primary.fullName}.`);
  };

  const handleCreateApplication = (lead: AdmissionLead) => {
    if (lead.applicationNo) {
      onNotify(`Application ${lead.applicationNo} already exists.`, 'info');
      return;
    }
    const appNo = `APP-2026-${Math.floor(4500 + Math.random() * 400)}`;
    const nextStage: AdmissionStage =
      lead.stage === 'New Enquiry' || lead.stage === 'Contacted' || lead.stage === 'Interested' || lead.stage === 'Counselling Scheduled'
        ? 'Application Started'
        : lead.stage;
    onLeadsChange(
      leads.map((l) =>
        l.id !== lead.id
          ? l
          : {
              ...l,
              applicationNo: appNo,
              applicationFeePaid: false,
              stage: nextStage,
              timeline: [
                {id: `tl-${Date.now()}`, type: 'application', title: 'Application created', detail: `Generated ${appNo}.`, author: 'Admissions Desk', timestamp: nowStamp()},
                ...l.timeline,
              ],
            },
      ),
    );
    onNotify(`Created application ${appNo} for ${lead.fullName}.`);
  };

  const handleConvert = (lead: AdmissionLead) => {
    if (lead.stage !== 'Admission Confirmed' && lead.stage !== 'Documents Verified') {
      onNotify('Verify documents before converting a lead to an enrolled student.', 'error');
      return;
    }
    const newStudent: StudentRecord = {
      id: `stu-crm-${Date.now()}`,
      rollNo: `GV-27-${Math.floor(500 + Math.random() * 400)}`,
      name: lead.fullName,
      email: lead.email,
      phone: lead.mobile,
      campusId: (lead.campusId === 'north' || lead.campusId === 'science' ? lead.campusId : 'main'),
      program: lead.program,
      department: lead.program.includes('Data') || lead.program.includes('CS') ? 'Computer Science' : lead.program.includes('Bio') ? 'Sciences' : 'Business',
      semester: 'Sem 1',
      section: 'A',
      status: 'Active',
      attendanceRate: 100,
      gpa: 3.6,
      feeTotal: 6400,
      feePaid: 0,
      feeStatus: 'Pending',
      enrolledDate: TODAY_ISO,
      guardianName: 'On file',
      guardianPhone: lead.alternateMobile || lead.mobile,
      guardianRelation: 'Parent',
      address: `${lead.city}, ${lead.state}`,
      dob: lead.dob,
      gender: lead.gender,
      activities: [],
      documents: [],
      notes: [],
      courses: [],
    };
    onLeadsChange(
      leads.map((l) =>
        l.id === lead.id ? {...l, stage: 'Admission Confirmed', convertedStudentId: newStudent.id} : l,
      ),
    );
    onConvertLeadToStudent(lead, newStudent);
    onNotify(`Converted ${lead.fullName} to student (${newStudent.rollNo}).`);
  };

  const exportLeadsCsv = () => {
    const csv = buildCsvContent(
      ['Name', 'Mobile', 'Email', 'Campus', 'Program', 'Source', 'Counsellor', 'Stage', 'Next Follow-up', 'Lost Reason'],
      scopedLeads.map((l) => [
        l.fullName,
        l.mobile,
        l.email,
        campusLabel(l.campusId),
        l.program,
        l.source,
        counsellorLabel(l.counsellorId),
        l.stage,
        l.nextFollowUpDate,
        l.lostReason ?? '',
      ]),
    );
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'admission-leads.csv';
    link.click();
    URL.revokeObjectURL(url);
    onNotify('Exported admission-leads.csv.');
  };

  const renderLeadDetailBody = (lead: AdmissionLead, isFullPage: boolean) => {
    const overdue = isFollowUpOverdue(lead.nextFollowUpDate, TODAY_ISO) && !['Admission Confirmed', 'Lost', 'Disqualified'].includes(lead.stage);
    return (
      <div className="space-y-6 text-[13px]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-default)]">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-[20px] font-semibold text-[var(--text-primary)]">{lead.fullName}</h2>
              <StatusText label={lead.stage} tone={STAGE_TONE[lead.stage]} />
              {overdue && <StatusText label="Follow-up overdue" tone="danger" />}
            </div>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
              {lead.program} · {campusLabel(lead.campusId)} · {lead.source} · {lead.session}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {!isFullPage && (
              <Button size="sm" variant="ghost" onClick={() => {setDrawerLeadId(null); onNavigate(`/admissions/leads/${lead.id}`);}}>
                Full page
              </Button>
            )}
            <Button size="sm" variant="secondary" icon={<Edit3 className="w-3.5 h-3.5" />} onClick={() => openEditLead(lead)}>Edit</Button>
            <Button size="sm" variant="secondary" icon={<PhoneCall className="w-3.5 h-3.5" />} onClick={() => {setCallSummary(''); setCallModalLead(lead);}}>Log call</Button>
            <Button size="sm" variant="secondary" icon={<MessageCircle className="w-3.5 h-3.5" />} onClick={() => setWaModalLead(lead)}>WhatsApp</Button>
          </div>
        </div>

        {/* Status & Counsellor Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Pipeline Stage">
            <select
              value={lead.stage}
              onChange={(e) => applyStageChange(lead, e.target.value as AdmissionStage)}
              className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]"
            >
              {ADMISSION_STAGES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Assigned Counsellor">
            <select
              value={lead.counsellorId}
              onChange={(e) => {
                const nextId = e.target.value;
                onLeadsChange(
                  leads.map((l) =>
                    l.id === lead.id
                      ? {
                          ...l,
                          counsellorId: nextId,
                          timeline: [{id: `tl-${Date.now()}`, type: 'system', title: 'Counsellor reassigned', detail: `Assigned to ${counsellorLabel(nextId)}.`, author: 'Admissions Desk', timestamp: nowStamp()}, ...l.timeline],
                        }
                      : l,
                  ),
                );
                onNotify(`Reassigned ${lead.fullName} to ${counsellorLabel(nextId)}.`);
              }}
              className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]"
            >
              {counsellors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </FormField>
        </div>

        {lead.lostReason && (
          <div className="p-3 rounded-md bg-[var(--bg-elevated)] border border-[var(--danger)]/35 text-[12px]">
            <strong>Closed reason:</strong> {lead.lostReason}
          </div>
        )}

        {/* Quick conversion actions */}
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          <Button size="sm" variant="secondary" icon={<FilePlus2 className="w-3.5 h-3.5" />} onClick={() => handleCreateApplication(lead)}>
            {lead.applicationNo ? `App ${lead.applicationNo}` : 'Create application'}
          </Button>
          <Button size="sm" variant="primary" icon={<UserCheck className="w-3.5 h-3.5" />} onClick={() => handleConvert(lead)}>
            {lead.convertedStudentId ? 'Converted to Student' : 'Convert to Applicant / Student'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Archive className="w-3.5 h-3.5" />}
            onClick={() => {
              onLeadsChange(leads.map((l) => (l.id === lead.id ? {...l, archived: true} : l)));
              setDrawerLeadId(null);
              onNotify(`Archived lead ${lead.fullName}.`, 'info');
              if (isFullPage) onNavigate('/admissions/leads');
            }}
          >
            Archive
          </Button>
        </div>

        {/* Contact Information */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)]">
          <div><p className="text-[11px] text-[var(--text-muted)]">Mobile</p><p className="font-mono text-[12px]">{lead.mobile}</p></div>
          <div><p className="text-[11px] text-[var(--text-muted)]">Email</p><p className="truncate">{lead.email}</p></div>
          <div><p className="text-[11px] text-[var(--text-muted)]">Location</p><p>{lead.city}, {lead.state}</p></div>
          <div><p className="text-[11px] text-[var(--text-muted)]">Qualification</p><p>{lead.previousQualification}</p></div>
          <div><p className="text-[11px] text-[var(--text-muted)]">Percentage</p><p className="font-mono">{lead.percentage}%</p></div>
          <div><p className="text-[11px] text-[var(--text-muted)]">Consent</p><p>{lead.communicationConsent ? 'Opted in' : 'No consent'}</p></div>
        </div>

        {/* Notes */}
        <div className="space-y-2.5">
          <h3 className="text-[14px] font-semibold">Notes</h3>
          {lead.notes && <p className="p-3 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] whitespace-pre-wrap text-[13px]">{lead.notes}</p>}
          <div className="flex gap-2">
            <TextInput value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal note..." />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (!noteText.trim()) return;
                onLeadsChange(
                  leads.map((l) =>
                    l.id === lead.id
                      ? {
                          ...l,
                          notes: [l.notes, `${nowStamp()}: ${noteText.trim()}`].filter(Boolean).join('\n'),
                          timeline: [{id: `tl-${Date.now()}`, type: 'note', title: 'Note added', detail: noteText.trim(), author: 'Admissions Desk', timestamp: nowStamp()}, ...l.timeline],
                        }
                      : l,
                  ),
                );
                setNoteText('');
                onNotify('Added note.');
              }}
            >
              Add note
            </Button>
          </div>
        </div>

        {/* Follow-ups */}
        <div className="space-y-2.5">
          <h3 className="text-[14px] font-semibold">Follow-ups</h3>
          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] rounded-md">
            {lead.followUps.length === 0 ? (
              <p className="p-3 text-[12px] text-[var(--text-muted)]">No follow-ups scheduled.</p>
            ) : (
              lead.followUps.map((fu) => (
                <div key={fu.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className={`text-[13px] font-medium ${fu.completed ? 'line-through text-[var(--text-muted)]' : ''}`}>{fu.channel} · {fu.note}</p>
                    <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                      {fu.date} {fu.time}
                      {!fu.completed && isFollowUpOverdue(fu.date, TODAY_ISO) && <span className="text-[var(--danger)] ml-2 font-sans font-medium">Overdue</span>}
                    </p>
                  </div>
                  {!fu.completed && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />}
                      onClick={() => {
                        onLeadsChange(
                          leads.map((l) =>
                            l.id === lead.id
                              ? {...l, followUps: l.followUps.map((f) => (f.id === fu.id ? {...f, completed: true, completedAt: TODAY_ISO} : f))}
                              : l,
                          ),
                        );
                        onNotify('Marked follow-up complete.');
                      }}
                    >
                      Done
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <DateInput value={fuDate} onChange={(e) => setFuDate(e.target.value)} />
            <TextInput type="time" value={fuTime} onChange={(e) => setFuTime(e.target.value)} />
            <select value={fuChannel} onChange={(e) => setFuChannel(e.target.value as LeadFollowUp['channel'])} className="h-9 px-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px]">
              <option>Call</option><option>WhatsApp</option><option>Campus Visit</option><option>Email</option>
            </select>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const nextFu: LeadFollowUp = {id: `fu-${Date.now()}`, date: fuDate, time: fuTime, channel: fuChannel, note: fuNote.trim() || 'Scheduled follow-up', completed: false};
                onLeadsChange(
                  leads.map((l) =>
                    l.id === lead.id
                      ? {
                          ...l,
                          nextFollowUpDate: fuDate,
                          followUps: [nextFu, ...l.followUps],
                          timeline: [{id: `tl-${Date.now()}`, type: 'followup', title: 'Follow-up scheduled', detail: `${fuChannel} on ${fuDate} ${fuTime}`, author: 'Admissions Desk', timestamp: nowStamp()}, ...l.timeline],
                        }
                      : l,
                  ),
                );
                setFuNote('');
                onNotify(`Scheduled ${fuChannel} follow-up for ${fuDate}.`);
              }}
            >
              Schedule
            </Button>
          </div>
        </div>

        {/* Tasks & Documents */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h3 className="text-[14px] font-semibold">Tasks</h3>
            <div className="space-y-1">
              {lead.tasks.map((t) => (
                <label key={t.id} className="flex items-center gap-2 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={() =>
                      onLeadsChange(
                        leads.map((l) =>
                          l.id === lead.id ? {...l, tasks: l.tasks.map((x) => (x.id === t.id ? {...x, done: !x.done} : x))} : l,
                        ),
                      )
                    }
                    className="accent-[var(--primary)]"
                  />
                  <span className={t.done ? 'line-through text-[var(--text-muted)]' : ''}>{t.title}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <TextInput value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Add checklist task..." />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (!taskTitle.trim()) return;
                  onLeadsChange(
                    leads.map((l) =>
                      l.id === lead.id ? {...l, tasks: [...l.tasks, {id: `tk-${Date.now()}`, title: taskTitle.trim(), dueDate: TODAY_ISO, done: false}]} : l,
                    ),
                  );
                  setTaskTitle('');
                }}
              >
                Add
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-[14px] font-semibold">Uploaded Documents</h3>
            {lead.documents.length === 0 ? (
              <p className="text-[12px] text-[var(--text-muted)]">No documents uploaded yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-md">
                {lead.documents.map((d) => (
                  <li key={d.id} className="px-3 py-2 flex items-center justify-between text-[12px]">
                    <span className="truncate font-mono">{d.name}</span>
                    <StatusText label={d.status} tone={d.status === 'Verified' ? 'success' : 'warning'} showIcon={false} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Communication & Activity Timeline */}
        <div className="space-y-2.5">
          <h3 className="text-[14px] font-semibold">Communication & Activity History</h3>
          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] rounded-md">
            {lead.timeline.length === 0 ? (
              <p className="p-3 text-[12px] text-[var(--text-muted)]">No activity logged yet.</p>
            ) : (
              lead.timeline.map((tl) => (
                <div key={tl.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[13px]">{tl.title}</span>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">{tl.timestamp}</span>
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{tl.detail} · {tl.author}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  };

  // ==================== SHARED MODALS ====================
  const sharedOverlays = (
    <>
      {/* Lead Detail Drawer */}
      <Drawer
        open={!!drawerLeadId}
        onClose={() => setDrawerLeadId(null)}
        title="Lead details"
        widthClass="sm:max-w-[640px]"
      >
        {drawerLeadId && (() => {
          const lead = leads.find((l) => l.id === drawerLeadId);
          return lead ? renderLeadDetailBody(lead, false) : null;
        })()}
      </Drawer>

      {/* Add / Edit Lead Drawer (all 21 fields) */}
      <Drawer
        open={leadFormOpen}
        onClose={() => setLeadFormOpen(false)}
        title={editingLeadId ? 'Edit admission lead' : 'Add admission lead'}
        widthClass="sm:max-w-[680px]"
        footer={
          <>
            <Button variant="secondary" onClick={() => setLeadFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={saveLead}>{editingLeadId ? 'Save changes' : 'Create lead'}</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Full Name" required error={formErr.fullName}><TextInput value={form.fullName} onChange={(e) => setForm((f) => ({...f, fullName: e.target.value}))} error={!!formErr.fullName} /></FormField>
          <FormField label="Mobile Number" required error={formErr.mobile}><TextInput value={form.mobile} onChange={(e) => setForm((f) => ({...f, mobile: e.target.value}))} placeholder="+91 98450 00000" error={!!formErr.mobile} /></FormField>
          <FormField label="Alternate Mobile"><TextInput value={form.alternateMobile} onChange={(e) => setForm((f) => ({...f, alternateMobile: e.target.value}))} /></FormField>
          <FormField label="Email" required error={formErr.email}><TextInput type="email" value={form.email} onChange={(e) => setForm((f) => ({...f, email: e.target.value}))} error={!!formErr.email} /></FormField>
          <FormField label="Date of Birth"><DateInput value={form.dob} onChange={(e) => setForm((f) => ({...f, dob: e.target.value}))} /></FormField>
          <FormField label="Gender">
            <select value={form.gender} onChange={(e) => setForm((f) => ({...f, gender: e.target.value as AdmissionLead['gender']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              <option>Female</option><option>Male</option><option>Other</option><option>Prefer not to say</option>
            </select>
          </FormField>
          <FormField label="State"><TextInput value={form.state} onChange={(e) => setForm((f) => ({...f, state: e.target.value}))} /></FormField>
          <FormField label="District"><TextInput value={form.district} onChange={(e) => setForm((f) => ({...f, district: e.target.value}))} /></FormField>
          <FormField label="City"><TextInput value={form.city} onChange={(e) => setForm((f) => ({...f, city: e.target.value}))} /></FormField>
          <FormField label="Interested Campus">
            <select value={form.campusId} onChange={(e) => setForm((f) => ({...f, campusId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </FormField>
          <FormField label="Interested Program">
            <select value={form.program} onChange={(e) => setForm((f) => ({...f, program: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {programs.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
          </FormField>
          <FormField label="Academic Session"><TextInput value={form.session} onChange={(e) => setForm((f) => ({...f, session: e.target.value}))} /></FormField>
          <FormField label="Previous Qualification"><TextInput value={form.previousQualification} onChange={(e) => setForm((f) => ({...f, previousQualification: e.target.value}))} /></FormField>
          <FormField label="Percentage (%)"><TextInput type="number" step="0.1" value={form.percentage} onChange={(e) => setForm((f) => ({...f, percentage: e.target.value}))} /></FormField>
          <FormField label="Lead Source">
            <select value={form.source} onChange={(e) => setForm((f) => ({...f, source: e.target.value as AdmissionSource}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {ADMISSION_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </FormField>
          <FormField label="Assigned Counsellor">
            <select value={form.counsellorId} onChange={(e) => setForm((f) => ({...f, counsellorId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {counsellors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </FormField>
          <FormField label="Priority">
            <select value={form.priority} onChange={(e) => setForm((f) => ({...f, priority: e.target.value as AdmissionPriority}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              <option>High</option><option>Normal</option><option>Low</option>
            </select>
          </FormField>
          <FormField label="Next Follow-up Date"><DateInput value={form.nextFollowUpDate} onChange={(e) => setForm((f) => ({...f, nextFollowUpDate: e.target.value}))} /></FormField>
          <div className="sm:col-span-2">
            <FormField label="Notes"><TextArea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({...f, notes: e.target.value}))} /></FormField>
          </div>
          <label className="sm:col-span-2 flex items-center gap-2 text-[13px] cursor-pointer">
            <input type="checkbox" checked={form.communicationConsent} onChange={(e) => setForm((f) => ({...f, communicationConsent: e.target.checked}))} className="accent-[var(--primary)]" />
            <span>Communication consent granted (Call, Email, WhatsApp)</span>
          </label>
        </div>
      </Drawer>

      {/* Required Reason Dialog for Lost / Disqualified */}
      <Dialog
        open={!!reasonModal}
        onClose={() => setReasonModal(null)}
        title={`Reason for marking ${reasonModal?.toStage ?? ''}`}
        description="A reason is mandatory to close an admission enquiry for reporting accuracy."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReasonModal(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (reasonModal) applyStageChange(reasonModal.lead, reasonModal.toStage, selectedReason);
                setReasonModal(null);
              }}
            >
              Confirm {reasonModal?.toStage}
            </Button>
          </>
        }
      >
        <FormField label="Select reason">
          <select value={selectedReason} onChange={(e) => setSelectedReason(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
            {LOST_DISQUALIFIED_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </FormField>
      </Dialog>

      {/* Log Call Dialog */}
      <Dialog
        open={!!callModalLead}
        onClose={() => setCallModalLead(null)}
        title={`Log call — ${callModalLead?.fullName ?? ''}`}
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCallModalLead(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!callModalLead || !callSummary.trim()) return;
                onLeadsChange(
                  leads.map((l) =>
                    l.id === callModalLead.id
                      ? {
                          ...l,
                          timeline: [{id: `tl-${Date.now()}`, type: 'call', title: 'Outbound call logged', detail: callSummary.trim(), author: 'Admissions Desk', timestamp: nowStamp()}, ...l.timeline],
                        }
                      : l,
                  ),
                );
                onNotify(`Logged call with ${callModalLead.fullName}.`);
                setCallModalLead(null);
              }}
            >
              Save call log
            </Button>
          </>
        }
      >
        <FormField label="Call outcome / summary" required>
          <TextArea rows={3} value={callSummary} onChange={(e) => setCallSummary(e.target.value)} placeholder="Discussed tuition fee schedule and scheduled tour..." />
        </FormField>
      </Dialog>

      {/* WhatsApp Composer Dialog */}
      <Dialog
        open={!!waModalLead}
        onClose={() => setWaModalLead(null)}
        title={`WhatsApp — ${waModalLead?.fullName ?? ''}`}
        description={waModalLead ? `Recipient: ${waModalLead.mobile}` : undefined}
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setWaModalLead(null)}>Cancel</Button>
            <Button
              variant="primary"
              icon={<Send className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!waModalLead || !waText.trim()) return;
                onSendWhatsApp(waModalLead, waText.trim());
                onLeadsChange(
                  leads.map((l) =>
                    l.id === waModalLead.id
                      ? {
                          ...l,
                          timeline: [{id: `tl-${Date.now()}`, type: 'whatsapp', title: 'WhatsApp sent', detail: waText.trim(), author: 'Admissions Desk', timestamp: nowStamp()}, ...l.timeline],
                        }
                      : l,
                  ),
                );
                onNotify(`Sent WhatsApp message to ${waModalLead.fullName}.`);
                setWaModalLead(null);
              }}
            >
              Send & log
            </Button>
          </>
        }
      >
        <FormField label="Message">
          <TextArea rows={4} value={waText} onChange={(e) => setWaText(e.target.value)} />
        </FormField>
      </Dialog>

      {/* Merge Duplicates Dialog */}
      <Dialog
        open={mergeOpen}
        onClose={() => setMergeOpen(false)}
        title="Merge Duplicate Leads"
        description="Normalized phone and email matches detected across active enquiries."
        maxWidthClass="max-w-lg"
        footer={<Button variant="secondary" onClick={() => setMergeOpen(false)}>Close</Button>}
      >
        {duplicates.length === 0 ? (
          <p className="text-[13px] text-[var(--text-secondary)]">No duplicate leads detected.</p>
        ) : (
          <div className="space-y-3">
            {duplicates.map((grp) => (
              <div key={grp.key} className="p-4 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-2">
                <p className="text-[12px] font-medium text-[var(--warning)]">Match on {grp.reason}: <span className="font-mono">{grp.key.split(':')[1]}</span></p>
                <div className="space-y-1 text-[13px]">
                  {grp.leads.map((l) => (
                    <p key={l.id}>{l.fullName} — {l.stage} ({l.source})</p>
                  ))}
                </div>
                {grp.leads.length >= 2 && (
                  <Button size="sm" variant="primary" icon={<GitMerge className="w-3.5 h-3.5" />} onClick={() => handleMergeGroup(grp.leads[0], grp.leads[1])}>
                    Merge into {grp.leads[0].fullName}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Dialog>

      {/* Import Leads Dialog */}
      <Dialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Admission Leads"
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                const imported: AdmissionLead = {
                  id: `adm-imp-${Date.now()}`,
                  fullName: 'Vikramaditya Sen',
                  mobile: '+91 98301 77420',
                  alternateMobile: '',
                  email: `vikram.${Date.now().toString().slice(-4)}@example.com`,
                  dob: '2006-04-19',
                  gender: 'Male',
                  state: 'West Bengal',
                  district: 'Kolkata',
                  city: 'Kolkata',
                  campusId: 'main',
                  program: 'B.Tech Computer Science',
                  previousQualification: 'Grade 12 ISC',
                  percentage: 89.2,
                  session: '2026–27',
                  source: 'Education Fair',
                  counsellorId: counsellors[0]?.id ?? 'cns-1',
                  priority: 'High',
                  stage: 'New Enquiry',
                  nextFollowUpDate: '2027-01-03',
                  notes: 'Imported from CSV batch upload.',
                  communicationConsent: true,
                  archived: false,
                  createdAt: TODAY_ISO,
                  timeline: [],
                  followUps: [],
                  tasks: [],
                  documents: [],
                };
                onLeadsChange([imported, ...leads]);
                onNotify('Imported lead batch into Admission CRM.');
                setImportOpen(false);
              }}
            >
              Import sample batch
            </Button>
          </>
        }
      >
        <FileUploadDropzone
          label="Drop CSV file of enquiries"
          accept=".csv,text/csv"
          previewName={importFile}
          onClear={() => setImportFile(undefined)}
          onFilesSelected={(f) => setImportFile(f[0]?.name)}
        />
      </Dialog>
    </>
  );

  // ==================== 1. DEDICATED LEAD DETAILS (/admissions/leads/:id) ====================
  if (leadId) {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) {
      return (
        <div className="py-16 max-w-lg mx-auto text-center space-y-4">
          <p className="text-[12px] font-mono font-semibold text-[var(--danger)]">Record Not Found</p>
          <h1 className="text-[22px] font-semibold">Lead Not Found</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            No admission lead matches ID <span className="font-mono text-[var(--text-primary)]">{leadId}</span>.
          </p>
          <Button variant="primary" onClick={() => onNavigate('/admissions/leads')}>Back to all leads</Button>
        </div>
      );
    }
    return (
      <div className="space-y-5 max-w-4xl">
        <Button variant="ghost" size="sm" icon={<ArrowLeft className="w-4 h-4" />} onClick={() => onNavigate('/admissions/leads')}>
          Back to all leads
        </Button>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6">{renderLeadDetailBody(lead, true)}</div>
        {sharedOverlays}
      </div>
    );
  }

  // ==================== 2. ADMISSION DASHBOARD ====================
  if (path === '/admissions/dashboard') {
    const sourcePerf = computeSourcePerformance(scopedLeads);
    const stageCounts = ADMISSION_STAGES.slice(0, 8).map((stage) => ({
      stage: stage.replace('Application ', 'App ').replace('Admission ', 'Adm ').replace('Documents ', 'Docs '),
      count: scopedLeads.filter((l) => l.stage === stage).length,
    }));
    const overdueLeads = scopedLeads.filter(
      (l) => !['Admission Confirmed', 'Lost', 'Disqualified'].includes(l.stage) && isFollowUpOverdue(l.nextFollowUpDate, TODAY_ISO),
    );
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Admissions'}, {label: 'Admission Dashboard'}]}
          title="Admission Dashboard"
          description="Live enquiries, funnel progression, pending follow-ups, and conversion KPIs computed from stored records."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/admissions/pipeline')}>Kanban pipeline</Button>}
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openAddLead}>Add lead</Button>}
        />
        <StatStrip
          items={[
            {label: 'Total Enquiries', value: String(kpis.totalEnquiries)},
            {label: 'New Leads', value: String(kpis.newLeads)},
            {label: 'Qualified Leads', value: String(kpis.qualifiedLeads)},
            {label: 'Applications Started', value: String(kpis.applicationsStarted)},
          ]}
        />
        <StatStrip
          items={[
            {label: 'Applications Submitted', value: String(kpis.applicationsSubmitted)},
            {label: 'Admissions Confirmed', value: String(kpis.admissionsConfirmed), deltaTone: 'positive'},
            {label: 'Pending Follow-ups', value: String(kpis.pendingFollowUps), delta: kpis.overdueCount ? `${kpis.overdueCount} overdue` : undefined, deltaTone: kpis.overdueCount ? 'negative' : 'neutral'},
            {label: 'Conversion Rate', value: `${kpis.conversionRate}%`, deltaTone: 'positive'},
          ]}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[16px] font-semibold mb-4">Active Funnel Progression</h2>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageCounts} margin={{top: 8, right: 8, left: -16, bottom: 0}}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="stage" tick={{fill: tickColor, fontSize: 10}} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                  <Bar dataKey="count" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">Overdue Follow-ups</h2>
              <span className="text-[12px] font-mono text-[var(--danger)]">{overdueLeads.length}</span>
            </div>
            {overdueLeads.length === 0 ? (
              <p className="text-[13px] text-[var(--text-secondary)]">All follow-ups are on track.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {overdueLeads.map((l) => (
                  <button key={l.id} type="button" onClick={() => setDrawerLeadId(l.id)} className="w-full py-2.5 text-left hover:text-[var(--primary)]">
                    <p className="text-[13px] font-medium">{l.fullName}</p>
                    <p className="text-[12px] text-[var(--danger)] font-mono">Due {l.nextFollowUpDate} · {counsellorLabel(l.counsellorId)}</p>
                  </button>
                ))}
              </div>
            )}
            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <p className="text-[12px] font-medium text-[var(--text-secondary)] mb-2">Top Sources</p>
              {sourcePerf.slice(0, 4).map((sp) => (
                <div key={sp.source} className="flex items-center justify-between text-[12px] py-1">
                  <span>{sp.source}</span>
                  <span className="font-mono text-[var(--text-secondary)]">{sp.enquiries} ({sp.conversion}%)</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        {sharedOverlays}
      </div>
    );
  }

  // ==================== 3. ADMISSION PIPELINE (10-stage DnD Kanban) ====================
  if (path === '/admissions/pipeline') {
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Admission Pipeline'}]}
          title="Admission Pipeline"
          description="Drag leads across stages. Approval steps are enforced before Admission Confirmed; Lost/Disqualified requires a reason."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/admissions/leads')}>Table view</Button>}
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openAddLead}>Add lead</Button>}
        />
        <div className="flex gap-3 overflow-x-auto gv-scroll pb-3">
          {ADMISSION_STAGES.map((stage) => {
            const colLeads = scopedLeads.filter((l) => l.stage === stage);
            const isOver = dragOverStage === stage;
            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStage(stage);
                }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStage(null);
                  const id = e.dataTransfer.getData('text/plain') || draggingId;
                  const found = leads.find((l) => l.id === id);
                  if (found) applyStageChange(found, stage);
                  setDraggingId(null);
                }}
                className={`w-[250px] shrink-0 rounded-lg border p-3 space-y-2.5 transition-colors ${
                  isOver ? 'border-[var(--primary)] bg-[var(--primary-light)]/50' : 'border-[var(--border-default)] bg-[var(--bg-elevated)]/60'
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">{stage}</span>
                  <span className="text-[11px] font-mono text-[var(--text-secondary)]">{colLeads.length}</span>
                </div>
                <div className="space-y-2 min-h-[120px]">
                  {colLeads.map((l) => {
                    const overdue = isFollowUpOverdue(l.nextFollowUpDate, TODAY_ISO) && !['Admission Confirmed', 'Lost', 'Disqualified'].includes(l.stage);
                    return (
                      <div
                        key={l.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingId(l.id);
                          e.dataTransfer.setData('text/plain', l.id);
                        }}
                        onClick={() => setDrawerLeadId(l.id)}
                        className="p-3 rounded-md bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--primary)]/50 cursor-grab active:cursor-grabbing space-y-1.5"
                      >
                        <p className="text-[13px] font-semibold text-[var(--text-primary)] truncate">{l.fullName}</p>
                        <p className="text-[11px] text-[var(--text-secondary)] truncate">{l.program}</p>
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                          <span>{l.source}</span>
                          {overdue ? (
                            <span className="text-[var(--danger)] font-medium">Overdue</span>
                          ) : (
                            <span className="font-mono">{l.nextFollowUpDate || '—'}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {sharedOverlays}
      </div>
    );
  }

  // ==================== 4. COUNSELLOR MANAGEMENT ====================
  if (path === '/admissions/counsellors') {
    const perf = computeCounsellorPerformance(scopedLeads, counsellors);
    const columns: DataTableColumn<(typeof perf)[number]>[] = [
      {key: 'name', label: 'Counsellor', minWidth: 180, render: (r) => <span className="font-medium">{r.name}</span>},
      {key: 'assigned', label: 'Assigned', align: 'right', minWidth: 90, sortable: true, sortAccessor: (r) => r.assigned, render: (r) => r.assigned},
      {key: 'qualified', label: 'Qualified', align: 'right', minWidth: 90, render: (r) => r.qualified},
      {key: 'confirmed', label: 'Confirmed', align: 'right', minWidth: 95, render: (r) => r.confirmed},
      {key: 'pendingFollowUps', label: 'Pending Follow-ups', align: 'right', minWidth: 140, render: (r) => r.pendingFollowUps},
      {key: 'conversion', label: 'Conversion', align: 'right', minWidth: 100, render: (r) => `${r.conversion}%`},
      {
        key: 'goal',
        label: 'Monthly Target',
        minWidth: 160,
        render: (r) => {
          const pct = Math.min(100, Math.round((r.confirmed / Math.max(1, r.target)) * 100));
          return (
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-hover)] overflow-hidden">
                <div className="h-full bg-[var(--primary)]" style={{width: `${pct}%`}} />
              </div>
              <span className="font-mono text-[11px]">{r.confirmed}/{r.target}</span>
            </div>
          );
        },
      },
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Counsellor Management'}]}
          title="Counsellor Management"
          description="Monitor lead allocations, pending follow-up queues, and monthly enrollment targets."
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setCnsDrawer(true)}>Add counsellor</Button>}
        />
        <DataTable tableId="crm-counsellors" data={perf} columns={columns} searchPlaceholder="Search counsellors..." searchAccessor={(r) => r.name} exportFileName="counsellors.csv" />
        <Drawer
          open={cnsDrawer}
          onClose={() => setCnsDrawer(false)}
          title="Add counsellor"
          footer={
            <>
              <Button variant="secondary" onClick={() => setCnsDrawer(false)}>Cancel</Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!cnsName.trim() || !cnsEmail.includes('@')) return;
                  onCounsellorsChange([
                    ...counsellors,
                    {id: `cns-${Date.now()}`, name: cnsName.trim(), email: cnsEmail.trim(), phone: '+91 98450 21199', campusId: campuses[0]?.id ?? 'main', specialty: cnsSpecialty, monthlyTarget: Number(cnsTarget) || 10, status: 'Active'},
                  ]);
                  onNotify(`Added counsellor ${cnsName.trim()}.`);
                  setCnsName('');
                  setCnsEmail('');
                  setCnsDrawer(false);
                }}
              >
                Save counsellor
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <FormField label="Full name" required><TextInput value={cnsName} onChange={(e) => setCnsName(e.target.value)} /></FormField>
            <FormField label="Email" required><TextInput type="email" value={cnsEmail} onChange={(e) => setCnsEmail(e.target.value)} /></FormField>
            <FormField label="Specialty"><TextInput value={cnsSpecialty} onChange={(e) => setCnsSpecialty(e.target.value)} /></FormField>
            <FormField label="Monthly enrollment target"><TextInput type="number" value={cnsTarget} onChange={(e) => setCnsTarget(e.target.value)} /></FormField>
          </div>
        </Drawer>
        {sharedOverlays}
      </div>
    );
  }

  // ==================== 5. FOLLOW-UP CALENDAR ====================
  if (path === '/admissions/follow-ups') {
    const allFollowUps = scopedLeads.flatMap((l) =>
      l.followUps.map((f) => ({...f, leadId: l.id, leadName: l.fullName, counsellor: counsellorLabel(l.counsellorId), program: l.program})),
    ).sort((a, b) => a.date.localeCompare(b.date));

    const completeFollowUp = (targetLeadId: string, followUpId: string) => {
      onLeadsChange(
        leads.map((l) =>
          l.id === targetLeadId ? {...l, followUps: l.followUps.map((f) => (f.id === followUpId ? {...f, completed: true, completedAt: TODAY_ISO} : f))} : l,
        ),
      );
      onNotify('Completed follow-up.');
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Follow-up Calendar'}]}
          title="Follow-up Calendar"
          description="Track scheduled calls, WhatsApp touches, and campus visits with overdue indicators."
          primaryAction={
            <div className="inline-flex rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5">
              {(['month', 'week', 'agenda'] as const).map((v) => (
                <button key={v} type="button" onClick={() => setCalMode(v)} className={`px-3 h-7 rounded text-[12px] font-medium capitalize ${calMode === v ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'}`}>
                  {v}
                </button>
              ))}
            </div>
          }
        />
        {calMode === 'agenda' ? (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
            {allFollowUps.map((fu) => {
              const overdue = !fu.completed && isFollowUpOverdue(fu.date, TODAY_ISO);
              return (
                <div key={fu.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CalendarDays className="w-4 h-4 mt-0.5 text-[var(--primary)] shrink-0" />
                    <div>
                      <button type="button" onClick={() => setDrawerLeadId(fu.leadId)} className="text-[14px] font-medium text-[var(--text-primary)] hover:text-[var(--primary)] text-left">
                        {fu.leadName} — {fu.channel}
                      </button>
                      <p className="text-[12px] text-[var(--text-secondary)]">{fu.note} · {fu.counsellor}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`font-mono text-[12px] ${overdue ? 'text-[var(--danger)] font-semibold' : ''}`}>{fu.date} {fu.time}</span>
                    {overdue && <StatusText label="Overdue" tone="danger" showIcon={false} />}
                    {fu.completed ? (
                      <StatusText label="Completed" tone="success" showIcon={false} />
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => completeFollowUp(fu.leadId, fu.id)}>Complete</Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
            {(calMode === 'week'
              ? ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']
              : Array.from({length: 14}, (_, i) => `2026-12-${String(18 + i).padStart(2, '0')}`)
            ).map((iso) => {
              const items = allFollowUps.filter((f) => f.date === iso);
              return (
                <div key={iso} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-2.5 min-h-[110px] space-y-1.5">
                  <p className="text-[11px] font-mono font-semibold border-b border-[var(--border-subtle)] pb-1">{iso}</p>
                  {items.map((it) => (
                    <button key={it.id} type="button" onClick={() => setDrawerLeadId(it.leadId)} className="w-full text-left p-1.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] hover:border-[var(--primary)]/50">
                      <p className="font-medium truncate">{it.leadName}</p>
                      <p className={isFollowUpOverdue(it.date, TODAY_ISO) && !it.completed ? 'text-[var(--danger)]' : 'text-[var(--text-secondary)]'}>{it.channel} · {it.time}</p>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        )}
        {sharedOverlays}
      </div>
    );
  }

  // ==================== 6. ADMISSION REPORTS (6 live calculated reports) ====================
  if (path === '/admissions/reports') {
    const sourceReport = computeSourcePerformance(scopedLeads);
    const counsellorReport = computeCounsellorPerformance(scopedLeads, counsellors);
    const programReport = computeProgramReport(scopedLeads);
    const campusReport = computeCampusConversionReport(scopedLeads, campusLabel);
    const monthlyTrends = computeMonthlyTrends(scopedLeads);
    const lostReasons = computeLostReasons(scopedLeads);

    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Admission Reports'}]}
          title="Admission Reports"
          description="Live source performance, counsellor conversion, program demand, campus conversion, monthly trends, and lost reasons."
          primaryAction={<Button variant="primary" icon={<Download className="w-4 h-4" />} onClick={exportLeadsCsv}>Export CSV</Button>}
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Lead Source Performance</h2>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sourceReport} margin={{top: 6, right: 8, left: -16, bottom: 0}}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="source" tick={{fill: tickColor, fontSize: 10}} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 11}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                  <Bar dataKey="enquiries" name="Enquiries" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="confirmed" name="Confirmed" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Monthly Conversion Trends</h2>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyTrends} margin={{top: 6, right: 12, left: -16, bottom: 0}}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={{fill: tickColor, fontSize: 11}} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 11}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                  <Line type="monotone" dataKey="enquiries" name="Enquiries" stroke={theme === 'dark' ? '#60A5FA' : '#2563EB'} strokeWidth={2} />
                  <Line type="monotone" dataKey="confirmed" name="Confirmed" stroke="#16A34A" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Program-wise Enquiries</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {programReport.map((r) => (
                <div key={r.program} className="py-2 flex items-center justify-between">
                  <span className="truncate pr-2">{r.program}</span>
                  <span className="font-mono text-[12px] shrink-0">{r.enquiries} enq · {r.submitted} sub · {r.confirmed} conf ({r.conversion}%)</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Campus-wise Conversion</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {campusReport.map((r) => (
                <div key={r.campus} className="py-2 flex items-center justify-between">
                  <span>{r.campus}</span>
                  <span className="font-mono text-[12px]">{r.confirmed}/{r.enquiries} ({r.rate}%)</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Counsellor Performance</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
              {counsellorReport.map((r) => (
                <div key={r.id} className="py-2 flex items-center justify-between">
                  <span>{r.name}</span>
                  <span className="font-mono text-[12px]">{r.assigned} assigned · {r.confirmed} conf ({r.conversion}%)</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-3">Lost & Disqualified Reasons</h2>
            {lostReasons.length === 0 ? (
              <p className="text-[13px] text-[var(--text-secondary)]">No lost or disqualified enquiries recorded.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
                {lostReasons.map((r) => (
                  <div key={r.reason} className="py-2 flex items-center justify-between">
                    <span>{r.reason}</span>
                    <span className="font-mono text-[12px] font-semibold">{r.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        {sharedOverlays}
      </div>
    );
  }

  // ==================== 7. ALL LEADS (/admissions/leads) ====================
  const leadColumns: DataTableColumn<AdmissionLead>[] = [
    {
      key: 'fullName',
      label: 'Lead',
      minWidth: 200,
      sortable: true,
      sortAccessor: (r) => r.fullName,
      render: (r) => (
        <div>
          <p className="font-medium text-[var(--text-primary)]">{r.fullName}</p>
          <p className="text-[11px] font-mono text-[var(--text-secondary)]">{r.mobile}</p>
        </div>
      ),
    },
    {key: 'program', label: 'Program', minWidth: 185, render: (r) => r.program},
    {key: 'campus', label: 'Campus', minWidth: 120, render: (r) => campusLabel(r.campusId)},
    {key: 'source', label: 'Source', minWidth: 110, render: (r) => r.source},
    {key: 'counsellor', label: 'Counsellor', minWidth: 130, render: (r) => counsellorLabel(r.counsellorId)},
    {
      key: 'followUp',
      label: 'Next Follow-up',
      minWidth: 125,
      render: (r) => {
        const overdue = !['Admission Confirmed', 'Lost', 'Disqualified'].includes(r.stage) && isFollowUpOverdue(r.nextFollowUpDate, TODAY_ISO);
        return (
          <span className={`font-mono text-[12px] ${overdue ? 'text-[var(--danger)] font-semibold' : ''}`}>
            {r.nextFollowUpDate || '—'}{overdue ? ' !' : ''}
          </span>
        );
      },
    },
    {key: 'stage', label: 'Stage', minWidth: 160, render: (r) => <StatusText label={r.stage} tone={STAGE_TONE[r.stage]} />},
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'All Leads'}]}
        title="All Admission Leads"
        description="Manage enquiries, detect normalized duplicates, assign counsellors, import/export CSV, and open full lead workspaces."
        secondaryActions={
          <>
            <Button variant="secondary" icon={<Upload className="w-4 h-4" />} onClick={() => setImportOpen(true)}>Import</Button>
            <Button variant="secondary" onClick={() => onNavigate('/admissions/pipeline')}>Kanban</Button>
          </>
        }
        primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openAddLead}>Add lead</Button>}
      />

      {duplicates.length > 0 && (
        <div className="px-4 py-3 rounded-lg border border-[var(--warning)]/40 bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[13px]">
            <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0" />
            <span>
              <strong>{duplicates.length} duplicate group(s)</strong> detected using normalized phone numbers and email addresses.
            </span>
          </div>
          <Button size="sm" variant="secondary" icon={<GitMerge className="w-3.5 h-3.5" />} onClick={() => setMergeOpen(true)}>
            Review & merge
          </Button>
        </div>
      )}

      <DataTable
        tableId="crm-all-leads"
        data={scopedLeads}
        columns={leadColumns}
        searchPlaceholder="Search leads, mobile, email, or program..."
        searchAccessor={(r) => `${r.fullName} ${r.mobile} ${r.email} ${r.program} ${r.source} ${r.stage}`}
        filters={[
          {
            key: 'stage',
            label: 'Stage',
            options: ADMISSION_STAGES.map((s) => ({value: s, label: s})),
            predicate: (r, v) => r.stage === v,
          },
          {
            key: 'source',
            label: 'Source',
            options: ADMISSION_SOURCES.map((s) => ({value: s, label: s})),
            predicate: (r, v) => r.source === v,
          },
        ]}
        bulkActions={[
          {
            label: `Assign ${counsellors[0]?.name ?? 'Counsellor'}`,
            onAction: (rows, clear) => {
              const ids = new Set(rows.map((r) => r.id));
              onLeadsChange(leads.map((l) => (ids.has(l.id) ? {...l, counsellorId: counsellors[0]?.id ?? l.counsellorId} : l)));
              clear();
              onNotify(`Assigned ${rows.length} lead(s) to ${counsellors[0]?.name}.`);
            },
          },
          {
            label: 'Archive',
            variant: 'danger',
            onAction: (rows, clear) => {
              const ids = new Set(rows.map((r) => r.id));
              onLeadsChange(leads.map((l) => (ids.has(l.id) ? {...l, archived: true} : l)));
              clear();
              onNotify(`Archived ${rows.length} lead(s).`, 'info');
            },
          },
        ]}
        onRowClick={(row) => setDrawerLeadId(row.id)}
        rowActions={[
          {label: 'Open drawer', onClick: (r) => setDrawerLeadId(r.id)},
          {label: 'Full detail page', onClick: (r) => onNavigate(`/admissions/leads/${r.id}`)},
          {label: 'Edit lead', onClick: (r) => openEditLead(r)},
          {label: 'WhatsApp', onClick: (r) => setWaModalLead(r)},
          {
            label: 'Archive',
            danger: true,
            onClick: (r) => {
              onLeadsChange(leads.map((l) => (l.id === r.id ? {...l, archived: true} : l)));
              onNotify(`Archived ${r.fullName}.`, 'info');
            },
          },
        ]}
        exportFileName="admission-leads.csv"
      />
      {sharedOverlays}
    </div>
  );
}
