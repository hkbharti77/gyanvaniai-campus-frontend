import {useState} from 'react';
import {
  Bot,
  Code2,
  Eye,
  MessageSquare,
  Monitor,
  Plus,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  AiAssistantConfig,
  AiConversationThread,
  AiKnowledgeCategory,
  AiWidgetConfig,
} from '../../types/aiAssistant';
import {AI_BACKEND_INTEGRATION_CONTRACTS} from '../../utils/aiAssistantLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Drawer, PageHeader, StatusText} from '../ui/Primitives';

export function AiInstructionsView({
  config,
  onConfigChange,
  onNavigate,
  onNotify,
}: {
  config: AiAssistantConfig;
  onConfigChange: (next: AiAssistantConfig) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader
        breadcrumbs={[{label: 'AI Assistant'}, {label: 'AI Instructions'}]}
        title="AI Instructions & Guardrails"
        description="Define tone, institutional context, privacy rules, and fallback behavior for the campus assistant."
        secondaryActions={
          <Button variant="secondary" onClick={() => onNavigate('/ai/playground')}>
            Test in Playground
          </Button>
        }
        primaryAction={
          <Button variant="primary" onClick={() => onNotify('Saved AI instructions and guardrails.')}>
            Save Instructions
          </Button>
        }
      />

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Response Tone">
            <SelectField
              value={config.tone}
              onChange={(e) => onConfigChange({...config, tone: e.target.value as AiAssistantConfig['tone']})}
            >
              <option value="Professional & Warm">Professional & Warm</option>
              <option value="Formal Academic">Formal Academic</option>
              <option value="Concise Support">Concise Support</option>
              <option value="Friendly Mentor">Friendly Mentor</option>
            </SelectField>
          </FormField>
          <FormField label="Language">
            <SelectField
              value={config.language}
              onChange={(e) => onConfigChange({...config, language: e.target.value})}
            >
              <option value="English (India)">English (India)</option>
              <option value="English (US)">English (US)</option>
              <option value="Hindi">Hindi</option>
              <option value="Bilingual (English + Hindi)">Bilingual (English + Hindi)</option>
            </SelectField>
          </FormField>
        </div>

        <FormField label="Institution Context">
          <TextArea
            rows={2}
            value={config.institutionContext}
            onChange={(e) => onConfigChange({...config, institutionContext: e.target.value})}
          />
        </FormField>

        <FormField label="System Instructions">
          <TextArea
            rows={5}
            value={config.systemInstructions}
            onChange={(e) => onConfigChange({...config, systemInstructions: e.target.value})}
          />
        </FormField>

        <FormField label="Fallback Response (when confidence < threshold)">
          <TextArea
            rows={3}
            value={config.fallbackResponse}
            onChange={(e) => onConfigChange({...config, fallbackResponse: e.target.value})}
          />
        </FormField>
      </div>
    </div>
  );
}

export function AiHistoryView({
  threads,
  onThreadsChange,
  onOpenThread,
  onNotify,
}: {
  threads: AiConversationThread[];
  onThreadsChange: (next: AiConversationThread[]) => void;
  onOpenThread: (threadId: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [inspectThread, setInspectThread] = useState<AiConversationThread | null>(null);

  const columns: DataTableColumn<AiConversationThread>[] = [
    {key: 'title', label: 'Conversation', minWidth: 220, render: (r) => <span className="font-medium">{r.title}</span>},
    {
      key: 'userName',
      label: 'User',
      minWidth: 160,
      render: (r) => (
        <div>
          <p className="text-[13px]">{r.userName}</p>
          <p className="text-[11px] text-[var(--text-muted)]">{r.userRole}</p>
        </div>
      ),
    },
    {key: 'messages', label: 'Messages', align: 'right', minWidth: 90, render: (r) => <span className="font-mono tabular-nums">{r.messages.length}</span>},
    {
      key: 'handoverStatus',
      label: 'Handover',
      minWidth: 120,
      render: (r) => (
        <StatusText
          label={r.handoverStatus}
          tone={r.handoverStatus === 'Requested' ? 'warning' : r.handoverStatus === 'Assigned' ? 'info' : 'neutral'}
          showIcon={r.handoverStatus !== 'None'}
        />
      ),
    },
    {key: 'updatedAt', label: 'Last Active', minWidth: 140, render: (r) => <span className="font-mono text-[12px]">{r.updatedAt}</span>},
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'AI Assistant'}, {label: 'Conversation History'}]}
        title="Conversation History"
        description="Review saved assistant threads, citations, feedback signals, and human handover requests."
      />
      <DataTable
        tableId="ai-conversation-history"
        data={threads}
        columns={columns}
        searchPlaceholder="Search threads or users..."
        searchAccessor={(r) => `${r.title} ${r.userName} ${r.messages.map((m) => m.content).join(' ')}`}
        onRowClick={(row) => setInspectThread(row)}
        rowActions={[
          {
            label: 'Inspect Transcript',
            icon: <Eye className="w-3.5 h-3.5" />,
            onClick: (row) => setInspectThread(row),
          },
          {
            label: 'Open in Playground',
            icon: <MessageSquare className="w-3.5 h-3.5" />,
            onClick: (row) => onOpenThread(row.id),
          },
          {
            label: 'Delete Thread',
            danger: true,
            icon: <Trash2 className="w-3.5 h-3.5" />,
            onClick: (row) => {
              onThreadsChange(threads.filter((t) => t.id !== row.id));
              onNotify(`Deleted thread "${row.title}".`, 'info');
            },
          },
        ]}
        exportFileName="ai-conversation-history.csv"
      />

      <Drawer
        open={Boolean(inspectThread)}
        onClose={() => setInspectThread(null)}
        title={inspectThread?.title ?? 'Transcript'}
        subtitle={inspectThread ? `${inspectThread.userName} (${inspectThread.userRole}) · ${inspectThread.updatedAt}` : ''}
        footer={
          inspectThread ? (
            <>
              {inspectThread.handoverStatus === 'Requested' && (
                <Button
                  variant="secondary"
                  icon={<UserCheck className="w-4 h-4" />}
                  onClick={() => {
                    onThreadsChange(
                      threads.map((t) => (t.id === inspectThread.id ? {...t, handoverStatus: 'Assigned'} : t)),
                    );
                    setInspectThread({...inspectThread, handoverStatus: 'Assigned'});
                    onNotify('Assigned handover request to Campus Helpdesk.', 'info');
                  }}
                >
                  Mark Assigned
                </Button>
              )}
              <Button variant="primary" onClick={() => onOpenThread(inspectThread.id)}>
                Open in Playground
              </Button>
            </>
          ) : undefined
        }
      >
        <div className="space-y-3">
          {inspectThread?.messages.map((m) => (
            <div
              key={m.id}
              className={`p-3 rounded-lg border text-[13px] ${
                m.role === 'user'
                  ? 'bg-[var(--primary-light)]/50 border-[var(--primary)]/20'
                  : 'bg-[var(--bg-elevated)] border-[var(--border-default)]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1">
                <span className="font-semibold uppercase">{m.role}</span>
                <span className="font-mono">{m.timestamp}</span>
              </div>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.sources && m.sources.length > 0 && (
                <p className="text-[11px] text-[var(--primary)] mt-1.5">
                  Sources: {m.sources.map((s) => s.title).join(', ')}
                </p>
              )}
            </div>
          ))}
        </div>
      </Drawer>
    </div>
  );
}

export function AiConfigurationView({
  config,
  onConfigChange,
  categories,
  onNotify,
}: {
  config: AiAssistantConfig;
  onConfigChange: (next: AiAssistantConfig) => void;
  categories: AiKnowledgeCategory[];
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const toggleCategory = (catId: string) => {
    const exists = config.enabledCategoryIds.includes(catId);
    onConfigChange({
      ...config,
      enabledCategoryIds: exists
        ? config.enabledCategoryIds.filter((id) => id !== catId)
        : [...config.enabledCategoryIds, catId],
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'AI Assistant'}, {label: 'Configuration'}]}
        title="AI Configuration & Backend Contracts"
        description="Configure assistant persona, confidence threshold, handover rules, and review integration contracts for FastAPI, Spring Boot, LangChain4j, and RAG services."
      />

      <div className="p-4 rounded-lg border border-[var(--info)]/40 bg-[var(--bg-surface)] flex items-start gap-3 text-[13px]">
        <ShieldCheck className="w-5 h-5 text-[var(--info)] shrink-0 mt-0.5" />
        <p className="text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)]">Client Security Policy:</strong> No LLM provider API keys are exposed or stored in browser code or localStorage. Production RAG and tool-calling requests must execute exclusively through server-side services.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
          <h2 className="text-[15px] font-semibold">Assistant Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <FormField label="Assistant Name">
                <TextInput value={config.assistantName} onChange={(e) => onConfigChange({...config, assistantName: e.target.value})} />
              </FormField>
            </div>
            <FormField label="Avatar Initials">
              <TextInput maxLength={3} value={config.avatarInitials} onChange={(e) => onConfigChange({...config, avatarInitials: e.target.value.toUpperCase()})} />
            </FormField>
          </div>

          <FormField label="Welcome Message">
            <TextArea rows={2} value={config.welcomeMessage} onChange={(e) => onConfigChange({...config, welcomeMessage: e.target.value})} />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Language">
              <SelectField value={config.language} onChange={(e) => onConfigChange({...config, language: e.target.value})}>
                <option value="English (India)">English (India)</option>
                <option value="English (US)">English (US)</option>
                <option value="Hindi">Hindi</option>
              </SelectField>
            </FormField>
            <FormField label="Tone">
              <SelectField value={config.tone} onChange={(e) => onConfigChange({...config, tone: e.target.value as AiAssistantConfig['tone']})}>
                <option value="Professional & Warm">Professional & Warm</option>
                <option value="Formal Academic">Formal Academic</option>
                <option value="Concise Support">Concise Support</option>
                <option value="Friendly Mentor">Friendly Mentor</option>
              </SelectField>
            </FormField>
          </div>

          <FormField label="Institution Context">
            <TextArea rows={2} value={config.institutionContext} onChange={(e) => onConfigChange({...config, institutionContext: e.target.value})} />
          </FormField>
          <FormField label="Instructions">
            <TextArea rows={3} value={config.systemInstructions} onChange={(e) => onConfigChange({...config, systemInstructions: e.target.value})} />
          </FormField>
          <FormField label="Fallback Response">
            <TextArea rows={2} value={config.fallbackResponse} onChange={(e) => onConfigChange({...config, fallbackResponse: e.target.value})} />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
            <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={config.humanHandoverEnabled}
                onChange={(e) => onConfigChange({...config, humanHandoverEnabled: e.target.checked})}
              />
              <span>Enable Human Handover escalation</span>
            </label>
            <FormField label="Handover Contact">
              <TextInput value={config.handoverContact} onChange={(e) => onConfigChange({...config, handoverContact: e.target.value})} />
            </FormField>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-[var(--text-secondary)]">Retrieval Confidence Threshold</span>
              <span className="font-mono font-semibold">{config.confidenceThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.9}
              step={0.05}
              value={config.confidenceThreshold}
              onChange={(e) => onConfigChange({...config, confidenceThreshold: Number(e.target.value)})}
              className="w-full accent-[var(--primary)]"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <p className="text-[12px] font-semibold text-[var(--text-secondary)]">Enabled Knowledge Categories</p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const active = config.enabledCategoryIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-md text-[12px] border transition-colors ${
                      active
                        ? 'bg-[var(--primary)] text-white border-transparent'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-end">
            <Button variant="primary" onClick={() => onNotify('Saved AI configuration locally (no API keys stored).')}>
              Save Configuration
            </Button>
          </div>
        </section>

        <section className="xl:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[var(--primary)]" />
            <h2 className="text-[15px] font-semibold">Future Integration Contracts</h2>
          </div>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Ready-to-connect backend REST interfaces for FastAPI, Spring Boot, LangChain4j, and vector RAG pipelines.
          </p>
          <div className="space-y-3">
            {AI_BACKEND_INTEGRATION_CONTRACTS.map((c) => (
              <div key={c.endpoint} className="p-3.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-1">
                <p className="text-[12px] font-semibold text-[var(--text-primary)]">{c.stack}</p>
                <p className="text-[11px] font-mono text-[var(--primary)] break-all">{c.endpoint}</p>
                <p className="text-[12px] text-[var(--text-secondary)]">{c.description}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

const COLOR_SWATCHES = ['#2563EB', '#0D9488', '#4F46E5', '#DC2626', '#D97706', '#0F172A'];

export function AiWidgetCustomizerView({
  widget,
  onWidgetChange,
  onNotify,
}: {
  widget: AiWidgetConfig;
  onWidgetChange: (next: AiWidgetConfig) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [newQuickReply, setNewQuickReply] = useState('');
  const [previewInput, setPreviewInput] = useState('');
  const [previewMessages, setPreviewMessages] = useState<Array<{role: 'bot' | 'user'; text: string}>>([]);

  const isDarkPreview = widget.appearance === 'dark';

  const sendPreviewMessage = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setPreviewMessages((prev) => [
      ...prev,
      {role: 'user', text: clean},
      {role: 'bot', text: `Demo preview response to "${clean}". Connect the live Playground or backend RAG API for grounded answers.`},
    ]);
    setPreviewInput('');
  };

  const LauncherIcon =
    widget.launcherIcon === 'sparkle' ? Sparkles : widget.launcherIcon === 'message' ? MessageSquare : Bot;

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'AI Assistant'}, {label: 'Widget Customization'}]}
        title="Chat Widget Customization"
        description="Customize the embeddable campus assistant widget with live responsive preview."
        primaryAction={
          <Button variant="primary" onClick={() => onNotify('Saved chat widget customization.')}>
            Save Widget
          </Button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
          <h2 className="text-[15px] font-semibold">Appearance & Behavior</h2>

          <div className="space-y-2">
            <label className="text-[12px] font-medium text-[var(--text-secondary)]">Theme Color</label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Color ${hex}`}
                  onClick={() => onWidgetChange({...widget, themeColor: hex})}
                  className={`w-7 h-7 rounded-full border-2 ${widget.themeColor === hex ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'}`}
                  style={{backgroundColor: hex}}
                />
              ))}
              <input
                type="color"
                aria-label="Custom theme color"
                value={widget.themeColor}
                onChange={(e) => onWidgetChange({...widget, themeColor: e.target.value})}
                className="w-8 h-8 rounded cursor-pointer border border-[var(--border-default)] bg-transparent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <FormField label="Header Title">
                <TextInput value={widget.headerTitle} onChange={(e) => onWidgetChange({...widget, headerTitle: e.target.value})} />
              </FormField>
            </div>
            <FormField label="Avatar Label">
              <TextInput maxLength={3} value={widget.avatarLabel} onChange={(e) => onWidgetChange({...widget, avatarLabel: e.target.value.toUpperCase()})} />
            </FormField>
          </div>

          <FormField label="Welcome Message">
            <TextArea rows={2} value={widget.welcomeMessage} onChange={(e) => onWidgetChange({...widget, welcomeMessage: e.target.value})} />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Position">
              <SelectField value={widget.position} onChange={(e) => onWidgetChange({...widget, position: e.target.value as AiWidgetConfig['position']})}>
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
              </SelectField>
            </FormField>
            <FormField label="Launcher Icon">
              <SelectField value={widget.launcherIcon} onChange={(e) => onWidgetChange({...widget, launcherIcon: e.target.value as AiWidgetConfig['launcherIcon']})}>
                <option value="bot">Bot</option>
                <option value="sparkle">Sparkle</option>
                <option value="message">Message</option>
              </SelectField>
            </FormField>
            <div className="sm:col-span-2">
              <FormField label="Appearance">
                <SelectField value={widget.appearance} onChange={(e) => onWidgetChange({...widget, appearance: e.target.value as AiWidgetConfig['appearance']})}>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                  <option value="auto">Auto</option>
                </SelectField>
              </FormField>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={widget.showBranding}
              onChange={(e) => onWidgetChange({...widget, showBranding: e.target.checked})}
            />
            <span>Show "Powered by GyanVaniAI" branding</span>
          </label>

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <p className="text-[12px] font-semibold text-[var(--text-secondary)]">Quick Replies</p>
            <div className="space-y-1.5">
              {widget.quickReplies.map((qr, i) => (
                <div key={`${qr}-${i}`} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[12px]">
                  <span className="truncate">{qr}</span>
                  <button
                    type="button"
                    aria-label="Remove quick reply"
                    onClick={() => onWidgetChange({...widget, quickReplies: widget.quickReplies.filter((_, idx) => idx !== i)})}
                    className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <TextInput
                value={newQuickReply}
                onChange={(e) => setNewQuickReply(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newQuickReply.trim()) {
                    onWidgetChange({...widget, quickReplies: [...widget.quickReplies, newQuickReply.trim()]});
                    setNewQuickReply('');
                  }
                }}
                placeholder="Add quick reply prompt..."
              />
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (!newQuickReply.trim()) return;
                  onWidgetChange({...widget, quickReplies: [...widget.quickReplies, newQuickReply.trim()]});
                  setNewQuickReply('');
                }}
              >
                Add
              </Button>
            </div>
          </div>
        </section>

        {/* Live Responsive Preview */}
        <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Live Interactive Preview</h2>
            <div className="inline-flex rounded-md border border-[var(--border-default)] overflow-hidden text-[12px]">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`px-3 py-1.5 inline-flex items-center gap-1.5 ${previewDevice === 'desktop' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'}`}
              >
                <Monitor className="w-3.5 h-3.5" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`px-3 py-1.5 inline-flex items-center gap-1.5 ${previewDevice === 'mobile' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'}`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Mobile
              </button>
            </div>
          </div>

          <div
            className={`relative rounded-xl border border-[var(--border-default)] min-h-[520px] p-5 mx-auto flex flex-col justify-end transition-all ${
              previewDevice === 'mobile' ? 'max-w-[360px]' : 'w-full'
            } ${isDarkPreview ? 'bg-[#0F172A]' : 'bg-[#F1F5F9]'}`}
          >
            <div
              className={`w-full max-w-[320px] rounded-xl overflow-hidden border shadow-lg ${
                widget.position === 'bottom-left' ? 'mr-auto' : 'ml-auto'
              } ${isDarkPreview ? 'bg-[#1E293B] border-[#334155] text-[#F8FAFC]' : 'bg-white border-[#E2E8F0] text-[#0F172A]'}`}
            >
              {/* Widget Header */}
              <div className="px-4 py-3 text-white flex items-center gap-2.5" style={{backgroundColor: widget.themeColor}}>
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-[12px] font-bold shrink-0">
                  {widget.avatarLabel || 'GV'}
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate">{widget.headerTitle}</p>
                  <p className="text-[10px] opacity-85">Demo Campus Assistant</p>
                </div>
              </div>

              {/* Widget Body */}
              <div className="p-3.5 space-y-2.5 max-h-[260px] overflow-y-auto gv-scroll text-[12px]">
                <div className={`p-2.5 rounded-lg border ${isDarkPreview ? 'bg-[#0F172A] border-[#334155]' : 'bg-[#F8FAFC] border-[#E2E8F0]'}`}>
                  {widget.welcomeMessage}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {widget.quickReplies.map((qr, idx) => (
                    <button
                      key={`${qr}-${idx}`}
                      type="button"
                      onClick={() => sendPreviewMessage(qr)}
                      className="px-2.5 py-1 rounded-full text-[11px] border transition-colors hover:opacity-80"
                      style={{borderColor: widget.themeColor, color: widget.themeColor}}
                    >
                      {qr}
                    </button>
                  ))}
                </div>

                {previewMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-lg ${
                      m.role === 'user'
                        ? 'ml-6 text-white'
                        : isDarkPreview
                          ? 'mr-4 bg-[#0F172A] border border-[#334155]'
                          : 'mr-4 bg-[#F8FAFC] border border-[#E2E8F0]'
                    }`}
                    style={m.role === 'user' ? {backgroundColor: widget.themeColor} : undefined}
                  >
                    {m.text}
                  </div>
                ))}
              </div>

              {/* Widget Input */}
              <div className={`p-2.5 border-t flex items-center gap-2 ${isDarkPreview ? 'border-[#334155]' : 'border-[#E2E8F0]'}`}>
                <input
                  value={previewInput}
                  onChange={(e) => setPreviewInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') sendPreviewMessage(previewInput);
                  }}
                  placeholder="Type a message..."
                  className={`flex-1 h-8 px-2.5 text-[12px] rounded-md border focus:outline-none ${
                    isDarkPreview ? 'bg-[#0F172A] border-[#334155] text-white' : 'bg-[#F8FAFC] border-[#E2E8F0]'
                  }`}
                />
                <button
                  type="button"
                  aria-label="Send preview message"
                  onClick={() => sendPreviewMessage(previewInput)}
                  className="w-8 h-8 rounded-md text-white flex items-center justify-center shrink-0"
                  style={{backgroundColor: widget.themeColor}}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>

              {widget.showBranding && (
                <p className={`text-center text-[10px] py-1.5 border-t ${isDarkPreview ? 'border-[#334155] text-[#94A3B8]' : 'border-[#E2E8F0] text-[#64748B]'}`}>
                  Powered by GyanVaniAI
                </p>
              )}
            </div>

            {/* Launcher bubble */}
            <div className={`mt-3 ${widget.position === 'bottom-left' ? 'mr-auto' : 'ml-auto'}`}>
              <div
                className="w-12 h-12 rounded-full text-white flex items-center justify-center shadow-md"
                style={{backgroundColor: widget.themeColor}}
              >
                <LauncherIcon className="w-5 h-5" />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
