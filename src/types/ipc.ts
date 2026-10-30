import {
  ChatCompletionResponse,
  ConnectionTestResult,
  ModelRole,
  ProviderConfig,
  RoleModelMapping,
} from './llm';

export type IPCMessage =
  | { type: 'provider.test'; providerId: string }
  | { type: 'provider.save'; config: ProviderConfig }
  | { type: 'providers.get' }
  | { type: 'roleMappings.get' }
  | { type: 'roleMappings.save'; mappings: RoleModelMapping[] }
  | { type: 'chat.prompt'; prompt: string; role?: ModelRole }
  | { type: 'models.list'; providerId: string };

export type IPCResponse =
  | { type: 'provider.test.result'; result: ConnectionTestResult }
  | { type: 'provider.save.result'; ok: boolean }
  | { type: 'providers.result'; providers: ProviderConfig[] }
  | { type: 'roleMappings.result'; mappings: RoleModelMapping[] }
  | { type: 'chat.prompt.result'; response: ChatCompletionResponse }
  | { type: 'models.list.result'; models: string[] }
  | { type: 'error'; message: string; remediation?: string };
