import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Send,
  Settings,
  Bot,
  User,
  Square,
  Play,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Beaker,
} from 'lucide-react';
import { IPCMessage, IPCResponse } from '@/types/ipc';
import { OrchestratorEvent } from '@/core/orchestrator';
import { PendingConfirmation } from '@/core/session';
import { ConfirmationCard } from './components/ConfirmationCard';
import { StepLog, StepItem } from './components/StepLog';

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent' | 'system';
  text: string;
  isError?: boolean;
  isSuccess?: boolean;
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
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, steps, pendingConfirmation]);

  // Load initial provider status
  useEffect(() => {
    browser.runtime.sendMessage({ type: 'providers.get' } as IPCMessage).then((resp: any) => {
      if (resp.type === 'providers.result') {
        const enabled = resp.providers.find((p: any) => p.enabled);
        if (enabled) {
          setActiveProvider(enabled.name);
          setActiveModel(enabled.defaultModel);
          setHasProvider(true);
        } else {
          setHasProvider(false);
        }
      }
    }).catch(() => setHasProvider(false));
  }, []);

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
          status: event.status as StepItem['status'] || 'running',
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
          },
        ]);
        break;
    }
  }, []);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const command = input.trim();
    if (!command || isRunning) return;

    setInput('');
    setSteps([]);
    setMessages((prev) => [
      ...prev,
      {
        id: `user_${Date.now()}`,
        sender: 'user',
        text: runMode === 'dry_run' ? `[Dry Run] ${command}` : command,
      },
    ]);

    const resp = await browser.runtime.sendMessage({
      type: 'run.start',
      command,
      mode: runMode,
    } as IPCMessage) as IPCResponse;

    if (resp.type === 'error') {
      setMessages((prev) => [
        ...prev,
        { id: `err_${Date.now()}`, sender: 'system', text: resp.message, isError: true },
      ]);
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
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono flex items-center gap-1">
              {isRunning ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-500 inline-block animate-pulse" />
                  Running…
                </>
              ) : (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                  Ready
                </>
              )}
            </p>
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
            title="Open Settings"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Provider warning */}
      {!hasProvider && (
        <div className="px-3 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 shrink-0">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            No provider configured.
          </div>
          <button onClick={handleOpenOptions} className="underline font-semibold">
            Configure
          </button>
        </div>
      )}

      {/* Dry-run banner */}
      {runMode === 'dry_run' && (
        <div className="px-3 py-1.5 bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200/60 dark:border-amber-900/50 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5 shrink-0">
          <Beaker className="w-3.5 h-3.5 shrink-0" />
          Dry Run: The agent will plan actions but not execute them on the page.
        </div>
      )}

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {/* Chat messages */}
        {messages.map((m) => {
          if (m.sender === 'system') {
            return (
              <div
                key={m.id}
                className={`p-2.5 rounded-xl text-xs flex items-start gap-2 ${
                  m.isError
                    ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
                    : m.isSuccess
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                    : 'bg-slate-200/60 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.isError && <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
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

      {/* Composer */}
      <footer className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0">
        {isRunning ? (
          <button
            type="button"
            onClick={handleStop}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition"
          >
            <Square className="w-3.5 h-3.5" />
            Stop
          </button>
        ) : (
          <form onSubmit={handleSend} className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                runMode === 'dry_run'
                  ? 'Dry run: describe a task...'
                  : 'Describe a task or ask a question...'
              }
              className="flex-1 text-xs px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="p-2.5 rounded-xl bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40 transition shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </footer>
    </div>
  );
}
