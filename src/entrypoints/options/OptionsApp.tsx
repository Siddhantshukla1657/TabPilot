import React, { useEffect, useState } from 'react';
import {
  Cpu,
  Route,
  User,
  Shield,
  Sliders,
  Compass,
} from 'lucide-react';
import { ProviderConfig, RoleModelMapping } from '@/types/llm';
import {
  getGrantedOrigins,
  getRoleMappings,
  getSafetySettings,
  getStoredProviders,
  getUserProfile,
  removeGrantedOrigin,
  saveProvider,
  saveRoleMappings,
  saveSafetySettings,
  saveUserProfile,
} from '@/storage/local';
import { SafetySettings } from '@/storage/defaults';
import { ProvidersTab } from './tabs/ProvidersTab';
import { ModelsTab } from './tabs/ModelsTab';
import { ProfileTab } from './tabs/ProfileTab';
import { SitesTab } from './tabs/SitesTab';
import { SafetyTab } from './tabs/SafetyTab';

type TabType = 'providers' | 'models' | 'profile' | 'sites' | 'safety';

export function OptionsApp() {
  const [activeTab, setActiveTab] = useState<TabType>('providers');
  const [loading, setLoading] = useState(true);

  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [roleMappings, setRoleMappings] = useState<RoleModelMapping[]>([]);
  const [profile, setProfile] = useState<Record<string, string>>({});
  const [grantedOrigins, setGrantedOrigins] = useState<string[]>([]);
  const [safetySettings, setSafetySettings] = useState<SafetySettings | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [p, r, prof, sites, safety] = await Promise.all([
          getStoredProviders(),
          getRoleMappings(),
          getUserProfile(),
          getGrantedOrigins(),
          getSafetySettings(),
        ]);
        setProviders(p);
        setRoleMappings(r);
        setProfile(prof);
        setGrantedOrigins(sites);
        setSafetySettings(safety);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleUpdateProvider = async (updated: ProviderConfig) => {
    await saveProvider(updated);
    setProviders((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleUpdateRoleMappings = async (updated: RoleModelMapping[]) => {
    await saveRoleMappings(updated);
    setRoleMappings(updated);
  };

  const handleUpdateProfile = async (updated: Record<string, string>) => {
    await saveUserProfile(updated);
    setProfile(updated);
  };

  const handleRemoveOrigin = async (origin: string) => {
    await removeGrantedOrigin(origin);
    setGrantedOrigins((prev) => prev.filter((o) => o !== origin));
  };

  const handleUpdateSafetySettings = async (partial: Partial<SafetySettings>) => {
    if (!safetySettings) return;
    const updated = { ...safetySettings, ...partial };
    await saveSafetySettings(updated);
    setSafetySettings(updated);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-sm text-slate-500">Loading settings...</div>
      </div>
    );
  }

  const navItems: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'providers', label: 'Providers & Keys', icon: <Cpu className="w-4 h-4" /> },
    { id: 'models', label: 'Model Routing', icon: <Route className="w-4 h-4" /> },
    { id: 'profile', label: 'Autofill Profile', icon: <User className="w-4 h-4" /> },
    { id: 'sites', label: 'Sites & Permissions', icon: <Compass className="w-4 h-4" /> },
    { id: 'safety', label: 'Safety & Guardrails', icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center text-white font-bold text-xl shadow-sm">
          TP
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            TabPilot Settings
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Client-only AI browsing assistant. All settings and keys remain strictly in your browser.
          </p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        <nav className="w-full md:w-56 shrink-0 space-y-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        <main className="flex-1 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          {activeTab === 'providers' && (
            <ProvidersTab providers={providers} onUpdateProvider={handleUpdateProvider} />
          )}
          {activeTab === 'models' && (
            <ModelsTab
              providers={providers}
              roleMappings={roleMappings}
              onUpdateRoleMapping={handleUpdateRoleMappings}
            />
          )}
          {activeTab === 'profile' && (
            <ProfileTab profile={profile} onUpdateProfile={handleUpdateProfile} />
          )}
          {activeTab === 'sites' && (
            <SitesTab grantedOrigins={grantedOrigins} onRemoveOrigin={handleRemoveOrigin} />
          )}
          {activeTab === 'safety' && safetySettings && (
            <SafetyTab
              settings={safetySettings}
              onUpdateSettings={handleUpdateSafetySettings}
            />
          )}
        </main>
      </div>
    </div>
  );
}
