import type { FindingRecord, ScanRecord } from '../api/types';

export interface HistoricalEntry {
  scan_id: string;
  scan_number: number | string;
  device_name: string;
  detected: boolean;
}

export function findingKey(finding: FindingRecord): string | null {
  if (!finding.rule_id) return null;
  const evidence = typeof finding.evidence === 'string'
    ? finding.evidence.trim()
    : Array.isArray(finding.evidence)
      ? finding.evidence.map((item) => String(item).trim()).sort().join('|')
      : '';
  return evidence ? `${finding.rule_id}::${evidence}` : finding.rule_id;
}

export function scanIdentity(scan: ScanRecord): string | null {
  return typeof scan.scan_id === 'string' && scan.scan_id ? scan.scan_id : null;
}

export function comparableDevice(current: ScanRecord, candidate: ScanRecord): boolean {
  return typeof current.device_name === 'string' && current.device_name.length > 0
    && typeof candidate.device_name === 'string' && candidate.device_name.length > 0
    && current.device_name === candidate.device_name;
}

export function numericScanNumber(scan: ScanRecord): number {
  const value = Number(scan.scan_number);
  return Number.isFinite(value) ? value : -1;
}

export function compareFindings(previous: FindingRecord[], current: FindingRecord[]) {
  const previousCounts = new Map<string, number>();
  const currentCounts = new Map<string, number>();
  for (const finding of previous) {
    const key = findingKey(finding);
    if (key) previousCounts.set(key, (previousCounts.get(key) ?? 0) + 1);
  }
  for (const finding of current) {
    const key = findingKey(finding);
    if (key) currentCounts.set(key, (currentCounts.get(key) ?? 0) + 1);
  }
  const keys = new Set([...previousCounts.keys(), ...currentCounts.keys()]);
  const newItems: string[] = [];
  const resolvedItems: string[] = [];
  const persistentItems: string[] = [];
  for (const key of keys) {
    const before = previousCounts.get(key) ?? 0;
    const after = currentCounts.get(key) ?? 0;
    for (let i = 0; i < Math.max(after - before, 0); i++) newItems.push(key);
    for (let i = 0; i < Math.max(before - after, 0); i++) resolvedItems.push(key);
    for (let i = 0; i < Math.min(before, after); i++) persistentItems.push(key);
  }
  return { newItems, resolvedItems, persistentItems };
}

export function historySummary(entries: HistoricalEntry[], selectedScanId: string) {
  const ordered = [...entries].sort((a, b) => Number(a.scan_number) - Number(b.scan_number));
  const selectedIndex = ordered.findIndex((entry) => entry.scan_id === selectedScanId);
  if (selectedIndex < 0) {
    return { ordered, selectedFound: false, firstDetected: null, priorAppearances: 0, currentStreak: 0, reappeared: false };
  }
  const throughSelected = ordered.slice(0, selectedIndex + 1);
  const selected = throughSelected.at(-1)!;
  const beforeSelected = throughSelected.slice(0, -1);
  const detected = throughSelected.filter((entry) => entry.detected);
  let streak = 0;
  for (let i = throughSelected.length - 1; i >= 0 && throughSelected[i].detected; i--) streak += 1;
  let previouslyDetected = false;
  let absentAfterDetection = false;
  for (const entry of beforeSelected) {
    if (entry.detected) previouslyDetected = true;
    else if (previouslyDetected) absentAfterDetection = true;
  }
  return {
    ordered,
    selectedFound: true,
    firstDetected: detected[0]?.scan_number ?? null,
    priorAppearances: beforeSelected.filter((entry) => entry.detected).length,
    currentStreak: streak,
    reappeared: selected.detected && absentAfterDetection,
  };
}
