import React, { useEffect, useState, useRef } from 'react';
import { Send, Settings, Bot, User, Sparkles, AlertCircle, RefreshCw } from 'lucide-react';
import { ModelRole, ProviderConfig } from '@/types/llm';
import { IPCMessage, IPCResponse } from '@/types/ipc';

interface Message {
  id: string;
  sender: 'user' | 'agent' | 'system';
  text: string;
  timestamp: Date;
  isError?: boolean;
}

export function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'system',
      text: 'Hello! I am TabPilot. Type a prompt or web automation command to begin.',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeModel, setActiveModel] = useState<string>('gpt-4o-mini');
  const [activeProvider, setActiveProvider] = useState<string>('OpenAI');
  const [hasConfiguredProvider, setHasConfiguredProvider] = useState<boolean>(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function checkSetup() {
      try {
        const resp = (await browser.runtime.sendMessage({
          type: 'providers.get',
        } as IPCMessage)) as IPCResponse;

        if (resp.type === 'providers.result') {
          const enabled = resp.providers.find((p) => p.enabled);
          if (enabled) {
            setActiveProvider(enabled.name);
            setActiveModel(enabled.defaultModel);
            setHasConfiguredProvider(true);
          } else {
            // Check if any has an API key or is Ollama
            const hasAny = resp.providers.some((p) => p.apiKey || p.kind === 'ollama');
            setHasConfiguredProvider(hasAny);
          }
        }
      } catch (err) {
        console.warn('Failed to load initial status:', err);
      }
    }
    checkSetup();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleOpenOptions = () => {
    if (browser.runtime.openOptionsPage) {
      browser.runtime.openOptionsPage();
    } else {
      window.open(browser.runtime.getURL('/options.html'));
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const prompt = input.trim();
    if (!prompt || loading) return;

    const userMsg: Message = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: prompt,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const resp = (await browser.runtime.sendMessage({
        type: 'chat.prompt',
        prompt,
      } as IPCMessage)) as IPCResponse;

      if (resp.type === 'chat.prompt.result') {
        const agentMsg: Message = {
          id: `agent_${Date.now()}`,
          sender: 'agent',
          text: resp.response.text || '(Executed without text output)',
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, agentMsg]);
        if (resp.response.model) {
          setActiveModel(resp.response.model);
        }
      } else if (resp.type === 'error') {
        const errMsg: Message = {
          id: `err_${Date.now()}`,
          sender: 'system',
          text: resp.remediation
            ? `${resp.message}\n\n💡 Fix: ${resp.remediation}`
            : resp.message,
          timestamp: new Date(),
          isError: true,
        };
        setMessages((prev) => [...prev, errMsg]);
      }
    } catch (err: any) {
      const errMsg: Message = {
        id: `err_${Date.now()}`,
        sender: 'system',
        text: `Error connecting to background service: ${err?.message || String(err)}`,
        timestamp: new Date(),
        isError: true,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-brand-600 flex items-center justify-center text-white text-xs font-bold">
            TP
          </div>
          <div>
            <h1 className="text-sm font-semibold leading-tight">TabPilot</h1>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
              {activeProvider} • {activeModel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenOptions}
          title="Open Settings"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
          <Settings className="w-4 h-4" />
        </button>
      </header>

      {/* Warning banner if setup needed */}
      {!hasConfiguredProvider && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Configure an LLM provider to start chatting.</span>
          </div>
          <button
            onClick={handleOpenOptions}
            className="underline font-semibold hover:text-amber-950 dark:hover:text-amber-100"
          >
            Configure
          </button>
        </div>
      )}

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m) => {
          if (m.sender === 'system') {
            return (
              <div
                key={m.id}
                className={`p-3 rounded-xl text-xs ${
                  m.isError
                    ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
                    : 'bg-slate-200/60 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.text}</div>
              </div>
            );
          }

          const isUser = m.sender === 'user';
          return (
            <div
              key={m.id}
              className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs ${
                  isUser
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
              </div>

              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                  isUser
                    ? 'bg-brand-600 text-white rounded-tr-none'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-tl-none shadow-xs'
                }`}
              >
                {m.text}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-1 pl-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-brand-500" />
            <span>Thinking...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <footer className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a message or command..."
            disabled={loading}
            className="flex-1 text-xs px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="p-2.5 rounded-xl bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40 transition shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </footer>
    </div>
  );
}
