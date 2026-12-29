export type AiSourceType = 'FAQ' | 'Document' | 'URL' | 'Plain Text';
export type AiProcessingState = 'Local Extracted' | 'Local Demo Ready (No Vector DB)' | 'Metadata Only (Binary)' | 'Disabled' | 'Error';

export interface AiKnowledgeCategory {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
}

export interface AiKnowledgeSource {
  id: string;
  title: string;
  category: string;
  sourceType: AiSourceType;
  fileName?: string;
  fileFormat?: 'PDF' | 'DOCX' | 'TXT' | 'CSV' | 'XLSX' | 'URL' | 'TEXT' | 'FAQ';
  fileSize?: string;
  url?: string;
  question?: string;
  content: string;
  processingState: AiProcessingState;
  enabled: boolean;
  updatedAt: string;
}

export interface AiSourceRef {
  sourceId: string;
  title: string;
  category: string;
  excerpt: string;
  score: number;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sources?: AiSourceRef[];
  feedback?: 'up' | 'down';
  handoverRequested?: boolean;
  stopped?: boolean;
}

export interface AiConversationThread {
  id: string;
  title: string;
  userId: string;
  userName: string;
  userRole: string;
  updatedAt: string;
  handoverStatus: 'None' | 'Requested' | 'Assigned';
  messages: AiChatMessage[];
}

export interface AiAssistantConfig {
  assistantName: string;
  welcomeMessage: string;
  avatarInitials: string;
  language: string;
  tone: 'Professional & Warm' | 'Formal Academic' | 'Concise Support' | 'Friendly Mentor';
  institutionContext: string;
  systemInstructions: string;
  fallbackResponse: string;
  humanHandoverEnabled: boolean;
  handoverContact: string;
  confidenceThreshold: number;
  enabledCategoryIds: string[];
}

export interface AiWidgetConfig {
  themeColor: string;
  headerTitle: string;
  welcomeMessage: string;
  avatarLabel: string;
  position: 'bottom-right' | 'bottom-left';
  quickReplies: string[];
  launcherIcon: 'sparkle' | 'message' | 'bot';
  showBranding: boolean;
  appearance: 'light' | 'dark' | 'auto';
}
