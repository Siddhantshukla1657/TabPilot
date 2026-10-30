import React from 'react';
import { SafetySettings } from '@/storage/defaults';
import { ShieldAlert, AlertTriangle, History } from 'lucide-react';

interface SafetyTabProps {
  settings: SafetySettings;
  onUpdateSettings: (settings: Partial<SafetySettings>) => Promise<void>;
}

export function SafetyTab({ settings, onUpdateSettings }: SafetyTabProps) {
  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Safety & Control
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Enforce strict guardrails and confirmation checkpoints before the agent performs irreversible actions.
        </p>
      </div>

      <div className="space-y-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
            <ShieldAlert className="w-5 h-5 text-brand-600" />
            Confirmation Checkpoints
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            The agent will pause execution and present a confirmation card in the side panel before carrying out these actions.
          </p>

          <div className="space-y-3">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Always confirm before submitting forms
              </span>
              <input
                type="checkbox"
                checked={settings.confirmSubmit}
                onChange={(e) => onUpdateSettings({ confirmSubmit: e.target.checked })}
                className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Always confirm before checkout / purchase buttons
              </span>
              <input
                type="checkbox"
                checked={settings.confirmPurchase}
                onChange={(e) => onUpdateSettings({ confirmPurchase: e.target.checked })}
                className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Always confirm before delete or destructive actions
              </span>
              <input
                type="checkbox"
                checked={settings.confirmDelete}
                onChange={(e) => onUpdateSettings({ confirmDelete: e.target.checked })}
                className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300"
              />
            </label>
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Loop Limits & Guardrails
          </h3>

          <div className="mt-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Maximum steps per task
            </label>
            <input
              type="number"
              min={5}
              max={100}
              value={settings.maxStepsPerRun}
              onChange={(e) =>
                onUpdateSettings({ maxStepsPerRun: parseInt(e.target.value, 10) || 25 })
              }
              className="w-32 text-sm px-3 py-1.5 border rounded-lg bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Stops the agent if it exceeds this number of steps to avoid infinite loops and runaway API usage.
            </p>
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-2">
            <History className="w-5 h-5 text-slate-500" />
            Execution History
          </h3>

          <label className="flex items-center justify-between cursor-pointer mt-2">
            <div>
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Store execution logs locally
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Saves previous commands and step logs locally in the extension. Disabled by default for privacy.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.enableRunHistory}
              onChange={(e) => onUpdateSettings({ enableRunHistory: e.target.checked })}
              className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300"
            />
          </label>

          {settings.enableRunHistory && (
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  if (confirm('Clear all stored task execution history?')) {
                    await browser.runtime.sendMessage({ type: 'history.clear' });
                    alert('Task history cleared.');
                  }
                }}
                className="px-3 py-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 rounded-lg transition"
              >
                Clear History Logs
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
