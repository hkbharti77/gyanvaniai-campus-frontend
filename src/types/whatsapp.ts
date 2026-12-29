import type {CampusId} from '../types';

export type WaAudienceGroup = 'Admission Enquiry' | 'Student' | 'Parent' | 'Faculty';
export type WaConversationStatus = 'Open' | 'Pending' | 'Resolved' | 'Bot Handled';
export type WaDeliveryStatus = 'Simulated Queued' | 'Simulated Sent' | 'Simulated Delivered' | 'Simulated Read' | 'Simulated Failed' | 'Skipped (No Consent)';

export interface WaMessage {
  id: string;
  direction: 'in' | 'out' | 'note';
  text: string;
  timestamp: string;
  status?: WaDeliveryStatus;
  templateName?: string;
  attachmentName?: string;
  senderName: string;
}

export interface WaConversation {
  id: string;
  contactName: string;
  phone: string;
  group: WaAudienceGroup;
  status: WaConversationStatus;
  unread: number;
  assignedStaff: string;
  campusId: Exclude<CampusId, 'all'>;
  linkedStudentId?: string;
  linkedLeadId?: string;
  program?: string;
  admissionStatus?: string;
  tags: string[];
  consentOptIn: boolean;
  lastTimestamp: string;
  messages: WaMessage[];
}

export type WaTemplateCategory = 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
export type WaTemplateApproval = 'Simulated Approved' | 'Simulated Pending' | 'Simulated Rejected' | 'Draft';

export interface WaTemplate {
  id: string;
  name: string;
  label: string;
  category: WaTemplateCategory;
  language: string;
  header: string;
  body: string;
  footer: string;
  variables: string[];
  sampleValues: Record<string, string>;
  ctaButtons: Array<{type: 'URL' | 'PHONE' | 'QUICK_REPLY'; text: string; value: string}>;
  approvalStatus: WaTemplateApproval;
  isDemo: boolean;
}

export interface WaCampaign {
  id: string;
  name: string;
  objective: string;
  campusFilter: CampusId;
  departmentFilter: string;
  programFilter: string;
  semesterFilter: string;
  sectionFilter: string;
  admissionStageFilter: string;
  onlyAttendanceShortage: boolean;
  onlyOutstandingFees: boolean;
  customRecipientIds: string[];
  templateId: string;
  variableMapping: Record<string, string>;
  scheduleMode: 'Simulate Now' | 'Scheduled Demo';
  scheduledAt?: string;
  totalMatched: number;
  eligibleCount: number;
  excludedNoConsent: number;
  status: 'Draft' | 'Scheduled (Demo)' | 'Simulated Sent';
  createdAt: string;
}

export type WaTriggerEvent =
  | 'New Admission Lead'
  | 'Application Submitted'
  | 'Document Rejected'
  | 'Admission Confirmed'
  | 'Fee Due in 3 Days'
  | 'Payment Received'
  | 'Attendance Below Threshold'
  | 'Result Published';

export interface WaAutomationCondition {
  field: 'campusId' | 'program' | 'amountMin' | 'attendanceBelow' | 'consentRequired';
  operator: 'equals' | 'gte' | 'lte' | 'is';
  value: string;
}

export interface WaAutomationRule {
  id: string;
  name: string;
  description: string;
  trigger: WaTriggerEvent;
  conditions: WaAutomationCondition[];
  templateId: string;
  recipientTarget: 'Student' | 'Parent' | 'Lead' | 'Assigned Counsellor';
  enabled: boolean;
  executionCount: number;
  lastExecutedAt?: string;
}

export interface WaMessageLog {
  id: string;
  timestamp: string;
  recipientName: string;
  phone: string;
  channel: 'WhatsApp (Simulated Demo)';
  sourceType: 'Inbox' | 'Campaign' | 'Automation';
  sourceName: string;
  templateName?: string;
  resolvedText: string;
  status: WaDeliveryStatus;
  consentVerified: boolean;
  triggerEvent?: WaTriggerEvent;
  campusId: Exclude<CampusId, 'all'>;
}

export interface WaRuleExecutionHistory {
  id: string;
  ruleId: string;
  ruleName: string;
  trigger: WaTriggerEvent;
  timestamp: string;
  matchedCount: number;
  sentCount: number;
  skippedNoConsent: number;
  sampleRecipient: string;
  note: string;
}

export interface WaIntegrationConfig {
  mode: 'Demo Simulation Mode';
  businessPhoneDisplay: string;
  phoneNumberIdPlaceholder: string;
  wabaIdPlaceholder: string;
  webhookCallbackUrl: string;
  defaultCountryCode: string;
  quietHoursStart: string;
  quietHoursEnd: string;
  enforceOptInConsent: boolean;
  /** Intentionally NEVER stores real permanent access tokens in browser storage */
  tokenPolicyNote: string;
}
