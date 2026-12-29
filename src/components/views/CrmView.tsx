import React, {useMemo, useState} from 'react';
import {KanbanSquare, Plus, Search, Table2, Trash2} from 'lucide-react';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, CrmLead, LeadStage} from '../../types';
import {formatCurrency} from '../../utils/campusLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {DateInput, FormField, SearchableSelect, TextArea, TextInput} from '../ui/FormControls';
import {Button, ConfirmDialog, Drawer, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

const STAGES: LeadStage[] = ['Inquiry', 'Contacted', 'Campus Visit', 'Applied', 'Enrolled', 'Lost'];

const STAGE_TONE: Record<LeadStage, 'neutral' | 'info' | 'warning' | 'success' | 'danger'> = {
  Inquiry: 'neutral',
  Contacted: 'info',
  'Campus Visit': 'info',
  Applied: 'warning',
  Enrolled: 'success',
  Lost: 'danger',
};

export function CrmView({
  campusId,
  leads,
  onAddLead,
  onUpdateLeadStage,
  onDeleteLead,
  openAddOnMount = false,
  onAddHandled,
  initialMode = 'kanban',
  onNotify,
}: {
  campusId: CampusId;
  leads: CrmLead[];
  onAddLead: (lead: CrmLead) => void;
  onUpdateLeadStage: (leadId: string, stage: LeadStage) => void;
  onDeleteLead: (leadId: string) => void;
  openAddOnMount?: boolean;
  onAddHandled?: () => void;
  initialMode?: 'kanban' | 'table';
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [mode, setMode] = useState<'kanban' | 'table'>(initialMode);
  React.useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [kanbanSearch, setKanbanSearch] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadStage | null>(null);
  const [selectedLead, setSelectedLead] = useState<CrmLead | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(openAddOnMount);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  React.useEffect(() => {
    if (openAddOnMount) {
      setDrawerOpen(true);
      onAddHandled?.();
    }
  }, [openAddOnMount, onAddHandled]);

  const emptyForm = {
    name: '',
    email: '',
    phone: '',
    campusId: (campusId === 'all' ? 'main' : campusId) as Exclude<CampusId, 'all'>,
    programInterest: 'B.Tech Computer Science',
    source: 'Website' as CrmLead['source'],
    counselor: 'Neha Sharma',
    expectedValue: '6400',
    followUpDate: '2027-01-05',
    priority: 'Normal' as CrmLead['priority'],
    notes: '',
  };

  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);

  const scopedLeads = useMemo(
    () => (campusId === 'all' ? leads : leads.filter((l) => l.campusId === campusId)),
    [leads, campusId],
  );

  const kanbanLeads = useMemo(() => {
    const q = kanbanSearch.trim().toLowerCase();
    return q
      ? scopedLeads.filter(
          (l) =>
            l.name.toLowerCase().includes(q) ||
            l.programInterest.toLowerCase().includes(q) ||
            l.counselor.toLowerCase().includes(q),
        )
      : scopedLeads;
  }, [scopedLeads, kanbanSearch]);

  const stats = useMemo(() => {
    const total = scopedLeads.length;
    const applied = scopedLeads.filter((l) => l.stage === 'Applied').length;
    const enrolled = scopedLeads.filter((l) => l.stage === 'Enrolled').length;
    const pipelineValue = scopedLeads
      .filter((l) => l.stage !== 'Lost')
      .reduce((sum, l) => sum + l.expectedValue, 0);
    return {total, applied, enrolled, pipelineValue};
  }, [scopedLeads]);

  const requestCloseDrawer = () => {
    if (isDirty) {
      setConfirmDiscardOpen(true);
    } else {
      setDrawerOpen(false);
    }
  };

  const handleCreateLead = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Full name is required.';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      errs.email = 'Valid email address is required.';
    }
    if (!form.phone.trim()) errs.phone = 'Phone number is required.';
    if (!form.followUpDate) errs.followUpDate = 'Follow-up date is required.';
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    const newLead: CrmLead = {
      id: `lead-${Date.now()}`,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      campusId: form.campusId,
      programInterest: form.programInterest,
      source: form.source,
      stage: 'Inquiry',
      counselor: form.counselor,
      expectedValue: Math.max(0, Number(form.expectedValue) || 0),
      createdAt: new Date().toISOString().slice(0, 10),
      followUpDate: form.followUpDate,
      notes: form.notes.trim(),
      priority: form.priority,
    };
    onAddLead(newLead);
    setForm(emptyForm);
    setFormErrors({});
    setIsDirty(false);
    setDrawerOpen(false);
    onNotify(`Added lead "${newLead.name}" to Inquiry stage.`);
  };

  const columns: DataTableColumn<CrmLead>[] = [
    {
      key: 'name',
      label: 'Applicant',
      sortable: true,
      minWidth: 200,
      sortAccessor: (l) => l.name,
      csvAccessor: (l) => l.name,
      render: (l) => (
        <div>
          <p className="font-medium text-[var(--text-primary)]">{l.name}</p>
          <p className="text-[12px] text-[var(--text-secondary)]">{l.email}</p>
        </div>
      ),
    },
    {
      key: 'programInterest',
      label: 'Program',
      sortable: true,
      minWidth: 180,
      sortAccessor: (l) => l.programInterest,
      csvAccessor: (l) => l.programInterest,
      render: (l) => l.programInterest,
    },
    {
      key: 'stage',
      label: 'Stage',
      sortable: true,
      minWidth: 130,
      sortAccessor: (l) => STAGES.indexOf(l.stage),
      csvAccessor: (l) => l.stage,
      render: (l) => <StatusText label={l.stage} tone={STAGE_TONE[l.stage]} />,
    },
    {
      key: 'counselor',
      label: 'Counselor',
      sortable: true,
      minWidth: 140,
      sortAccessor: (l) => l.counselor,
      csvAccessor: (l) => l.counselor,
      render: (l) => l.counselor,
    },
    {
      key: 'source',
      label: 'Source',
      sortable: true,
      minWidth: 120,
      sortAccessor: (l) => l.source,
      csvAccessor: (l) => l.source,
      render: (l) => <span className="text-[var(--text-secondary)]">{l.source}</span>,
    },
    {
      key: 'expectedValue',
      label: 'Est. Tuition',
      align: 'right',
      sortable: true,
      minWidth: 120,
      sortAccessor: (l) => l.expectedValue,
      csvAccessor: (l) => l.expectedValue,
      render: (l) => <span className="font-mono tabular-nums">{formatCurrency(l.expectedValue)}</span>,
    },
    {
      key: 'followUpDate',
      label: 'Follow-up',
      sortable: true,
      minWidth: 120,
      sortAccessor: (l) => l.followUpDate,
      csvAccessor: (l) => l.followUpDate,
      render: (l) => <span className="font-mono text-[12px] text-[var(--text-secondary)]">{l.followUpDate}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Admissions'}, {label: 'Admissions CRM'}]}
        title="Admissions CRM"
        description="Track prospective inquiries from initial contact through campus visit, application review, and enrollment."
        secondaryActions={
          <div className="inline-flex items-center p-0.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)]">
            <button
              type="button"
              onClick={() => setMode('kanban')}
              aria-pressed={mode === 'kanban'}
              className={`h-8 px-3 rounded text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                mode === 'kanban'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <KanbanSquare className="w-3.5 h-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setMode('table')}
              aria-pressed={mode === 'table'}
              className={`h-8 px-3 rounded text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                mode === 'table'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Table
            </button>
          </div>
        }
        primaryAction={
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setForm(emptyForm);
              setFormErrors({});
              setIsDirty(false);
              setDrawerOpen(true);
            }}
          >
            Add lead
          </Button>
        }
      />

      <StatStrip
        items={[
          {label: 'Total inquiries', value: String(stats.total), meta: 'Current admissions cycle'},
          {label: 'Applied', value: String(stats.applied), meta: 'Awaiting enrollment confirmation'},
          {label: 'Enrolled', value: String(stats.enrolled), deltaTone: 'positive', meta: 'Converted this cycle'},
          {label: 'Pipeline value', value: formatCurrency(stats.pipelineValue), meta: 'Excludes lost inquiries'},
        ]}
      />

      {mode === 'kanban' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="relative w-full max-w-xs">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={kanbanSearch}
                onChange={(e) => setKanbanSearch(e.target.value)}
                placeholder="Filter pipeline leads..."
                className="w-full h-9 pl-9 pr-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
              />
            </div>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Drag cards across columns or open a lead to change stage.
            </p>
          </div>

          <div className="overflow-x-auto gv-scroll pb-2">
            <div className="grid grid-flow-col auto-cols-[276px] gap-4 min-w-max">
              {STAGES.map((stage) => {
                const items = kanbanLeads.filter((l) => l.stage === stage);
                const stageTotal = items.reduce((s, l) => s + l.expectedValue, 0);
                const isOver = dragOverStage === stage;
                return (
                  <section
                    key={stage}
                    aria-label={`${stage} stage`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverStage(stage);
                    }}
                    onDragLeave={() => setDragOverStage(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverStage(null);
                      const droppedId = e.dataTransfer.getData('text/plain') || draggingId;
                      if (droppedId) {
                        onUpdateLeadStage(droppedId, stage);
                        setDraggingId(null);
                      }
                    }}
                    className={`rounded-lg border flex flex-col max-h-[600px] transition-colors ${
                      isOver
                        ? 'border-[var(--primary)] bg-[var(--primary-light)]/40'
                        : 'border-[var(--border-default)] bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <header className="px-3.5 py-3 border-b border-[var(--border-default)] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <h3 className="text-[13px] font-semibold text-[var(--text-primary)] truncate">{stage}</h3>
                        <span className="text-[12px] text-[var(--text-muted)] tabular-nums">{items.length}</span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
                        {formatCurrency(stageTotal)}
                      </span>
                    </header>

                    <div className="p-2.5 space-y-2.5 overflow-y-auto gv-scroll flex-1">
                      {items.length === 0 ? (
                        <p className="py-6 text-center text-[12px] text-[var(--text-muted)]">No leads</p>
                      ) : (
                        items.map((lead) => (
                          <article
                            key={lead.id}
                            draggable
                            onDragStart={(e) => {
                              setDraggingId(lead.id);
                              e.dataTransfer.setData('text/plain', lead.id);
                            }}
                            onDragEnd={() => {
                              setDraggingId(null);
                              setDragOverStage(null);
                            }}
                            className={`bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md p-3.5 transition-opacity cursor-grab active:cursor-grabbing hover:border-[var(--primary)]/50 ${
                              draggingId === lead.id ? 'opacity-50' : ''
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedLead(lead)}
                              className="w-full text-left"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                                  {lead.name}
                                </p>
                                {lead.priority === 'High' && (
                                  <span className="text-[11px] font-medium text-[var(--danger)] shrink-0">
                                    Priority
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-[12px] text-[var(--text-secondary)] truncate">
                                {lead.programInterest}
                              </p>
                              <p className="mt-2 text-[12px] text-[var(--text-muted)]">
                                {lead.source} · {lead.counselor}
                              </p>
                              <div className="mt-2.5 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[12px]">
                                <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium">
                                  {formatCurrency(lead.expectedValue)}
                                </span>
                                <span className="font-mono text-[var(--text-muted)]">
                                  Due {lead.followUpDate.slice(5)}
                                </span>
                              </div>
                            </button>
                          </article>
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <DataTable
          tableId="crm-leads"
          data={scopedLeads}
          columns={columns}
          searchPlaceholder="Search applicant, email, or program..."
          searchAccessor={(l) => `${l.name} ${l.email} ${l.programInterest} ${l.counselor}`}
          exportFileName="gyanvani-crm-leads.csv"
          onRowClick={(lead) => setSelectedLead(lead)}
          filters={[
            {
              key: 'stage',
              label: 'Pipeline stage',
              options: STAGES.map((s) => ({value: s, label: s})),
              predicate: (l, val) => l.stage === val,
            },
            {
              key: 'source',
              label: 'Lead source',
              options: ['Website', 'Referral', 'Open House', 'Education Fair', 'Direct Walk-in'].map((s) => ({
                value: s,
                label: s,
              })),
              predicate: (l, val) => l.source === val,
            },
          ]}
          bulkActions={[
            {
              label: 'Move to Applied',
              onAction: (rows, clear) => {
                rows.forEach((r) => onUpdateLeadStage(r.id, 'Applied'));
                onNotify(`Moved ${rows.length} lead(s) to Applied.`);
                clear();
              },
            },
            {
              label: 'Delete selected',
              variant: 'danger',
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onAction: (rows, clear) => {
                rows.forEach((r) => onDeleteLead(r.id));
                onNotify(`Deleted ${rows.length} lead(s).`, 'info');
                clear();
              },
            },
          ]}
          rowActions={[
            {label: 'View details', onClick: (l) => setSelectedLead(l)},
            {label: 'Move to Applied', onClick: (l) => onUpdateLeadStage(l.id, 'Applied')},
            {label: 'Mark Enrolled', onClick: (l) => onUpdateLeadStage(l.id, 'Enrolled')},
            {label: 'Delete lead', danger: true, onClick: (l) => onDeleteLead(l.id)},
          ]}
        />
      )}

      {/* Lead Detail Drawer */}
      <Drawer
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        title={selectedLead?.name ?? 'Lead Details'}
        subtitle={selectedLead?.programInterest}
        footer={
          selectedLead && (
            <>
              <Button
                variant="danger"
                onClick={() => {
                  onDeleteLead(selectedLead.id);
                  setSelectedLead(null);
                  onNotify('Lead removed from pipeline.', 'info');
                }}
              >
                Delete
              </Button>
              <Button variant="secondary" onClick={() => setSelectedLead(null)}>
                Close
              </Button>
            </>
          )
        }
      >
        {selectedLead && (
          <div className="space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
              <span className="text-[13px] text-[var(--text-secondary)]">Current stage</span>
              <StatusText label={selectedLead.stage} tone={STAGE_TONE[selectedLead.stage]} />
            </div>

            <FormField label="Update pipeline stage" htmlFor="lead-stage-select">
              <select
                id="lead-stage-select"
                value={selectedLead.stage}
                onChange={(e) => {
                  const next = e.target.value as LeadStage;
                  onUpdateLeadStage(selectedLead.id, next);
                  setSelectedLead({...selectedLead, stage: next});
                  onNotify(`Moved ${selectedLead.name} to ${next}.`);
                }}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>

            <dl className="grid grid-cols-2 gap-4 text-[13px] pt-2">
              <div>
                <dt className="text-[12px] text-[var(--text-muted)]">Email</dt>
                <dd className="mt-0.5 text-[var(--text-primary)] break-all">{selectedLead.email}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-muted)]">Phone</dt>
                <dd className="mt-0.5 text-[var(--text-primary)] tabular-nums">{selectedLead.phone}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-muted)]">Counselor</dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">{selectedLead.counselor}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-muted)]">Source</dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">{selectedLead.source}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-muted)]">Estimated tuition</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-[var(--text-primary)]">
                  {formatCurrency(selectedLead.expectedValue)}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-muted)]">Follow-up date</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">{selectedLead.followUpDate}</dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <p className="text-[12px] font-medium text-[var(--text-muted)] mb-1">Counselor notes</p>
              <p className="text-[13px] text-[var(--text-primary)] leading-relaxed">
                {selectedLead.notes || 'No notes recorded yet.'}
              </p>
            </div>
          </div>
        )}
      </Drawer>

      {/* Add Lead Form Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={requestCloseDrawer}
        title="Add CRM lead"
        subtitle="Capture a prospective student inquiry."
        footer={
          <>
            <Button variant="secondary" onClick={requestCloseDrawer}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="add-lead-form">
              Save lead
            </Button>
          </>
        }
      >
        <form id="add-lead-form" onSubmit={handleCreateLead} className="space-y-4">
          <FormField label="Full name" htmlFor="lead-name" required error={formErrors.name}>
            <TextInput
              id="lead-name"
              error={Boolean(formErrors.name)}
              value={form.name}
              onChange={(e) => {
                setForm({...form, name: e.target.value});
                setIsDirty(true);
              }}
              placeholder="e.g. Rohan Verma"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Email" htmlFor="lead-email" required error={formErrors.email}>
              <TextInput
                id="lead-email"
                type="email"
                error={Boolean(formErrors.email)}
                value={form.email}
                onChange={(e) => {
                  setForm({...form, email: e.target.value});
                  setIsDirty(true);
                }}
                placeholder="name@example.com"
              />
            </FormField>
            <FormField label="Phone" htmlFor="lead-phone" required error={formErrors.phone}>
              <TextInput
                id="lead-phone"
                error={Boolean(formErrors.phone)}
                value={form.phone}
                onChange={(e) => {
                  setForm({...form, phone: e.target.value});
                  setIsDirty(true);
                }}
                placeholder="+91 98000 00000"
              />
            </FormField>
          </div>

          <FormField label="Campus" htmlFor="lead-campus" required>
            <SearchableSelect
              id="lead-campus"
              value={form.campusId}
              onChange={(val) => {
                setForm({...form, campusId: val as Exclude<CampusId, 'all'>});
                setIsDirty(true);
              }}
              options={CAMPUSES.map((c) => ({value: c.id, label: c.name, sublabel: c.city}))}
            />
          </FormField>

          <FormField label="Program interest" htmlFor="lead-program">
            <SearchableSelect
              id="lead-program"
              value={form.programInterest}
              onChange={(val) => {
                setForm({...form, programInterest: val});
                setIsDirty(true);
              }}
              options={[
                'B.Tech Computer Science',
                'M.Sc Data Science',
                'BBA Finance & Analytics',
                'MBA General Management',
                'B.Sc Biotechnology',
                'B.Des Product Design',
              ].map((p) => ({value: p, label: p}))}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Source" htmlFor="lead-source">
              <select
                id="lead-source"
                value={form.source}
                onChange={(e) => {
                  setForm({...form, source: e.target.value as CrmLead['source']});
                  setIsDirty(true);
                }}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                {['Website', 'Referral', 'Open House', 'Education Fair', 'Direct Walk-in'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Follow-up date" htmlFor="lead-followup" required error={formErrors.followUpDate}>
              <DateInput
                id="lead-followup"
                error={Boolean(formErrors.followUpDate)}
                value={form.followUpDate}
                onChange={(e) => {
                  setForm({...form, followUpDate: e.target.value});
                  setIsDirty(true);
                }}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Estimated tuition (USD)" htmlFor="lead-value">
              <TextInput
                id="lead-value"
                type="number"
                value={form.expectedValue}
                onChange={(e) => {
                  setForm({...form, expectedValue: e.target.value});
                  setIsDirty(true);
                }}
              />
            </FormField>
            <FormField label="Priority" htmlFor="lead-priority">
              <select
                id="lead-priority"
                value={form.priority}
                onChange={(e) => {
                  setForm({...form, priority: e.target.value as CrmLead['priority']});
                  setIsDirty(true);
                }}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                <option value="High">High</option>
                <option value="Normal">Normal</option>
                <option value="Low">Low</option>
              </select>
            </FormField>
          </div>

          <FormField label="Notes" htmlFor="lead-notes">
            <TextArea
              id="lead-notes"
              value={form.notes}
              onChange={(e) => {
                setForm({...form, notes: e.target.value});
                setIsDirty(true);
              }}
              placeholder="Scholarship inquiries, campus visit preferences..."
            />
          </FormField>
        </form>
      </Drawer>

      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Discard unsaved changes?"
        description="You have entered lead details that have not been saved yet."
        confirmLabel="Discard"
        onCancel={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          setIsDirty(false);
          setDrawerOpen(false);
        }}
      />
    </div>
  );
}
