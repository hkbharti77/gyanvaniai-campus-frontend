import * as XLSX from 'xlsx';
import type {UserRole} from '../config/routes';
import type {StudentRecord, TimetableSession} from '../types';
import type {AiAssistantConfig, AiKnowledgeSource, AiSourceRef} from '../types/aiAssistant';
import type {ExamScheduleItem, ProcessedStudentResult} from '../types/exams';
import {formatINR} from './feesLogic';

export interface LocalRagContext {
  activeRole: UserRole;
  /** The ONLY student whose private records may be accessed (when Student role or scoped demo user) */
  scopedStudent?: StudentRecord;
  sources: AiKnowledgeSource[];
  timetable: TimetableSession[];
  examSchedules: ExamScheduleItem[];
  publishedResults: ProcessedStudentResult[];
  config: AiAssistantConfig;
}

export interface LocalAssistantReply {
  answer: string;
  sources: AiSourceRef[];
  usedLiveRecord: boolean;
  privacyBlocked?: boolean;
  unavailable?: boolean;
}

const STOP_WORDS = new Set(['the', 'is', 'are', 'a', 'an', 'of', 'for', 'to', 'in', 'on', 'my', 'me', 'i', 'what', 'when', 'how', 'much', 'which', 'show', 'do', 'does', 'can', 'tell', 'about']);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

export function retrieveKnowledgeSources(
  query: string,
  sources: AiKnowledgeSource[],
  limit = 3,
): AiSourceRef[] {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return [];
  const enabled = sources.filter((s) => s.enabled);

  const scored = enabled
    .map((src) => {
      const hay = `${src.title} ${src.category} ${src.question ?? ''} ${src.content}`.toLowerCase();
      let hits = 0;
      for (const tok of qTokens) {
        if (hay.includes(tok)) hits += src.question?.toLowerCase().includes(tok) || src.title.toLowerCase().includes(tok) ? 1.5 : 1;
      }
      const score = Math.min(0.99, Math.round((hits / Math.max(2, qTokens.length * 1.25)) * 100) / 100);
      return {src, score};
    })
    .filter((x) => x.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({src, score}) => ({
    sourceId: src.id,
    title: src.title,
    category: src.category,
    excerpt: src.content.slice(0, 140) + (src.content.length > 140 ? '…' : ''),
    score,
  }));
}

export function answerLocalCampusQuestion(
  question: string,
  ctx: LocalRagContext,
  allStudentNames: string[] = [],
): LocalAssistantReply {
  const q = question.trim();
  const ql = q.toLowerCase();

  // STRICT PRIVACY GUARD: If user asks about another named student while scoped as Student (or asking for someone else's private info)
  if (ctx.scopedStudent) {
    const otherNames = allStudentNames.filter(
      (n) => n.toLowerCase() !== ctx.scopedStudent!.name.toLowerCase(),
    );
    const mentionsOther = otherNames.some((n) => {
      const first = n.split(' ')[0]?.toLowerCase();
      return ql.includes(n.toLowerCase()) || (first && first.length >= 4 && ql.includes(first));
    });
    const asksPrivate = /attendance|fee|pending|due|balance|result|mark|grade|sgpa|cgpa|phone|address/.test(ql);
    if (mentionsOther && asksPrivate) {
      return {
        answer: 'Privacy protection: I cannot share another student’s private academic, attendance, or financial records. You can only view your own authorized information.',
        sources: [],
        usedLiveRecord: false,
        privacyBlocked: true,
      };
    }
  }

  // Personalized Attendance
  if (/\b(my|own)?\s*attendance\b/.test(ql) && !/policy|minimum|threshold|rule/.test(ql)) {
    const stu = ctx.scopedStudent;
    if (!stu) {
      return {
        answer: 'No personal student record is linked to your current view. Please switch to a Student demo user or open the Attendance Register.',
        sources: [],
        usedLiveRecord: false,
        unavailable: true,
      };
    }
    const status = stu.attendanceRate >= 75 ? 'meeting the 75% requirement' : 'below the 75% minimum requirement';
    return {
      answer: `Your current attendance (${stu.name}, ${stu.rollNo}) is ${stu.attendanceRate.toFixed(1)}%, which is ${status}.`,
      sources: [{sourceId: 'live-att', title: 'Live Attendance Record (Scoped)', category: 'Attendance', excerpt: `${stu.rollNo} · ${stu.attendanceRate.toFixed(1)}%`, score: 1}],
      usedLiveRecord: true,
    };
  }

  // Personalized Pending Fees
  if (/(fee|fees|pending|balance|due|dues|paid)/.test(ql) && !/policy|refund|structure/.test(ql)) {
    const stu = ctx.scopedStudent;
    if (!stu) {
      return {
        answer: 'Please switch to a Student profile to view personalized pending fees, or visit Finance → Outstanding Fees for campus totals.',
        sources: [],
        usedLiveRecord: false,
        unavailable: true,
      };
    }
    const pending = Math.max(0, stu.feeTotal - stu.feePaid);
    return {
      answer: `Your fee summary (${stu.name}): Total Payable ${formatINR(stu.feeTotal * 100)}, Paid ${formatINR(stu.feePaid * 100)}, Pending Balance ${formatINR(pending * 100)} (${stu.feeStatus}).`,
      sources: [{sourceId: 'live-fee', title: 'Live Fee Ledger (Scoped)', category: 'Fees', excerpt: `Pending: ${formatINR(pending * 100)}`, score: 1}],
      usedLiveRecord: true,
    };
  }

  // Next Class / Timetable
  if (/(next class|timetable|schedule|lecture|today)/.test(ql) && !/exam|examination/.test(ql)) {
    const stu = ctx.scopedStudent;
    const relevant = stu
      ? ctx.timetable.filter((t) => t.campusId === stu.campusId && (t.department === stu.department || t.section === stu.section))
      : ctx.timetable;
    if (relevant.length === 0) {
      return {
        answer: 'No published timetable classes are available right now. Once the Academic Registrar publishes a timetable, your next class will appear here.',
        sources: [],
        usedLiveRecord: true,
        unavailable: true,
      };
    }
    const first = relevant[0];
    return {
      answer: `Your next published class is ${first.courseCode} · ${first.courseTitle} with ${first.instructor} in Room ${first.room} (${first.day}, ${String(first.startHour).padStart(2, '0')}:00–${String(first.startHour + first.durationHours).padStart(2, '0')}:00).`,
      sources: [{sourceId: 'live-tt', title: 'Published Timetable', category: 'Timetable', excerpt: `${first.courseCode} · Room ${first.room}`, score: 0.98}],
      usedLiveRecord: true,
    };
  }

  // Upcoming Examination
  if (/(exam|examination|paper|when is my exam)/.test(ql) && !/result|mark|grade|policy/.test(ql)) {
    const stu = ctx.scopedStudent;
    const list = stu
      ? ctx.examSchedules.filter((e) => e.program === stu.program && e.semester === stu.semester)
      : ctx.examSchedules;
    if (list.length === 0) {
      return {
        answer: 'No upcoming examinations are scheduled for your program and semester yet.',
        sources: [],
        usedLiveRecord: true,
        unavailable: true,
      };
    }
    const lines = list.slice(0, 3).map((e) => `${e.subjectCode} ${e.subjectTitle} on ${e.examDate} (${e.startTime}–${e.endTime}, Room ${e.room})`);
    return {
      answer: `Upcoming scheduled examinations: ${lines.join('; ')}.`,
      sources: [{sourceId: 'live-exam', title: 'Examination Schedule', category: 'Examination', excerpt: lines[0], score: 0.97}],
      usedLiveRecord: true,
    };
  }

  // Published Results ONLY
  if (/(published result|my result|results|sgpa|cgpa|marksheet|grade)/.test(ql)) {
    const stu = ctx.scopedStudent;
    if (!stu) {
      return {
        answer: 'Switch to a Student profile to view personal published results, or visit Examinations → Published Results.',
        sources: [],
        usedLiveRecord: false,
        unavailable: true,
      };
    }
    const ownPub = ctx.publishedResults.filter(
      (r) => r.studentId === stu.id && r.workflowStage === 'Published',
    );
    if (ownPub.length === 0) {
      return {
        answer: 'No published results are currently available for your account. Draft or pending results remain hidden until officially published.',
        sources: [],
        usedLiveRecord: true,
        unavailable: true,
      };
    }
    const latest = ownPub[0];
    return {
      answer: `Published Result (${latest.semester} · ${latest.examName}): Overall Status ${latest.overallStatus}, SGPA ${latest.sgpa.toFixed(2)}, CGPA ${latest.cgpa.toFixed(2)}, Earned Credits ${latest.earnedCredits}/${latest.totalCredits}.`,
      sources: [{sourceId: 'live-res', title: 'Published Examination Result', category: 'Examination', excerpt: `SGPA ${latest.sgpa.toFixed(2)} · ${latest.overallStatus}`, score: 1}],
      usedLiveRecord: true,
    };
  }

  // Local Knowledge Base Retrieval (FAQs / extracted text / URL notes)
  const refs = retrieveKnowledgeSources(q, ctx.sources, 3);
  if (refs.length > 0 && refs[0].score >= ctx.config.confidenceThreshold) {
    const topSrc = ctx.sources.find((s) => s.id === refs[0].sourceId)!;
    return {
      answer: topSrc.content,
      sources: refs,
      usedLiveRecord: false,
    };
  }

  return {
    answer: ctx.config.fallbackResponse,
    sources: [],
    usedLiveRecord: false,
    unavailable: true,
  };
}

/**
 * Local client-side text extraction for supported formats (TXT, CSV, XLSX).
 * Binary PDF/DOCX are stored honestly as metadata-only in browser demo mode
 * without claiming full vector DB indexing.
 */
export async function extractLocalDocumentText(file: File): Promise<{
  format: 'PDF' | 'DOCX' | 'TXT' | 'CSV' | 'XLSX';
  content: string;
  processingState: 'Local Extracted' | 'Metadata Only (Binary)';
}> {
  const ext = (file.name.split('.').pop() ?? '').toLowerCase();
  if (ext === 'txt') {
    const text = await file.text();
    return {format: 'TXT', content: text.slice(0, 8000), processingState: 'Local Extracted'};
  }
  if (ext === 'csv') {
    const text = await file.text();
    return {format: 'CSV', content: text.slice(0, 8000), processingState: 'Local Extracted'};
  }
  if (ext === 'xlsx') {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, {type: 'array'});
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const csv = XLSX.utils.sheet_to_csv(sheet);
    return {format: 'XLSX', content: csv.slice(0, 8000), processingState: 'Local Extracted'};
  }
  if (ext === 'docx') {
    return {
      format: 'DOCX',
      content: `Local demo file "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB) registered. Full DOCX XML parsing & vector embedding require the backend RAG service.`,
      processingState: 'Metadata Only (Binary)',
    };
  }
  return {
    format: 'PDF',
    content: `Local demo file "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB) registered. Full PDF OCR/chunking & vector embedding require the backend RAG service.`,
    processingState: 'Metadata Only (Binary)',
  };
}

export const AI_BACKEND_INTEGRATION_CONTRACTS = [
  {
    stack: 'FastAPI / Python RAG Service',
    endpoint: 'POST /api/v1/ai/rag/query',
    description: 'Receives authenticated user JWT + question, filters vector chunks by campus/role ACL, returns grounded answer + citations.',
  },
  {
    stack: 'Spring Boot + LangChain4j',
    endpoint: 'POST /api/v1/campus-ai/chat',
    description: 'Orchestrates tool-calling against SIS, Attendance, Fee Ledger, and Exam APIs with zero client-exposed API keys.',
  },
  {
    stack: 'Document Ingestion Pipeline',
    endpoint: 'POST /api/v1/ai/documents/ingest',
    description: 'Accepts PDF/DOCX/XLSX uploads, extracts text, chunks & stores embeddings in server-side pgvector/Qdrant.',
  },
  {
    stack: 'Human Handover Webhook',
    endpoint: 'POST /api/v1/ai/handover',
    description: 'Escalates low-confidence or student-requested chats into the staff Shared Inbox queue.',
  },
];
