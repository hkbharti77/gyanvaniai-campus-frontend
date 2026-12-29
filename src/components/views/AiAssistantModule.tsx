import {useEffect, useMemo, useRef, useState} from 'react';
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
  Bot,
  Copy,
  Info,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ShieldAlert,
  Square,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
} from 'lucide-react';
import type {UserRole} from '../../config/routes';
import type {StudentRecord, ThemeMode, TimetableSession} from '../../types';
import type {
  AiAssistantConfig,
  AiChatMessage,
  AiConversationThread,
  AiKnowledgeCategory,
  AiKnowledgeSource,
  AiWidgetConfig,
} from '../../types/aiAssistant';
import type {ExamScheduleItem, ProcessedStudentResult} from '../../types/exams';
import {answerLocalCampusQuestion} from '../../utils/aiAssistantLogic';
import {SelectField} from '../ui/FormControls';
import {Button, PageHeader, StatStrip, StatusText} from '../ui/Primitives';
import {
  AiConfigurationView,
  AiHistoryView,
  AiInstructionsView,
  AiWidgetCustomizerView,
} from './AiConfigAndWidget';
import {AiKnowledgeBaseView} from './AiKnowledgeAndDocs';

interface AiAssistantModuleProps {
  path: string;
  theme: ThemeMode;
  role: UserRole;
  students: StudentRecord[];
  timetable: TimetableSession[];
  examSchedules: ExamScheduleItem[];
  publishedResults: ProcessedStudentResult[];
  categories: AiKnowledgeCategory[];
  onCategoriesChange: (next: AiKnowledgeCategory[]) => void;
  sources: AiKnowledgeSource[];
  onSourcesChange: (next: AiKnowledgeSource[]) => void;
  threads: AiConversationThread[];
  onThreadsChange: (next: AiConversationThread[]) => void;
  config: AiAssistantConfig;
  onConfigChange: (next: AiAssistantConfig) => void;
  widgetConfig: AiWidgetConfig;
  onWidgetConfigChange: (next: AiWidgetConfig) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const SUGGESTED_QUESTIONS = [
  'What is the B.Tech admission process?',
  'What is my attendance?',
  'How much fee is pending?',
  'What is my next class?',
  'When is my examination?',
  'Show my published results.',
  'Which documents are required for admission?',
];


export function AiAssistantModule({
  path,
  theme,
  role,
  students,
  timetable,
  examSchedules,
  publishedResults,
  categories,
  onCategoriesChange,
  sources,
  onSourcesChange,
  threads,
  onThreadsChange,
  config,
  onConfigChange,
  widgetConfig,
  onWidgetConfigChange,
  onNavigate,
  onNotify,
}: AiAssistantModuleProps) {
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

  // Playground state
  const [activeThreadId, setActiveThreadId] = useState<string>(threads[0]?.id ?? '');
  const [promptInput, setPromptInput] = useState('');
  const [scopedStudentId, setScopedStudentId] = useState<string>(students[0]?.id ?? '');
  const [isGenerating, setIsGenerating] = useState(false);
  const timerRef = useRef<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const enabledSources = useMemo(() => {
    const allowedCatNames = new Set(
      categories.filter((c) => config.enabledCategoryIds.includes(c.id)).map((c) => c.name),
    );
    return sources.filter((s) => s.enabled && (allowedCatNames.size === 0 || allowedCatNames.has(s.category)));
  }, [sources, categories, config.enabledCategoryIds]);

  const scopedStudent = useMemo(
    () => (role === 'Student' ? students[0] : students.find((s) => s.id === scopedStudentId)),
    [role, students, scopedStudentId],
  );

  // 1. AI DASHBOARD
  if (path === '/ai/dashboard') {
    const totalConversations = threads.length;
    const allMessages = threads.flatMap((t) => t.messages);
    const totalQuestions = allMessages.filter((m) => m.role === 'user').length;
    const assistantReplies = allMessages.filter((m) => m.role === 'assistant');
    const unansweredQueries = assistantReplies.filter(
      (m) => m.content.includes('do not have verified local information') || m.content.includes('unavailable'),
    ).length;
    const answeredQueries = Math.max(0, assistantReplies.length - unansweredQueries);
    const activeSourcesCount = sources.filter((s) => s.enabled).length;
    const handoverRequests = threads.filter((t) => t.handoverStatus !== 'None').length;
    const upVotes = assistantReplies.filter((m) => m.feedback === 'up').length;
    const downVotes = assistantReplies.filter((m) => m.feedback === 'down').length;
    const unrated = Math.max(0, assistantReplies.length - upVotes - downVotes);

    const queryChartData = [
      {label: 'Total Qs', count: totalQuestions},
      {label: 'Answered', count: answeredQueries},
      {label: 'Unanswered', count: unansweredQueries},
      {label: 'Handovers', count: handoverRequests},
    ];
    const feedbackChartData = [
      {name: 'Helpful', value: upVotes, color: '#0D9488'},
      {name: 'Needs Work', value: downVotes, color: '#DC2626'},
      {name: 'Unrated', value: unrated, color: '#94A3B8'},
    ].filter((x) => x.value > 0);

    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'AI Assistant'}, {label: 'Dashboard'}]}
          title="AI Assistant Dashboard"
          description="Operational overview for the local demo assistant, knowledge sources, and handover requests."
          secondaryActions={
            <Button variant="secondary" onClick={() => onNavigate('/ai/knowledge-base')}>
              Knowledge Base
            </Button>
          }
          primaryAction={
            <Button variant="primary" icon={<Bot className="w-4 h-4" />} onClick={() => onNavigate('/ai/playground')}>
              Open AI Playground
            </Button>
          }
        />

        <div className="p-3.5 rounded-lg border border-[var(--info)]/40 bg-[var(--bg-surface)] flex items-start gap-2.5 text-[13px]">
          <Info className="w-4 h-4 text-[var(--info)] shrink-0 mt-0.5" />
          <p className="text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">Demo Metrics Notice:</strong> External AI/RAG services are not connected in browser demo mode. Metrics below reflect local demo threads, stored sources, and simulated response latency (~0.6s local).
          </p>
        </div>

        <StatStrip
          items={[
            {label: 'Total Conversations', value: String(totalConversations), meta: 'Demo threads'},
            {label: 'Total Questions', value: String(totalQuestions), meta: 'User prompts'},
            {label: 'Answered Queries', value: String(answeredQueries), meta: 'Local retrieval'},
            {label: 'Unanswered Queries', value: String(unansweredQueries), meta: 'Fallback triggered'},
          ]}
        />
        <StatStrip
          items={[
            {label: 'Active Knowledge Sources', value: `${activeSourcesCount}/${sources.length}`, meta: 'No vector DB'},
            {label: 'Human Handover Requests', value: String(handoverRequests), meta: 'Escalated chats'},
            {label: 'Avg Response Time (Demo)', value: '0.6s', meta: 'Simulated local'},
            {label: 'Feedback Summary', value: `${upVotes}↑ / ${downVotes}↓`, meta: `${unrated} unrated`},
          ]}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-1">Query Resolution Breakdown (Demo)</h2>
            <p className="text-[12px] text-[var(--text-secondary)] mb-4">Calculated from saved local conversations</p>
            <div className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={queryChartData} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Count" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-1">Feedback Summary (Demo)</h2>
            <p className="text-[12px] text-[var(--text-secondary)] mb-4">Assistant reply ratings</p>
            <div className="h-[190px]">
              {feedbackChartData.length === 0 ? (
                <p className="h-full flex items-center justify-center text-[13px] text-[var(--text-muted)]">No ratings yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={feedbackChartData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={78} paddingAngle={2}>
                      {feedbackChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            {feedbackChartData.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-[12px] text-[var(--text-secondary)]">
                {feedbackChartData.map((entry) => (
                  <span key={entry.name} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{backgroundColor: entry.color}} />
                    <span>{entry.name}</span>
                    <strong className="font-mono tabular-nums text-[var(--text-primary)]">{entry.value}</strong>
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-3">Quick Navigation</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['AI Playground', '/ai/playground'],
              ['Document Library', '/ai/documents'],
              ['AI Configuration', '/ai/settings'],
              ['Widget Customizer', '/ai/widget'],
            ].map(([label, route]) => (
              <button
                key={route}
                type="button"
                onClick={() => onNavigate(route)}
                className="p-3.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--primary)] text-left text-[13px] font-medium transition-colors"
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // 2. AI PLAYGROUND
  if (path === '/ai/playground') {
    const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];

    const startNewChat = () => {
      const id = `aith-${Date.now()}`;
      const next: AiConversationThread = {
        id,
        title: 'New Campus Chat',
        userId: scopedStudent?.id ?? 'staff',
        userName: scopedStudent?.name ?? role,
        userRole: role,
        updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        handoverStatus: 'None',
        messages: [],
      };
      onThreadsChange([next, ...threads]);
      setActiveThreadId(id);
      setPromptInput('');
    };

    const runQuery = (questionText: string, replaceLastAssistant = false) => {
      const q = questionText.trim();
      if (!q || isGenerating) return;

      let targetId = activeThread?.id;
      let currentThreads = threads;
      const nowTime = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
      const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');

      if (!targetId) {
        targetId = `aith-${Date.now()}`;
        const fresh: AiConversationThread = {
          id: targetId,
          title: q.slice(0, 36),
          userId: scopedStudent?.id ?? 'staff',
          userName: scopedStudent?.name ?? role,
          userRole: role,
          updatedAt: nowStamp,
          handoverStatus: 'None',
          messages: [],
        };
        currentThreads = [fresh, ...threads];
        setActiveThreadId(targetId);
      }

      const userMsg: AiChatMessage = {
        id: `am-u-${Date.now()}`,
        role: 'user',
        content: q,
        timestamp: nowTime,
      };

      const withUser = currentThreads.map((t) => {
        if (t.id !== targetId) return t;
        const nextMsgs = replaceLastAssistant
          ? t.messages.slice(0, -1)
          : [...t.messages, userMsg];
        return {
          ...t,
          title: t.messages.length === 0 && !replaceLastAssistant ? q.slice(0, 36) : t.title,
          updatedAt: nowStamp,
          messages: nextMsgs,
        };
      });

      onThreadsChange(withUser);
      setPromptInput('');
      setIsGenerating(true);

      const finalTargetId = targetId;
      timerRef.current = window.setTimeout(() => {
        const res = answerLocalCampusQuestion(
          q,
          {
            activeRole: role,
            scopedStudent,
            sources: enabledSources,
            timetable,
            examSchedules,
            publishedResults,
            config,
          },
          students.map((s) => s.name),
        );
        const replyMsg: AiChatMessage = {
          id: `am-a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
          sources: res.sources,
          handoverRequested: res.unavailable && config.humanHandoverEnabled,
        };
        onThreadsChange(
          withUser.map((t) =>
            t.id === finalTargetId
              ? {...t, updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '), messages: [...t.messages, replyMsg]}
              : t,
          ),
        );
        setIsGenerating(false);
        timerRef.current = null;
        window.setTimeout(() => endRef.current?.scrollIntoView({behavior: 'smooth'}), 50);
      }, 450);
    };

    const stopGenerating = () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setIsGenerating(false);
      if (!activeThread) return;
      onThreadsChange(
        threads.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                messages: [
                  ...t.messages,
                  {
                    id: `am-stop-${Date.now()}`,
                    role: 'assistant',
                    content: 'Response generation stopped by user.',
                    timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
                    stopped: true,
                  },
                ],
              }
            : t,
        ),
      );
      onNotify('Stopped response generation.', 'info');
    };

    const setFeedback = (msgId: string, fb: 'up' | 'down') => {
      if (!activeThread) return;
      onThreadsChange(
        threads.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                messages: t.messages.map((m) => (m.id === msgId ? {...m, feedback: m.feedback === fb ? undefined : fb} : m)),
              }
            : t,
        ),
      );
    };

    const requestHandover = () => {
      if (!activeThread) return;
      onThreadsChange(
        threads.map((t) => (t.id === activeThread.id ? {...t, handoverStatus: 'Requested'} : t)),
      );
      onNotify(`Human handover requested. Campus Helpdesk: ${config.handoverContact}`, 'info');
    };

    const copyText = (text: string) => {
      navigator.clipboard?.writeText(text).catch(() => {});
      onNotify('Copied answer to clipboard.', 'info');
    };

    const regenerateLast = () => {
      if (!activeThread) return;
      const lastUser = [...activeThread.messages].reverse().find((m) => m.role === 'user');
      if (!lastUser) return;
      runQuery(lastUser.content, true);
    };

    return (
      <div className="space-y-4">
        <PageHeader
          breadcrumbs={[{label: 'AI Assistant'}, {label: 'Playground'}]}
          title={config.assistantName}
          description="Local demo retrieval assistant grounded in enabled FAQs, extracted documents, and the scoped user’s live campus records."
          secondaryActions={
            role !== 'Student' ? (
              <div className="w-56">
                <SelectField value={scopedStudentId} onChange={(e) => setScopedStudentId(e.target.value)}>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>Scope: {s.name} ({s.rollNo})</option>
                  ))}
                </SelectField>
              </div>
            ) : undefined
          }
          primaryAction={
            <Button variant="primary" icon={<MessageSquarePlus className="w-4 h-4" />} onClick={startNewChat}>
              New Chat
            </Button>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden min-h-[600px]">
          {/* Left: Thread History */}
          <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[var(--border-default)] flex flex-col">
            <div className="px-4 py-3 border-b border-[var(--border-default)] text-[12px] font-semibold text-[var(--text-secondary)] flex items-center justify-between">
              <span>Conversations ({threads.length})</span>
              <button type="button" onClick={startNewChat} className="text-[var(--primary)] hover:underline">+ New</button>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] max-h-[200px] lg:max-h-[540px] overflow-y-auto gv-scroll">
              {threads.map((t) => {
                const active = activeThread?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className={`w-full px-3.5 py-3 text-left transition-colors ${
                      active ? 'bg-[var(--primary-light)]/50' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <p className="text-[13px] font-medium truncate">{t.title}</p>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mt-0.5">
                      <span>{t.messages.length} msg</span>
                      {t.handoverStatus !== 'None' && <span className="text-[var(--warning)]">{t.handoverStatus}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right: Chat Canvas */}
          <section className="lg:col-span-9 flex flex-col">
            <div className="px-4 py-3 border-b border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[var(--primary)] text-white flex items-center justify-center text-[12px] font-bold shrink-0">
                  {config.avatarInitials}
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate">{activeThread?.title ?? 'New Chat'}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    Local Demo Mode · Privacy scope: {scopedStudent ? `${scopedStudent.name} (${scopedStudent.rollNo})` : 'General'}
                  </p>
                </div>
              </div>
              {config.humanHandoverEnabled && activeThread && (
                <Button
                  size="sm"
                  variant={activeThread.handoverStatus === 'None' ? 'secondary' : 'ghost'}
                  icon={<UserCheck className="w-3.5 h-3.5" />}
                  onClick={requestHandover}
                >
                  {activeThread.handoverStatus === 'None' ? 'Human Handover' : `Handover: ${activeThread.handoverStatus}`}
                </Button>
              )}
            </div>

            <div className="flex-1 p-4 space-y-4 overflow-y-auto gv-scroll max-h-[430px] bg-[var(--bg-elevated)]/30">
              {(!activeThread || activeThread.messages.length === 0) && (
                <div className="space-y-4 py-6 max-w-xl mx-auto text-center">
                  <div className="w-11 h-11 rounded-full bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center mx-auto">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[15px] font-semibold">{config.welcomeMessage}</p>
                    <p className="text-[12px] text-[var(--text-secondary)]">
                      Try asking about admissions, attendance, pending fees, next class, exams, or published results.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {SUGGESTED_QUESTIONS.map((sq) => (
                      <button
                        key={sq}
                        type="button"
                        onClick={() => runQuery(sq)}
                        className="px-3 py-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
                      >
                        {sq}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeThread?.messages.map((m, idx) => {
                const isUser = m.role === 'user';
                const isLastAssistant = !isUser && idx === activeThread.messages.length - 1;
                return (
                  <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-lg px-4 py-3 text-[13px] border space-y-2 ${
                        isUser
                          ? 'bg-[var(--primary)] text-white border-transparent'
                          : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-default)]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>

                      {!isUser && m.sources && m.sources.length > 0 && (
                        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Source References</p>
                          <div className="flex flex-wrap gap-1.5">
                            {m.sources.map((src) => (
                              <span
                                key={src.sourceId}
                                className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[11px] font-mono text-[var(--text-secondary)]"
                              >
                                {src.title} ({Math.round(src.score * 100)}%)
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {!isUser && m.content.toLowerCase().includes('privacy protection') && (
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--warning)]">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Cross-student access blocked automatically.</span>
                        </div>
                      )}

                      <div className={`flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10px] ${isUser ? 'text-white/75' : 'text-[var(--text-muted)]'}`}>
                        <span className="font-mono">{m.timestamp}</span>
                        {!isUser && (
                          <div className="inline-flex items-center gap-1">
                            <button type="button" aria-label="Copy answer" onClick={() => copyText(m.content)} className="p-1 hover:text-[var(--text-primary)]">
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            {isLastAssistant && (
                              <button type="button" aria-label="Regenerate answer" onClick={regenerateLast} className="p-1 hover:text-[var(--text-primary)]">
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="Thumbs up"
                              onClick={() => setFeedback(m.id, 'up')}
                              className={`p-1 ${m.feedback === 'up' ? 'text-[var(--success)]' : 'hover:text-[var(--text-primary)]'}`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Thumbs down"
                              onClick={() => setFeedback(m.id, 'down')}
                              className={`p-1 ${m.feedback === 'down' ? 'text-[var(--danger)]' : 'hover:text-[var(--text-primary)]'}`}
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {isGenerating && (
                <div className="flex justify-start">
                  <div className="px-4 py-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-secondary)]">
                    Searching local knowledge sources & scoped records…
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Suggested quick prompts inside active chat */}
            {activeThread && activeThread.messages.length > 0 && (
              <div className="px-3 pt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)]">
                {SUGGESTED_QUESTIONS.slice(0, 5).map((sq) => (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => runQuery(sq)}
                    className="px-2.5 py-1 rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[11px] whitespace-nowrap hover:border-[var(--primary)]"
                  >
                    {sq}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isGenerating) runQuery(promptInput);
              }}
              className="p-3 border-t border-[var(--border-default)] flex items-end gap-2"
            >
              <textarea
                rows={2}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    runQuery(promptInput);
                  }
                }}
                placeholder="Ask about admissions, attendance, fees, timetable, exams, or published results..."
                className="flex-1 px-3 py-2 text-[13px] rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--primary)]"
              />
              {isGenerating ? (
                <Button type="button" variant="danger" icon={<Square className="w-3.5 h-3.5" />} onClick={stopGenerating}>
                  Stop
                </Button>
              ) : (
                <Button type="submit" variant="primary" icon={<Send className="w-4 h-4" />}>
                  Send
                </Button>
              )}
            </form>
          </section>
        </div>
      </div>
    );
  }

  // 3 & 4. KNOWLEDGE BASE & DOCUMENT LIBRARY
  if (path === '/ai/knowledge-base' || path === '/ai/documents') {
    return (
      <AiKnowledgeBaseView
        categories={categories}
        onCategoriesChange={onCategoriesChange}
        sources={sources}
        onSourcesChange={onSourcesChange}
        documentsOnly={path === '/ai/documents'}
        onNotify={onNotify}
      />
    );
  }

  // 5. AI INSTRUCTIONS
  if (path === '/ai/instructions') {
    return (
      <AiInstructionsView
        config={config}
        onConfigChange={onConfigChange}
        onNavigate={onNavigate}
        onNotify={onNotify}
      />
    );
  }

  // 6. CONVERSATION HISTORY
  if (path === '/ai/history') {
    return (
      <AiHistoryView
        threads={threads}
        onThreadsChange={onThreadsChange}
        onOpenThread={(id) => {
          setActiveThreadId(id);
          onNavigate('/ai/playground');
        }}
        onNotify={onNotify}
      />
    );
  }

  // 7. WIDGET CUSTOMIZATION
  if (path === '/ai/widget') {
    return (
      <AiWidgetCustomizerView
        widget={widgetConfig}
        onWidgetChange={onWidgetConfigChange}
        onNotify={onNotify}
      />
    );
  }

  // 8. AI CONFIGURATION
  return (
    <AiConfigurationView
      config={config}
      onConfigChange={onConfigChange}
      categories={categories}
      onNotify={onNotify}
    />
  );
}
