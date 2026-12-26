import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

/** Kinds of things that can appear in the unified "Hoy" list. */
export type ItemKind = 'task' | 'event' | 'habit' | 'reminder' | 'workout' | 'med';

/** One row in the agenda (Hoy + Calendario). Modules build these from their own data. */
export interface AgendaItem {
  id: string;
  moduleId: string;
  kind: ItemKind;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  time?: string;
  endTime?: string;
  title: string;
  subtitle?: string;
  done?: boolean;
  /** Already over (events): shown quieter. Events never enter Hoy's done count. */
  past?: boolean;
  /** Settled without doing it (a skipped dose): quieter, never counted as done; `toggle` undoes it. */
  skipped?: boolean;
  /** Settle it without doing it ("Omitir"), offered next to the check while it's open. */
  skip?: () => void;
  tag?: { label: string; color: string };
  /** 1–3, rendered as "!!!" */
  priority?: number;
  streak?: number;
  /** Counter habits (e.g. read 10/20 pages). */
  counter?: { value: number; target: number };
  toggle?: () => void;
  inc?: () => void;
  dec?: () => void;
  open?: () => void;
  /** Undated items: give them a day (e.g. "Para hoy" in Hoy's "Sin fecha" list). */
  planFor?: (date: string) => void;
}

export interface AgendaSource {
  subscribe: (listener: () => void) => () => void;
  getItems: (date: string) => AgendaItem[];
  /** Open items with no day yet (the task inbox). Hoy lists them so nothing captured goes out of sight. */
  getUndated?: () => AgendaItem[];
}

/** Something the assistant / quick-add can create. */
export type DraftKind = 'task' | 'event' | 'habit' | 'note' | 'reminder';

export interface Draft {
  id: string;
  kind: DraftKind;
  title: string;
  date?: string;
  time?: string;
  endTime?: string;
  body?: string;
  /** Habits: days of week (0 = Sunday). Undefined = every day. */
  days?: number[];
}

export interface CaptureHandler {
  kinds: DraftKind[];
  create: (draft: Draft) => void;
}

/**
 * The contract every module implements. The shell knows nothing about
 * tasks, habits, gym… it only renders whatever modules are enabled.
 */
export interface ModuleDefinition {
  id: string;
  name: string;
  icon: LucideIcon;
  color: string;
  description: string;
  /** Full page shown when opened from "Módulos". */
  Page: ComponentType;
  /** Contribute rows to "Hoy" and the calendar. */
  agenda?: AgendaSource;
  /** Accept items created by the assistant or the + button. */
  capture?: CaptureHandler;
  /** Invisible component mounted while enabled (timers, schedulers). */
  Background?: ComponentType;
  /** Sheets that open over any screen, e.g. editing an item tapped in Hoy. */
  Overlay?: ComponentType;
}
