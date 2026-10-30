import React from 'react';
import { ModelRole, ProviderConfig, RoleModelMapping } from '@/types/llm';
import { Sparkles, FormInput, HelpCircle } from 'lucide-react';

interface ModelsTabProps {
  providers: ProviderConfig[];
  roleMappings: RoleModelMapping[];
  onUpdateRoleMapping: (mappings: RoleModelMapping[]) => Promise<void>;
}

export function ModelsTab({
  providers,
  roleMappings,
  onUpdateRoleMapping,
}: ModelsTabProps) {
  const enabledProviders = providers.filter((p) => p.enabled);

  const getMapping = (role: ModelRole): RoleModelMapping => {
    return (
      roleMappings.find((m) => m.role === role) || {
        role,
        providerId: enabledProviders[0]?.id || providers[0]?.id || 'openai',
        model: enabledProviders[0]?.defaultModel || providers[0]?.defaultModel || 'gpt-4o-mini',
      }
    );
  };

  const updateRole = (role: ModelRole, providerId: string, model: string) => {
    const updated = [...roleMappings];
    const idx = updated.findIndex((m) => m.role === role);
    if (idx >= 0) {
      updated[idx] = { role, providerId, model };
    } else {
      updated.push({ role, providerId, model });
    }
    onUpdateRoleMapping(updated);
  };

  const roles: {
    id: ModelRole;
    name: string;
    description: string;
    icon: React.ReactNode;
    recommended: string;
  }[] = [
    {
      id: 'planner',
      name: 'Agent Planner',
      description: 'Drives the observe, plan, act loop on web pages. Needs good tool calling and reasoning.',
      icon: <Sparkles className="w-5 h-5 text-indigo-500" />,
      recommended: 'claude-3-5-sonnet, gpt-4o, or llama-3.3-70b',
    },
    {
      id: 'mapper',
      name: 'Form Mapper',
      description: 'Maps detected form fields to your profile details. Can use a fast, cost-effective model.',
      icon: <FormInput className="w-5 h-5 text-emerald-500" />,
      recommended: 'gemini-2.0-flash, gpt-4o-mini, or llama3.2',
    },
    {
      id: 'quiz',
      name: 'Quiz Answerer',
      description: 'Answers multiple choice and text questions based on question context.',
      icon: <HelpCircle className="w-5 h-5 text-amber-500" />,
      recommended: 'gpt-4o, claude-3-5-haiku, or gemini-2.0-flash',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Model Routing
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Assign different LLM providers and models to specific task roles for optimal cost, speed, and accuracy.
        </p>
      </div>

      <div className="space-y-4">
        {roles.map((r) => {
          const current = getMapping(r.id);
          const activeProvider = providers.find((p) => p.id === current.providerId);

          return (
            <div
              key={r.id}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">{r.icon}</div>
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100">{r.name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {r.description}
                  </p>
                  <p className="text-xs text-brand-600 dark:text-brand-400 mt-1">
                    Recommended: {r.recommended}
                  </p>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Provider
                      </label>
                      <select
                        value={current.providerId}
                        onChange={(e) => {
                          const newProv = providers.find((p) => p.id === e.target.value);
                          updateRole(r.id, e.target.value, newProv?.defaultModel || current.model);
                        }}
                        className="w-full text-sm px-3 py-2 border rounded-lg bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                      >
                        {providers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} {!p.enabled ? '(Disabled)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Model Name
                      </label>
                      <input
                        type="text"
                        value={current.model}
                        onChange={(e) => updateRole(r.id, current.providerId, e.target.value)}
                        placeholder="Model identifier"
                        className="w-full text-sm font-mono px-3 py-2 border rounded-lg bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
