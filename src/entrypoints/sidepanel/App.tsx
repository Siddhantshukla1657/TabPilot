import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Send,
  Settings,
  Bot,
  User,
  Square,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Beaker,
  Globe,
  ShieldCheck,
  Key,
  ChevronDown,
  ChevronUp,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import { IPCMessage, IPCResponse } from '@/types/ipc';
import { OrchestratorEvent } from '@/core/orchestrator';
import { PendingConfirmation } from '@/core/session';
import { ProviderConfig } from '@/types/llm';
import { ConfirmationCard } from './components/ConfirmationCard';
import { StepLog, StepItem } from './components/StepLog';
import { ErrorCard, ErrorMetadata } from './components/ErrorCard';

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent' | 'system';
  text: string;
  isError?: boolean;
  isSuccess?: boolean;
  errorMeta?: ErrorMetadata;
}

type RunMode = 'run' | 'dry_run';

export function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'system',
      text: 'TabPilot ready. Type a command to automate a task on the current page.',
    },
  ]);
  const [steps, setSteps] = useState<StepItem[]>([]);
  const [input, setInput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [runMode, setRunMode] = useState<RunMode>('run');
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);
  const [activeModel, setActiveModel] = useState('...');
  const [activeProvider, setActiveProvider] = useState('...');
  const [hasProvider, setHasProvider] = useState(true);

  // Active tab state
  const [currentTab, setCurrentTab] = useState<{ id: number; url: string; domain: string } | null>(null);
  const [tabReady, setTabReady] = useState(false);
  const [connectingTab, setConnectingTab] = useState(false);

  // Quick setup drawer state
  const [showConfig, setShowConfig] = useState(false);
  const [providersList, setProvidersList] = useState<ProviderConfig[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState('openai');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [fetchingOllamaModels, setFetchingOllamaModels] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [keySavedToast, setKeySavedToast] = useState(false);
  const [testingProvider, setTestingProvider] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [lastCommand, setLastCommand] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, steps, pendingConfirmation]);

  // Load provider status and watch for updates in real time
  // resetSelection=true only on first mount; subsequent calls keep the user's chosen provider
  const refreshProviders = useCallback((resetSelection = false) => {
    browser.runtime
      .sendMessage({ type: 'providers.get' } as IPCMessage)
      .then((resp: any) => {
        if (resp?.type === 'providers.result' && Array.isArray(resp.providers)) {
          const allProviders: ProviderConfig[] = resp.providers;
          setProvidersList(allProviders);

          const configured = allProviders.filter(
            (p: any) => p.enabled && (Boolean(p.apiKey && p.apiKey.trim()) || p.kind === 'ollama')
          );
          setHasProvider(configured.length > 0);

          if (resetSelection) {
            // First load: auto-select first configured provider or first in list
            const active = configured[0] || allProviders[0];
            if (active) {
              setSelectedProviderId(active.id);
              setApiKeyInput(active.apiKey || '');
              setActiveProvider(active.name);
              setActiveModel(active.defaultModel);
            }
          } else {
            // Subsequent refresh: keep user's current selection, only sync header/key
            setSelectedProviderId((currentId) => {
              const current = allProviders.find((p) => p.id === currentId);
              if (current) {
                setActiveProvider(current.name);
                setActiveModel(current.defaultModel);
                // Only update the key input if the user hasn't typed anything different
                setApiKeyInput((k) => {
                  // If what's in storage matches what we last saved, sync it
                  // Otherwise leave the user's in-progress input alone
                  return k !== '' ? k : (current.apiKey || '');
                });
              }
              return currentId;
            });
          }
        }
      })
      .catch(() => setHasProvider(false));
  }, []);

  useEffect(() => {
    // First load — allow full reset of selection
    refreshProviders(true);

    // Subsequent focus refreshes keep the user's current selection
    const onFocus = () => refreshProviders(false);
    window.addEventListener('focus', onFocus);

    // Storage changes: only refresh the list, never reset the chosen provider
    const storageListener = () => refreshProviders(false);
    if (typeof browser !== 'undefined' && browser.storage?.onChanged) {
      browser.storage.onChanged.addListener(storageListener);
    }

    return () => {
      window.removeEventListener('focus', onFocus);
      if (typeof browser !== 'undefined' && browser.storage?.onChanged) {
        browser.storage.onChanged.removeListener(storageListener);
      }
    };
  }, [refreshProviders]);

  // Track active browser tab
  const checkActiveTab = useCallback(async () => {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (tab?.id && tab.url) {
        try {
          const u = new URL(tab.url);
          const domain = u.hostname.replace(/^www\./, '');
          setCurrentTab({ id: tab.id, url: tab.url, domain });

          // Test if content script responds
          const resp = (await browser.tabs.sendMessage(tab.id, { type: 'content.snapshot' }).catch(() => null)) as any;
          setTabReady(Boolean(resp && resp.ok));
        } catch {
          setCurrentTab(null);
          setTabReady(false);
        }
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    checkActiveTab();

    const onActivated = () => checkActiveTab();
    const onUpdated = (_id: number, info: any) => {
      if (info.status === 'complete') checkActiveTab();
    };

    if (typeof browser !== 'undefined' && browser.tabs) {
      browser.tabs.onActivated?.addListener(onActivated);
      browser.tabs.onUpdated?.addListener(onUpdated);
      return () => {
        browser.tabs.onActivated?.removeListener(onActivated);
        browser.tabs.onUpdated?.removeListener(onUpdated);
      };
    }
  }, [checkActiveTab]);

  // Take control of the current tab (inject content script on the fly)
  const handleTakeControl = async () => {
    if (!currentTab?.id) return;
    setConnectingTab(true);
    try {
      if ((browser as any).scripting?.executeScript) {
        await (browser as any).scripting.executeScript({
          target: { tabId: currentTab.id },
          files: ['content-scripts/content.js'],
        }).catch(() => null);
      }
      await new Promise((r) => setTimeout(r, 250));
      const resp = (await browser.tabs.sendMessage(currentTab.id, { type: 'content.snapshot' }).catch(() => null)) as any;
      if (resp && resp.ok) {
        setTabReady(true);
      }
    } catch (err) {
      console.warn('Take control check:', err);
    } finally {
      setConnectingTab(false);
    }
  };

  const fetchOllamaModels = useCallback(async () => {
    setFetchingOllamaModels(true);
    try {
      const resp = (await browser.runtime.sendMessage({
        type: 'models.list',
        providerId: 'ollama',
      } as IPCMessage)) as any;
      if (resp?.models && Array.isArray(resp.models) && resp.models.length > 0) {
        setOllamaModels(resp.models);
        setActiveModel((cur) => {
          const nextModel = resp.models.includes(cur) ? cur : resp.models[0];
          const target = providersList.find((p) => p.id === 'ollama');
          if (target && target.defaultModel !== nextModel) {
            browser.runtime.sendMessage({
              type: 'provider.save',
              config: { ...target, defaultModel: nextModel, enabled: true },
            } as IPCMessage).catch(() => null);
          }
          return nextModel;
        });
      }
    } catch (err) {
      console.warn('Failed to fetch Ollama models:', err);
    } finally {
      setFetchingOllamaModels(false);
    }
  }, [providersList]);

  useEffect(() => {
    if (showConfig && selectedProviderId === 'ollama') {
      fetchOllamaModels();
    }
  }, [showConfig, selectedProviderId, fetchOllamaModels]);

  // Quick save provider key directly from the side panel
  const handleQuickSaveProvider = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingKey(true);
    setTestResult(null);
    try {
      const targetProvider = providersList.find((p) => p.id === selectedProviderId);
      if (!targetProvider) return;

      const cleanKey = apiKeyInput.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '');
      const updated: ProviderConfig = {
        ...targetProvider,
        apiKey: cleanKey,
        enabled: cleanKey.length > 0 || targetProvider.kind === 'ollama',
      };

      await browser.runtime.sendMessage({
        type: 'provider.save',
        config: updated,
      } as IPCMessage);

      // Update local provider list without resetting selection
      setProvidersList((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setApiKeyInput(cleanKey);
      setHasProvider(cleanKey.length > 0 || targetProvider.kind === 'ollama');
      setKeySavedToast(true);
      setTimeout(() => setKeySavedToast(false), 2500);
    } catch (err) {
      console.error('Failed to save provider:', err);
    } finally {
      setSavingKey(false);
    }
  };

  const handleTestProvider = async () => {
    if (!selectedProviderId) return;
    setTestingProvider(true);
    setTestResult(null);
    try {
      const cleanKey = apiKeyInput.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '');
      const target = providersList.find((p) => p.id === selectedProviderId);
      if (target) {
        await browser.runtime.sendMessage({
          type: 'provider.save',
          config: {
            ...target,
            apiKey: cleanKey,
            enabled: cleanKey.length > 0 || target.kind === 'ollama',
          },
        } as IPCMessage);
      }
      const resp = (await browser.runtime.sendMessage({
        type: 'provider.test',
        providerId: selectedProviderId,
      } as IPCMessage)) as any;
      if (resp?.result) {
        setTestResult(resp.result);
        if (resp.result.availableModels && resp.result.availableModels.length > 0) {
          if (selectedProviderId === 'ollama') {
            setOllamaModels(resp.result.availableModels);
          }
          if (!resp.result.availableModels.includes(activeModel)) {
            setActiveModel(resp.result.availableModels[0]);
            const target = providersList.find((p) => p.id === selectedProviderId);
            if (target) {
              browser.runtime.sendMessage({
                type: 'provider.save',
                config: { ...target, defaultModel: resp.result.availableModels[0], enabled: true },
              } as IPCMessage).catch(() => null);
            }
          }
        }
      }
    } catch (err: any) {
      setTestResult({ ok: false, message: err?.message || String(err) });
    } finally {
      setTestingProvider(false);
    }
  };

  // Listen for orchestrator events from background
  useEffect(() => {
    const listener = (msg: any) => {
      if (!msg || msg.type !== 'run.event') return;
      handleOrchestratorEvent(msg.event as OrchestratorEvent);
    };
    browser.runtime.onMessage.addListener(listener);
    return () => browser.runtime.onMessage.removeListener(listener);
  }, []);

  const handleOrchestratorEvent = useCallback((event: OrchestratorEvent) => {
    switch (event.type) {
      case 'start':
        setIsRunning(true);
        setSteps([]);
        setPendingConfirmation(null);
        break;

      case 'step': {
        if (!event.stepIndex || !event.toolName || !event.actionSummary) break;
        const stepItem: StepItem = {
          id: `step_${event.stepIndex}_${Date.now()}`,
          stepIndex: event.stepIndex,
          toolName: event.toolName,
          args: event.args || {},
          actionSummary: event.actionSummary,
          status: (event.status as StepItem['status']) || 'running',
          error: event.error,
        };
        setSteps((prev) => {
          const idx = prev.findIndex(
            (s) => s.stepIndex === event.stepIndex && s.toolName === event.toolName
          );
          if (idx >= 0) {
            const updated = [...prev];
            updated[idx] = { ...updated[idx], ...stepItem };
            return updated;
          }
          return [...prev, stepItem];
        });
        break;
      }

      case 'confirm':
        if (event.confirmation) {
          setPendingConfirmation(event.confirmation);
        }
        break;

      case 'done':
        setIsRunning(false);
        setPendingConfirmation(null);
        setMessages((prev) => [
          ...prev,
          {
            id: `done_${Date.now()}`,
            sender: 'agent',
            text: event.summary || 'Task completed.',
            isSuccess: true,
          },
        ]);
        break;

      case 'aborted':
        setIsRunning(false);
        setPendingConfirmation(null);
        setMessages((prev) => [
          ...prev,
          {
            id: `aborted_${Date.now()}`,
            sender: 'system',
            text: 'Run stopped.',
          },
        ]);
        break;

      case 'error':
        setIsRunning(false);
        setPendingConfirmation(null);
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            sender: 'system',
            text: event.error || 'An error occurred during the run.',
            isError: true,
            errorMeta: {
              code: event.errorCode,
              status: event.statusHttp,
              remediation: event.remediation,
              details: event.details,
              providerId: event.providerId || selectedProviderId,
              model: activeModel,
              tabUrl: currentTab?.url,
              timestamp: new Date().toLocaleTimeString(),
              canRetry: true,
            },
          },
        ]);
        break;
    }
  }, [selectedProviderId, activeModel, currentTab]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const command = input.trim();
    if (!command || isRunning) return;

    // Always sync the currently displayed key to storage before running
    const cleanKey = apiKeyInput.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '');
    if (selectedProviderId) {
      const targetProvider = providersList.find((p) => p.id === selectedProviderId);
      if (targetProvider) {
        // Force-save the current provider as enabled planner, even if key was already correct
        await browser.runtime.sendMessage({
          type: 'provider.save',
          config: {
            ...targetProvider,
            apiKey: cleanKey || targetProvider.apiKey || '',
            enabled: Boolean(cleanKey || (targetProvider.apiKey?.trim()) || targetProvider.kind === 'ollama'),
          },
        } as IPCMessage);
      }
    }

    // Ensure content script is attached before sending
    if (currentTab?.id && !tabReady) {
      if ((browser as any).scripting?.executeScript) {
        await (browser as any).scripting.executeScript({
          target: { tabId: currentTab.id },
          files: ['content-scripts/content.js'],
        }).catch(() => null);
        await new Promise((r) => setTimeout(r, 200));
      }
    }

    setInput('');
    setLastCommand(command);
    setSteps([]);
    setMessages((prev) => [
      ...prev,
      {
        id: `user_${Date.now()}`,
        sender: 'user',
        text: runMode === 'dry_run' ? `[Dry Run] ${command}` : command,
      },
    ]);

    const resp = (await browser.runtime.sendMessage({
      type: 'run.start',
      command,
      mode: runMode,
      providerId: selectedProviderId,
    } as IPCMessage)) as IPCResponse;

    if (resp.type === 'error') {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'system',
          text: resp.message,
          isError: true,
          errorMeta: {
            code: resp.errorCode,
            status: resp.status,
            remediation: resp.remediation,
            details: resp.details,
            providerId: selectedProviderId,
            model: activeModel,
            tabUrl: currentTab?.url,
            timestamp: new Date().toLocaleTimeString(),
            canRetry: true,
          },
        },
      ]);
    }
  };

  const handleRetry = (cmd?: string) => {
    const toRun = cmd || lastCommand;
    if (toRun) {
      setInput(toRun);
    }
  };

  const handleStop = async () => {
    await browser.runtime.sendMessage({ type: 'run.stop' } as IPCMessage);
  };

  const handleConfirmAnswer = async (approved: boolean) => {
    setPendingConfirmation(null);
    await browser.runtime.sendMessage({
      type: 'confirm.answer',
      approved,
    } as IPCMessage);
  };

  const handleOpenOptions = () => {
    if (browser.runtime.openOptionsPage) {
      browser.runtime.openOptionsPage();
    } else {
      window.open(browser.runtime.getURL('/options.html'));
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <header className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-brand-600 flex items-center justify-center text-white text-xs font-bold shadow-sm">
            TP
          </div>
          <div>
            <h1 className="text-sm font-semibold leading-tight">TabPilot</h1>
            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              className="text-[10px] text-slate-500 hover:text-brand-600 dark:text-slate-400 font-mono flex items-center gap-1 cursor-pointer"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${hasProvider ? 'bg-emerald-500' : 'bg-amber-500'} inline-block`} />
              <span>{hasProvider ? `${activeProvider} (${activeModel})` : 'Configure LLM'}</span>
              {showConfig ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Mode toggle */}
          <button
            type="button"
            onClick={() => setRunMode((m) => (m === 'run' ? 'dry_run' : 'run'))}
            title={runMode === 'dry_run' ? 'Dry Run mode – no real actions' : 'Run mode – will execute actions'}
            className={`p-1.5 rounded-lg transition ${
              runMode === 'dry_run'
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Beaker className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleOpenOptions}
            title="Open Full Settings"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Quick Provider Setup Drawer */}
      {showConfig && (
        <div className="p-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm shrink-0">
          <form onSubmit={handleQuickSaveProvider} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-brand-500" />
                Active LLM Provider
              </span>
              <button
                type="button"
                onClick={handleOpenOptions}
                className="text-[11px] text-brand-600 hover:underline"
              >
                Advanced settings
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <select
                value={selectedProviderId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedProviderId(id);
                  setTestResult(null);
                  const p = providersList.find((x) => x.id === id);
                  setApiKeyInput(p?.apiKey || '');
                  if (id === 'ollama') {
                    fetchOllamaModels();
                  }
                  if (p) {
                    setActiveProvider(p.name);
                    setActiveModel(p.defaultModel);
                    // Save to make this the active planner — do NOT call refreshProviders after
                    browser.runtime.sendMessage({
                      type: 'provider.save',
                      config: { ...p, enabled: Boolean(p.apiKey?.trim()) || p.kind === 'ollama' },
                    } as IPCMessage).catch(() => null);
                  }
                }}
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {providersList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.apiKey || p.kind === 'ollama' ? '✓' : ''}
                  </option>
                ))}
              </select>

              {selectedProviderId === 'ollama' ? (
                <div className="space-y-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                      Ollama Local Model
                    </span>
                    <button
                      type="button"
                      onClick={fetchOllamaModels}
                      disabled={fetchingOllamaModels}
                      className="text-[10px] text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-2.5 h-2.5 ${fetchingOllamaModels ? 'animate-spin' : ''}`} />
                      {fetchingOllamaModels ? 'Fetching…' : 'Refresh Models'}
                    </button>
                  </div>

                  <div className="flex gap-1.5 items-center">
                    {ollamaModels.length > 0 ? (
                      <select
                        value={activeModel}
                        onChange={(e) => {
                          const m = e.target.value;
                          setActiveModel(m);
                          const target = providersList.find((p) => p.id === 'ollama');
                          if (target) {
                            browser.runtime.sendMessage({
                              type: 'provider.save',
                              config: { ...target, defaultModel: m, enabled: true },
                            } as IPCMessage).catch(() => null);
                          }
                        }}
                        className="flex-1 text-xs font-mono px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      >
                        {ollamaModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={activeModel}
                        onChange={(e) => {
                          const m = e.target.value;
                          setActiveModel(m);
                          const target = providersList.find((p) => p.id === 'ollama');
                          if (target) {
                            browser.runtime.sendMessage({
                              type: 'provider.save',
                              config: { ...target, defaultModel: m, enabled: true },
                            } as IPCMessage).catch(() => null);
                          }
                        }}
                        placeholder="e.g. gemma4:latest"
                        className="flex-1 text-xs font-mono px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    )}
                    <button
                      type="button"
                      onClick={handleTestProvider}
                      disabled={testingProvider}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-brand-600 hover:bg-brand-700 text-white transition shrink-0 disabled:opacity-50"
                    >
                      {testingProvider ? 'Testing…' : 'Test'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={apiKeyInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setApiKeyInput(val);
                      setTestResult(null);
                      // Auto-save the key on every keystroke/paste, but DON'T trigger refreshProviders
                      // (the storage listener fires but now won't reset the selected provider)
                      const cleanKey = val.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '');
                      const target = providersList.find((p) => p.id === selectedProviderId);
                      if (target && cleanKey !== (target.apiKey || '')) {
                        browser.runtime.sendMessage({
                          type: 'provider.save',
                          config: {
                            ...target,
                            apiKey: cleanKey,
                            enabled: cleanKey.length > 0 || target.kind === 'ollama',
                          },
                        } as IPCMessage).catch(() => null);
                      }
                    }}
                    placeholder="Paste API Key (sk-...)"
                    className="w-full text-xs font-mono pl-2.5 pr-8 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      title={showKey ? 'Hide API key' : 'Show API key'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
                    >
                      {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={savingKey}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition shrink-0 ${
                      keySavedToast
                        ? 'bg-emerald-600 text-white'
                        : 'bg-brand-600 hover:bg-brand-700 text-white'
                    }`}
                  >
                    {savingKey ? 'Saving…' : keySavedToast ? '✓ Saved' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTestProvider}
                    disabled={testingProvider}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition shrink-0"
                  >
                    {testingProvider ? 'Testing…' : 'Test'}
                  </button>
                </div>
              )}
            </div>

            {testResult && (
              <p className={`text-[11px] font-medium flex items-center gap-1 ${
                testResult.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}>
                {testResult.ok ? <Check className="w-3 h-3 shrink-0" /> : <AlertCircle className="w-3 h-3 shrink-0" />}
                <span className="truncate">{testResult.message}</span>
              </p>
            )}

            {keySavedToast && !testResult && (
              <p className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                <Check className="w-3 h-3" /> Saved! Provider is now active.
              </p>
            )}
          </form>
        </div>
      )}

      {/* Active Tab & Page Control Bar */}
      <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-1.5 truncate mr-2">
          <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
            {currentTab?.domain || 'Current Tab'}
          </span>
          {tabReady ? (
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
              Connected
            </span>
          ) : (
            <span className="text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-1 font-semibold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
              Standby
            </span>
          )}
        </div>

        {!tabReady && currentTab && (
          <button
            type="button"
            onClick={handleTakeControl}
            disabled={connectingTab}
            title="Grant TabPilot control over this webpage"
            className="px-2 py-0.5 text-[11px] font-semibold bg-brand-600 hover:bg-brand-700 text-white rounded-md transition flex items-center gap-1 shrink-0"
          >
            <ShieldCheck className="w-3 h-3" />
            {connectingTab ? 'Connecting…' : 'Take Control'}
          </button>
        )}
      </div>

      {/* Provider missing banner */}
      {!hasProvider && !showConfig && (
        <div className="px-3 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 shrink-0">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            No API key saved.
          </div>
          <button
            onClick={() => setShowConfig(true)}
            className="underline font-semibold"
          >
            Enter Key
          </button>
        </div>
      )}

      {/* Dry-run banner */}
      {runMode === 'dry_run' && (
        <div className="px-3 py-1.5 bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200/60 dark:border-amber-900/50 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5 shrink-0">
          <Beaker className="w-3.5 h-3.5 shrink-0" />
          Dry Run: The agent will plan actions without modifying the webpage.
        </div>
      )}

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {/* Chat messages */}
        {messages.map((m) => {
          if (m.sender === 'system') {
            if (m.isError) {
              return (
                <ErrorCard
                  key={m.id}
                  message={m.text}
                  meta={m.errorMeta}
                  onRetry={() => handleRetry(lastCommand)}
                  onOpenSettings={() => setShowConfig(true)}
                  onTakeControl={handleTakeControl}
                />
              );
            }
            return (
              <div
                key={m.id}
                className={`p-2.5 rounded-xl text-xs flex items-start gap-2 ${
                  m.isSuccess
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                    : 'bg-slate-200/60 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.isSuccess && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                <span className="whitespace-pre-wrap">{m.text}</span>
              </div>
            );
          }

          const isUser = m.sender === 'user';
          return (
            <div key={m.id} className={`flex items-start gap-2 ${isUser ? 'flex-row-reverse' : ''}`}>
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs mt-0.5 ${
                  isUser
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {isUser ? <User className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
              </div>
              <div
                className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                  isUser
                    ? 'bg-brand-600 text-white rounded-tr-none'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-tl-none shadow-xs'
                }`}
              >
                {m.isSuccess ? (
                  <span className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    {m.text}
                  </span>
                ) : (
                  m.text
                )}
              </div>
            </div>
          );
        })}

        {/* Step log section */}
        {steps.length > 0 && (
          <div className="space-y-1.5 mt-2">
            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide px-1">
              Execution Steps
            </p>
            {steps.map((step) => (
              <StepLog key={step.id} step={step} />
            ))}
          </div>
        )}

        {/* Thinking indicator */}
        {isRunning && steps.length === 0 && (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-1 pl-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-brand-500" />
            <span>Planning…</span>
          </div>
        )}

        {/* Confirmation card */}
        {pendingConfirmation && (
          <ConfirmationCard
            confirmation={pendingConfirmation}
            onAnswer={handleConfirmAnswer}
          />
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
      <footer className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <form onSubmit={handleSend} className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isRunning}
            placeholder={
              isRunning
                ? 'TabPilot is working…'
                : 'Describe a task or ask a question…'
            }
            className="w-full text-xs pl-3 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition disabled:opacity-50"
          />

          {isRunning ? (
            <button
              type="button"
              onClick={handleStop}
              title="Stop execution"
              className="absolute right-1.5 p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition shadow-xs"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              title="Send command"
              className="absolute right-1.5 p-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 transition shadow-xs cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </footer>
    </div>
  );
}
