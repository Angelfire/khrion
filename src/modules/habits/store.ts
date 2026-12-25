import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addDays, parseISODate, todayISO, uid } from '../../core/date';

export interface Habit {
  id: string;
  name: string;
  time?: string;
  /** 1 = simple check; >1 = counter (e.g. 20 pages) */
  target: number;
  unit?: string;
  /** Days of week (0 = Sunday). Undefined = every day. */
  days?: number[];
  createdAt: number;
}

export type HabitLog = Record<string, Record<string, number>>;

interface HabitsState {
  habits: Habit[];
  /** log[habitId][YYYY-MM-DD] = value */
  log: HabitLog;
  add: (h: Omit<Habit, 'id' | 'createdAt'>) => string;
  update: (id: string, patch: Partial<Habit>) => void;
  remove: (id: string) => void;
  setValue: (id: string, date: string, value: number) => void;
}

export const useHabits = create<HabitsState>()(
  persist(
    (set) => ({
      habits: [],
      log: {},
      add: (h) => {
        const id = uid();
        set((s) => ({ habits: [...s.habits, { ...h, id, createdAt: Date.now() }] }));
        return id;
      },
      update: (id, patch) => set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) })),
      remove: (id) =>
        set((s) => {
          const log = { ...s.log };
          delete log[id];
          return { habits: s.habits.filter((h) => h.id !== id), log };
        }),
      setValue: (id, date, value) => set((s) => ({ log: { ...s.log, [id]: { ...s.log[id], [date]: Math.max(0, value) } } })),
    }),
    { name: 'khrion:habits.v2' },
  ),
);

export const valueOf = (log: HabitLog, id: string, date: string) => log[id]?.[date] ?? 0;
export const isDone = (h: Habit, v: number) => v >= h.target;
export const isScheduled = (h: Habit, date: string) => !h.days || h.days.includes(parseISODate(date).getDay());

/**
 * Consecutive *scheduled* days done, ending today — or the previous scheduled day,
 * so a streak isn't "lost" before you had the chance today. Unscheduled days are skipped.
 */
export const streakOf = (h: Habit, log: HabitLog) => {
  let d = todayISO();
  if (!isScheduled(h, d) || !isDone(h, valueOf(log, h.id, d))) d = addDays(d, -1);
  let n = 0;
  for (let guard = 0; guard < 730; guard++) {
    if (isScheduled(h, d)) {
      if (!isDone(h, valueOf(log, h.id, d))) break;
      n++;
    }
    d = addDays(d, -1);
  }
  return n;
};

/** Share of scheduled days completed in the last N days (0–1). */
export const completionRate = (h: Habit, log: HabitLog, days = 30) => {
  let scheduled = 0;
  let done = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(todayISO(), -i);
    if (!isScheduled(h, d)) continue;
    scheduled++;
    if (isDone(h, valueOf(log, h.id, d))) done++;
  }
  return scheduled ? done / scheduled : 0;
};
