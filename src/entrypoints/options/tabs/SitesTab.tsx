import React from 'react';
import { Globe, Trash2, ShieldCheck, AlertCircle } from 'lucide-react';

interface SitesTabProps {
  grantedOrigins: string[];
  onRemoveOrigin: (origin: string) => Promise<void>;
}

export function SitesTab({ grantedOrigins, onRemoveOrigin }: SitesTabProps) {
  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Site Permissions
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          TabPilot only interacts with web pages you have explicitly granted access to. You can revoke permissions at any time.
        </p>
      </div>

      {grantedOrigins.length === 0 ? (
        <div className="p-8 text-center border border-dashed rounded-xl border-slate-300 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <ShieldCheck className="w-10 h-10 text-brand-500 mx-auto mb-2 opacity-80" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No sites granted yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            When you run an automation on a new website, TabPilot will prompt you for approval and list it here.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {grantedOrigins.map((origin) => (
            <div
              key={origin}
              className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-mono text-slate-800 dark:text-slate-200">
                  {origin}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onRemoveOrigin(origin)}
                className="px-2.5 py-1 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 transition flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Revoke
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
