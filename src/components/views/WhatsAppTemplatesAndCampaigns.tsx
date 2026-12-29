import {useMemo, useState} from 'react';
import {
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Megaphone,
  Phone,
  Plus,
  Reply,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId} from '../../types';
import type {
  WaCampaign,
  WaMessageLog,
  WaTemplate,
  WaTemplateApproval,
  WaTemplateCategory,
} from '../../types/whatsapp';
import {
  extractTemplateVariables,
  filterCampaignRecipients,
  resolveTemplateVariables,
  type WaRecipientCandidate,
} from '../../utils/whatsappLogic';
import {FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Drawer, PageHeader, StatusText} from '../ui/Primitives';

export function WhatsAppBubblePreview({
  header,
  body,
  footer,
  ctaButtons,
  variables,
  timestamp = '10:45 AM',
  statusLabel = 'Simulated Preview',
}: {
  header: string;
  body: string;
  footer: string;
  ctaButtons: WaTemplate['ctaButtons'];
  variables: Record<string, string>;
  timestamp?: string;
  statusLabel?: string;
}) {
  const resolvedHeader = resolveTemplateVariables(header, variables);
  const resolvedBody = resolveTemplateVariables(body, variables);
  const resolvedFooter = resolveTemplateVariables(footer, variables);

  return (
    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-4">
      <div className="flex items-center justify-between mb-3 text-[11px] text-[var(--text-secondary)]">
        <span className="font-semibold uppercase tracking-wide">Live WhatsApp Preview</span>
        <span className="font-mono">{statusLabel}</span>
      </div>
      <div className="rounded-lg bg-[#E7F5EE] dark:bg-[#132A22] border border-[#C6E6D4] dark:border-[#1E4738] p-3.5 max-w-sm mx-auto">
        <div className="bg-white dark:bg-[#1D2B26] rounded-lg border border-black/5 dark:border-white/10 overflow-hidden shadow-xs">
          <div className="p-3 space-y-1.5">
            {resolvedHeader && (
              <p className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                {resolvedHeader}
              </p>
            )}
            <p className="text-[13px] text-[#1E293B] dark:text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">
              {resolvedBody || 'Your message body preview appears here...'}
            </p>
            {resolvedFooter && (
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] pt-0.5">
                {resolvedFooter}
              </p>
            )}
            <div className="flex items-center justify-end gap-1 pt-0.5 text-[10px] text-[#64748B] dark:text-[#94A3B8]">
              <span>{timestamp}</span>
              <CheckCheck className="w-3.5 h-3.5 text-[#0EA5E9]" />
            </div>
          </div>
          {ctaButtons.length > 0 && (
            <div className="border-t border-black/5 dark:border-white/10 divide-y divide-black/5 dark:divide-white/10">
              {ctaButtons.map((btn, idx) => (
                <div
                  key={`${btn.text}-${idx}`}
                  className="px-3 py-2 text-center text-[12px] font-medium text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center gap-1.5"
                >
                  {btn.type === 'URL' && <ExternalLink className="w-3 h-3" />}
                  {btn.type === 'PHONE' && <Phone className="w-3 h-3" />}
                  {btn.type === 'QUICK_REPLY' && <Reply className="w-3 h-3" />}
                  <span>{btn.text || 'Button label'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function WhatsAppTemplatesView({
  templates,
  onTemplatesChange,
  onNotify,
}: {
  templates: WaTemplate[];
  onTemplatesChange: (next: WaTemplate[]) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | WaTemplateCategory>('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [draft, setDraft] = useState<{
    name: string;
    label: string;
    category: WaTemplateCategory;
    language: string;
    header: string;
    body: string;
    footer: string;
    approvalStatus: WaTemplateApproval;
    sampleValues: Record<string, string>;
    ctaButtons: WaTemplate['ctaButtons'];
  }>({
    name: '',
    label: '',
    category: 'UTILITY',
    language: 'en_IN',
    header: '',
    body: '',
    footer: 'GyanVaniAI Campus (Demo)',
    approvalStatus: 'Simulated Pending',
    sampleValues: {},
    ctaButtons: [],
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.label.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q)
      );
    });
  }, [templates, search, categoryFilter]);

  const activeTemplate = templates.find((t) => t.id === selectedId) ?? filtered[0] ?? templates[0];
  const draftVariables = useMemo(
    () => extractTemplateVariables(`${draft.header} ${draft.body} ${draft.footer}`),
    [draft.header, draft.body, draft.footer],
  );

  const openCreate = () => {
    setEditingId(null);
    setDraft({
      name: '',
      label: '',
      category: 'UTILITY',
      language: 'en_IN',
      header: 'Campus Notice',
      body: 'Dear {{name}}, reminder regarding {{topic}} on {{date}}.',
      footer: 'Simulated Template · Reply STOP to opt out',
      approvalStatus: 'Simulated Pending',
      sampleValues: {name: 'Aarav Kulkarni', topic: 'Lab Evaluation', date: '2027-01-20'},
      ctaButtons: [{type: 'QUICK_REPLY', text: 'Acknowledge', value: 'ACK'}],
    });
    setDrawerOpen(true);
  };

  const openEdit = (tpl: WaTemplate) => {
    setEditingId(tpl.id);
    setDraft({
      name: tpl.name,
      label: tpl.label,
      category: tpl.category,
      language: tpl.language,
      header: tpl.header,
      body: tpl.body,
      footer: tpl.footer,
      approvalStatus: tpl.approvalStatus,
      sampleValues: {...tpl.sampleValues},
      ctaButtons: tpl.ctaButtons.map((b) => ({...b})),
    });
    setDrawerOpen(true);
  };

  const saveTemplate = () => {
    const cleanKey = draft.name.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    if (!cleanKey || !draft.label.trim() || !draft.body.trim()) {
      onNotify('Please provide template key, display label, and message body.', 'error');
      return;
    }
    const saved: WaTemplate = {
      id: editingId ?? `wt-${Date.now()}`,
      name: cleanKey,
      label: draft.label.trim(),
      category: draft.category,
      language: draft.language,
      header: draft.header.trim(),
      body: draft.body.trim(),
      footer: draft.footer.trim(),
      variables: draftVariables,
      sampleValues: draft.sampleValues,
      ctaButtons: draft.ctaButtons.filter((b) => b.text.trim()),
      approvalStatus: draft.approvalStatus,
      isDemo: true,
    };
    if (editingId) {
      onTemplatesChange(templates.map((t) => (t.id === editingId ? saved : t)));
      onNotify(`Updated template "${saved.label}".`);
    } else {
      onTemplatesChange([saved, ...templates]);
      setSelectedId(saved.id);
      onNotify(`Created demo template "${saved.label}" (${saved.approvalStatus}).`);
    }
    setDrawerOpen(false);
  };

  const approvalTone = (status: WaTemplateApproval) =>
    status === 'Simulated Approved'
      ? 'success'
      : status === 'Simulated Rejected'
        ? 'danger'
        : 'warning';

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'WhatsApp'}, {label: 'Message Templates'}]}
        title="Message Template Management"
        description="Manage utility, marketing, and authentication templates with live WhatsApp preview. All approval statuses are simulated for demo mode."
        primaryAction={
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreate}>
            New Template
          </Button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Template list */}
        <div className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="p-4 border-b border-[var(--border-default)] flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <TextInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates by name, label, or body..."
              />
            </div>
            <div className="w-full sm:w-44">
              <SelectField
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | WaTemplateCategory)}
              >
                <option value="ALL">All Categories</option>
                <option value="UTILITY">Utility</option>
                <option value="MARKETING">Marketing</option>
                <option value="AUTHENTICATION">Authentication</option>
              </SelectField>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] max-h-[600px] overflow-y-auto gv-scroll">
            {filtered.length === 0 ? (
              <p className="p-8 text-center text-[13px] text-[var(--text-muted)]">
                No templates match your filter.
              </p>
            ) : (
              filtered.map((tpl) => {
                const active = activeTemplate?.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedId(tpl.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                      active ? 'bg-[var(--primary-light)]/50' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-semibold text-[var(--text-primary)]">{tpl.label}</span>
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">{tpl.category} · {tpl.language}</span>
                      </div>
                      <p className="text-[11px] font-mono text-[var(--text-secondary)] truncate">{tpl.name}</p>
                      <p className="text-[12px] text-[var(--text-secondary)] line-clamp-2">{tpl.body}</p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1.5">
                      <StatusText label={tpl.approvalStatus} tone={approvalTone(tpl.approvalStatus)} />
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {tpl.variables.length} var{tpl.variables.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Inspector + live preview */}
        <div className="xl:col-span-5 space-y-4">
          {activeTemplate ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-semibold">{activeTemplate.label}</h2>
                  <p className="text-[12px] font-mono text-[var(--text-secondary)]">
                    {activeTemplate.name} · {activeTemplate.language}
                  </p>
                </div>
                <Button size="sm" variant="secondary" icon={<Edit3 className="w-3.5 h-3.5" />} onClick={() => openEdit(activeTemplate)}>
                  Edit
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] pb-3 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-secondary)]">Category: <strong className="text-[var(--text-primary)]">{activeTemplate.category}</strong></span>
                <StatusText label={activeTemplate.approvalStatus} tone={approvalTone(activeTemplate.approvalStatus)} />
              </div>

              <WhatsAppBubblePreview
                header={activeTemplate.header}
                body={activeTemplate.body}
                footer={activeTemplate.footer}
                ctaButtons={activeTemplate.ctaButtons}
                variables={activeTemplate.sampleValues}
                statusLabel={activeTemplate.approvalStatus}
              />

              <div className="space-y-2">
                <p className="text-[12px] font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
                  Variables & Sample Values
                </p>
                {activeTemplate.variables.length === 0 ? (
                  <p className="text-[12px] text-[var(--text-muted)]">No dynamic variables defined.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-md">
                    {activeTemplate.variables.map((v) => (
                      <div key={v} className="px-3 py-2 flex items-center justify-between text-[12px] gap-2">
                        <span className="font-mono text-[var(--primary)]">{`{{${v}}}`}</span>
                        <span className="text-[var(--text-primary)] truncate">{activeTemplate.sampleValues[v] || '—'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Demo Template' : 'Create Demo Template'}
        subtitle="Changes are saved locally with simulated approval status."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={saveTemplate}>Save Template</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Display Label" required>
              <TextInput
                value={draft.label}
                onChange={(e) => setDraft({...draft, label: e.target.value})}
                placeholder="e.g. Library Overdue Notice"
              />
            </FormField>
            <FormField label="Template Key (snake_case)" required>
              <TextInput
                value={draft.name}
                onChange={(e) => setDraft({...draft, name: e.target.value})}
                placeholder="library_overdue_notice"
              />
            </FormField>
            <FormField label="Category">
              <SelectField
                value={draft.category}
                onChange={(e) => setDraft({...draft, category: e.target.value as WaTemplateCategory})}
              >
                <option value="UTILITY">UTILITY</option>
                <option value="MARKETING">MARKETING</option>
                <option value="AUTHENTICATION">AUTHENTICATION</option>
              </SelectField>
            </FormField>
            <FormField label="Language">
              <SelectField
                value={draft.language}
                onChange={(e) => setDraft({...draft, language: e.target.value})}
              >
                <option value="en_IN">en_IN (English - India)</option>
                <option value="en_US">en_US (English - US)</option>
                <option value="hi">hi (Hindi)</option>
              </SelectField>
            </FormField>
          </div>

          <FormField label="Approval Status (Simulated)">
            <SelectField
              value={draft.approvalStatus}
              onChange={(e) => setDraft({...draft, approvalStatus: e.target.value as WaTemplateApproval})}
            >
              <option value="Draft">Draft</option>
              <option value="Simulated Pending">Simulated Pending</option>
              <option value="Simulated Approved">Simulated Approved</option>
              <option value="Simulated Rejected">Simulated Rejected</option>
            </SelectField>
          </FormField>

          <FormField label="Header">
            <TextInput value={draft.header} onChange={(e) => setDraft({...draft, header: e.target.value})} />
          </FormField>
          <FormField label="Body (use {{variable}} placeholders)" required>
            <TextArea rows={4} value={draft.body} onChange={(e) => setDraft({...draft, body: e.target.value})} />
          </FormField>
          <FormField label="Footer">
            <TextInput value={draft.footer} onChange={(e) => setDraft({...draft, footer: e.target.value})} />
          </FormField>

          {draftVariables.length > 0 && (
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
              <p className="text-[12px] font-semibold text-[var(--text-secondary)]">Sample Variable Values</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {draftVariables.map((v) => (
                  <FormField key={v} label={`{{${v}}}`}>
                    <TextInput
                      value={draft.sampleValues[v] ?? ''}
                      onChange={(e) =>
                        setDraft({...draft, sampleValues: {...draft.sampleValues, [v]: e.target.value}})
                      }
                      placeholder={`Sample for ${v}`}
                    />
                  </FormField>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold text-[var(--text-secondary)]">CTA Buttons</p>
              <Button
                size="sm"
                variant="ghost"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() =>
                  setDraft({
                    ...draft,
                    ctaButtons: [...draft.ctaButtons, {type: 'QUICK_REPLY', text: 'Reply', value: 'REPLY'}],
                  })
                }
              >
                Add Button
              </Button>
            </div>
            {draft.ctaButtons.map((btn, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-4">
                  <SelectField
                    value={btn.type}
                    onChange={(e) => {
                      const next = [...draft.ctaButtons];
                      next[idx] = {...next[idx], type: e.target.value as 'URL' | 'PHONE' | 'QUICK_REPLY'};
                      setDraft({...draft, ctaButtons: next});
                    }}
                  >
                    <option value="URL">URL</option>
                    <option value="PHONE">Phone</option>
                    <option value="QUICK_REPLY">Quick Reply</option>
                  </SelectField>
                </div>
                <div className="col-span-4">
                  <TextInput
                    placeholder="Button text"
                    value={btn.text}
                    onChange={(e) => {
                      const next = [...draft.ctaButtons];
                      next[idx] = {...next[idx], text: e.target.value};
                      setDraft({...draft, ctaButtons: next});
                    }}
                  />
                </div>
                <div className="col-span-3">
                  <TextInput
                    placeholder="Value"
                    value={btn.value}
                    onChange={(e) => {
                      const next = [...draft.ctaButtons];
                      next[idx] = {...next[idx], value: e.target.value};
                      setDraft({...draft, ctaButtons: next});
                    }}
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    aria-label="Remove button"
                    onClick={() => setDraft({...draft, ctaButtons: draft.ctaButtons.filter((_, i) => i !== idx)})}
                    className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <WhatsAppBubblePreview
            header={draft.header}
            body={draft.body}
            footer={draft.footer}
            ctaButtons={draft.ctaButtons}
            variables={draft.sampleValues}
            statusLabel={draft.approvalStatus}
          />
        </div>
      </Drawer>
    </div>
  );
}

const CAMPAIGN_STEPS = [
  '1. Details',
  '2. Audience',
  '3. Template',
  '4. Variables',
  '5. Preview',
  '6. Send / Schedule',
];

export function WhatsAppCampaignsView({
  campaigns,
  onCampaignsChange,
  templates,
  candidates,
  enforceOptInConsent,
  onAppendLogs,
  onNotify,
}: {
  campaigns: WaCampaign[];
  onCampaignsChange: (next: WaCampaign[]) => void;
  templates: WaTemplate[];
  candidates: WaRecipientCandidate[];
  enforceOptInConsent: boolean;
  onAppendLogs: (logs: WaMessageLog[]) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [builderOpen, setBuilderOpen] = useState(true);
  const [step, setStep] = useState(0);

  const [name, setName] = useState('Winter Fee & Attendance Outreach');
  const [objective, setObjective] = useState('Remind opted-in students about upcoming dues and attendance threshold.');
  const [campusFilter, setCampusFilter] = useState<CampusId>('all');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [programFilter, setProgramFilter] = useState('All');
  const [semesterFilter, setSemesterFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [admissionStageFilter, setAdmissionStageFilter] = useState('All');
  const [onlyAttendanceShortage, setOnlyAttendanceShortage] = useState(false);
  const [onlyOutstandingFees, setOnlyOutstandingFees] = useState(false);
  const [customRecipientIds, setCustomRecipientIds] = useState<string[]>([]);
  const [templateId, setTemplateId] = useState<string>(templates[4]?.id ?? templates[0]?.id ?? '');
  const [variableMapping, setVariableMapping] = useState<Record<string, string>>({});
  const [scheduleMode, setScheduleMode] = useState<'Simulate Now' | 'Scheduled Demo'>('Simulate Now');
  const [scheduledAt, setScheduledAt] = useState('2027-01-10T09:00');

  const departments = useMemo(
    () => Array.from(new Set(candidates.map((c) => c.department).filter(Boolean) as string[])).sort(),
    [candidates],
  );
  const programs = useMemo(
    () => Array.from(new Set(candidates.map((c) => c.program).filter(Boolean) as string[])).sort(),
    [candidates],
  );
  const semesters = useMemo(
    () => Array.from(new Set(candidates.map((c) => c.semester).filter(Boolean) as string[])).sort(),
    [candidates],
  );
  const sections = useMemo(
    () => Array.from(new Set(candidates.map((c) => c.section).filter(Boolean) as string[])).sort(),
    [candidates],
  );
  const admissionStages = useMemo(
    () => Array.from(new Set(candidates.map((c) => c.admissionStage).filter(Boolean) as string[])).sort(),
    [candidates],
  );

  const audienceResult = useMemo(
    () =>
      filterCampaignRecipients(candidates, {
        campusFilter,
        departmentFilter,
        programFilter,
        semesterFilter,
        sectionFilter,
        admissionStageFilter,
        onlyAttendanceShortage,
        onlyOutstandingFees,
        customRecipientIds,
        enforceConsent: enforceOptInConsent,
      }),
    [
      candidates,
      campusFilter,
      departmentFilter,
      programFilter,
      semesterFilter,
      sectionFilter,
      admissionStageFilter,
      onlyAttendanceShortage,
      onlyOutstandingFees,
      customRecipientIds,
      enforceOptInConsent,
    ],
  );

  const selectedTemplate = templates.find((t) => t.id === templateId) ?? templates[0];

  const resolveForCandidate = (c: WaRecipientCandidate) => {
    const out: Record<string, string> = {};
    const fieldMap: Record<string, string> = {
      '{{recipient.name}}': c.name,
      '{{recipient.program}}': c.program ?? 'Program',
      '{{recipient.feeDue}}': `₹${(c.outstandingFee ?? 0).toLocaleString('en-IN')}`,
      '{{recipient.attendance}}': `${c.attendanceRate ?? 100}%`,
      '{{recipient.campus}}': CAMPUSES.find((x) => x.id === c.campusId)?.name ?? c.campusId,
    };
    for (const v of selectedTemplate?.variables ?? []) {
      const mapped = variableMapping[v] || selectedTemplate?.sampleValues[v] || '';
      out[v] = fieldMap[mapped] ?? mapped;
    }
    return out;
  };

  const toggleCustomRecipient = (id: string) => {
    setCustomRecipientIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleLaunch = () => {
    if (!name.trim() || !selectedTemplate) {
      onNotify('Enter a campaign name and pick a template.', 'error');
      return;
    }
    const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const camp: WaCampaign = {
      id: `wcmp-${Date.now()}`,
      name: name.trim(),
      objective: objective.trim(),
      campusFilter,
      departmentFilter,
      programFilter,
      semesterFilter,
      sectionFilter,
      admissionStageFilter,
      onlyAttendanceShortage,
      onlyOutstandingFees,
      customRecipientIds,
      templateId: selectedTemplate.id,
      variableMapping,
      scheduleMode,
      scheduledAt: scheduleMode === 'Scheduled Demo' ? scheduledAt : undefined,
      totalMatched: audienceResult.matched.length,
      eligibleCount: audienceResult.eligible.length,
      excludedNoConsent: audienceResult.excludedNoConsent.length,
      status: scheduleMode === 'Simulate Now' ? 'Simulated Sent' : 'Scheduled (Demo)',
      createdAt: nowStamp.slice(0, 10),
    };
    onCampaignsChange([camp, ...campaigns]);

    if (scheduleMode === 'Simulate Now') {
      const sentLogs: WaMessageLog[] = audienceResult.eligible.map((c) => ({
        id: `wlog-cmp-${Date.now()}-${c.id}`,
        timestamp: nowStamp,
        recipientName: c.name,
        phone: c.phone,
        channel: 'WhatsApp (Simulated Demo)',
        sourceType: 'Campaign',
        sourceName: camp.name,
        templateName: selectedTemplate.name,
        resolvedText: resolveTemplateVariables(selectedTemplate.body, resolveForCandidate(c)),
        status: 'Simulated Sent',
        consentVerified: c.consentOptIn,
        campusId: c.campusId,
      }));
      const skippedLogs: WaMessageLog[] = audienceResult.excludedNoConsent.map((c) => ({
        id: `wlog-cmp-skip-${Date.now()}-${c.id}`,
        timestamp: nowStamp,
        recipientName: c.name,
        phone: c.phone,
        channel: 'WhatsApp (Simulated Demo)',
        sourceType: 'Campaign',
        sourceName: camp.name,
        templateName: selectedTemplate.name,
        resolvedText: 'Excluded automatically: recipient lacks WhatsApp opt-in consent.',
        status: 'Skipped (No Consent)',
        consentVerified: false,
        campusId: c.campusId,
      }));
      onAppendLogs([...sentLogs, ...skippedLogs]);
      onNotify(
        `Simulated send complete: ${sentLogs.length} sent, ${skippedLogs.length} skipped (no consent). No real WhatsApp messages were transmitted.`,
      );
    } else {
      onNotify(`Scheduled demo campaign "${camp.name}" for ${scheduledAt.replace('T', ' ')}.`, 'info');
    }

    setStep(0);
    setBuilderOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'WhatsApp'}, {label: 'Campaigns'}]}
        title="Campaign Management"
        description="Multi-step broadcast builder with strict opt-in consent exclusion. All sends are simulated in demo mode."
        primaryAction={
          <Button
            variant="primary"
            icon={<Megaphone className="w-4 h-4" />}
            onClick={() => {
              setBuilderOpen((prev) => !prev);
              setStep(0);
            }}
          >
            {builderOpen ? 'Hide Builder' : 'New Campaign'}
          </Button>
        }
      />

      {builderOpen && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="border-b border-[var(--border-default)] px-4 py-3 flex items-center gap-1 overflow-x-auto gv-scroll">
            {CAMPAIGN_STEPS.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className={`px-3 py-1.5 rounded-md text-[12px] font-medium whitespace-nowrap transition-colors ${
                  step === idx
                    ? 'bg-[var(--primary)] text-white'
                    : idx < step
                      ? 'text-[var(--primary)] bg-[var(--primary-light)]/50'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-5">
            {step === 0 && (
              <div className="max-w-2xl space-y-4">
                <FormField label="Campaign Name" required>
                  <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Exam Hall Ticket Reminder" />
                </FormField>
                <FormField label="Campaign Objective">
                  <TextArea rows={3} value={objective} onChange={(e) => setObjective(e.target.value)} />
                </FormField>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <FormField label="Campus">
                    <SelectField value={campusFilter} onChange={(e) => setCampusFilter(e.target.value as CampusId)}>
                      <option value="all">All Campuses</option>
                      {CAMPUSES.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </SelectField>
                  </FormField>
                  <FormField label="Department">
                    <SelectField value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)}>
                      <option value="All">All Departments</option>
                      {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                    </SelectField>
                  </FormField>
                  <FormField label="Program">
                    <SelectField value={programFilter} onChange={(e) => setProgramFilter(e.target.value)}>
                      <option value="All">All Programs</option>
                      {programs.map((p) => <option key={p} value={p}>{p}</option>)}
                    </SelectField>
                  </FormField>
                  <FormField label="Semester">
                    <SelectField value={semesterFilter} onChange={(e) => setSemesterFilter(e.target.value)}>
                      <option value="All">All Semesters</option>
                      {semesters.map((s) => <option key={s} value={s}>{s}</option>)}
                    </SelectField>
                  </FormField>
                  <FormField label="Section">
                    <SelectField value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
                      <option value="All">All Sections</option>
                      {sections.map((s) => <option key={s} value={s}>{s}</option>)}
                    </SelectField>
                  </FormField>
                  <FormField label="Admission Stage">
                    <SelectField value={admissionStageFilter} onChange={(e) => setAdmissionStageFilter(e.target.value)}>
                      <option value="All">All Stages</option>
                      {admissionStages.map((s) => <option key={s} value={s}>{s}</option>)}
                    </SelectField>
                  </FormField>
                </div>

                <div className="flex flex-wrap gap-4 text-[13px]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={onlyAttendanceShortage} onChange={(e) => setOnlyAttendanceShortage(e.target.checked)} />
                    <span>Attendance Shortage (&lt; 75%)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={onlyOutstandingFees} onChange={(e) => setOnlyOutstandingFees(e.target.checked)} />
                    <span>Outstanding Fees (&gt; ₹0)</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)]">
                    <p className="text-[11px] uppercase tracking-wide text-[var(--text-secondary)]">Matched</p>
                    <p className="text-[22px] font-semibold font-mono tabular-nums">{audienceResult.matched.length}</p>
                  </div>
                  <div className="p-3.5 rounded-lg border border-[var(--success)]/40 bg-[var(--bg-elevated)]">
                    <p className="text-[11px] uppercase tracking-wide text-[var(--text-secondary)]">Eligible (Opted In)</p>
                    <p className="text-[22px] font-semibold font-mono tabular-nums text-[var(--success)]">{audienceResult.eligible.length}</p>
                  </div>
                  <div className="p-3.5 rounded-lg border border-[var(--warning)]/40 bg-[var(--bg-elevated)]">
                    <p className="text-[11px] uppercase tracking-wide text-[var(--text-secondary)]">Excluded (No Consent)</p>
                    <p className="text-[22px] font-semibold font-mono tabular-nums text-[var(--warning)]">{audienceResult.excludedNoConsent.length}</p>
                  </div>
                </div>

                <div className="border border-[var(--border-default)] rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 bg-[var(--bg-elevated)] border-b border-[var(--border-default)] flex items-center justify-between text-[12px]">
                    <span className="font-semibold">Custom Selection (Optional — leave unchecked to target all matching)</span>
                    {customRecipientIds.length > 0 && (
                      <button type="button" className="text-[var(--primary)] hover:underline" onClick={() => setCustomRecipientIds([])}>
                        Clear ({customRecipientIds.length})
                      </button>
                    )}
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border-subtle)] gv-scroll">
                    {candidates.map((c) => (
                      <label key={c.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-[13px] cursor-pointer hover:bg-[var(--bg-hover)]">
                        <div className="flex items-center gap-3 min-w-0">
                          <input type="checkbox" checked={customRecipientIds.includes(c.id)} onChange={() => toggleCustomRecipient(c.id)} />
                          <div className="min-w-0">
                            <p className="font-medium truncate">{c.name} <span className="text-[11px] font-normal text-[var(--text-secondary)]">· {c.type}</span></p>
                            <p className="text-[11px] font-mono text-[var(--text-muted)] truncate">{c.program ?? '—'} · {c.phone}</p>
                          </div>
                        </div>
                        <StatusText label={c.consentOptIn ? 'Opted In' : 'No Consent'} tone={c.consentOptIn ? 'success' : 'warning'} />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {templates.map((tpl) => {
                  const selected = tpl.id === templateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setTemplateId(tpl.id);
                        setVariableMapping({});
                      }}
                      className={`text-left p-4 rounded-lg border transition-colors ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--primary-light)]/40'
                          : 'border-[var(--border-default)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[14px] font-semibold">{tpl.label}</p>
                        {selected && <Check className="w-4 h-4 text-[var(--primary)] shrink-0" />}
                      </div>
                      <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">{tpl.category} · {tpl.approvalStatus}</p>
                      <p className="text-[12px] text-[var(--text-secondary)] mt-2 line-clamp-2">{tpl.body}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {step === 3 && selectedTemplate && (
              <div className="max-w-2xl space-y-4">
                <p className="text-[13px] text-[var(--text-secondary)]">
                  Map placeholders in <span className="font-mono font-medium text-[var(--text-primary)]">{selectedTemplate.name}</span> to dynamic recipient attributes or custom text.
                </p>
                {selectedTemplate.variables.length === 0 ? (
                  <p className="text-[13px] text-[var(--text-muted)]">This template has no variables.</p>
                ) : (
                  <div className="space-y-3">
                    {selectedTemplate.variables.map((v) => (
                      <div key={v} className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                        <span className="text-[13px] font-mono text-[var(--primary)]">{`{{${v}}}`}</span>
                        <SelectField
                          value={
                            ['{{recipient.name}}', '{{recipient.program}}', '{{recipient.feeDue}}', '{{recipient.attendance}}', '{{recipient.campus}}'].includes(variableMapping[v] ?? '')
                              ? variableMapping[v]
                              : ''
                          }
                          onChange={(e) => setVariableMapping({...variableMapping, [v]: e.target.value})}
                        >
                          <option value="">Custom static value</option>
                          <option value="{{recipient.name}}">Recipient Name</option>
                          <option value="{{recipient.program}}">Program</option>
                          <option value="{{recipient.feeDue}}">Outstanding Fee</option>
                          <option value="{{recipient.attendance}}">Attendance %</option>
                          <option value="{{recipient.campus}}">Campus Name</option>
                        </SelectField>
                        <TextInput
                          value={variableMapping[v] ?? selectedTemplate.sampleValues[v] ?? ''}
                          onChange={(e) => setVariableMapping({...variableMapping, [v]: e.target.value})}
                          placeholder="Static value"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 4 && selectedTemplate && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                <WhatsAppBubblePreview
                  header={selectedTemplate.header}
                  body={selectedTemplate.body}
                  footer={selectedTemplate.footer}
                  ctaButtons={selectedTemplate.ctaButtons}
                  variables={
                    audienceResult.eligible[0]
                      ? resolveForCandidate(audienceResult.eligible[0])
                      : selectedTemplate.sampleValues
                  }
                  statusLabel="Simulated Campaign Preview"
                />
                <div className="space-y-3 text-[13px] bg-[var(--bg-elevated)] p-4 rounded-lg border border-[var(--border-default)]">
                  <p className="font-semibold text-[14px]">Campaign Summary</p>
                  <p><span className="text-[var(--text-secondary)]">Name:</span> <strong>{name}</strong></p>
                  <p><span className="text-[var(--text-secondary)]">Template:</span> <span className="font-mono">{selectedTemplate.name}</span></p>
                  <p><span className="text-[var(--text-secondary)]">Sample Recipient:</span> {audienceResult.eligible[0]?.name ?? 'No eligible recipient'}</p>
                  <p><span className="text-[var(--text-secondary)]">Will Simulate Send To:</span> <strong className="text-[var(--success)]">{audienceResult.eligible.length} opted-in recipient(s)</strong></p>
                  <p><span className="text-[var(--text-secondary)]">Auto-Excluded (No Consent):</span> <strong className="text-[var(--warning)]">{audienceResult.excludedNoConsent.length}</strong></p>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="max-w-xl space-y-4">
                <div className="p-3.5 rounded-lg border border-[var(--info)]/40 bg-[var(--bg-elevated)] flex items-start gap-2.5 text-[12px]">
                  <ShieldAlert className="w-4 h-4 text-[var(--info)] shrink-0 mt-0.5" />
                  <span>Demo Simulation Mode: No real WhatsApp messages will leave the browser. Records are logged strictly as <strong>Simulated Sent</strong> or <strong>Skipped (No Consent)</strong>.</span>
                </div>
                <FormField label="Dispatch Mode">
                  <SelectField value={scheduleMode} onChange={(e) => setScheduleMode(e.target.value as 'Simulate Now' | 'Scheduled Demo')}>
                    <option value="Simulate Now">Simulate Send Immediately</option>
                    <option value="Scheduled Demo">Schedule Demo Broadcast</option>
                  </SelectField>
                </FormField>
                {scheduleMode === 'Scheduled Demo' && (
                  <FormField label="Scheduled Date & Time">
                    <TextInput type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
                  </FormField>
                )}
              </div>
            )}

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
              <Button variant="secondary" disabled={step === 0} icon={<ChevronLeft className="w-4 h-4" />} onClick={() => setStep((s) => Math.max(0, s - 1))}>
                Previous
              </Button>
              {step < CAMPAIGN_STEPS.length - 1 ? (
                <Button variant="primary" onClick={() => setStep((s) => Math.min(CAMPAIGN_STEPS.length - 1, s + 1))}>
                  <span className="inline-flex items-center gap-1">Next <ChevronRight className="w-4 h-4" /></span>
                </Button>
              ) : (
                <Button variant="primary" icon={<Send className="w-4 h-4" />} onClick={handleLaunch}>
                  {scheduleMode === 'Simulate Now' ? 'Simulate Campaign Send' : 'Save Scheduled Demo'}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-default)]">
          <h2 className="text-[15px] font-semibold">Campaign History (Simulated Demo)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[700px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-2.5">Campaign</th>
                <th className="px-4 py-2.5">Template</th>
                <th className="px-4 py-2.5 text-right">Matched</th>
                <th className="px-4 py-2.5 text-right">Eligible</th>
                <th className="px-4 py-2.5 text-right">Excluded</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {campaigns.map((c) => {
                const tpl = templates.find((t) => t.id === c.templateId);
                return (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium">{c.name}</td>
                    <td className="px-4 py-3 font-mono text-[12px] text-[var(--text-secondary)]">{tpl?.label ?? c.templateId}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{c.totalMatched}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--success)]">{c.eligibleCount}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--warning)]">{c.excludedNoConsent}</td>
                    <td className="px-4 py-3">
                      <StatusText label={c.status} tone={c.status === 'Simulated Sent' ? 'success' : 'info'} />
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-[var(--text-secondary)]">{c.createdAt}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
