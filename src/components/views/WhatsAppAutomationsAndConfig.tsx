import {useMemo, useState} from 'react';
import {
  Code2,
  Edit3,
  Eye,
  History,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {CAMPUSES} from '../../data/seedData';
import type {
  WaAutomationCondition,
  WaAutomationRule,
  WaIntegrationConfig,
  WaMessageLog,
  WaRuleExecutionHistory,
  WaTemplate,
  WaTriggerEvent,
} from '../../types/whatsapp';
import {
  evaluateAutomationRules,
  WHATSAPP_BACKEND_API_CONTRACTS,
  type WaRecipientCandidate,
} from '../../utils/whatsappLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Drawer, PageHeader, StatusText} from '../ui/Primitives';

const TRIGGER_EVENTS: WaTriggerEvent[] = [
  'New Admission Lead',
  'Application Submitted',
  'Document Rejected',
  'Admission Confirmed',
  'Fee Due in 3 Days',
  'Payment Received',
  'Attendance Below Threshold',
  'Result Published',
];

export function WhatsAppAutomationsView({
  rules,
  onRulesChange,
  templates,
  candidates,
  history,
  onAppendHistoryAndLogs,
  enforceOptInConsent,
  onNotify,
}: {
  rules: WaAutomationRule[];
  onRulesChange: (next: WaAutomationRule[]) => void;
  templates: WaTemplate[];
  candidates: WaRecipientCandidate[];
  history: WaRuleExecutionHistory[];
  onAppendHistoryAndLogs: (logs: WaMessageLog[], hist: WaRuleExecutionHistory[], triggeredRuleIds: string[]) => void;
  enforceOptInConsent: boolean;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [activeTab, setActiveTab] = useState<'rules' | 'history'>('rules');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewRule, setPreviewRule] = useState<WaAutomationRule | null>(null);

  const [draft, setDraft] = useState<{
    name: string;
    description: string;
    trigger: WaTriggerEvent;
    conditions: WaAutomationCondition[];
    templateId: string;
    recipientTarget: WaAutomationRule['recipientTarget'];
    enabled: boolean;
  }>({
    name: '',
    description: '',
    trigger: 'Fee Due in 3 Days',
    conditions: [{field: 'consentRequired', operator: 'is', value: 'true'}],
    templateId: templates[0]?.id ?? '',
    recipientTarget: 'Student',
    enabled: true,
  });

  const openCreate = () => {
    setEditingId(null);
    setDraft({
      name: '',
      description: '',
      trigger: 'Fee Due in 3 Days',
      conditions: [{field: 'consentRequired', operator: 'is', value: 'true'}],
      templateId: templates[4]?.id ?? templates[0]?.id ?? '',
      recipientTarget: 'Student',
      enabled: true,
    });
    setDrawerOpen(true);
  };

  const openEdit = (rule: WaAutomationRule) => {
    setEditingId(rule.id);
    setDraft({
      name: rule.name,
      description: rule.description,
      trigger: rule.trigger,
      conditions: rule.conditions.map((c) => ({...c})),
      templateId: rule.templateId,
      recipientTarget: rule.recipientTarget,
      enabled: rule.enabled,
    });
    setDrawerOpen(true);
  };

  const saveRule = () => {
    if (!draft.name.trim() || !draft.templateId) {
      onNotify('Rule name and action template are required.', 'error');
      return;
    }
    const existing = editingId ? rules.find((r) => r.id === editingId) : undefined;
    const saved: WaAutomationRule = {
      id: editingId ?? `war-${Date.now()}`,
      name: draft.name.trim(),
      description: draft.description.trim(),
      trigger: draft.trigger,
      conditions: draft.conditions,
      templateId: draft.templateId,
      recipientTarget: draft.recipientTarget,
      enabled: draft.enabled,
      executionCount: existing?.executionCount ?? 0,
      lastExecutedAt: existing?.lastExecutedAt,
    };
    if (editingId) {
      onRulesChange(rules.map((r) => (r.id === editingId ? saved : r)));
      onNotify(`Updated automation rule "${saved.name}".`);
    } else {
      onRulesChange([saved, ...rules]);
      onNotify(`Created automation rule "${saved.name}".`);
    }
    setDrawerOpen(false);
  };

  const testRule = (rule: WaAutomationRule) => {
    if (!rule.enabled) {
      onNotify('Enable this rule before running a simulated test.', 'info');
      return;
    }
    const sample =
      candidates.find((c) =>
        rule.trigger === 'Attendance Below Threshold'
          ? (c.attendanceRate ?? 100) < 75
          : rule.trigger === 'New Admission Lead' || rule.trigger === 'Application Submitted'
            ? c.type === 'Lead'
            : c.type === 'Student',
      ) ?? candidates[0];

    if (!sample) {
      onNotify('No candidate records available for testing.', 'error');
      return;
    }

    const res = evaluateAutomationRules(
      [rule],
      templates,
      {
        trigger: rule.trigger,
        recipientName: sample.name,
        phone: sample.phone,
        campusId: sample.campusId,
        consentOptIn: sample.consentOptIn,
        program: sample.program,
        amountNumber: sample.outstandingFee && sample.outstandingFee > 0 ? sample.outstandingFee : 15000,
        attendanceRate: sample.attendanceRate ?? 68,
        variables: {
          name: sample.name,
          program: sample.program ?? 'B.Tech CS',
          amount: `₹${(sample.outstandingFee || 15000).toLocaleString('en-IN')}`,
          percentage: String(sample.attendanceRate ?? 68),
          threshold: '75',
        },
      },
      enforceOptInConsent,
    );

    if (res.logs.length === 0) {
      onNotify(`Conditions did not match test record (${sample.name}).`, 'info');
      return;
    }

    onAppendHistoryAndLogs(res.logs, res.history, res.triggeredRuleIds);
    onNotify(
      `Test executed on ${sample.name}: ${res.logs[0].status}. Check Message Logs & Execution History.`,
    );
  };

  const matchedPreview = useMemo(() => {
    if (!previewRule) return [];
    return candidates.filter((c) =>
      previewRule.conditions.every((cond) => {
        if (cond.field === 'campusId') return c.campusId === cond.value || cond.value === 'all';
        if (cond.field === 'program') return (c.program ?? '').toLowerCase().includes(cond.value.toLowerCase());
        if (cond.field === 'attendanceBelow') return (c.attendanceRate ?? 100) <= Number(cond.value || 75);
        if (cond.field === 'amountMin') return (c.outstandingFee ?? 0) >= Number(cond.value || 0);
        return true;
      }),
    );
  }, [previewRule, candidates]);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'WhatsApp'}, {label: 'Automation Rules'}]}
        title="Automation Rules Builder"
        description="Trigger → Conditions → Actions. Rules run strictly in Demo Simulation Mode against local application events."
        primaryAction={
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreate}>
            Create Rule
          </Button>
        }
      />

      <div className="flex items-center gap-2 border-b border-[var(--border-default)]">
        <button
          type="button"
          onClick={() => setActiveTab('rules')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 transition-colors ${
            activeTab === 'rules'
              ? 'border-[var(--primary)] text-[var(--primary)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Active & Draft Rules ({rules.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'border-[var(--primary)] text-[var(--primary)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Execution History ({history.length})
        </button>
      </div>

      {activeTab === 'rules' ? (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {rules.map((rule) => {
            const tpl = templates.find((t) => t.id === rule.templateId);
            return (
              <div key={rule.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{rule.name}</h3>
                    <StatusText label={rule.enabled ? 'Enabled' : 'Disabled'} tone={rule.enabled ? 'success' : 'neutral'} />
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)]">{rule.description}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--text-secondary)] pt-0.5">
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      Trigger: {rule.trigger}
                    </span>
                    <span>→</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      {rule.conditions.length} condition(s)
                    </span>
                    <span>→</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      Send {tpl?.label ?? rule.templateId} to {rule.recipientTarget}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    Simulated runs: {rule.executionCount}{rule.lastExecutedAt ? ` · Last run: ${rule.lastExecutedAt}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button size="sm" variant="secondary" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setPreviewRule(rule)}>
                    Preview
                  </Button>
                  <Button size="sm" variant="secondary" icon={<Play className="w-3.5 h-3.5" />} onClick={() => testRule(rule)}>
                    Test Rule
                  </Button>
                  <Button size="sm" variant="ghost" icon={<Edit3 className="w-3.5 h-3.5" />} onClick={() => openEdit(rule)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant={rule.enabled ? 'danger' : 'primary'}
                    onClick={() => {
                      onRulesChange(rules.map((r) => (r.id === rule.id ? {...r, enabled: !r.enabled} : r)));
                      onNotify(`${rule.enabled ? 'Disabled' : 'Enabled'} rule "${rule.name}".`, 'info');
                    }}
                  >
                    {rule.enabled ? 'Disable' : 'Enable'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[700px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Rule</th>
                <th className="px-4 py-2.5">Trigger</th>
                <th className="px-4 py-2.5 text-right">Sent (Sim)</th>
                <th className="px-4 py-2.5 text-right">Skipped</th>
                <th className="px-4 py-2.5">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {history.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">No execution history recorded yet.</td></tr>
              ) : history.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 font-mono text-[12px] whitespace-nowrap">{h.timestamp}</td>
                  <td className="px-4 py-3 font-medium">{h.ruleName}</td>
                  <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)]">{h.trigger}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--success)]">{h.sentCount}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--warning)]">{h.skippedNoConsent}</td>
                  <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)]">{h.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Rule Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Automation Rule' : 'Create Automation Rule'}
        subtitle="Configure Trigger → Conditions → Actions."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={saveRule}>Save Rule</Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Rule Name" required>
            <TextInput value={draft.name} onChange={(e) => setDraft({...draft, name: e.target.value})} placeholder="e.g. Fee Due 3-Day Alert" />
          </FormField>
          <FormField label="Description">
            <TextArea rows={2} value={draft.description} onChange={(e) => setDraft({...draft, description: e.target.value})} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Trigger Event">
              <SelectField value={draft.trigger} onChange={(e) => setDraft({...draft, trigger: e.target.value as WaTriggerEvent})}>
                {TRIGGER_EVENTS.map((ev) => <option key={ev} value={ev}>{ev}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Recipient Target">
              <SelectField value={draft.recipientTarget} onChange={(e) => setDraft({...draft, recipientTarget: e.target.value as WaAutomationRule['recipientTarget']})}>
                <option value="Student">Student</option>
                <option value="Parent">Parent</option>
                <option value="Lead">Lead</option>
                <option value="Assigned Counsellor">Assigned Counsellor</option>
              </SelectField>
            </FormField>
          </div>

          <FormField label="Action Template">
            <SelectField value={draft.templateId} onChange={(e) => setDraft({...draft, templateId: e.target.value})}>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.label} ({t.name})</option>)}
            </SelectField>
          </FormField>

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold text-[var(--text-secondary)]">Conditions (AND)</p>
              <Button
                size="sm"
                variant="ghost"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() =>
                  setDraft({
                    ...draft,
                    conditions: [...draft.conditions, {field: 'campusId', operator: 'equals', value: 'main'}],
                  })
                }
              >
                Add Condition
              </Button>
            </div>
            {draft.conditions.map((c, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-5">
                  <SelectField
                    value={c.field}
                    onChange={(e) => {
                      const next = [...draft.conditions];
                      next[idx] = {...next[idx], field: e.target.value as WaAutomationCondition['field']};
                      setDraft({...draft, conditions: next});
                    }}
                  >
                    <option value="consentRequired">Opt-in Consent Required</option>
                    <option value="campusId">Campus ID</option>
                    <option value="program">Program contains</option>
                    <option value="amountMin">Min Fee Amount (₹)</option>
                    <option value="attendanceBelow">Attendance &lt;= %</option>
                  </SelectField>
                </div>
                <div className="col-span-3">
                  <SelectField
                    value={c.operator}
                    onChange={(e) => {
                      const next = [...draft.conditions];
                      next[idx] = {...next[idx], operator: e.target.value as WaAutomationCondition['operator']};
                      setDraft({...draft, conditions: next});
                    }}
                  >
                    <option value="is">is</option>
                    <option value="equals">equals</option>
                    <option value="gte">&gt;=</option>
                    <option value="lte">&lt;=</option>
                  </SelectField>
                </div>
                <div className="col-span-3">
                  <TextInput
                    value={c.value}
                    onChange={(e) => {
                      const next = [...draft.conditions];
                      next[idx] = {...next[idx], value: e.target.value};
                      setDraft({...draft, conditions: next});
                    }}
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    aria-label="Remove condition"
                    onClick={() => setDraft({...draft, conditions: draft.conditions.filter((_, i) => i !== idx)})}
                    className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] pt-2 cursor-pointer">
            <input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({...draft, enabled: e.target.checked})} />
            <span>Enable rule immediately (simulated demo execution)</span>
          </label>
        </div>
      </Drawer>

      {/* Preview Recipients Drawer */}
      <Drawer
        open={Boolean(previewRule)}
        onClose={() => setPreviewRule(null)}
        title={`Preview Recipients · ${previewRule?.name ?? ''}`}
        subtitle={`Trigger: ${previewRule?.trigger ?? ''}`}
      >
        <div className="space-y-3">
          <p className="text-[12px] text-[var(--text-secondary)]">
            {matchedPreview.length} record(s) match current conditions. Recipients without opt-in consent are skipped automatically during execution.
          </p>
          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] rounded-lg">
            {matchedPreview.map((c) => (
              <div key={c.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-[13px]">
                <div className="min-w-0">
                  <p className="font-medium truncate">{c.name}</p>
                  <p className="text-[11px] font-mono text-[var(--text-muted)] truncate">{c.type} · {c.phone}</p>
                </div>
                <StatusText label={c.consentOptIn ? 'Eligible' : 'Skipped (No Consent)'} tone={c.consentOptIn ? 'success' : 'warning'} />
              </div>
            ))}
          </div>
        </div>
      </Drawer>
    </div>
  );
}

export function WhatsAppLogsView({
  logs,
}: {
  logs: WaMessageLog[];
}) {
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'Inbox' | 'Campaign' | 'Automation'>('ALL');
  const [selectedLog, setSelectedLog] = useState<WaMessageLog | null>(null);

  const filtered = useMemo(
    () => (sourceFilter === 'ALL' ? logs : logs.filter((l) => l.sourceType === sourceFilter)),
    [logs, sourceFilter],
  );

  const columns: DataTableColumn<WaMessageLog>[] = [
    {key: 'timestamp', label: 'Timestamp', minWidth: 140, render: (r) => <span className="font-mono text-[12px]">{r.timestamp}</span>},
    {
      key: 'recipientName',
      label: 'Recipient',
      minWidth: 170,
      render: (r) => (
        <div>
          <p className="font-medium">{r.recipientName}</p>
          <p className="text-[11px] font-mono text-[var(--text-muted)]">{r.phone}</p>
        </div>
      ),
    },
    {
      key: 'sourceType',
      label: 'Source',
      minWidth: 150,
      render: (r) => (
        <div>
          <p className="text-[12px] font-medium">{r.sourceType}</p>
          <p className="text-[11px] text-[var(--text-muted)] truncate max-w-[160px]">{r.sourceName}</p>
        </div>
      ),
    },
    {
      key: 'resolvedText',
      label: 'Resolved Message',
      minWidth: 260,
      render: (r) => (
        <button
          type="button"
          className="text-left text-[12px] text-[var(--text-secondary)] hover:text-[var(--primary)] line-clamp-2"
          onClick={() => setSelectedLog(r)}
        >
          {r.resolvedText}
        </button>
      ),
    },
    {
      key: 'status',
      label: 'Delivery Status',
      minWidth: 160,
      render: (r) => (
        <StatusText
          label={r.status}
          tone={
            r.status === 'Simulated Read' || r.status === 'Simulated Delivered' || r.status === 'Simulated Sent'
              ? 'success'
              : r.status === 'Simulated Failed'
                ? 'danger'
                : 'warning'
          }
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'WhatsApp'}, {label: 'Message Logs'}]}
        title="Message Logs (Simulated Audit)"
        description="Complete audit trail of inbox dispatches, campaign broadcasts, and automation rule executions. All statuses are simulated."
      />

      <div className="flex flex-wrap items-center gap-2">
        {(['ALL', 'Inbox', 'Campaign', 'Automation'] as const).map((src) => (
          <Button
            key={src}
            size="sm"
            variant={sourceFilter === src ? 'primary' : 'secondary'}
            onClick={() => setSourceFilter(src)}
          >
            {src === 'ALL' ? `All (${logs.length})` : src}
          </Button>
        ))}
      </div>

      <DataTable
        tableId="wa-simulated-logs"
        data={filtered}
        columns={columns}
        searchPlaceholder="Search recipient, phone, template, or message..."
        searchAccessor={(r) => `${r.recipientName} ${r.phone} ${r.sourceName} ${r.resolvedText} ${r.templateName ?? ''}`}
        exportFileName="whatsapp-simulated-logs.csv"
      />

      <Drawer
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Simulated Message Details"
        subtitle={selectedLog?.channel}
      >
        {selectedLog && (
          <div className="space-y-4 text-[13px]">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)]">
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Recipient</p>
                <p className="font-medium">{selectedLog.recipientName}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Phone</p>
                <p className="font-mono text-[12px]">{selectedLog.phone}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Source</p>
                <p>{selectedLog.sourceType} · {selectedLog.sourceName}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Campus</p>
                <p>{CAMPUSES.find((c) => c.id === selectedLog.campusId)?.name ?? selectedLog.campusId}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Consent Verified</p>
                <StatusText label={selectedLog.consentVerified ? 'Verified' : 'Missing'} tone={selectedLog.consentVerified ? 'success' : 'warning'} />
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Simulated Status</p>
                <StatusText label={selectedLog.status} tone={selectedLog.status.includes('Skipped') ? 'warning' : 'success'} />
              </div>
            </div>
            <div>
              <p className="text-[12px] font-semibold text-[var(--text-secondary)] mb-1.5">Resolved Payload Text</p>
              <div className="p-3.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] whitespace-pre-wrap">
                {selectedLog.resolvedText}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

export function WhatsAppSettingsView({
  config,
  onConfigChange,
  onNotify,
}: {
  config: WaIntegrationConfig;
  onConfigChange: (next: WaIntegrationConfig) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'WhatsApp'}, {label: 'Configuration'}]}
        title="WhatsApp Configuration & API Contracts"
        description="Safe demo configuration and backend REST contract specifications for future Meta Cloud API integration."
      />

      <div className="p-4 rounded-lg border border-[var(--info)]/40 bg-[var(--bg-surface)] flex items-start gap-3 text-[13px]">
        <ShieldCheck className="w-5 h-5 text-[var(--info)] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-[var(--text-primary)]">Active Mode: {config.mode}</p>
          <p className="text-[var(--text-secondary)]">{config.tokenPolicyNote}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
          <h2 className="text-[15px] font-semibold">Channel Settings</h2>
          <FormField label="Business Phone Display (Demo Sandbox)">
            <TextInput
              value={config.businessPhoneDisplay}
              onChange={(e) => onConfigChange({...config, businessPhoneDisplay: e.target.value})}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Phone Number ID (Server Env Ref)">
              <TextInput
                value={config.phoneNumberIdPlaceholder}
                onChange={(e) => onConfigChange({...config, phoneNumberIdPlaceholder: e.target.value})}
              />
            </FormField>
            <FormField label="WABA ID (Server Env Ref)">
              <TextInput
                value={config.wabaIdPlaceholder}
                onChange={(e) => onConfigChange({...config, wabaIdPlaceholder: e.target.value})}
              />
            </FormField>
          </div>
          <FormField label="Webhook Callback URL (HMAC-SHA256 Verified)">
            <TextInput
              value={config.webhookCallbackUrl}
              onChange={(e) => onConfigChange({...config, webhookCallbackUrl: e.target.value})}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Country Code">
              <TextInput
                value={config.defaultCountryCode}
                onChange={(e) => onConfigChange({...config, defaultCountryCode: e.target.value})}
              />
            </FormField>
            <FormField label="Quiet Hours Start">
              <TextInput
                type="time"
                value={config.quietHoursStart}
                onChange={(e) => onConfigChange({...config, quietHoursStart: e.target.value})}
              />
            </FormField>
            <FormField label="Quiet Hours End">
              <TextInput
                type="time"
                value={config.quietHoursEnd}
                onChange={(e) => onConfigChange({...config, quietHoursEnd: e.target.value})}
              />
            </FormField>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={config.enforceOptInConsent}
              onChange={(e) => onConfigChange({...config, enforceOptInConsent: e.target.checked})}
            />
            <span>Enforce opt-in communication consent across campaigns and automation rules</span>
          </label>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-end">
            <Button variant="primary" onClick={() => onNotify('Saved simulated WhatsApp configuration (no secrets stored).')}>
              Save Configuration
            </Button>
          </div>
        </section>

        <section className="xl:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[var(--primary)]" />
            <h2 className="text-[15px] font-semibold">Prepared Backend API Contracts</h2>
          </div>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Future server-side Express routes using environment variables (<span className="font-mono">WHATSAPP_ACCESS_TOKEN</span>, <span className="font-mono">WHATSAPP_APP_SECRET</span>). Never called with secrets from the browser.
          </p>
          <div className="space-y-3">
            {WHATSAPP_BACKEND_API_CONTRACTS.map((contract) => (
              <div key={contract.endpoint} className="p-3.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-1.5">
                <div className="flex items-center gap-2 text-[12px] font-mono">
                  <span className="px-1.5 py-0.5 rounded bg-[var(--primary)] text-white font-semibold">{contract.method}</span>
                  <span className="font-semibold text-[var(--text-primary)] break-all">{contract.endpoint}</span>
                </div>
                <p className="text-[12px] text-[var(--text-secondary)]">{contract.description}</p>
                <pre className="text-[11px] font-mono text-[var(--text-muted)] bg-[var(--bg-surface)] p-2 rounded border border-[var(--border-subtle)] overflow-x-auto">
                  {contract.payload}
                </pre>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
