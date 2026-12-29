import React, {useMemo, useRef, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  CheckCheck,
  ExternalLink,
  FileText,
  Info,
  MessageSquare,
  Paperclip,
  Plus,
  Reply,
  Search,
  Send,
  ShieldAlert,
  Smile,
  StickyNote,
  Tag,
  X,
} from 'lucide-react';
import type {UserRole} from '../../config/routes';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, StudentRecord, ThemeMode} from '../../types';
import type {AdmissionLead} from '../../types/admissionCrm';
import type {
  WaAudienceGroup,
  WaAutomationRule,
  WaCampaign,
  WaConversation,
  WaConversationStatus,
  WaIntegrationConfig,
  WaMessage,
  WaMessageLog,
  WaRuleExecutionHistory,
  WaTemplate,
} from '../../types/whatsapp';
import {resolveTemplateVariables, type WaRecipientCandidate} from '../../utils/whatsappLogic';
import {SelectField, TextInput} from '../ui/FormControls';
import {Button, PageHeader, StatStrip, StatusText} from '../ui/Primitives';
import {
  WhatsAppAutomationsView,
  WhatsAppLogsView,
  WhatsAppSettingsView,
} from './WhatsAppAutomationsAndConfig';
import {
  WhatsAppCampaignsView,
  WhatsAppTemplatesView,
} from './WhatsAppTemplatesAndCampaigns';

interface WhatsAppModuleProps {
  path: string;
  theme: ThemeMode;
  role: UserRole;
  campusId: CampusId;
  students: StudentRecord[];
  leads: AdmissionLead[];
  facultyNames: string[];
  conversations: WaConversation[];
  onConversationsChange: (next: WaConversation[]) => void;
  templates: WaTemplate[];
  onTemplatesChange: (next: WaTemplate[]) => void;
  campaigns: WaCampaign[];
  onCampaignsChange: (next: WaCampaign[]) => void;
  rules: WaAutomationRule[];
  onRulesChange: (next: WaAutomationRule[]) => void;
  logs: WaMessageLog[];
  onLogsChange: (next: WaMessageLog[]) => void;
  ruleHistory: WaRuleExecutionHistory[];
  onRuleHistoryChange: (next: WaRuleExecutionHistory[]) => void;
  config: WaIntegrationConfig;
  onConfigChange: (next: WaIntegrationConfig) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const QUICK_EMOJIS = ['👋', '✅', '🎓', '📅', '📄', '💳', '📌', '🙏', '⚠️', '🎉', '📞', '👍'];
const CHART_COLORS = ['#2563EB', '#0D9488', '#4F46E5', '#D97706', '#DC2626', '#64748B'];
const STAFF_LIST = ['Dr. Anjali Rao', 'Neha Sharma', 'Prof. Arjun Mehta', 'Registrar Desk', 'Accounts Desk'];

export function WhatsAppModule({
  path,
  theme,
  role,
  campusId,
  students,
  leads,
  conversations,
  onConversationsChange,
  templates,
  onTemplatesChange,
  campaigns,
  onCampaignsChange,
  rules,
  onRulesChange,
  logs,
  onLogsChange,
  ruleHistory,
  onRuleHistoryChange,
  config,
  onConfigChange,
  onNavigate,
  onNotify,
}: WhatsAppModuleProps) {
  const isDark = theme === 'dark';
  const gridColor = isDark ? '#293548' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
    border: `1px solid ${gridColor}`,
    borderRadius: '6px',
    fontSize: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
  };

  // Shared inbox UI state
  const [activeId, setActiveId] = useState<string>(conversations[0]?.id ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [inboxFilter, setInboxFilter] = useState<'ALL' | 'UNREAD' | 'ASSIGNED' | WaAudienceGroup>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | WaConversationStatus>('ALL');
  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const [mobilePane, setMobilePane] = useState<'list' | 'chat' | 'info'>('chat');

  // Composer state
  const [composerMode, setComposerMode] = useState<'reply' | 'note'>('reply');
  const [composerText, setComposerText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [selectedTemplateName, setSelectedTemplateName] = useState<string | undefined>(undefined);
  const [replyingTo, setReplyingTo] = useState<WaMessage | null>(null);
  const [newTagInput, setNewTagInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scopedConvos = useMemo(
    () => (campusId === 'all' ? conversations : conversations.filter((c) => c.campusId === campusId)),
    [conversations, campusId],
  );
  const scopedLogs = useMemo(
    () => (campusId === 'all' ? logs : logs.filter((l) => l.campusId === campusId)),
    [logs, campusId],
  );

  // Unified recipient pool for Campaigns & Automation Preview/Testing
  const candidates: WaRecipientCandidate[] = useMemo(() => {
    const stuCandidates: WaRecipientCandidate[] = students.map((s) => {
      const convo = conversations.find((c) => c.linkedStudentId === s.id);
      return {
        id: s.id,
        name: s.name,
        phone: s.phone,
        campusId: s.campusId,
        department: s.department,
        program: s.program,
        semester: s.semester,
        section: s.section,
        admissionStage: s.status === 'Active' ? 'Enrolled' : s.status,
        attendanceRate: s.attendanceRate,
        outstandingFee: Math.max(0, s.feeTotal - s.feePaid),
        consentOptIn: convo ? convo.consentOptIn : s.id !== 'stu-1008',
        type: 'Student',
      };
    });
    const leadCandidates: WaRecipientCandidate[] = leads.map((l) => {
      const convo = conversations.find((c) => c.linkedLeadId === l.id);
      return {
        id: l.id,
        name: l.fullName,
        phone: l.mobile,
        campusId: (l.campusId === 'main' || l.campusId === 'north' || l.campusId === 'science' ? l.campusId : 'main'),
        program: l.program,
        admissionStage: l.stage,
        consentOptIn: convo ? convo.consentOptIn : l.communicationConsent,
        type: 'Lead',
      };
    });
    return [...stuCandidates, ...leadCandidates];
  }, [students, leads, conversations]);

  const appendLogs = (newLogs: WaMessageLog[]) => {
    onLogsChange([...newLogs, ...logs]);
  };

  const appendHistoryAndLogs = (
    newLogs: WaMessageLog[],
    newHist: WaRuleExecutionHistory[],
    triggeredRuleIds: string[],
  ) => {
    onLogsChange([...newLogs, ...logs]);
    onRuleHistoryChange([...newHist, ...ruleHistory]);
    const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    onRulesChange(
      rules.map((r) =>
        triggeredRuleIds.includes(r.id)
          ? {...r, executionCount: r.executionCount + 1, lastExecutedAt: nowStamp}
          : r,
      ),
    );
  };

  // 1. WHATSAPP DASHBOARD
  if (path === '/whatsapp/dashboard') {
    const unreadTotal = scopedConvos.reduce((s, c) => s + c.unread, 0);
    const approvedTemplates = templates.filter((t) => t.approvalStatus === 'Simulated Approved').length;
    const activeRules = rules.filter((r) => r.enabled).length;
    const skippedCount = scopedLogs.filter((l) => l.status === 'Skipped (No Consent)').length;

    const statusData = [
      {name: 'Sent', count: scopedLogs.filter((l) => l.status === 'Simulated Sent').length},
      {name: 'Delivered', count: scopedLogs.filter((l) => l.status === 'Simulated Delivered').length},
      {name: 'Read', count: scopedLogs.filter((l) => l.status === 'Simulated Read').length},
      {name: 'Skipped', count: skippedCount},
    ];
    const sourceData = [
      {name: 'Inbox', value: scopedLogs.filter((l) => l.sourceType === 'Inbox').length},
      {name: 'Campaign', value: scopedLogs.filter((l) => l.sourceType === 'Campaign').length},
      {name: 'Automation', value: scopedLogs.filter((l) => l.sourceType === 'Automation').length},
    ].filter((x) => x.value > 0);

    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'WhatsApp'}, {label: 'Dashboard'}]}
          title="WhatsApp Communication Dashboard"
          description="Monitor shared inbox conversations, template approvals, broadcast campaigns, and automated triggers."
          secondaryActions={
            <Button variant="secondary" onClick={() => onNavigate('/whatsapp/campaigns')}>
              New Campaign
            </Button>
          }
          primaryAction={
            <Button variant="primary" icon={<MessageSquare className="w-4 h-4" />} onClick={() => onNavigate('/whatsapp/inbox')}>
              Open Shared Inbox
            </Button>
          }
        />

        <div className="p-3.5 rounded-lg border border-[var(--info)]/40 bg-[var(--bg-surface)] flex items-start gap-2.5 text-[13px]">
          <Info className="w-4 h-4 text-[var(--info)] shrink-0 mt-0.5" />
          <p className="text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">Demo Simulation Mode:</strong> All message sends, delivery receipts, and template approvals are simulated locally. No real WhatsApp messages are sent and no permanent access tokens are stored in browser storage.
          </p>
        </div>

        <StatStrip
          items={[
            {label: 'Active Conversations', value: String(scopedConvos.length), meta: `${unreadTotal} unread messages`},
            {label: 'Simulated Logs', value: String(scopedLogs.length), meta: `${skippedCount} skipped (no consent)`},
            {label: 'Templates Ready', value: `${approvedTemplates}/${templates.length}`, meta: 'Simulated Approved'},
            {label: 'Active Automations', value: `${activeRules}/${rules.length}`, meta: `${campaigns.length} campaign(s)`},
          ]}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-1">Simulated Delivery Breakdown</h2>
            <p className="text-[12px] text-[var(--text-secondary)] mb-4">Derived from local message audit logs</p>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Messages" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-1">Dispatch by Source</h2>
            <p className="text-[12px] text-[var(--text-secondary)] mb-4">Inbox vs Campaign vs Automation</p>
            <div className="h-[200px]">
              {sourceData.length === 0 ? (
                <p className="h-full flex items-center justify-center text-[13px] text-[var(--text-muted)]">No logs yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={sourceData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={2}>
                      {sourceData.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            {sourceData.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-[12px] text-[var(--text-secondary)]">
                {sourceData.map((entry, idx) => (
                  <span key={entry.name} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{backgroundColor: CHART_COLORS[idx % CHART_COLORS.length]}}
                    />
                    <span>{entry.name}</span>
                    <strong className="font-mono tabular-nums text-[var(--text-primary)]">{entry.value}</strong>
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Recent Simulated Dispatches</h2>
            <Button size="sm" variant="ghost" onClick={() => onNavigate('/whatsapp/logs')}>View All Logs</Button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {scopedLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                <div className="min-w-0">
                  <p className="font-medium text-[var(--text-primary)]">{log.recipientName} <span className="text-[11px] font-mono text-[var(--text-muted)]">· {log.sourceType}</span></p>
                  <p className="text-[12px] text-[var(--text-secondary)] truncate max-w-xl">{log.resolvedText}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">{log.timestamp}</span>
                  <StatusText label={log.status} tone={log.status.includes('Skipped') ? 'warning' : 'success'} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // 2. SHARED INBOX (3-Column Professional Communication Workspace)
  if (path === '/whatsapp/inbox') {
    const allTags = Array.from(new Set(scopedConvos.flatMap((c) => c.tags))).sort();

    const filteredConvos = scopedConvos.filter((c) => {
      if (inboxFilter === 'UNREAD' && c.unread === 0) return false;
      if (inboxFilter === 'ASSIGNED' && !c.assignedStaff.toLowerCase().includes(role === 'Super Admin' ? 'anjali' : 'neha')) return false;
      if (
        inboxFilter !== 'ALL' &&
        inboxFilter !== 'UNREAD' &&
        inboxFilter !== 'ASSIGNED' &&
        c.group !== inboxFilter
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (tagFilter !== 'ALL' && !c.tags.includes(tagFilter)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${c.contactName} ${c.phone} ${c.program ?? ''} ${c.tags.join(' ')} ${c.messages.map((m) => m.text).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const activeConvo =
      filteredConvos.find((c) => c.id === activeId) ??
      conversations.find((c) => c.id === activeId) ??
      filteredConvos[0] ??
      conversations[0];

    const linkedStudent = activeConvo?.linkedStudentId
      ? students.find((s) => s.id === activeConvo.linkedStudentId)
      : undefined;
    const linkedLead = activeConvo?.linkedLeadId
      ? leads.find((l) => l.id === activeConvo.linkedLeadId)
      : undefined;

    const updateActiveConvo = (patch: Partial<WaConversation>) => {
      if (!activeConvo) return;
      onConversationsChange(
        conversations.map((c) => (c.id === activeConvo.id ? {...c, ...patch} : c)),
      );
    };

    const handleSendMessage = () => {
      if (!activeConvo || (!composerText.trim() && !pendingAttachment)) return;
      const nowTime = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
      const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const prefix = replyingTo ? `> Replying to "${replyingTo.text.slice(0, 48)}":\n` : '';
      const finalText = `${prefix}${composerText.trim() || `Shared attachment: ${pendingAttachment}`}`;

      if (composerMode === 'note') {
        const noteMsg: WaMessage = {
          id: `wm-note-${Date.now()}`,
          direction: 'note',
          text: finalText,
          timestamp: nowTime,
          attachmentName: pendingAttachment ?? undefined,
          senderName: role,
        };
        updateActiveConvo({
          messages: [...activeConvo.messages, noteMsg],
          lastTimestamp: 'Just now',
        });
        onNotify('Added internal team note.', 'info');
      } else {
        const blocked = config.enforceOptInConsent && !activeConvo.consentOptIn && !selectedTemplateName;
        const deliveryStatus = blocked ? 'Skipped (No Consent)' : 'Simulated Sent';
        const outMsg: WaMessage = {
          id: `wm-out-${Date.now()}`,
          direction: 'out',
          text: finalText,
          timestamp: nowTime,
          status: deliveryStatus,
          templateName: selectedTemplateName,
          attachmentName: pendingAttachment ?? undefined,
          senderName: role,
        };
        updateActiveConvo({
          unread: 0,
          messages: [...activeConvo.messages, outMsg],
          lastTimestamp: 'Just now',
        });
        appendLogs([
          {
            id: `wlog-inb-${Date.now()}`,
            timestamp: nowStamp,
            recipientName: activeConvo.contactName,
            phone: activeConvo.phone,
            channel: 'WhatsApp (Simulated Demo)',
            sourceType: 'Inbox',
            sourceName: 'Shared Inbox',
            templateName: selectedTemplateName,
            resolvedText: finalText,
            status: deliveryStatus,
            consentVerified: activeConvo.consentOptIn,
            campusId: activeConvo.campusId,
          },
        ]);
        onNotify(
          blocked
            ? `Message recorded as Skipped (No Consent) for ${activeConvo.contactName}.`
            : `Simulated WhatsApp send to ${activeConvo.contactName}.`,
          blocked ? 'info' : 'success',
        );
      }

      setComposerText('');
      setPendingAttachment(null);
      setSelectedTemplateName(undefined);
      setReplyingTo(null);
      setShowEmojiPicker(false);
      setShowTemplatePicker(false);
    };

    const insertTemplate = (tpl: WaTemplate) => {
      const mergedVars: Record<string, string> = {
        ...tpl.sampleValues,
        name: linkedStudent?.name ?? activeConvo?.contactName ?? tpl.sampleValues.name ?? '',
        roll_no: linkedStudent?.rollNo ?? tpl.sampleValues.roll_no ?? '',
        program: activeConvo?.program ?? linkedStudent?.program ?? linkedLead?.program ?? tpl.sampleValues.program ?? '',
        percentage: linkedStudent ? String(linkedStudent.attendanceRate) : tpl.sampleValues.percentage ?? '',
        amount: linkedStudent
          ? `₹${Math.max(0, linkedStudent.feeTotal - linkedStudent.feePaid).toLocaleString('en-IN')}`
          : tpl.sampleValues.amount ?? '',
      };
      setComposerText(resolveTemplateVariables(tpl.body, mergedVars));
      setSelectedTemplateName(tpl.name);
      setComposerMode('reply');
      setShowTemplatePicker(false);
    };

    const handleAddTag = () => {
      const tag = newTagInput.trim();
      if (!tag || !activeConvo) return;
      if (!activeConvo.tags.includes(tag)) {
        updateActiveConvo({tags: [...activeConvo.tags, tag]});
      }
      setNewTagInput('');
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setPendingAttachment(`${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
      e.target.value = '';
    };

    return (
      <div className="space-y-4">
        <PageHeader
          breadcrumbs={[{label: 'WhatsApp'}, {label: 'Shared Inbox'}]}
          title="Shared WhatsApp Inbox"
          description="Three-column team workspace for admission enquiries, students, parents, and faculty. Simulated delivery only."
        />

        {/* Mobile pane switcher */}
        <div className="flex lg:hidden gap-1 p-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)]">
          {(['list', 'chat', 'info'] as const).map((pane) => (
            <button
              key={pane}
              type="button"
              onClick={() => setMobilePane(pane)}
              className={`flex-1 py-1.5 text-[12px] font-medium rounded-md capitalize ${
                mobilePane === pane ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              {pane === 'list' ? 'Conversations' : pane === 'chat' ? 'Messages' : 'Contact Info'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden min-h-[640px]">
          {/* LEFT PANEL: Search, Filters & Conversation List */}
          <aside className={`${mobilePane === 'list' ? 'flex' : 'hidden'} lg:flex flex-col lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[var(--border-default)] min-w-0`}>
            <div className="p-3 border-b border-[var(--border-default)] space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search conversations..."
                  className="w-full h-8 pl-8 pr-2.5 text-[12px] rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['ALL', 'All'],
                    ['UNREAD', 'Unread'],
                    ['ASSIGNED', 'Assigned'],
                    ['Admission Enquiry', 'Enquiries'],
                    ['Student', 'Students'],
                    ['Parent', 'Parents'],
                    ['Faculty', 'Faculty'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setInboxFilter(key)}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                      inboxFilter === key
                        ? 'bg-[var(--primary)] text-white'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  aria-label="Filter by conversation status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | WaConversationStatus)}
                  className="h-7 px-1.5 text-[11px] rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Open">Open</option>
                  <option value="Pending">Pending</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Bot Handled">Bot Handled</option>
                </select>
                <select
                  aria-label="Filter by tag"
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                  className="h-7 px-1.5 text-[11px] rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]"
                >
                  <option value="ALL">All Tags</option>
                  {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)] gv-scroll max-h-[540px]">
              {filteredConvos.length === 0 ? (
                <p className="p-6 text-center text-[12px] text-[var(--text-muted)]">No conversations match filters.</p>
              ) : (
                filteredConvos.map((c) => {
                  const isActive = activeConvo?.id === c.id;
                  const lastMsg = c.messages[c.messages.length - 1];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveId(c.id);
                        setMobilePane('chat');
                        onConversationsChange(conversations.map((x) => (x.id === c.id ? {...x, unread: 0} : x)));
                      }}
                      className={`w-full px-3.5 py-3 text-left transition-colors ${
                        isActive ? 'bg-[var(--primary-light)]/50' : 'hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">{c.contactName}</span>
                        <span className="text-[10px] text-[var(--text-muted)] shrink-0">{c.lastTimestamp}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1 mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        <span className="truncate">{c.group} · {c.status}</span>
                        {!c.consentOptIn && <span className="text-[var(--warning)] font-medium shrink-0">Opt-Out</span>}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p className="text-[12px] text-[var(--text-muted)] truncate">{lastMsg?.text ?? '—'}</p>
                        {c.unread > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--primary)] text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
                            {c.unread}
                          </span>
                        )}
                      </div>
                      {c.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {c.tags.slice(0, 2).map((tag) => (
                            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* CENTER PANEL: Message History & Composer */}
          <section className={`${mobilePane === 'chat' ? 'flex' : 'hidden'} lg:flex flex-col lg:col-span-6 border-b lg:border-b-0 lg:border-r border-[var(--border-default)] min-w-0`}>
            {activeConvo ? (
              <>
                <div className="px-4 py-3 border-b border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[14px] font-semibold truncate">{activeConvo.contactName}</p>
                      <StatusText
                        label={activeConvo.status}
                        tone={activeConvo.status === 'Resolved' ? 'success' : activeConvo.status === 'Pending' ? 'warning' : 'info'}
                        showIcon={false}
                      />
                    </div>
                    <p className="text-[11px] font-mono text-[var(--text-secondary)] truncate">
                      {activeConvo.phone} · {activeConvo.group}
                    </p>
                  </div>
                  <select
                    aria-label="Conversation status"
                    value={activeConvo.status}
                    onChange={(e) => {
                      const next = e.target.value as WaConversationStatus;
                      updateActiveConvo({status: next});
                      onNotify(`Marked conversation as ${next}.`, 'info');
                    }}
                    className="h-8 px-2 text-[12px] rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)]"
                  >
                    <option value="Open">Open</option>
                    <option value="Pending">Pending</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Bot Handled">Bot Handled</option>
                  </select>
                </div>

                {!activeConvo.consentOptIn && (
                  <div className="px-4 py-2 bg-[var(--warning)]/10 border-b border-[var(--warning)]/30 flex items-center gap-2 text-[11px] text-[var(--warning)]">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>This contact has opted out. Outbound non-template replies will be logged as Skipped (No Consent).</span>
                  </div>
                )}

                <div className="flex-1 p-4 space-y-3 overflow-y-auto gv-scroll bg-[var(--bg-elevated)]/40 max-h-[430px]">
                  {activeConvo.messages.map((m) => {
                    if (m.direction === 'note') {
                      return (
                        <div key={m.id} className="mx-auto max-w-[90%] rounded-lg px-3.5 py-2.5 text-[12px] border border-[var(--warning)]/40 bg-[var(--warning)]/10 text-[var(--text-primary)]">
                          <div className="flex items-center gap-1.5 font-semibold text-[var(--warning)] mb-0.5 text-[11px]">
                            <StickyNote className="w-3.5 h-3.5" />
                            <span>Internal Note · {m.senderName}</span>
                          </div>
                          <p className="whitespace-pre-wrap">{m.text}</p>
                          <p className="text-[10px] text-[var(--text-muted)] mt-1">{m.timestamp}</p>
                        </div>
                      );
                    }
                    const isOut = m.direction === 'out';
                    return (
                      <div key={m.id} className={`group flex ${isOut ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[82%] rounded-lg px-3.5 py-2.5 text-[13px] border space-y-1 ${
                          isOut
                            ? 'bg-[var(--primary)] text-white border-transparent'
                            : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-default)]'
                        }`}>
                          {m.templateName && (
                            <p className={`text-[10px] font-mono ${isOut ? 'text-white/80' : 'text-[var(--text-muted)]'}`}>
                              Template: {m.templateName}
                            </p>
                          )}
                          <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                          {m.attachmentName && (
                            <div className={`inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded ${isOut ? 'bg-white/15' : 'bg-[var(--bg-elevated)]'}`}>
                              <Paperclip className="w-3 h-3" />
                              <span>{m.attachmentName}</span>
                            </div>
                          )}
                          <div className={`flex items-center justify-between gap-3 pt-0.5 text-[10px] ${isOut ? 'text-white/80' : 'text-[var(--text-muted)]'}`}>
                            <span>{m.timestamp}{m.status ? ` · ${m.status}` : ''}</span>
                            <div className="flex items-center gap-1.5">
                              {isOut && (m.status === 'Simulated Read' || m.status === 'Simulated Delivered' ? (
                                <CheckCheck className="w-3 h-3" />
                              ) : (
                                <Check className="w-3 h-3" />
                              ))}
                              <button
                                type="button"
                                aria-label="Reply to message"
                                onClick={() => {
                                  setReplyingTo(m);
                                  setComposerMode('reply');
                                }}
                                className="opacity-70 hover:opacity-100"
                              >
                                <Reply className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Composer */}
                <div className="p-3 border-t border-[var(--border-default)] space-y-2 relative">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex rounded-md border border-[var(--border-default)] overflow-hidden text-[11px]">
                      <button
                        type="button"
                        onClick={() => setComposerMode('reply')}
                        className={`px-2.5 py-1 font-medium ${composerMode === 'reply' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'}`}
                      >
                        Simulated Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => setComposerMode('note')}
                        className={`px-2.5 py-1 font-medium ${composerMode === 'note' ? 'bg-[var(--warning)] text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'}`}
                      >
                        Internal Note
                      </button>
                    </div>
                    {selectedTemplateName && (
                      <span className="text-[11px] font-mono text-[var(--primary)] inline-flex items-center gap-1">
                        {selectedTemplateName}
                        <button type="button" onClick={() => setSelectedTemplateName(undefined)}><X className="w-3 h-3" /></button>
                      </span>
                    )}
                  </div>

                  {replyingTo && (
                    <div className="px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] border-l-2 border-[var(--primary)] flex items-center justify-between text-[11px] gap-2">
                      <span className="truncate text-[var(--text-secondary)]">Replying to: "{replyingTo.text}"</span>
                      <button type="button" onClick={() => setReplyingTo(null)}><X className="w-3.5 h-3.5" /></button>
                    </div>
                  )}

                  {pendingAttachment && (
                    <div className="px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)] inline-flex items-center gap-1.5 text-[11px]">
                      <Paperclip className="w-3 h-3" />
                      <span>{pendingAttachment}</span>
                      <button type="button" onClick={() => setPendingAttachment(null)}><X className="w-3 h-3" /></button>
                    </div>
                  )}

                  {showEmojiPicker && (
                    <div className="absolute bottom-24 left-3 z-20 p-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-md flex flex-wrap gap-1 w-52">
                      {QUICK_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            setComposerText((prev) => `${prev}${em}`);
                            setShowEmojiPicker(false);
                          }}
                          className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] text-[16px]"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  {showTemplatePicker && (
                    <div className="absolute bottom-24 left-12 z-20 w-72 max-h-60 overflow-y-auto rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-md divide-y divide-[var(--border-subtle)] gv-scroll">
                      <div className="px-3 py-2 text-[11px] font-semibold text-[var(--text-secondary)] bg-[var(--bg-elevated)]">
                        Insert Demo Template
                      </div>
                      {templates.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => insertTemplate(tpl)}
                          className="w-full px-3 py-2 text-left hover:bg-[var(--bg-hover)]"
                        >
                          <p className="text-[12px] font-semibold">{tpl.label}</p>
                          <p className="text-[11px] text-[var(--text-muted)] line-clamp-1">{tpl.body}</p>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-end gap-2">
                    <div className="flex items-center gap-0.5 pb-1">
                      <button
                        type="button"
                        aria-label="Emoji picker"
                        onClick={() => {
                          setShowEmojiPicker((p) => !p);
                          setShowTemplatePicker(false);
                        }}
                        className="p-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                      >
                        <Smile className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Attach file"
                        onClick={() => fileInputRef.current?.click()}
                        className="p-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                      >
                        <Paperclip className="w-4 h-4" />
                      </button>
                      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />
                      <button
                        type="button"
                        aria-label="Select template"
                        onClick={() => {
                          setShowTemplatePicker((p) => !p);
                          setShowEmojiPicker(false);
                        }}
                        className="p-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={composerText}
                      onChange={(e) => setComposerText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder={composerMode === 'note' ? 'Write an internal note for staff...' : 'Type a simulated WhatsApp reply...'}
                      className="flex-1 px-3 py-2 text-[13px] rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--primary)]"
                    />
                    <Button
                      variant={composerMode === 'note' ? 'secondary' : 'primary'}
                      icon={<Send className="w-4 h-4" />}
                      onClick={handleSendMessage}
                    >
                      {composerMode === 'note' ? 'Note' : 'Send'}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-10 text-center text-[13px] text-[var(--text-muted)]">Select a conversation to view history.</div>
            )}
          </section>

          {/* RIGHT PANEL: Contact Info & Linked Student/Lead Summary */}
          <aside className={`${mobilePane === 'info' ? 'block' : 'hidden'} lg:block lg:col-span-3 p-4 space-y-5 overflow-y-auto gv-scroll max-h-[640px]`}>
            {activeConvo ? (
              <>
                <div className="space-y-2 pb-4 border-b border-[var(--border-subtle)]">
                  <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">{activeConvo.contactName}</h3>
                  <p className="text-[12px] font-mono text-[var(--text-secondary)]">{activeConvo.phone}</p>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    {activeConvo.group} · {CAMPUSES.find((c) => c.id === activeConvo.campusId)?.name ?? activeConvo.campusId}
                  </p>
                  <label className="pt-1 flex items-center gap-2 text-[12px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeConvo.consentOptIn}
                      onChange={(e) => {
                        updateActiveConvo({consentOptIn: e.target.checked});
                        onNotify(`Updated WhatsApp opt-in consent to ${e.target.checked ? 'Opted In' : 'Opted Out'}.`, 'info');
                      }}
                    />
                    <span>WhatsApp Opt-In Consent</span>
                  </label>
                </div>

                {/* Linked Student / Lead */}
                <div className="space-y-2.5 pb-4 border-b border-[var(--border-subtle)] text-[12px]">
                  <p className="font-semibold text-[var(--text-secondary)] uppercase tracking-wide text-[11px]">Linked Record</p>
                  {linkedStudent ? (
                    <div className="p-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[13px]">{linkedStudent.name}</span>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/students/${linkedStudent.id}`)}
                          className="text-[var(--primary)] inline-flex items-center gap-1 hover:underline"
                        >
                          Profile <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="font-mono text-[var(--text-muted)]">{linkedStudent.rollNo} · {linkedStudent.semester}</p>
                      <p><span className="text-[var(--text-secondary)]">Program:</span> {linkedStudent.program}</p>
                      <p><span className="text-[var(--text-secondary)]">Admission:</span> {linkedStudent.status}</p>
                      <p>
                        <span className="text-[var(--text-secondary)]">Attendance:</span>{' '}
                        <strong className={linkedStudent.attendanceRate < 75 ? 'text-[var(--danger)]' : 'text-[var(--success)]'}>
                          {linkedStudent.attendanceRate.toFixed(1)}%
                        </strong>
                      </p>
                      <p>
                        <span className="text-[var(--text-secondary)]">Pending Fees:</span>{' '}
                        <strong className="font-mono">
                          ₹{Math.max(0, linkedStudent.feeTotal - linkedStudent.feePaid).toLocaleString('en-IN')}
                        </strong>
                      </p>
                    </div>
                  ) : linkedLead ? (
                    <div className="p-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[13px]">{linkedLead.fullName}</span>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/admissions/leads/${linkedLead.id}`)}
                          className="text-[var(--primary)] inline-flex items-center gap-1 hover:underline"
                        >
                          Lead <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                      <p><span className="text-[var(--text-secondary)]">Program:</span> {linkedLead.program}</p>
                      <p><span className="text-[var(--text-secondary)]">Admission Stage:</span> {linkedLead.stage}</p>
                      <p><span className="text-[var(--text-secondary)]">Source:</span> {linkedLead.source}</p>
                      <p><span className="text-[var(--text-secondary)]">Assigned:</span> {activeConvo.assignedStaff}</p>
                    </div>
                  ) : (
                    <div className="space-y-1 text-[var(--text-secondary)]">
                      <p><strong className="text-[var(--text-primary)]">Program:</strong> {activeConvo.program ?? '—'}</p>
                      <p><strong className="text-[var(--text-primary)]">Status:</strong> {activeConvo.admissionStatus ?? 'Active'}</p>
                    </div>
                  )}
                </div>

                {/* Assigned Staff */}
                <div className="space-y-2 pb-4 border-b border-[var(--border-subtle)]">
                  <p className="font-semibold text-[var(--text-secondary)] uppercase tracking-wide text-[11px]">Assigned Staff</p>
                  <SelectField
                    value={activeConvo.assignedStaff}
                    onChange={(e) => {
                      updateActiveConvo({assignedStaff: e.target.value});
                      onNotify(`Assigned conversation to ${e.target.value}.`, 'info');
                    }}
                  >
                    {STAFF_LIST.map((staff) => (
                      <option key={staff} value={staff}>{staff}</option>
                    ))}
                  </SelectField>
                </div>

                {/* Conversation Tags */}
                <div className="space-y-2">
                  <p className="font-semibold text-[var(--text-secondary)] uppercase tracking-wide text-[11px] inline-flex items-center gap-1.5">
                    <Tag className="w-3 h-3" /> Conversation Tags
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeConvo.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[11px]"
                      >
                        {tag}
                        <button
                          type="button"
                          aria-label={`Remove tag ${tag}`}
                          onClick={() => updateActiveConvo({tags: activeConvo.tags.filter((t) => t !== tag)})}
                          className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5 pt-1">
                    <TextInput
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddTag();
                      }}
                      placeholder="Add tag..."
                    />
                    <Button size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleAddTag}>
                      Add
                    </Button>
                  </div>
                </div>
              </>
            ) : null}
          </aside>
        </div>
      </div>
    );
  }

  // 3. MESSAGE TEMPLATES
  if (path === '/whatsapp/templates') {
    return (
      <WhatsAppTemplatesView
        templates={templates}
        onTemplatesChange={onTemplatesChange}
        onNotify={onNotify}
      />
    );
  }

  // 4. CAMPAIGN MANAGEMENT
  if (path === '/whatsapp/campaigns') {
    return (
      <WhatsAppCampaignsView
        campaigns={campaigns}
        onCampaignsChange={onCampaignsChange}
        templates={templates}
        candidates={candidates}
        enforceOptInConsent={config.enforceOptInConsent}
        onAppendLogs={appendLogs}
        onNotify={onNotify}
      />
    );
  }

  // 5. AUTOMATION RULES
  if (path === '/whatsapp/automations') {
    return (
      <WhatsAppAutomationsView
        rules={rules}
        onRulesChange={onRulesChange}
        templates={templates}
        candidates={candidates}
        history={ruleHistory}
        onAppendHistoryAndLogs={appendHistoryAndLogs}
        enforceOptInConsent={config.enforceOptInConsent}
        onNotify={onNotify}
      />
    );
  }

  // 6. WHATSAPP CONFIGURATION
  if (path === '/whatsapp/settings') {
    return (
      <WhatsAppSettingsView
        config={config}
        onConfigChange={onConfigChange}
        onNotify={onNotify}
      />
    );
  }

  // 7. MESSAGE LOGS
  return <WhatsAppLogsView logs={scopedLogs} />;
}
