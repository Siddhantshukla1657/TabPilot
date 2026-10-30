import { describe, it, expect } from 'vitest';
import {
  getStoredProviders,
  saveProvider,
  getRoleMappings,
  saveRoleMappings,
  getSafetySettings,
  saveSafetySettings,
  getUserProfile,
  saveUserProfile,
  getGrantedOrigins,
  addGrantedOrigin,
  removeGrantedOrigin,
} from '@/storage/local';

describe('Storage Layer', () => {
  it('loads default providers and updates a provider', async () => {
    const providers = await getStoredProviders();
    expect(providers.length).toBeGreaterThanOrEqual(6);
    expect(providers.some((p) => p.id === 'openai')).toBe(true);
    expect(providers.some((p) => p.id === 'ollama')).toBe(true);

    const openai = providers.find((p) => p.id === 'openai')!;
    await saveProvider({ ...openai, apiKey: 'sk-new-key', enabled: true });

    const updated = await getStoredProviders();
    const updatedOpenAI = updated.find((p) => p.id === 'openai')!;
    expect(updatedOpenAI.apiKey).toBe('sk-new-key');
    expect(updatedOpenAI.enabled).toBe(true);
  });

  it('saves and reads role mappings', async () => {
    const initial = await getRoleMappings();
    expect(initial.some((m) => m.role === 'planner')).toBe(true);

    await saveRoleMappings([
      { role: 'planner', providerId: 'claude', model: 'claude-3-5-sonnet' },
      { role: 'mapper', providerId: 'gemini', model: 'gemini-2.0-flash' },
      { role: 'quiz', providerId: 'openai', model: 'gpt-4o' },
    ]);

    const updated = await getRoleMappings();
    expect(updated.find((m) => m.role === 'planner')?.providerId).toBe('claude');
  });

  it('manages safety settings and guardrails', async () => {
    const safety = await getSafetySettings();
    expect(safety.confirmSubmit).toBe(true);
    expect(safety.maxStepsPerRun).toBe(25);

    await saveSafetySettings({ maxStepsPerRun: 30, confirmPurchase: false });
    const updated = await getSafetySettings();
    expect(updated.maxStepsPerRun).toBe(30);
    expect(updated.confirmPurchase).toBe(false);
    expect(updated.confirmSubmit).toBe(true);
  });

  it('manages user profile and granted origins', async () => {
    await saveUserProfile({ fullName: 'Alice Doe', email: 'alice@example.com' });
    const profile = await getUserProfile();
    expect(profile.fullName).toBe('Alice Doe');

    await addGrantedOrigin('https://example.com');
    let origins = await getGrantedOrigins();
    expect(origins).toContain('https://example.com');

    await removeGrantedOrigin('https://example.com');
    origins = await getGrantedOrigins();
    expect(origins).not.toContain('https://example.com');
  });
});

