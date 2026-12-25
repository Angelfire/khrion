import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { parse } from './assistant';
import type { Draft } from './types';

interface AssistantState {
  pending: { text: string; drafts: Draft[] } | null;
  log: { text: string; count: number; at: number }[];
  propose: (text: string) => void;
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
      propose: (text) =>
        set((s) => ({
          pending: s.pending
            ? { text: `${s.pending.text}\n${text}`, drafts: [...s.pending.drafts, ...parse(text)] }
            : { text, drafts: parse(text) },
        })),
      updateDraft: (id, patch) =>
        set((s) =>
          s.pending ? { pending: { ...s.pending, drafts: s.pending.drafts.map((d) => (d.id === id ? { ...d, ...patch } : d)) } } : s,
        ),
      removeDraft: (id) =>
        set((s) => (s.pending ? { pending: { ...s.pending, drafts: s.pending.drafts.filter((d) => d.id !== id) } } : s)),
      clear: () => set({ pending: null }),
      record: (text, count) => set((s) => ({ log: [{ text, count, at: Date.now() }, ...s.log].slice(0, 10) })),
    }),
    { name: 'khrion:assistant', partialize: (s) => ({ log: s.log }) },
  ),
);

