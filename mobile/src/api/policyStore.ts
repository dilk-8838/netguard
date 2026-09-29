import type { PolicyPack } from './types';

const POLICY_STORAGE_KEY = 'netguard-policy-packs-v1';

export function loadPolicyPacks(): PolicyPack[] {
  try {
    const raw = window.localStorage.getItem(POLICY_STORAGE_KEY);
    if (!raw) return [];
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is PolicyPack => Boolean(
      item && typeof item === 'object'
      && typeof item.id === 'string'
      && typeof item.name === 'string'
      && typeof item.description === 'string'
      && Array.isArray(item.rule_ids)
      && item.rule_ids.every((ruleId: unknown) => typeof ruleId === 'string')
      && typeof item.updated_at === 'string'
    ));
  } catch {
    return [];
  }
}

export function savePolicyPacks(packs: PolicyPack[]): void {
  window.localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(packs));
}
