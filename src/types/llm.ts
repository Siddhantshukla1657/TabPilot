export type ProviderKind =
  | 'openai'
  | 'openrouter'
  | 'nvidia'
  | 'ollama'
  | 'gemini'
  | 'claude';

export type ModelRole = 'planner' | 'mapper' | 'quiz';

export interface ModelCapabilities {
  supportsTools: boolean;
  supportsVision: boolean;
  supportsJsonMode: boolean;
}

export interface ProviderConfig {
  id: string;
  kind: ProviderKind;
  name: string;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  enabled: boolean;
  customHeaders?: Record<string, string>;
}

export interface RoleModelMapping {
  role: ModelRole;
  providerId: string;
  model: string;
}

export type MessageRole = 'system' | 'user' | 'assistant' | 'tool';

export interface ImageContentPart {
  type: 'image';
  mimeType: string;
  dataBase64: string;
}

export interface TextContentPart {
  type: 'text';
  text: string;
}

export type ContentPart = TextContentPart | ImageContentPart;

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ChatMessage {
  role: MessageRole;
  content: string | ContentPart[];
  toolCalls?: ToolCall[];
  toolCallId?: string;
  name?: string;
}

export interface ToolParameterProperty {
  type: string;
  description?: string;
  enum?: string[];
  items?: {
    type: string;
  };
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, ToolParameterProperty>;
    required?: string[];
  };
}

export interface ChatCompletionRequest {
  providerId?: string;
  role?: ModelRole;
  model?: string;
  messages: ChatMessage[];
  tools?: ToolDefinition[];
  temperature?: number;
  maxTokens?: number;
  responseSchema?: Record<string, unknown>;
}

export interface ChatCompletionResponse {
  text: string;
  toolCalls?: ToolCall[];
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
}

export type ProviderErrorCode =
  | 'INVALID_KEY'
  | 'RATE_LIMITED'
  | 'MODEL_NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'ORIGIN_REJECTED'
  | 'CONTEXT_LENGTH_EXCEEDED'
  | 'TIMEOUT'
  | 'UNAUTHORIZED'
  | 'UNKNOWN_ERROR';

export class ProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message: string,
    public readonly status?: number,
    public readonly remediation?: string,
    public readonly originalError?: unknown,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export interface ConnectionTestResult {
  ok: boolean;
  message: string;
  modelsCount?: number;
  availableModels?: string[];
  error?: ProviderError;
}

