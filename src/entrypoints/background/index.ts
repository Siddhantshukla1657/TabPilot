import { ModelRouter } from '@/providers/router';
import { createProviderAdapter } from '@/providers/factory';
import {
  getRoleMappings,
  getStoredProviders,
  saveProvider,
  saveRoleMappings,
  getRunHistory,
  clearRunHistory,
} from '@/storage/local';
import { IPCMessage, IPCResponse } from '@/types/ipc';
import { ProviderError } from '@/types/llm';
import { orchestrator } from '@/core/orchestrator';

export default defineBackground(() => {
  console.log('[TabPilot] Background service worker initialized.');

  // Open sidepanel when extension icon is clicked (Chrome only)
  if (typeof chrome !== 'undefined' && (chrome as any).sidePanel?.setPanelBehavior) {
    (chrome as any).sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((err: unknown) => console.warn('[TabPilot] sidePanel behavior:', err));
  }

  // Forward orchestrator events to sidepanel
  orchestrator.subscribe((event) => {
    browser.runtime
      .sendMessage({ type: 'run.event', event })
      .catch(() => { /* panel may be closed */ });
  });

  browser.runtime.onMessage.addListener(
    (message: unknown, _sender: any, sendResponse: (res: any) => void) => {
      handleIPC(message as IPCMessage)
        .then((res) => sendResponse(res))
        .catch((err: unknown) => {
          if (err instanceof ProviderError) {
            sendResponse({
              type: 'error',
              message: err.message,
              errorCode: err.code,
              status: err.status,
              remediation: err.remediation,
              details: err.details,
            });
          } else {
            sendResponse({
              type: 'error',
              message: err instanceof Error ? err.message : String(err),
              errorCode: (err as any)?.code || 'EXECUTION_ERROR',
              details: (err as any)?.stack,
            });
          }
        });
      return true;
    }
  );
});

async function handleIPC(message: IPCMessage): Promise<IPCResponse> {
  switch (message.type) {
    /* ── Agent Loop ───────────────────────────── */
    case 'run.start': {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (!tab?.id) {
        return {
          type: 'error',
          message: 'No active browser tab found.',
          errorCode: 'NO_ACTIVE_TAB',
          remediation: 'Please open a webpage in your browser and try again.',
        };
      }
      // fire-and-forget; events stream back via run.event
      orchestrator.startRun(message.command, tab.id, message.mode ?? 'run', message.providerId);
      return { type: 'run.start.result', ok: true };
    }

    case 'run.stop': {
      await orchestrator.stop();
      return { type: 'run.stop.result', ok: true };
    }

    case 'confirm.answer': {
      await orchestrator.answerConfirmation(message.approved);
      return { type: 'confirm.answer.result', ok: true };
    }

    /* ── Providers ────────────────────────────── */
    case 'providers.get': {
      const providers = await getStoredProviders();
      return { type: 'providers.result', providers };
    }

    case 'provider.save': {
      await saveProvider(message.config);
      return { type: 'provider.save.result', ok: true };
    }

    case 'provider.test': {
      const result = await ModelRouter.testProvider(message.providerId);
      return { type: 'provider.test.result', result };
    }

    case 'models.list': {
      const providers = await getStoredProviders();
      const provider = providers.find((p) => p.id === message.providerId);
      if (!provider) return { type: 'models.list.result', models: [] };
      const adapter = createProviderAdapter(provider);
      const models = adapter.listModels ? await adapter.listModels() : [];
      return { type: 'models.list.result', models };
    }

    case 'roleMappings.get': {
      const mappings = await getRoleMappings();
      return { type: 'roleMappings.result', mappings };
    }

    case 'roleMappings.save': {
      await saveRoleMappings(message.mappings);
      return { type: 'roleMappings.result', mappings: message.mappings };
    }

    /* ── Plain chat (Phase 1 mode) ───────────── */
    case 'chat.prompt': {
      const response = await ModelRouter.chat({
        role: message.role ?? 'planner',
        messages: [{ role: 'user', content: message.prompt }],
      });
      return { type: 'chat.prompt.result', response };
    }

    /* ── Run history (Phase 4) ────────────────── */
    case 'history.get': {
      const history = await getRunHistory();
      return { type: 'history.get.result', history };
    }

    case 'history.clear': {
      await clearRunHistory();
      return { type: 'history.clear.result', ok: true };
    }

    default:
      return { type: 'error', message: 'Unknown IPC message type' };
  }
}
