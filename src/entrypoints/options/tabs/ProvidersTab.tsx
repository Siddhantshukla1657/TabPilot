import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
  ExternalLink,
  Sliders,
  Cpu,
} from 'lucide-react';
import { ProviderConfig, ConnectionTestResult } from '@/types/llm';
import { IPCMessage, IPCResponse } from '@/types/ipc';

interface ProvidersTabProps {
  providers: ProviderConfig[];
  onUpdateProvider: (config: ProviderConfig) => Promise<void>;
}

export function ProvidersTab({ providers, onUpdateProvider }: ProvidersTabProps) {
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, ConnectionTestResult>>({});
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [fetchingModelsId, setFetchingModelsId] = useState<string | null>(null);
  const [fetchedModels, setFetchedModels] = useState<Record<string, string[]>>({});

  const toggleShowKey = (id: string) => {
    setShowKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleTestConnection = async (providerId: string) => {
    setTestingId(providerId);
    try {
      const resp = (await browser.runtime.sendMessage({
        type: 'provider.test',
        providerId,
      } as IPCMessage)) as IPCResponse;

      if (resp.type === 'provider.test.result') {
        setTestResults((prev) => ({ ...prev, [providerId]: resp.result }));
        if (resp.result.availableModels && resp.result.availableModels.length > 0) {
          setFetchedModels((prev) => ({ ...prev, [providerId]: resp.result.availableModels! }));
        }
      } else if (resp.type === 'error') {
        setTestResults((prev) => ({
          ...prev,
          [providerId]: {
            ok: false,
            message: resp.message,
            error: {
              name: 'ProviderError',
              code: 'UNKNOWN_ERROR',
              message: resp.message,
              remediation: resp.remediation,
            } as any,
          },
        }));
      }
    } catch (err: any) {
      setTestResults((prev) => ({
        ...prev,
        [providerId]: {
          ok: false,
          message: err?.message || 'Connection test failed',
        },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const handleFetchModels = async (providerId: string) => {
    setFetchingModelsId(providerId);
    try {
      const resp = (await browser.runtime.sendMessage({
        type: 'models.list',
        providerId,
      } as IPCMessage)) as IPCResponse;

      if (resp.type === 'models.list.result') {
        setFetchedModels((prev) => ({ ...prev, [providerId]: resp.models }));
      }
    } catch (err) {
      console.error('Failed to list models:', err);
    } finally {
      setFetchingModelsId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            LLM Providers
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Configure your model providers. Keys are stored locally in your browser profile and never sent anywhere else.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {providers.map((p) => {
          const testRes = testResults[p.id];
          const isTesting = testingId === p.id;
          const isFetching = fetchingModelsId === p.id;
          const modelsList = fetchedModels[p.id] || [];
          const isOllama = p.kind === 'ollama';

          return (
            <div
              key={p.id}
              className={`rounded-xl border transition-all p-5 ${
                p.enabled
                  ? 'border-brand-500/50 bg-white dark:bg-slate-900 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 opacity-80'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div
                    className={`p-2 rounded-lg ${
                      p.enabled
                        ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <Cpu className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      {p.name}
                      {p.enabled && (
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Active
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isOllama
                        ? 'Local offline inference, completely private.'
                        : `Cloud API via ${p.kind}.`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-xs font-medium ${p.enabled ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'}`}>
                    {p.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={p.enabled}
                      onChange={(e) => onUpdateProvider({ ...p, enabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-brand-600"></div>
                  </label>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {!isOllama && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      API Key
                    </label>
                    <div className="relative">
                      <input
                        type={showKeys[p.id] ? 'text' : 'password'}
                        value={p.apiKey}
                        onChange={(e) => {
                          const val = e.target.value;
                          onUpdateProvider({
                            ...p,
                            apiKey: val,
                            enabled: val.trim().length > 0 ? true : p.enabled,
                          });
                        }}
                        placeholder="Enter API key"
                        className="w-full text-sm font-mono px-3 py-2 pr-9 border rounded-lg bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                      <button
                        type="button"
                        onClick={() => toggleShowKey(p.id)}
                        className="absolute right-2 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showKeys[p.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <div className={isOllama ? 'md:col-span-2' : ''}>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Base URL
                  </label>
                  <input
                    type="text"
                    value={p.baseUrl}
                    onChange={(e) => onUpdateProvider({ ...p, baseUrl: e.target.value })}
                    className="w-full text-sm font-mono px-3 py-2 border rounded-lg bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Default Model
                    </label>
                    <button
                      type="button"
                      disabled={isFetching}
                      onClick={() => handleFetchModels(p.id)}
                      className="text-xs text-brand-600 hover:text-brand-700 dark:text-brand-400 flex items-center gap-1 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
                      Fetch Available Models
                    </button>
                  </div>

                  {modelsList.length > 0 ? (
                    <select
                      value={p.defaultModel}
                      onChange={(e) => onUpdateProvider({ ...p, defaultModel: e.target.value })}
                      className="w-full text-sm px-3 py-2 border rounded-lg bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    >
                      {modelsList.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={p.defaultModel}
                      onChange={(e) => onUpdateProvider({ ...p, defaultModel: e.target.value })}
                      placeholder="e.g. gpt-4o-mini, llama3.2"
                      className="w-full text-sm font-mono px-3 py-2 border rounded-lg bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isTesting}
                    onClick={() => handleTestConnection(p.id)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin text-brand-600' : ''}`} />
                    {isTesting ? 'Testing connection...' : 'Test connection'}
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdateProvider(p);
                      alert(`${p.name} settings saved successfully.`);
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-brand-600 hover:bg-brand-700 text-white transition shadow-xs"
                  >
                    Save Changes
                  </button>
                </div>

                {testRes && (
                  <div className="flex items-center gap-2">
                    {testRes.ok ? (
                      <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        {testRes.message}
                      </span>
                    ) : (
                      <span className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-4 h-4" />
                        {testRes.message}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {testRes && !testRes.ok && testRes.error?.remediation && (
                <div className="mt-3 p-3 text-xs bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-lg">
                  <span className="font-semibold">Suggested Fix: </span>
                  {testRes.error.remediation}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
