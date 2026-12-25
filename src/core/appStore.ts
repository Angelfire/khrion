import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { goBack, pushLayer, resetLayers } from './history';

export type Theme = 'system' | 'light' | 'dark';

/** Root tabs reachable from the bottom bar. */
export const ROOT_VIEWS = ['today', 'modules'] as const;

interface AppState {
  enabled: string[];
  /** 'today' | 'modules' | 'settings' | <moduleId> */
  view: string;
  history: string[];
  theme: Theme;
  onboarded: boolean;
  addOpen: boolean;
  enable: (id: string) => void;
  disable: (id: string) => void;
  move: (id: string, delta: number) => void;
  /** Push navigation (has a Back). */
  go: (view: string) => void;
  /** Bottom-bar navigation (resets history). */
  tab: (view: string) => void;
  back: () => void;
  setTheme: (t: Theme) => void;
  setAddOpen: (open: boolean) => void;
  finishOnboarding: (ids: string[]) => void;
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      enabled: [],
      view: 'today',
      history: [],
      theme: 'system',
      onboarded: false,
      addOpen: false,
      enable: (id) => set((s) => (s.enabled.includes(id) ? s : { enabled: [...s.enabled, id] })),
      disable: (id) =>
        set((s) => ({ enabled: s.enabled.filter((x) => x !== id), view: s.view === id ? 'modules' : s.view })),
      move: (id, delta) =>
        set((s) => {
          const list = [...s.enabled];
          const i = list.indexOf(id);
          const j = i + delta;
          if (i < 0 || j < 0 || j >= list.length) return s;
          [list[i], list[j]] = [list[j], list[i]];
          return { enabled: list };
        }),
      go: (view) => {
        if (get().view === view) return;
        set((s) => ({ view, history: [...s.history, s.view].slice(-20) }));
        // the system back button returns here instead of leaving the app
        pushLayer(popView);
        window.scrollTo({ top: 0 });
      },
      tab: (view) => {
        resetLayers();
        set({ view, history: [] });
        window.scrollTo({ top: 0 });
      },
      back: () => goBack(popView),
      setTheme: (theme) => set({ theme }),
      setAddOpen: (addOpen) => set({ addOpen }),
      finishOnboarding: (ids) => set({ enabled: ids, onboarded: true, view: 'today', history: [] }),
    }),
    {
      name: 'khrion:app.v2',
      partialize: (s) => ({ enabled: s.enabled, theme: s.theme, onboarded: s.onboarded }),
    },
  ),
);

/** Step back one screen in the store only (history is handled by core/history). */
function popView() {
  useApp.setState((s) => {
    const history = [...s.history];
    const view = history.pop() ?? 'today';
    return { view, history };
  });
  window.scrollTo({ top: 0 });
}

export const navigate = (view: string) => useApp.getState().go(view);
