import {
  ChatCompletionResponse,
  ConnectionTestResult,
  ModelRole,
  ProviderConfig,
  RoleModelMapping,
} from './llm';
import { OrchestratorEvent } from '@/core/orchestrator';
import { RunHistoryItem } from '@/storage/local';

export type IPCMessage =
  | { type: 'provider.test'; providerId: string }
  | { type: 'provider.save'; config: ProviderConfig }
  | { type: 'providers.get' }
  | { type: 'roleMappings.get' }
  | { type: 'roleMappings.save'; mappings: RoleModelMapping[] }
  | { type: 'chat.prompt'; prompt: string; role?: ModelRole }
  | { type: 'models.list'; providerId: string }
  | { type: 'run.start'; command: string; mode?: 'run' | 'dry_run'; providerId?: string }
  | { type: 'run.stop' }
  | { type: 'confirm.answer'; approved: boolean }
  | { type: 'history.get' }
  | { type: 'history.clear' }
  // Content script messages
  | { type: 'content.snapshot' }
  | { type: 'content.action'; action: string; args: Record<string, unknown> }
  | { type: 'content.getElementText'; elementId: string }
  // Phase 3: Video skill IPC
  | { type: 'content.video.info'; elementId?: string }
  | { type: 'content.video.play'; elementId?: string }
  | { type: 'content.video.pause'; elementId?: string }
  | { type: 'content.video.seekToEnd'; offsetSeconds: number; elementId?: string }
  | { type: 'content.video.setRate'; rate: number; elementId?: string }
  | { type: 'content.video.waitForEnd'; timeoutMs: number; elementId?: string }
  // Phase 3: Form skill IPC
  | { type: 'content.form.scan' }
  | { type: 'content.form.getValidationErrors' }
  | { type: 'content.form.highlight'; fieldIds: string[] }
  // Phase 3: Quiz skill IPC
  | { type: 'content.quiz.scan' };

export type IPCResponse =
  | { type: 'provider.test.result'; result: ConnectionTestResult }
  | { type: 'provider.save.result'; ok: boolean }
  | { type: 'providers.result'; providers: ProviderConfig[] }
  | { type: 'roleMappings.result'; mappings: RoleModelMapping[] }
  | { type: 'chat.prompt.result'; response: ChatCompletionResponse }
  | { type: 'models.list.result'; models: string[] }
  | { type: 'run.start.result'; ok: boolean }
  | { type: 'run.stop.result'; ok: boolean }
  | { type: 'confirm.answer.result'; ok: boolean }
  | { type: 'history.get.result'; history: RunHistoryItem[] }
  | { type: 'history.clear.result'; ok: boolean }
  | {
      type: 'error';
      message: string;
      errorCode?: string;
      status?: number;
      remediation?: string;
      details?: unknown;
    };
