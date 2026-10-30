import { ModelRouter } from '@/providers/router';
import { createProviderAdapter } from '@/providers/factory';
import {
  getRoleMappings,
  getStoredProviders,
  saveProvider,
  saveRoleMappings,
} from '@/storage/local';
import { IPCMessage, IPCResponse } from '@/types/ipc';
import { ProviderError } from '@/types/llm';

export default defineBackground(() => {
  console.log('[TabPilot] Background service worker initialized.');

  // Open sidepanel when extension icon is clicked (Chrome only)
  if (typeof chrome !== 'undefined' && chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((err) => console.warn('[TabPilot] Failed to set sidePanel behavior:', err));
  }

  // Handle messages from Sidepanel and Options pages
  browser.runtime.onMessage.addListener(
    (message: unknown, _sender: any, sendResponse: (res: any) => void) => {
      handleIPC(message as IPCMessage)
        .then((response) => sendResponse(response))
        .catch((err) => {
          console.error('[TabPilot] IPC handler error:', err);
          if (err instanceof ProviderError) {
            sendResponse({
              type: 'error',
              message: err.message,
              remediation: err.remediation,
            });
          } else {
            sendResponse({
              type: 'error',
              message: err instanceof Error ? err.message : String(err),
            });
          }
        });
      return true; // Keep message channel open for async response
    }
  );
});

async function handleIPC(message: IPCMessage): Promise<IPCResponse> {
  switch (message.type) {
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
      if (!provider) {
        return { type: 'models.list.result', models: [] };
      }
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

    case 'chat.prompt': {
      const response = await ModelRouter.chat({
        role: message.role || 'planner',
        messages: [{ role: 'user', content: message.prompt }],
      });
      return { type: 'chat.prompt.result', response };
    }

    default:
      return { type: 'error', message: 'Unknown IPC message type' };
  }
}
