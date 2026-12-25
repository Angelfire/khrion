import { useEffect, useMemo } from 'react';
import { useApp } from './core/appStore';
import { ModulesContext } from './core/modules';
import { getModule } from './modules/registry';
import type { ModuleDefinition } from './core/types';
import { AddSheet, BottomNav, Modules, Onboarding, Settings, Toaster } from './shell/Shell';
import { Today } from './shell/Today';
import { AssistantSheet } from './shell/Assistant';
import { announceRestore } from './core/backup';
import { protectStorage } from './core/storage';

function useTheme() {
  const theme = useApp((s) => s.theme);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const t = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = t;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0a0d14' : '#eae9e6');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

export function App() {
  const { enabled, view, onboarded } = useApp();
  useTheme();
  // child effects (the Toaster) run first, so the toast has somewhere to show
  useEffect(announceRestore, []);
  // once there's something to keep, ask the browser not to evict it
  useEffect(() => {
    if (onboarded) void protectStorage();
  }, [onboarded]);

  const modules = useMemo(() => enabled.map(getModule).filter((m): m is ModuleDefinition => Boolean(m)), [enabled]);

  if (!onboarded) return <Onboarding />;

  const active = modules.find((m) => m.id === view);
  const content =
    view === 'modules' ? (
      <Modules />
    ) : view === 'settings' ? (
      <Settings />
    ) : active ? (
      <active.Page key={active.id} />
    ) : (
      <Today />
    );

  return (
    <ModulesContext.Provider value={modules}>
      <main className="app">{content}</main>
      <BottomNav />
      <AddSheet />
      <AssistantSheet />
      {modules.map((m) => m.Background && <m.Background key={m.id} />)}
      {modules.map((m) => m.Overlay && <m.Overlay key={m.id} />)}
      <Toaster />
    </ModulesContext.Provider>
  );
}
