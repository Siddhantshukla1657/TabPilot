export interface PendingConfirmation {
  id: string;
  runId: string;
  toolName: string;
  args: Record<string, unknown>;
  actionSummary: string;
  reason?: string;
  targetElementText?: string;
  pageUrl: string;
}

export interface ActiveRunState {
  runId: string;
  command: string;
  tabId: number;
  status: 'running' | 'waiting_confirmation' | 'completed' | 'aborted' | 'error';
  mode: 'run' | 'dry_run';
  pendingConfirmation?: PendingConfirmation;
  startedAt: string;
}

const memSessionStore: Record<string, unknown> = {};

function getSessionArea(): any {
  if (typeof chrome !== 'undefined' && chrome.storage?.session) {
    return chrome.storage.session;
  }
  return {
    get: (key: string) => Promise.resolve({ [key]: memSessionStore[key] }),
    set: (items: any) => {
      Object.assign(memSessionStore, items);
      return Promise.resolve();
    },
    remove: (key: string) => {
      delete memSessionStore[key];
      return Promise.resolve();
    },
  };
}

export async function getActiveRunState(): Promise<ActiveRunState | null> {
  const store = getSessionArea();
  const res = await store.get('activeRun');
  return res.activeRun || null;
}

export async function setActiveRunState(state: ActiveRunState | null): Promise<void> {
  const store = getSessionArea();
  if (state === null) {
    await store.remove('activeRun');
  } else {
    await store.set({ activeRun: state });
  }
}

