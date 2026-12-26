import { Fragment } from 'react';
import { ListChecks, Trash } from 'lucide-react';
import type { AgendaItem, ModuleDefinition } from '../../core/types';
import { addDays, fmtPendingSince, fmtRelDay, todayISO } from '../../core/date';
import { cheer, removeManyWithUndo, removeWithUndo } from '../../core/toast';
import { CheckCircle, Chips, Empty, Field, Prio, PRIORITY_LABELS, QuickAdd, Segmented, Sheet, Tabs, TopBar } from '../../core/ui';
import { KIND_META } from '../../core/kinds';
import { TAG_COLORS, TASK_TAGS, useTasks, useTasksTab, type Task, type TaskTab } from './store';

type Tab = TaskTab;

const COLOR = KIND_META.task.color;

function TaskRow({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const toggle = useTasks((s) => s.toggle);
  const today = todayISO();
  const overdue = !task.done && task.date && task.date < today;
  const parts = [
    task.date && (overdue ? fmtPendingSince(task.date) : fmtRelDay(task.date)),
    task.time && <span className="num">{task.time}</span>,
    task.tag,
  ].filter(Boolean);
  return (
    <div className={`agenda-row ${task.done ? 'done' : ''}`}>
      <button className="agenda-main" onClick={onOpen}>
        <span className="agenda-title">
          <span className="agenda-title-text">{task.title}</span>
          <Prio level={task.priority} />
        </span>
        {parts.length > 0 && (
          <span className="agenda-sub">
            {parts.map((p, i) => (
              <Fragment key={i}>
                {i > 0 && ' · '}
                {p}
              </Fragment>
            ))}
          </span>
        )}
      </button>
      <CheckCircle
        done={task.done}
        color={COLOR}
        label={task.title}
        onClick={() => {
          if (!task.done) cheer();
          toggle(task.id);
        }}
      />
    </div>
  );
}

export function TaskEditor({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { tasks, update } = useTasks();
  const task = tasks.find((t) => t.id === id);
  return (
    <Sheet open={Boolean(task)} onClose={onClose} title="Tarea" editsExisting>
      {task && (
        <div className="stack">
          <input
            className="input-lg"
            value={task.title}
            onChange={(e) => update(task.id, { title: e.target.value })}
            placeholder="¿Qué hay que hacer?"
            aria-label="Título"
          />
          <div className="grid-2">
            <Field label="Fecha">
              <input type="date" value={task.date ?? ''} onChange={(e) => update(task.id, { date: e.target.value || undefined })} />
            </Field>
            <Field label="Hora">
              <input type="time" value={task.time ?? ''} onChange={(e) => update(task.id, { time: e.target.value || undefined })} />
            </Field>
          </div>
          <Field label="Prioridad" group>
            <Segmented
              value={String(task.priority) as '0'}
              onChange={(v) => update(task.id, { priority: Number(v) })}
              options={PRIORITY_LABELS.map((label, i) => ({ value: String(i) as '0', label }))}
            />
          </Field>
          <Field label="Etiqueta" group>
            <Chips options={TASK_TAGS} value={task.tag as never} colors={TAG_COLORS} onChange={(tag) => update(task.id, { tag })} />
          </Field>
          <div className="row between">
            <button
              className="btn ghost danger"
              onClick={() => {
                removeWithUndo(useTasks, 'tasks', task.id, task.title);
                onClose();
              }}
            >
              <Trash size={18} /> Borrar
            </button>
            <button className="btn primary" onClick={onClose}>
              Listo
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function TasksPage() {
  const { tasks, add } = useTasks();
  const tab = useTasksTab((s) => s.tab);
  const setTab = (t: Tab) => useTasksTab.setState({ tab: t });
  const setEditing = (editing: string | null) => useTasksTab.setState({ editing });
  const today = todayISO();

  const open = tasks.filter((t) => !t.done);
  const lists: Record<Tab, Task[]> = {
    today: open.filter((t) => t.date && t.date <= today),
    upcoming: open.filter((t) => t.date && t.date > today).sort((a, b) => a.date!.localeCompare(b.date!)),
    inbox: open.filter((t) => !t.date),
    done: tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
  };
  lists.today.sort((a, b) => b.priority - a.priority || (a.time ?? '99').localeCompare(b.time ?? '99'));
  // Same rule as the Hoy screen: what you finished today stays visible, struck through, at the end.
  const doneToday = tasks.filter((t) => t.done && t.date === today);
  const allDoneToday = tab === 'today' && !lists.today.length && doneToday.length > 0;

  const list = tab === 'today' ? [...lists.today, ...doneToday] : lists[tab];
  const empty: Record<Tab, string> = {
    today: 'Nada para hoy. Elige algo de la bandeja o descansa 🌿',
    upcoming: 'Nada programado más adelante.',
    inbox: 'Bandeja vacía. Mente ligera.',
    done: 'Aún no has completado nada… ¡pero vas a hacerlo!',
  };

  return (
    <div className="page">
      <TopBar title="Tareas" />
      <Tabs
        value={tab}
        onChange={setTab}
        label="Listas de tareas"
        options={[
          { value: 'today', label: 'Hoy', sub: lists.today.length || undefined },
          { value: 'upcoming', label: 'Próximas', sub: lists.upcoming.length || undefined },
          { value: 'inbox', label: 'Bandeja', sub: lists.inbox.length || undefined },
          { value: 'done', label: 'Hechas' },
        ]}
      >
        {tab !== 'done' && (
          <QuickAdd
            placeholder={tab === 'inbox' ? 'Vacía tu cabeza aquí…' : 'Nueva tarea…'} aria-label="Nueva tarea"
            onAdd={(title) =>
              add({ title, date: tab === 'today' ? today : tab === 'upcoming' ? addDays(today, 1) : undefined })
            }
          />
        )}
        {list.length ? (
          <div className="list">
            {list.map((t) => (
              <TaskRow key={t.id} task={t} onOpen={() => setEditing(t.id)} />
            ))}
          </div>
        ) : (
          <Empty>{empty[tab]}</Empty>
        )}
        {allDoneToday && <p className="muted center-text">Todo hecho por hoy 🌿</p>}
        {tab === 'done' && list.length > 0 && (
          <button
            className="btn ghost"
            onClick={() =>
              removeManyWithUndo(useTasks, 'tasks', list.map((t) => t.id), (n) => (n === 1 ? '1 tarea completada' : `${n} tareas completadas`))
            }
          >
            Limpiar completadas
          </button>
        )}
      </Tabs>
    </div>
  );
}

/** The task editor lives outside the page so a row in Hoy opens it in place. */
function TaskOverlay() {
  const editing = useTasksTab((s) => s.editing);
  return <TaskEditor id={editing} onClose={() => useTasksTab.setState({ editing: null })} />;
}

export const tasksModule: ModuleDefinition = {
  id: 'tasks',
  name: 'Tareas',
  icon: ListChecks,
  color: COLOR,
  description: 'Bandeja para vaciar la cabeza, tareas con fecha, prioridad y etiquetas.',
  Page: TasksPage,
  Overlay: TaskOverlay,
  agenda: {
    subscribe: (l) => useTasks.subscribe(l),
    getItems: (date) => {
      const { tasks, toggle } = useTasks.getState();
      const today = todayISO();
      return tasks
        .filter((t) => t.date === date || (date === today && !t.done && t.date && t.date < today))
        .map<AgendaItem>((t) => ({
          id: t.id,
          moduleId: 'tasks',
          kind: 'task',
          date,
          time: t.time,
          title: t.title,
          done: t.done,
          priority: t.priority || undefined,
          // carried over, not failed: same muted line as any other detail
          subtitle: t.date && t.date < date ? fmtPendingSince(t.date) : undefined,
          tag: t.tag ? { label: t.tag, color: TAG_COLORS[t.tag] ?? '#999' } : undefined,
          toggle: () => {
            if (!t.done) cheer();
            toggle(t.id);
          },
          open: () => useTasksTab.setState({ editing: t.id }),
        }));
    },
    getUndated: () => {
      const { tasks, update } = useTasks.getState();
      return tasks
        .filter((t) => !t.done && !t.date)
        .map<AgendaItem>((t) => ({
          id: t.id,
          moduleId: 'tasks',
          kind: 'task',
          date: '',
          title: t.title,
          priority: t.priority || undefined,
          open: () => useTasksTab.setState({ editing: t.id }),
          planFor: (date) => update(t.id, { date }),
        }));
    },
  },
  capture: {
    kinds: ['task'],
    create: (d) => useTasks.getState().add({ title: d.title, date: d.date, time: d.time }),
  },
};
