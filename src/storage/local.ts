import { ProviderConfig, RoleModelMapping } from '@/types/llm';
import {
  DEFAULT_PROVIDERS,
  DEFAULT_ROLE_MAPPINGS,
  DEFAULT_SAFETY_SETTINGS,
  SafetySettings,
} from './defaults';

export interface StorageData {
  providers: ProviderConfig[];
  roleMappings: RoleModelMapping[];
  safetySettings: SafetySettings;
  profile: Record<string, string>;
  grantedOrigins: string[];
}

const memStore: Record<string, unknown> = {};

function getStorageArea(): any {
  if (typeof browser !== 'undefined' && (browser as any).storage?.local) {
    return (browser as any).storage.local;
  }
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    return chrome.storage.local;
  }
  // In-memory fallback for unit testing outside extension environment
  return {
    get: (keys: any, cb?: any) => {
      const res: Record<string, any> = {};
      const keyArr = Array.isArray(keys) ? keys : typeof keys === 'string' ? [keys] : Object.keys(keys || {});
      for (const k of keyArr) {
        if (k in memStore) res[k] = memStore[k];
      }
      if (cb) cb(res);
      return Promise.resolve(res);
    },
    set: (items: any, cb?: any) => {
      Object.assign(memStore, items);
      if (cb) cb();
      return Promise.resolve();
    },
    remove: (keys: any, cb?: any) => {
      const keyArr = Array.isArray(keys) ? keys : [keys];
      for (const k of keyArr) delete memStore[k];
      if (cb) cb();
      return Promise.resolve();
    },
    clear: (cb?: any) => {
      for (const k of Object.keys(memStore)) delete memStore[k];
      if (cb) cb();
      return Promise.resolve();
    },
  } as any;
}

export async function getStoredProviders(): Promise<ProviderConfig[]> {
  const store = getStorageArea();
  const res = await store.get('providers');
  if (!res.providers || !Array.isArray(res.providers) || res.providers.length === 0) {
    await store.set({ providers: DEFAULT_PROVIDERS });
    return DEFAULT_PROVIDERS;
  }
  // Merge defaults in case new providers were added in updates
  const existingMap = new Map((res.providers as ProviderConfig[]).map((p) => [p.id, p]));
  const merged = DEFAULT_PROVIDERS.map((def) => {
    const existing = existingMap.get(def.id);
    return existing ? { ...def, ...existing } : def;
  });
  return merged;
}

export async function saveProvider(config: ProviderConfig): Promise<void> {
  const providers = await getStoredProviders();
  const rawKey = config.apiKey || '';
  const cleanKey = rawKey.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '');
  const cleanConfig: ProviderConfig = {
    ...config,
    apiKey: cleanKey,
    enabled: cleanKey.length > 0 || config.kind === 'ollama',
  };

  const idx = providers.findIndex((p) => p.id === cleanConfig.id);
  if (idx >= 0) {
    providers[idx] = cleanConfig;
  } else {
    providers.push(cleanConfig);
  }
  await getStorageArea().set({ providers });

  // If this provider is active/has key, auto-switch planner and unconfigured roles to this provider
  if (cleanConfig.enabled) {
    const mappings = await getRoleMappings();
    for (const m of mappings) {
      if (m.role === 'planner') {
        m.providerId = cleanConfig.id;
        m.model = cleanConfig.defaultModel;
      } else {
        const currentMapped = providers.find((p) => p.id === m.providerId);
        if (!currentMapped || (!currentMapped.apiKey?.trim() && currentMapped.kind !== 'ollama')) {
          m.providerId = cleanConfig.id;
          m.model = cleanConfig.defaultModel;
        }
      }
    }
    await saveRoleMappings(mappings);
  }
}

export async function saveAllProviders(providers: ProviderConfig[]): Promise<void> {
  await getStorageArea().set({ providers });
}

export async function getRoleMappings(): Promise<RoleModelMapping[]> {
  const store = getStorageArea();
  const res = await store.get('roleMappings');
  if (!res.roleMappings || !Array.isArray(res.roleMappings)) {
    await store.set({ roleMappings: DEFAULT_ROLE_MAPPINGS });
    return DEFAULT_ROLE_MAPPINGS;
  }
  return res.roleMappings;
}

export async function saveRoleMappings(mappings: RoleModelMapping[]): Promise<void> {
  await getStorageArea().set({ roleMappings: mappings });
}

export async function getSafetySettings(): Promise<SafetySettings> {
  const store = getStorageArea();
  const res = await store.get('safetySettings');
  return { ...DEFAULT_SAFETY_SETTINGS, ...(res.safetySettings || {}) };
}

export async function saveSafetySettings(settings: Partial<SafetySettings>): Promise<void> {
  const current = await getSafetySettings();
  await getStorageArea().set({ safetySettings: { ...current, ...settings } });
}

export async function getUserProfile(): Promise<Record<string, string>> {
  const store = getStorageArea();
  const res = await store.get('profile');
  return res.profile || {};
}

export async function saveUserProfile(profile: Record<string, string>): Promise<void> {
  await getStorageArea().set({ profile });
}

export async function getGrantedOrigins(): Promise<string[]> {
  const store = getStorageArea();
  const res = await store.get('grantedOrigins');
  return res.grantedOrigins || [];
}

export async function addGrantedOrigin(origin: string): Promise<void> {
  const origins = await getGrantedOrigins();
  if (!origins.includes(origin)) {
    origins.push(origin);
    await getStorageArea().set({ grantedOrigins: origins });
  }
}

export async function removeGrantedOrigin(origin: string): Promise<void> {
  const origins = await getGrantedOrigins();
  const filtered = origins.filter((o) => o !== origin);
  await getStorageArea().set({ grantedOrigins: filtered });
}

export interface RunHistoryItem {
  id: string;
  command: string;
  startedAt: string;
  completedAt?: string;
  status: 'ok' | 'failed' | 'aborted';
  stepCount: number;
  summary?: string;
}

export async function getRunHistory(): Promise<RunHistoryItem[]> {
  const store = getStorageArea();
  const res = await store.get('runHistory');
  return res.runHistory || [];
}

export async function saveRunHistoryItem(item: RunHistoryItem, maxItems = 50): Promise<void> {
  const history = await getRunHistory();
  // Prepend latest item, capped at maxItems
  const updated = [item, ...history.filter(h => h.id !== item.id)].slice(0, maxItems);
  await getStorageArea().set({ runHistory: updated });
}

export async function clearRunHistory(): Promise<void> {
  await getStorageArea().set({ runHistory: [] });
}
