import { Bell, CalendarDays, Dumbbell, Flame, ListChecks, Pill, StickyNote, type LucideIcon } from 'lucide-react';
import type { DraftKind, ItemKind } from './types';

export const KIND_META: Record<ItemKind | DraftKind, { label: string; icon: LucideIcon; color: string }> = {
  task: { label: 'Tarea', icon: ListChecks, color: '#ee8a5b' },
  event: { label: 'Evento', icon: CalendarDays, color: '#3d9be0' },
  habit: { label: 'Hábito', icon: Flame, color: '#5cb15c' },
  reminder: { label: 'Recordatorio', icon: Bell, color: '#e26d5a' },
  workout: { label: 'Entreno', icon: Dumbbell, color: '#7c5cd6' },
  note: { label: 'Nota', icon: StickyNote, color: '#e2ac2c' },
  med: { label: 'Medicación', icon: Pill, color: '#2fa89a' },
};

/** Order used by the filter bubbles on "Hoy". */
export const KIND_ORDER: ItemKind[] = ['habit', 'event', 'task', 'reminder', 'med', 'workout'];

export const DRAFT_KINDS: DraftKind[] = ['task', 'event', 'habit', 'note', 'reminder'];

export const WEEKDAY_LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
export const WEEKDAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** Monday-first display order of day indexes (0 = Sunday). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** `days` (undefined = every day) as the string values a toggle group works with. */
export const dayValues = (days?: number[]) => (days ?? [0, 1, 2, 3, 4, 5, 6]).map(String);
/** Back from toggle values; all seven collapse to undefined ("every day"). */
export const daysFrom = (values: string[]) => (values.length === 7 ? undefined : values.map(Number).sort());

export const fmtDays = (days?: number[]) => {
  if (!days || days.length === 7) return 'Diario';
  const set = [...days].sort().join();
  if (set === '1,2,3,4,5') return 'Entre semana';
  if (set === '0,6') return 'Fines de semana';
  const names = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  return WEEK_ORDER.filter((d) => days.includes(d)).map((d) => names[d]).join(', ');
};
