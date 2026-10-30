import React, { useState } from 'react';
import {
  MousePointer,
  Keyboard,
  ListFilter,
  ArrowUpDown,
  Navigation,
  Clock,
  Camera,
  CheckCircle2,
  XCircle,
  RefreshCw,
  MinusCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export interface StepItem {
  id: string;
  stepIndex: number;
  toolName: string;
  args: Record<string, unknown>;
  actionSummary: string;
  status: 'running' | 'ok' | 'failed' | 'skipped' | 'waiting_confirmation';
  error?: string;
}

interface StepLogProps {
  step: StepItem;
}

export function StepLog({ step }: StepLogProps) {
  const [expanded, setExpanded] = useState(false);

  const getToolIcon = () => {
    switch (step.toolName) {
      case 'page_click':
        return <MousePointer className="w-3.5 h-3.5 text-indigo-500" />;
      case 'page_type':
        return <Keyboard className="w-3.5 h-3.5 text-emerald-500" />;
      case 'page_select':
        return <ListFilter className="w-3.5 h-3.5 text-amber-500" />;
      case 'page_scroll':
        return <ArrowUpDown className="w-3.5 h-3.5 text-sky-500" />;
      case 'page_navigate':
        return <Navigation className="w-3.5 h-3.5 text-blue-500" />;
      case 'page_wait':
        return <Clock className="w-3.5 h-3.5 text-slate-500" />;
      case 'page_screenshot':
        return <Camera className="w-3.5 h-3.5 text-purple-500" />;
      default:
        return <MousePointer className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  const getStatusIcon = () => {
    switch (step.status) {
      case 'running':
        return <RefreshCw className="w-3.5 h-3.5 text-brand-500 animate-spin" />;
      case 'ok':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />;
      case 'failed':
        return <XCircle className="w-3.5 h-3.5 text-rose-500" />;
      case 'skipped':
        return <MinusCircle className="w-3.5 h-3.5 text-slate-400" />;
      default:
        return null;
    }
  };

  return (
    <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1 rounded-md bg-slate-100 dark:bg-slate-800 shrink-0">
            {getToolIcon()}
          </span>
          <span className="font-mono text-[10px] text-slate-400 font-semibold">
            #{step.stepIndex}
          </span>
          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
            {step.actionSummary}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {getStatusIcon()}
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {step.error && (
        <div className="mt-2 p-1.5 rounded bg-rose-50 dark:bg-rose-950/40 text-[11px] text-rose-600 dark:text-rose-300">
          {step.error}
        </div>
      )}

      {expanded && (
        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400">
          <div>
            <span className="font-semibold text-slate-500">Tool: </span>
            {step.toolName}
          </div>
          <div>
            <span className="font-semibold text-slate-500">Args: </span>
            {JSON.stringify(step.args, null, 2)}
          </div>
        </div>
      )}
    </div>
  );
}

