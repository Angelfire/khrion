import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { parse } from './assistant';
import type { Draft } from './types';

/** Tasks and events without a date land on the day they were captured from (e.g. the day shown in Hoy). */
const onDay = (drafts: Draft[], date?: string) =>
  date ? drafts.map((d) => (!d.date && (d.kind === 'task' || d.kind === 'event') ? { ...d, date } : d)) : drafts;

interface AssistantState {
  /** `date`: the day the capture belongs to when the text doesn't say one. */
  pending: { text: string; drafts: Draft[]; date?: string } | null;
  log: { text: string; count: number; at: number }[];
  propose: (text: string, date?: string) => void;
  updateDraft: (id: string, patch: Partial<Draft>) => void;
  removeDraft: (id: string) => void;
  clear: () => void;
  record: (text: string, count: number) => void;
}

export const useAssistant = create<AssistantState>()(
  persist(
    (set) => ({
      pending: null,
      log: [],
      propose: (text, date) =>
        set((s) => {
          if (!s.pending) return { pending: { text, date, drafts: onDay(parse(text), date) } };
          // "Agrega algo más" keeps the day of the review it extends
          const day = s.pending.date;
          return { pending: { ...s.pending, text: `${s.pending.text}\n${text}`, drafts: [...s.pending.drafts, ...onDay(parse(text), day)] } };
        }),
      updateDraft: (id, patch) =>
        set((s) =>
          s.pending ? { pending: { ...s.pending, drafts: s.pending.drafts.map((d) => (d.id === id ? { ...d, ...patch } : d)) } } : s,
        ),
      removeDraft: (id) =>
        set((s) => (s.pending ? { pending: { ...s.pending, drafts: s.pending.drafts.filter((d) => d.id !== id) } } : s)),
      clear: () => set({ pending: null }),
      record: (text, count) => set((s) => ({ log: [{ text, count, at: Date.now() }, ...s.log].slice(0, 10) })),
    }),
    // the review in progress is kept too: if the phone drops the tab mid-review, it reopens on return
    { name: 'khrion:assistant', partialize: (s) => ({ log: s.log, pending: s.pending }) },
  ),
);

