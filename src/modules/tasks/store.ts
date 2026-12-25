import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid } from '../../core/date';

export interface Task {
  id: string;
  title: string;
  date?: string;
  time?: string;
  /** 0 = none, 1–3 = ! to !!! */
  priority: number;
  tag?: string;
  done: boolean;
  doneAt?: number;
  createdAt: number;
}

export const TASK_TAGS = ['Personal', 'Trabajo', 'Salud', 'Hogar', 'Estudio'] as const;
export const TAG_COLORS: Record<string, string> = {
  Personal: '#dc5f9b',
  Trabajo: '#3b82f6',
  Salud: '#4fa65a',
  Hogar: '#d39a2a',
  Estudio: '#8e72d4',
};

interface TasksState {
  tasks: Task[];
  add: (t: Partial<Task> & { title: string }) => string;
  update: (id: string, patch: Partial<Task>) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clearDone: () => void;
}

export type TaskTab = 'today' | 'upcoming' | 'inbox' | 'done';
/** Which Tareas tab is showing and which task is open; outside the page so other screens
 *  (Hoy, the capture toast) can open a tab or a task's editor. */
export const useTasksTab = create<{ tab: TaskTab; editing: string | null }>(() => ({ tab: 'today', editing: null }));

export const useTasks = create<TasksState>()(
  persist(
    (set) => ({
      tasks: [],
      add: (t) => {
        const task: Task = { id: uid(), priority: 0, done: false, createdAt: Date.now(), ...t };
        set((s) => ({ tasks: [...s.tasks, task] }));
        return task.id;
      },
      update: (id, patch) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      toggle: (id) =>
        set((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done, doneAt: t.done ? undefined : Date.now() } : t)),
        })),
      remove: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
      clearDone: () => set((s) => ({ tasks: s.tasks.filter((t) => !t.done) })),
    }),
    { name: 'khrion:tasks' },
  ),
);
