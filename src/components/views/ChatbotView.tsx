import React, {useMemo, useRef, useState} from 'react';
import {AlertCircle, MessageSquarePlus, Send, Trash2} from 'lucide-react';
import type {
  CampusId,
  ChatMessage,
  ChatThread,
  CrmLead,
  StudentRecord,
  TransactionRecord,
} from '../../types';
import {formatCurrency, formatPercent} from '../../utils/campusLogic';
import {Button, PageHeader} from '../ui/Primitives';

const STARTER_PROMPTS = [
  'Summarize overdue fee accounts and recommended follow-ups',
  'Which students have attendance below 80% right now?',
  'Draft a reminder email for applicants in the Applied stage',
  'Compare our current student distribution across campuses',
];

export function ChatbotView({
  campusId,
  session,
  students,
  leads,
  transactions,
  threads,
  onThreadsChange,
}: {
  campusId: CampusId;
  session: string;
  students: StudentRecord[];
  leads: CrmLead[];
  transactions: TransactionRecord[];
  threads: ChatThread[];
  onThreadsChange: (next: ChatThread[]) => void;
}) {
  const [activeId, setActiveId] = useState<string>(threads[0]?.id ?? '');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? threads[0] ?? null,
    [threads, activeId],
  );

  const campusContext = useMemo(() => {
    const overdueStudents = students
      .filter((s) => s.feeStatus === 'Overdue')
      .map((s) => ({name: s.name, rollNo: s.rollNo, due: s.feeTotal - s.feePaid, campus: s.campusId}));
    const lowAttendance = students
      .filter((s) => s.attendanceRate < 80)
      .map((s) => ({name: s.name, rollNo: s.rollNo, attendance: formatPercent(s.attendanceRate), campus: s.campusId}));
    const stageCounts = leads.reduce<Record<string, number>>((acc, l) => {
      acc[l.stage] = (acc[l.stage] ?? 0) + 1;
      return acc;
    }, {});
    const settledTotal = transactions
      .filter((t) => t.status === 'Settled')
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      activeCampusScope: campusId,
      session,
      totalStudents: students.length,
      totalSettledFees: formatCurrency(settledTotal),
      overdueStudents,
      lowAttendance,
      crmStageCounts: stageCounts,
    };
  }, [campusId, session, students, leads, transactions]);

  const createNewThread = () => {
    const id = `thread-${Date.now()}`;
    const next: ChatThread = {
      id,
      title: 'New conversation',
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    onThreadsChange([next, ...threads]);
    setActiveId(id);
  };

  const deleteThread = (id: string) => {
    const remaining = threads.filter((t) => t.id !== id);
    onThreadsChange(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id ?? '');
  };

  const sendMessage = async (textOverride?: string) => {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || loading) return;

    let targetThread = activeThread;
    let currentThreads = threads;
    if (!targetThread) {
      targetThread = {
        id: `thread-${Date.now()}`,
        title: prompt.slice(0, 42),
        updatedAt: new Date().toISOString(),
        messages: [],
      };
      currentThreads = [targetThread, ...threads];
      setActiveId(targetThread.id);
    }

    const userMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
    };

    const updatedWithUser: ChatThread = {
      ...targetThread,
      title: targetThread.messages.length === 0 ? prompt.slice(0, 44) : targetThread.title,
      updatedAt: new Date().toISOString(),
      messages: [...targetThread.messages, userMsg],
    };

    const nextList = currentThreads.map((t) => (t.id === updatedWithUser.id ? updatedWithUser : t));
    onThreadsChange(nextList);
    setInput('');
    setLoading(true);
    window.setTimeout(() => bottomRef.current?.scrollIntoView({behavior: 'smooth'}), 50);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message: prompt,
          history: targetThread.messages.map((m) => ({role: m.role, content: m.content})),
          campusContext,
        }),
      });
      const data = (await response.json()) as {reply?: string; error?: string};
      if (!response.ok || !data.reply) {
        throw new Error(data.error || `Request failed with status ${response.status}.`);
      }

      const assistantMsg: ChatMessage = {
        id: `m-${Date.now() + 1}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
      };
      const finalized: ChatThread = {
        ...updatedWithUser,
        updatedAt: new Date().toISOString(),
        messages: [...updatedWithUser.messages, assistantMsg],
      };
      onThreadsChange(nextList.map((t) => (t.id === finalized.id ? finalized : t)));
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: `m-${Date.now() + 1}`,
        role: 'assistant',
        content: err instanceof Error ? err.message : 'Unable to reach Campus Assistant.',
        timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
        error: true,
      };
      const failedThread: ChatThread = {
        ...updatedWithUser,
        messages: [...updatedWithUser.messages, errorMsg],
      };
      onThreadsChange(nextList.map((t) => (t.id === failedThread.id ? failedThread : t)));
    } finally {
      setLoading(false);
      window.setTimeout(() => bottomRef.current?.scrollIntoView({behavior: 'smooth'}), 60);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Workspace'}, {label: 'Campus Assistant'}]}
        title="Campus Assistant"
        description="Conversation workspace grounded in your active campus enrollment, attendance, CRM, and fee summary."
        primaryAction={
          <Button variant="primary" icon={<MessageSquarePlus className="w-4 h-4" />} onClick={createNewThread}>
            New thread
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden min-h-[560px] max-h-[calc(100vh-220px)]">
        {/* Conversation History Sidebar */}
        <aside className="border-b lg:border-b-0 lg:border-r border-[var(--border-default)] bg-[var(--bg-elevated)] flex flex-col">
          <div className="px-4 py-3 border-b border-[var(--border-default)] text-[12px] font-semibold text-[var(--text-secondary)]">
            Conversations ({threads.length})
          </div>
          <div className="overflow-y-auto gv-scroll flex-1 p-2 space-y-1 max-h-48 lg:max-h-none">
            {threads.length === 0 ? (
              <p className="px-3 py-6 text-[12px] text-[var(--text-muted)] text-center">No threads yet.</p>
            ) : (
              threads.map((t) => {
                const active = activeThread?.id === t.id;
                return (
                  <div
                    key={t.id}
                    className={`flex items-center gap-1 rounded-md px-2 py-2 transition-colors ${
                      active
                        ? 'bg-[var(--primary-light)] text-[var(--primary)]'
                        : 'hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveId(t.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-[13px] font-medium truncate">{t.title}</p>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {t.messages.length} message(s)
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete thread ${t.title}`}
                      onClick={() => deleteThread(t.id)}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Conversation Pane */}
        <div className="flex flex-col min-w-0 h-full overflow-hidden">
          <div className="flex-1 overflow-y-auto gv-scroll p-5 space-y-4">
            {!activeThread || activeThread.messages.length === 0 ? (
              <div className="max-w-xl mx-auto py-10 text-center space-y-5">
                <div>
                  <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">
                    Ask about campus operations
                  </h2>
                  <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                    Analyze overdue fees, low attendance alerts, or draft counselor communications using live session context.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  {STARTER_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => sendMessage(p)}
                      className="p-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--primary)] text-[13px] text-[var(--text-primary)] transition-colors"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeThread.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                        : msg.error
                          ? 'bg-[var(--danger-bg)] border border-[var(--danger)]/40 text-[var(--danger)]'
                          : 'bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)]'
                    }`}
                  >
                    {msg.error && (
                      <div className="flex items-center gap-1.5 font-semibold mb-1">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>Assistant error</span>
                      </div>
                    )}
                    <p>{msg.content}</p>
                    <p
                      className={`mt-1.5 text-[11px] font-mono ${
                        msg.role === 'user' ? 'opacity-75 text-right' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="flex justify-start">
                <div className="px-4 py-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[13px] text-[var(--text-secondary)]">
                  Thinking...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-4 border-t border-[var(--border-default)] bg-[var(--bg-elevated)] flex items-end gap-2"
          >
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Ask about fees, attendance alerts, CRM funnel, or draft an email..."
              aria-label="Message Campus Assistant"
              className="flex-1 resize-none min-h-[40px] max-h-32 px-3 py-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
            />
            <Button
              type="submit"
              variant="primary"
              loading={loading}
              disabled={!input.trim()}
              icon={<Send className="w-4 h-4" />}
              className="h-10"
            >
              Send
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
