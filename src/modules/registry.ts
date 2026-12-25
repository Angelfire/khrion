import type { ModuleDefinition } from '../core/types';
import { tasksModule } from './tasks';
import { calendarModule } from './calendar';
import { habitsModule } from './habits';
import { notesModule } from './notes';
import { remindersModule } from './reminders';
import { pomodoroModule } from './pomodoro';
import { goalsModule } from './goals';
import { journalModule } from './journal';
import { libraryModule } from './library';
import { gymModule } from './gym';
import { medsModule } from './meds';

/**
 * Every module available in "Módulos › Añadir más".
 * To add one: create src/modules/<id>/index.tsx exporting a ModuleDefinition and list it here.
 */
export const MODULES: ModuleDefinition[] = [
  tasksModule,
  calendarModule,
  habitsModule,
  notesModule,
  remindersModule,
  medsModule,
  pomodoroModule,
  goalsModule,
  journalModule,
  libraryModule,
  gymModule,
];

export const getModule = (id: string) => MODULES.find((m) => m.id === id);
