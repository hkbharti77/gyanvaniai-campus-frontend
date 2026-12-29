import type {
  WaAutomationRule,
  WaMessageLog,
  WaRuleExecutionHistory,
  WaTemplate,
  WaTriggerEvent,
} from '../types/whatsapp';

export interface WaRecipientCandidate {
  id: string;
  name: string;
  phone: string;
  campusId: 'main' | 'north' | 'science';
  department?: string;
  program?: string;
  semester?: string;
  section?: string;
  admissionStage?: string;
  attendanceRate?: number;
  outstandingFee?: number;
  consentOptIn: boolean;
  type: 'Student' | 'Parent' | 'Lead' | 'Faculty';
}

export function resolveTemplateVariables(
  templateText: string,
  values: Record<string, string>,
): string {
  return templateText.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const val = values[key];
    return val !== undefined && val !== '' ? String(val) : `{{${key}}}`;
  });
}

export function extractTemplateVariables(text: string): string[] {
  const found = new Set<string>();
  const re = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    found.add(m[1]);
  }
  return Array.from(found);
}

export function filterCampaignRecipients(
  candidates: WaRecipientCandidate[],
  filters: {
    campusFilter: string;
    departmentFilter: string;
    programFilter: string;
    semesterFilter: string;
    sectionFilter: string;
    admissionStageFilter: string;
    onlyAttendanceShortage: boolean;
    onlyOutstandingFees: boolean;
    customRecipientIds: string[];
    enforceConsent: boolean;
  },
): {
  matched: WaRecipientCandidate[];
  eligible: WaRecipientCandidate[];
  excludedNoConsent: WaRecipientCandidate[];
} {
  const matched = candidates.filter((c) => {
    if (filters.customRecipientIds.length > 0 && !filters.customRecipientIds.includes(c.id)) {
      return false;
    }
    if (filters.campusFilter !== 'all' && c.campusId !== filters.campusFilter) return false;
    if (filters.departmentFilter !== 'All' && c.department !== filters.departmentFilter) return false;
    if (filters.programFilter !== 'All' && c.program !== filters.programFilter) return false;
    if (filters.semesterFilter !== 'All' && c.semester !== filters.semesterFilter) return false;
    if (filters.sectionFilter !== 'All' && c.section !== filters.sectionFilter) return false;
    if (filters.admissionStageFilter !== 'All' && c.admissionStage !== filters.admissionStageFilter) return false;
    if (filters.onlyAttendanceShortage && (c.attendanceRate ?? 100) >= 75) return false;
    if (filters.onlyOutstandingFees && (c.outstandingFee ?? 0) <= 0) return false;
    return true;
  });

  if (!filters.enforceConsent) {
    return {matched, eligible: matched, excludedNoConsent: []};
  }
  return {
    matched,
    eligible: matched.filter((c) => c.consentOptIn),
    excludedNoConsent: matched.filter((c) => !c.consentOptIn),
  };
}

export interface BusinessEventPayload {
  trigger: WaTriggerEvent;
  recipientName: string;
  phone: string;
  campusId: 'main' | 'north' | 'science';
  consentOptIn: boolean;
  program?: string;
  amountNumber?: number;
  attendanceRate?: number;
  variables: Record<string, string>;
}

export function evaluateAutomationRules(
  rules: WaAutomationRule[],
  templates: WaTemplate[],
  event: BusinessEventPayload,
  enforceConsent = true,
): {
  logs: WaMessageLog[];
  history: WaRuleExecutionHistory[];
  triggeredRuleIds: string[];
} {
  const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const logs: WaMessageLog[] = [];
  const history: WaRuleExecutionHistory[] = [];
  const triggeredRuleIds: string[] = [];

  for (const rule of rules) {
    if (!rule.enabled || rule.trigger !== event.trigger) continue;

    const passes = rule.conditions.every((cond) => {
      if (cond.field === 'campusId') return event.campusId === cond.value || cond.value === 'all';
      if (cond.field === 'program') return (event.program ?? '').toLowerCase().includes(cond.value.toLowerCase());
      if (cond.field === 'amountMin') return (event.amountNumber ?? 0) >= Number(cond.value || 0);
      if (cond.field === 'attendanceBelow') return (event.attendanceRate ?? 100) <= Number(cond.value || 75);
      if (cond.field === 'consentRequired') return true;
      return true;
    });

    if (!passes) continue;

    const tpl = templates.find((t) => t.id === rule.templateId);
    const bodyText = tpl ? tpl.body : `Automated notification for ${event.trigger}`;
    const mergedVars = {...(tpl?.sampleValues ?? {}), ...event.variables};
    const resolvedText = resolveTemplateVariables(bodyText, mergedVars);
    const skipped = enforceConsent && !event.consentOptIn;

    logs.push({
      id: `wlog-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowStamp,
      recipientName: event.recipientName,
      phone: event.phone,
      channel: 'WhatsApp (Simulated Demo)',
      sourceType: 'Automation',
      sourceName: rule.name,
      templateName: tpl?.name,
      resolvedText,
      status: skipped ? 'Skipped (No Consent)' : 'Simulated Sent',
      consentVerified: event.consentOptIn,
      triggerEvent: event.trigger,
      campusId: event.campusId,
    });

    history.push({
      id: `wrh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ruleId: rule.id,
      ruleName: rule.name,
      trigger: event.trigger,
      timestamp: nowStamp,
      matchedCount: 1,
      sentCount: skipped ? 0 : 1,
      skippedNoConsent: skipped ? 1 : 0,
      sampleRecipient: event.recipientName,
      note: skipped
        ? `Skipped ${event.recipientName}: communication opt-in consent missing.`
        : `Simulated dispatch via template "${tpl?.label ?? 'System'}".`,
    });

    triggeredRuleIds.push(rule.id);
  }

  return {logs, history, triggeredRuleIds};
}

export const WHATSAPP_BACKEND_API_CONTRACTS = [
  {
    method: 'POST',
    endpoint: '/api/v1/whatsapp/messages/template',
    description: 'Send Meta Cloud API template message using server-side WHATSAPP_ACCESS_TOKEN.',
    payload: '{ "to": "+919820144510", "templateName": "payment_confirmation_receipt", "language": "en_IN", "components": [...] }',
  },
  {
    method: 'POST',
    endpoint: '/api/v1/whatsapp/campaigns/schedule',
    description: 'Enqueue opt-in verified campaign recipients in background worker.',
    payload: '{ "campaignId": "wcmp-1", "templateId": "wt-exam-sch", "scheduledAt": "2027-01-10T09:00:00Z", "respectQuietHours": true }',
  },
  {
    method: 'POST',
    endpoint: '/api/v1/webhooks/whatsapp',
    description: 'Receive inbound replies and delivery/read status webhooks (HMAC-SHA256 verified).',
    payload: '{ "object": "whatsapp_business_account", "entry": [{ "changes": [{ "field": "messages", "value": {...} }] }] }',
  },
  {
    method: 'GET',
    endpoint: '/api/v1/whatsapp/templates/sync',
    description: 'Fetch live Meta template approval statuses from Graph API.',
    payload: '{ "syncedCount": 10, "approved": 9, "pending": 1 }',
  },
];
