import { useSyncExternalStore } from "react";
import type { Cycle, CycleInput } from "./calc";

export type Settings = {
  currency: string;
  lang: "en" | "fil";
  theme: "light" | "dark";
  targetFcr: number | null;
  warningFcr: number | null;
  targetSurvival: number | null;
  onboarded: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  currency: "PHP", lang: "en", theme: "light", targetFcr: 1.6, warningFcr: 2.0, targetSurvival: null, onboarded: false,
};

const K = { cycles: "aq.cycles", settings: "aq.settings", draft: "aq.draft" };
const listeners = new Set<() => void>();
let cycles: Cycle[] | null = null;
let settings: Settings | null = null;
const EMPTY: Cycle[] = [];

function read<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function emit() { listeners.forEach((l) => l()); }
function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = () => { cycles = null; settings = null; l(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
}

export function getCycles(): Cycle[] {
  if (!cycles) cycles = read<Cycle[]>(K.cycles, []);
  return cycles;
}
function setCycles(next: Cycle[]) {
  cycles = next;
  localStorage.setItem(K.cycles, JSON.stringify(next));
  emit();
}
export function getSettings(): Settings {
  if (!settings) settings = { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(K.settings, {}) };
  return settings;
}
export function updateSettings(p: Partial<Settings>) {
  settings = { ...getSettings(), ...p };
  localStorage.setItem(K.settings, JSON.stringify(settings));
  emit();
}

export function useCycles() {
  return useSyncExternalStore(subscribe, getCycles, () => EMPTY);
}
export function useSettings() {
  return useSyncExternalStore(subscribe, getSettings, () => DEFAULT_SETTINGS);
}
/** Cycles sorted oldest → newest by end date (then created). */
export function sortChrono(list: Cycle[]) {
  return [...list].sort((a, b) => (a.end_date || a.created_at).localeCompare(b.end_date || b.created_at));
}

function uid() { return crypto.randomUUID(); }

export function saveCycle(input: CycleInput, id?: string): Cycle {
  const now = new Date().toISOString();
  const list = getCycles();
  if (id) {
    const existing = list.find((c) => c.id === id);
    const c: Cycle = { ...input, id, created_at: existing?.created_at ?? now, updated_at: now };
    setCycles(list.map((x) => (x.id === id ? c : x)));
    return c;
  }
  const c: Cycle = { ...input, id: uid(), created_at: now, updated_at: now };
  setCycles([...list, c]);
  return c;
}
export function deleteCycle(id: string) {
  const list = getCycles();
  const idx = list.findIndex((c) => c.id === id);
  const removed = list[idx];
  setCycles(list.filter((c) => c.id !== id));
  return () => { if (removed) { const l = [...getCycles()]; l.splice(idx, 0, removed); setCycles(l); } };
}
export function duplicateCycle(id: string) {
  const c = getCycles().find((x) => x.id === id);
  if (!c) return;
  const { id: _i, created_at: _c, updated_at: _u, ...rest } = c;
  return saveCycle({ ...rest, cycle_name: `${c.cycle_name} (copy)` });
}
export function replaceAll(list: Cycle[]) { setCycles(list); }

export function getDraft(): CycleInput | null { return read<CycleInput | null>(K.draft, null); }
export function setDraft(d: CycleInput | null) {
  if (d) localStorage.setItem(K.draft, JSON.stringify(d)); else localStorage.removeItem(K.draft);
}
