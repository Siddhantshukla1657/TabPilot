import React, { useState } from 'react';
import {
  AlertCircle,
  Key,
  RefreshCw,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
  Terminal,
  ExternalLink,
  ShieldAlert,
  Info,
  Wrench,
  Globe,
} from 'lucide-react';

export interface ErrorMetadata {
  code?: string;
  status?: number;
  remediation?: string;
  details?: unknown;
  providerId?: string;
  model?: string;
  tabUrl?: string;
  timestamp?: string;
  canRetry?: boolean;
}

export interface ErrorCardProps {
  message: string;
  meta?: ErrorMetadata;
  onRetry?: () => void;
  onOpenSettings?: () => void;
  onTakeControl?: () => void;
}

export function ErrorCard({
  message,
  meta,
  onRetry,
  onOpenSettings,
  onTakeControl,
}: ErrorCardProps) {
  const [copied, setCopied] = useState(false);
  const [expandedDebug, setExpandedDebug] = useState(false);

  // Compute category, title and recommendations
  const isAuthError =
    meta?.status === 401 ||
    meta?.status === 403 ||
    meta?.code === 'INVALID_KEY' ||
    message.toLowerCase().includes('authentication') ||
    message.toLowerCase().includes('missing authentication header') ||
    message.toLowerCase().includes('invalid api key') ||
    message.toLowerCase().includes('authorization failed') ||
    message.toLowerCase().includes('forbidden');

  const isTabDisconnected =
    meta?.code === 'TAB_DISCONNECTED' ||
    message.toLowerCase().includes('cannot connect to active tab') ||
    message.toLowerCase().includes('receiving end does not exist');

  const isRestrictedPage =
    meta?.code === 'PAGE_RESTRICTED' ||
    message.toLowerCase().includes('internal pages');

  const isRateLimited =
    meta?.status === 429 ||
    meta?.code === 'RATE_LIMITED' ||
    message.toLowerCase().includes('rate limit');

  const isTimeout =
    meta?.status === 408 ||
    meta?.code === 'TIMEOUT' ||
    message.toLowerCase().includes('timed out');

  const isLoopHalted =
    meta?.code === 'REPEATED_FAILURE' ||
    message.toLowerCase().includes('loop') ||
    message.toLowerCase().includes('halt');

  // Title
  let title = 'Execution Error';
  let badge = meta?.code || (meta?.status ? `HTTP ${meta.status}` : 'ERROR');

  if (isAuthError) {
    title = 'Provider Authentication Failed';
    badge = meta?.status ? `HTTP ${meta.status} • AUTH` : 'AUTH ERROR';
  } else if (isTabDisconnected) {
    title = 'Active Tab Connection Lost';
    badge = 'TAB DISCONNECTED';
  } else if (isRestrictedPage) {
    title = 'Restricted Browser Page';
    badge = 'SYSTEM PAGE';
  } else if (isRateLimited) {
    title = 'Rate Limit Exceeded';
    badge = 'HTTP 429 • RATE LIMIT';
  } else if (isTimeout) {
    title = 'Request Timed Out';
    badge = 'TIMEOUT';
  } else if (isLoopHalted) {
    title = 'Step Guard Triggered';
    badge = 'LOOP GUARD';
  }

  // Actionable remediation guidance
  let effectiveRemediation = meta?.remediation;
  if (!effectiveRemediation) {
    if (isAuthError) {
      effectiveRemediation =
        'Check your API key in the provider drawer above. Ensure the key has no extra quotes, spaces, or duplicate "Bearer " prefixes, and that your provider account has active credits.';
    } else if (isTabDisconnected) {
      effectiveRemediation =
        'TabPilot needs to attach its script to this tab. Click "Take Control" below or reload the page in your browser.';
    } else if (isRestrictedPage) {
      effectiveRemediation =
        'Browser extensions cannot interact with internal chrome:// or about: pages. Navigate to a public website (e.g. google.com or youtube.com) and try again.';
    } else if (isRateLimited) {
      effectiveRemediation =
        'Wait 30-60 seconds for the rate limit window to reset, or switch to an alternative provider in settings.';
    } else if (isTimeout) {
      effectiveRemediation =
        'Check your internet connection or switch to a faster/smaller model (e.g. Llama 3.3 70B or GPT-4o-mini).';
    } else if (isLoopHalted) {
      effectiveRemediation =
        'The agent halted because consecutive actions had no effect. Try rephrasing your prompt with more specific instructions.';
    }
  }

  const handleCopyDebug = () => {
    const debugPayload = {
      title,
      error: message,
      code: meta?.code,
      status: meta?.status,
      remediation: effectiveRemediation,
      provider: meta?.providerId,
      model: meta?.model,
      tabUrl: meta?.tabUrl,
      timestamp: meta?.timestamp || new Date().toISOString(),
      details: meta?.details,
    };
    navigator.clipboard.writeText(JSON.stringify(debugPayload, null, 2)).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 overflow-hidden shadow-xs text-xs animate-in fade-in duration-200">
      {/* Header bar */}
      <div className="p-3 border-b border-rose-200/60 dark:border-rose-900/40 bg-rose-100/50 dark:bg-rose-950/50 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h4 className="font-semibold text-rose-900 dark:text-rose-200 text-xs">
              {title}
            </h4>
            <span className="inline-block mt-0.5 text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-200/70 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300 font-medium">
              {badge}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyDebug}
          title="Copy error debug info"
          className="text-[11px] px-2 py-1 rounded-md border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-slate-800 transition flex items-center gap-1 shrink-0 font-medium"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy Debug'}
        </button>
      </div>

      <div className="p-3 space-y-2.5">
        {/* Error message */}
        <p className="text-rose-900 dark:text-rose-200 font-medium leading-relaxed break-words">
          {message}
        </p>

        {/* Actionable remediation tip */}
        {effectiveRemediation && (
          <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2">
            <Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-amber-900 dark:text-amber-200 leading-normal">
              <span className="font-semibold block mb-0.5">How to resolve:</span>
              {effectiveRemediation}
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {isAuthError && onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium text-[11px] flex items-center gap-1 transition"
            >
              <Key className="w-3 h-3" />
              Configure Provider
            </button>
          )}

          {isTabDisconnected && onTakeControl && (
            <button
              type="button"
              onClick={onTakeControl}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] flex items-center gap-1 transition"
            >
              <Globe className="w-3 h-3" />
              Take Control of Tab
            </button>
          )}

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium text-[11px] flex items-center gap-1 transition"
            >
              <RefreshCw className="w-3 h-3" />
              Retry Task
            </button>
          )}

          {/* Toggle Debug Details */}
          <button
            type="button"
            onClick={() => setExpandedDebug(!expandedDebug)}
            className="ml-auto text-[11px] text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-0.5 font-medium"
          >
            <Terminal className="w-3 h-3" />
            {expandedDebug ? 'Hide Debug Info' : 'Debug Info'}
            {expandedDebug ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </button>
        </div>

        {/* Collapsible Debug Details */}
        {expandedDebug && (
          <div className="mt-2 pt-2 border-t border-rose-200/50 dark:border-rose-900/40 space-y-2 animate-in fade-in duration-150">
            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/70 p-2 rounded-lg border border-slate-200 dark:border-slate-800">
              {meta?.code && (
                <div>
                  <span className="text-slate-400 dark:text-slate-500 block">Code:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{meta.code}</span>
                </div>
              )}
              {meta?.status && (
                <div>
                  <span className="text-slate-400 dark:text-slate-500 block">HTTP Status:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{meta.status}</span>
                </div>
              )}
              {meta?.providerId && (
                <div>
                  <span className="text-slate-400 dark:text-slate-500 block">Provider:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{meta.providerId}</span>
                </div>
              )}
              {meta?.tabUrl && (
                <div className="col-span-2 truncate">
                  <span className="text-slate-400 dark:text-slate-500 block">Page URL:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{meta.tabUrl}</span>
                </div>
              )}
              {meta?.timestamp && (
                <div className="col-span-2">
                  <span className="text-slate-400 dark:text-slate-500 block">Timestamp:</span>
                  <span>{meta.timestamp}</span>
                </div>
              )}
            </div>

            {Boolean(meta?.details) && (
              <pre className="p-2 rounded-lg bg-slate-950 text-slate-200 font-mono text-[10px] overflow-x-auto max-h-36 whitespace-pre-wrap leading-tight">
                {String(
                  typeof meta?.details === 'string'
                    ? meta.details
                    : JSON.stringify(meta?.details, null, 2)
                )}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
