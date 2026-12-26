import { createContext, useContext, useEffect, useState } from 'react';
import type { AgendaItem, Draft, DraftKind, ModuleDefinition } from './types';

/** Enabled modules, provided by the shell. Modules read this instead of importing the registry. */
export const ModulesContext = createContext<ModuleDefinition[]>([]);

export const useEnabledModules = () => useContext(ModulesContext);

export const useIsEnabled = (id: string) => useEnabledModules().some((m) => m.id === id);

/** Untimed items first (they're "anytime today"), then by time. */
export const sortAgenda = (a: AgendaItem, b: AgendaItem) =>
  Number(Boolean(a.time)) - Number(Boolean(b.time)) || (a.time ?? '').localeCompare(b.time ?? '');

/** Done items, skipped doses and events already over sink to the end (stable sort), so what's still
 *  ahead leads the list. Shared by Hoy and the calendar's day list. */
export const sinkSettled = (items: AgendaItem[]) => {
  const settled = (i: AgendaItem) => Boolean(i.done || i.skipped || i.past);
  return [...items].sort((a, b) => Number(settled(a)) - Number(settled(b)));
};

/** Re-render whenever any enabled module's agenda data changes. */
function useAgendaSubscription(modules: ModuleDefinition[]) {
  const [, setTick] = useState(0);
  const key = modules.map((m) => m.id).join(',');
  useEffect(() => {
    const unsubs = modules
      .filter((m) => m.agenda)
      .map((m) => m.agenda!.subscribe(() => setTick((t) => t + 1)));
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

const collect = (modules: ModuleDefinition[], date: string) =>
  modules.flatMap((m) => m.agenda?.getItems(date) ?? []).sort(sortAgenda);

/** Everything happening on a given day, from every enabled module. */
export function useAgenda(date: string): AgendaItem[] {
  const modules = useEnabledModules();
  useAgendaSubscription(modules);
  return collect(modules, date);
}

/** Open items with no day yet, from every enabled module. */
export function useUndated(): AgendaItem[] {
  const modules = useEnabledModules();
  useAgendaSubscription(modules);
  return modules.flatMap((m) => m.agenda?.getUndated?.() ?? []);
}

/** For views that need many days (calendar month). */
export function useAgendaGetter(): (date: string) => AgendaItem[] {
  const modules = useEnabledModules();
  useAgendaSubscription(modules);
  return (date) => collect(modules, date);
}

/** If the ideal module isn't enabled, save it somewhere sensible instead. */
const FALLBACK: Record<DraftKind, DraftKind[]> = {
  task: ['reminder'],
  reminder: ['task'],
  event: ['reminder', 'task'],
  habit: ['task'],
  note: [],
};

/** Route drafts (from the assistant or the + button) to whichever module accepts them. */
export function useCapture() {
  const modules = useEnabledModules();
  const native = (kind: DraftKind) => modules.find((m) => m.capture?.kinds.includes(kind));
  const resolve = (kind: DraftKind): { module: ModuleDefinition; as: DraftKind } | undefined => {
    for (const k of [kind, ...FALLBACK[kind]]) {
      const m = native(k);
      if (m) return { module: m, as: k };
    }
  };
  return {
    resolve,
    /** Kinds that have a module enabled (no fallbacks) — for the + sheet. */
    kinds: (['task', 'event', 'habit', 'note', 'reminder'] as DraftKind[]).filter((k) => native(k)),
    capture: (d: Draft) => {
      const r = resolve(d.kind);
      if (!r) return false;
      r.module.capture!.create({ ...d, kind: r.as });
      return true;
    },
  };
}
