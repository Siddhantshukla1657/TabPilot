import React, { useState } from 'react';
import { Plus, Trash2, Download, Upload, Check } from 'lucide-react';

interface ProfileTabProps {
  profile: Record<string, string>;
  onUpdateProfile: (profile: Record<string, string>) => Promise<void>;
}

const COMMON_FIELDS = [
  { key: 'fullName', label: 'Full Name' },
  { key: 'email', label: 'Email Address' },
  { key: 'phone', label: 'Phone Number' },
  { key: 'organization', label: 'College / Company' },
  { key: 'address', label: 'Street Address' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State / Province' },
  { key: 'postalCode', label: 'Postal / ZIP Code' },
  { key: 'country', label: 'Country' },
  { key: 'github', label: 'GitHub URL' },
  { key: 'linkedin', label: 'LinkedIn URL' },
];

export function ProfileTab({ profile, onUpdateProfile }: ProfileTabProps) {
  const [customKey, setCustomKey] = useState('');
  const [customVal, setCustomVal] = useState('');
  const [copied, setCopied] = useState(false);

  const handleFieldChange = (key: string, value: string) => {
    onUpdateProfile({ ...profile, [key]: value });
  };

  const handleRemoveField = (key: string) => {
    const updated = { ...profile };
    delete updated[key];
    onUpdateProfile(updated);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customKey.trim()) return;
    onUpdateProfile({ ...profile, [customKey.trim()]: customVal.trim() });
    setCustomKey('');
    setCustomVal('');
  };

  const handleExport = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(profile, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', 'tabpilot-profile.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (typeof parsed === 'object' && parsed !== null) {
          onUpdateProfile({ ...profile, ...parsed });
        }
      } catch (err) {
        alert('Invalid JSON file format.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Form Autofill Profile
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Save your common information. The form-filling skill uses this to map and fill fields accurately with your confirmation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="cursor-pointer px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" />
            Import JSON
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleExport}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {COMMON_FIELDS.map((f) => (
          <div key={f.key}>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {f.label}
            </label>
            <input
              type="text"
              value={profile[f.key] || ''}
              onChange={(e) => handleFieldChange(f.key, e.target.value)}
              placeholder={`Enter ${f.label.toLowerCase()}`}
              className="w-full text-sm px-3 py-2 border rounded-lg bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        ))}
      </div>

      {/* Custom Fields */}
      <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Custom Fields
        </h3>

        {Object.entries(profile)
          .filter(([key]) => !COMMON_FIELDS.some((f) => f.key === key))
          .map(([key, val]) => (
            <div key={key} className="flex items-center gap-2 mb-2">
              <span className="w-1/3 text-xs font-mono font-medium text-slate-600 dark:text-slate-400 truncate">
                {key}
              </span>
              <input
                type="text"
                value={val}
                onChange={(e) => handleFieldChange(key, e.target.value)}
                className="flex-1 text-sm px-3 py-1.5 border rounded-lg bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              <button
                type="button"
                onClick={() => handleRemoveField(key)}
                className="p-2 text-rose-500 hover:text-rose-700 dark:hover:text-rose-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

        <form onSubmit={handleAddCustom} className="flex items-center gap-2 mt-4">
          <input
            type="text"
            value={customKey}
            onChange={(e) => setCustomKey(e.target.value)}
            placeholder="Field key (e.g. graduationYear)"
            className="w-1/3 text-sm px-3 py-2 border rounded-lg bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <input
            type="text"
            value={customVal}
            onChange={(e) => setCustomVal(e.target.value)}
            placeholder="Field value"
            className="flex-1 text-sm px-3 py-2 border rounded-lg bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <button
            type="submit"
            className="px-3 py-2 text-xs font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700 transition flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            Add Field
          </button>
        </form>
      </div>
    </div>
  );
}
