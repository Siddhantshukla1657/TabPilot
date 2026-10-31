import { ProviderConfig, RoleModelMapping } from '@/types/llm';

export const DEFAULT_PROVIDERS: ProviderConfig[] = [
  {
    id: 'openai',
    kind: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    defaultModel: 'gpt-4o-mini',
    enabled: false,
  },
  {
    id: 'openrouter',
    kind: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct',
    enabled: false,
    customHeaders: {
      'HTTP-Referer': 'https://github.com/TabPilot',
      'X-Title': 'TabPilot Browser Assistant',
    },
  },
  {
    id: 'nvidia',
    kind: 'nvidia',
    name: 'NVIDIA NIM',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    apiKey: '',
    defaultModel: 'meta/llama-3.3-70b-instruct',
    enabled: false,
  },
  {
    id: 'ollama',
    kind: 'ollama',
    name: 'Ollama (Local)',
    baseUrl: 'http://localhost:11434/v1',
    apiKey: '',
    defaultModel: 'gemma4:latest',
    enabled: false,
  },
  {
    id: 'gemini',
    kind: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    apiKey: '',
    defaultModel: 'gemini-2.0-flash',
    enabled: false,
  },
  {
    id: 'claude',
    kind: 'claude',
    name: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    apiKey: '',
    defaultModel: 'claude-3-5-haiku-20241022',
    enabled: false,
  },
];

export const DEFAULT_ROLE_MAPPINGS: RoleModelMapping[] = [
  {
    role: 'planner',
    providerId: 'openai',
    model: 'gpt-4o-mini',
  },
  {
    role: 'mapper',
    providerId: 'openai',
    model: 'gpt-4o-mini',
  },
  {
    role: 'quiz',
    providerId: 'openai',
    model: 'gpt-4o-mini',
  },
];

export interface SafetySettings {
  confirmSubmit: boolean;
  confirmPurchase: boolean;
  confirmDelete: boolean;
  maxStepsPerRun: number;
  enableRunHistory: boolean;
}

export const DEFAULT_SAFETY_SETTINGS: SafetySettings = {
  confirmSubmit: true,
  confirmPurchase: true,
  confirmDelete: true,
  maxStepsPerRun: 25,
  enableRunHistory: false,
};

