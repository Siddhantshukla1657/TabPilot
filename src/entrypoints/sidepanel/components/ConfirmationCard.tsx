import React from 'react';
import { ShieldAlert, Check, X } from 'lucide-react';
import { PendingConfirmation } from '@/core/session';

interface ConfirmationCardProps {
  confirmation: PendingConfirmation;
  onAnswer: (approved: boolean) => void;
}

export function ConfirmationCard({ confirmation, onAnswer }: ConfirmationCardProps) {
  return (
    <div className="p-3.5 my-2 rounded-xl bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 shadow-md animate-in fade-in slide-in-from-bottom-2 duration-200">
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="flex-1">
          <h4 className="text-xs font-semibold text-amber-900 dark:text-amber-200">
            Confirmation Required
          </h4>
          <p className="text-xs text-amber-800 dark:text-amber-300 mt-1 font-medium">
            {confirmation.actionSummary}
          </p>
          {confirmation.reason && (
            <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-0.5">
              {confirmation.reason}
            </p>
          )}

          <div className="flex items-center gap-2 mt-3">
            <button
              type="button"
              onClick={() => onAnswer(true)}
              className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1 shadow-xs transition"
            >
              <Check className="w-3.5 h-3.5" />
              Approve
            </button>
            <button
              type="button"
              onClick={() => onAnswer(false)}
              className="flex-1 px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 transition"
            >
              <X className="w-3.5 h-3.5" />
              Deny
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

