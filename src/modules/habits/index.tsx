import { useState } from 'react';
import { create } from 'zustand';
import { Flame, Pencil, Plus, Trash } from 'lucide-react';
import type { AgendaItem, ModuleDefinition } from '../../core/types';
import { addDays, parseISODate, todayISO, toISODate } from '../../core/date';
import { dayValues, daysFrom, fmtDays, WEEK_ORDER, WEEKDAY_LETTERS, WEEKDAY_NAMES } from '../../core/kinds';
import { isDone, isScheduled, streakOf, useHabits, valueOf } from './store';
import { toast } from '../../core/toast';
import { AgendaRow, ConfirmButton, cssVar, Empty, Field, ProgressBar, RoundBtn, Sheet, Tabs, ToggleChip, ToggleChips, TopBar, useLastId } from '../../core/ui';
import { KIND_META } from '../../core/kinds';

const COLOR = KIND_META.habit.color;

/** The habit opened from a row in Hoy (its sheet shows over that screen). */
const useHabitUI = create<{ editing: string | null }>(() => ({ editing: null }));

const celebrateIfAllDone = (date: string) => {
  const { habits, log } = useHabits.getState();
  const due = habits.filter((h) => isScheduled(h, date));
  if (due.length > 1 && due.every((h) => isDone(h, valueOf(log, h.id, date)))) toast('🌱 ¡Todos los hábitos de hoy!');
};

function habitItems(date: string): AgendaItem[] {
  const { habits, log, setValue } = useHabits.getState();
  return habits
    .filter((h) => isScheduled(h, date) && (toISODate(new Date(h.createdAt)) <= date || date >= todayISO()))
    .map((h) => {
      const v = valueOf(log, h.id, date);
      const done = isDone(h, v);
      return {
        id: h.id,
        moduleId: 'habits',
        kind: 'habit' as const,
        date,
        time: h.time,
        title: h.name,
        done,
        streak: streakOf(h, log),
        counter: h.target > 1 ? { value: v, target: h.target } : undefined,
        toggle: () => {
          setValue(h.id, date, done ? 0 : h.target);
          if (!done) celebrateIfAllDone(date);
        },
        inc: () => {
          setValue(h.id, date, Math.min(h.target, v + 1));
          if (v + 1 === h.target) celebrateIfAllDone(date);
        },
        dec: () => setValue(h.id, date, v - 1),
        open: () => useHabitUI.setState({ editing: h.id }),
      };
    });
}

const SUGGESTIONS: [string, number, string?][] = [
  ['Tomar agua', 8, 'vasos'],
  ['Leer', 20, 'páginas'],
  ['Caminar 10 min', 1],
  ['Planear mañana', 1],
  ['Escribir una línea', 1],
];

function HabitSheet({ id, open, onClose }: { id: string | null; open: boolean; onClose: () => void }) {
  const { habits, add, update, remove } = useHabits();
  const existing = habits.find((h) => h.id === id);
  const [draft, setDraft] = useState<{ name: string; time: string; target: number; unit: string; days?: number[] }>({
    name: '',
    time: '',
    target: 1,
    unit: '',
  });
  const v = existing
    ? { name: existing.name, time: existing.time ?? '', target: existing.target, unit: existing.unit ?? '', days: existing.days }
    : draft;
  const patch = (p: Partial<typeof draft>) =>
    existing
      ? update(existing.id, { ...p, time: p.time !== undefined ? p.time || undefined : existing.time })
      : setDraft({ ...draft, ...p });

  return (
    <Sheet open={open} onClose={onClose} title={existing ? 'Editar hábito' : 'Nuevo hábito'} editsExisting={Boolean(existing)}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!existing && draft.name.trim())
            add({
              name: draft.name.trim(),
              time: draft.time || undefined,
              target: Math.max(1, draft.target),
              unit: draft.unit || undefined,
              days: draft.days,
            });
          setDraft({ name: '', time: '', target: 1, unit: '' });
          onClose();
        }}
      >
        {!existing && (
          <div className="row wrap">
            {SUGGESTIONS.map(([name, target, unit]) => (
              <button type="button" key={name} className="chip" onClick={() => setDraft({ ...draft, name, target, unit: unit ?? '' })}>
                {name}
              </button>
            ))}
          </div>
        )}
        <input className="input-lg" placeholder="Nombre del hábito" aria-label="Nombre del hábito" value={v.name} onChange={(e) => patch({ name: e.target.value })} autoFocus={!existing} />
        <div className="grid-2">
          <Field label="Hora (opcional)">
            <input type="time" value={v.time} onChange={(e) => patch({ time: e.target.value })} />
          </Field>
          <Field label="Meta diaria">
            <input type="number" min={1} value={v.target} onChange={(e) => patch({ target: Math.max(1, Number(e.target.value)) })} />
          </Field>
        </div>
        <Field label={`Días · ${fmtDays(v.days)}`} group>
          <ToggleChips className="day-picker" value={dayValues(v.days)} onChange={(ds) => ds.length > 0 && patch({ days: daysFrom(ds) })} label="Días">
            {WEEK_ORDER.map((d) => (
              <ToggleChip key={d} value={String(d)} className={!v.days || v.days.includes(d) ? 'on' : ''} label={WEEKDAY_NAMES[d]}>
                {WEEKDAY_LETTERS[d]}
              </ToggleChip>
            ))}
          </ToggleChips>
        </Field>
        {v.target > 1 && (
          <Field label="Unidad">
            <input placeholder="páginas, vasos, minutos…" value={v.unit} onChange={(e) => patch({ unit: e.target.value })} />
          </Field>
        )}
        <p className="muted small">Pocos y pequeños. Perder un día no borra tu racha hasta el día siguiente.</p>
        <div className="row between">
          {existing ? (
            <ConfirmButton
              className="btn ghost danger"
              title={`¿Borrar «${existing.name}»?`}
              description="También se borran su racha y su historial. No se puede deshacer."
              confirmLabel="Borrar hábito"
              onConfirm={() => {
                remove(existing.id);
                onClose();
              }}
            >
              <Trash size={18} /> Borrar
            </ConfirmButton>
          ) : (
            <span />
          )}
          <button className="btn primary" disabled={!v.name.trim()}>
            {existing ? 'Listo' : 'Crear'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

const MAX_WEEKS = 15;

/** Monday of the week that contains `iso`. */
const weekStart = (iso: string) => addDays(iso, -((parseISODate(iso).getDay() + 6) % 7));

/** The map starts the week the oldest habit was created (never a wall of empty months),
 *  and a habit's days before it existed are blank, not "missed". */
function Heatmap() {
  const { habits, log } = useHabits();
  const today = todayISO();

  if (!habits.length) return <Empty>Crea un hábito para ver tu mapa.</Empty>;

  const born = (h: { createdAt: number }) => toISODate(new Date(h.createdAt));
  const oldest = habits.map(born).sort()[0];
  const thisWeek = weekStart(today);
  const span = Math.round((parseISODate(thisWeek).getTime() - parseISODate(weekStart(oldest)).getTime()) / (7 * 86_400_000)) + 1;
  const weeks = Math.min(MAX_WEEKS, Math.max(1, span));
  const start = addDays(thisWeek, -(weeks - 1) * 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));

  const ratio = (date: string) => {
    const due = habits.filter((h) => born(h) <= date && isScheduled(h, date));
    return due.length ? due.reduce((sum, h) => sum + Math.min(1, valueOf(log, h.id, date) / h.target), 0) / due.length : 0;
  };
  const dayLabels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((l) => (
    <b key={l} aria-hidden>
      {l}
    </b>
  ));
  const cell = (d: string, before: boolean, off: boolean, value: number) => (
    <i
      key={d}
      title={d}
      className={d > today ? 'future' : before ? 'before' : off ? 'off' : ''}
      style={cssVar('--a', d > today || before ? 0 : 0.12 + value * 0.88)}
    />
  );

  return (
    <div className="stack">
      <section className="card">
        <h2 className="card-title">Todos los hábitos</h2>
        {weeks < 3 && <p className="muted small">Tu mapa empieza con tus hábitos: cada día suma una casilla.</p>}
        <div className="heatmap" style={cssVar('--weeks', weeks)}>
          {dayLabels}
          {days.map((d) => cell(d, d < oldest, false, ratio(d)))}
        </div>
      </section>
      {habits.map((h) => {
        const streak = streakOf(h, log);
        const fresh = !isDone(h, valueOf(log, h.id, today)) && isScheduled(h, today);
        return (
          <section key={h.id} className="card">
            <div className="row between">
              <h2 className="card-title">{h.name}</h2>
              {streak > 0 ? (
                <span className="streak">
                  <Flame size={14} /> {streak}
                </span>
              ) : (
                fresh && <span className="muted small">Empieza hoy</span>
              )}
            </div>
            <div className="heatmap" style={cssVar('--weeks', weeks)}>
              {dayLabels}
              {days.map((d) => cell(d, d < born(h), !isScheduled(h, d), Math.min(1, valueOf(log, h.id, d) / h.target)))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function HabitOverlay() {
  const editing = useHabitUI((s) => s.editing);
  const shown = useLastId(editing);
  return <HabitSheet key={shown ?? 'none'} id={shown} open={Boolean(editing)} onClose={() => useHabitUI.setState({ editing: null })} />;
}

function HabitsPage() {
  const habits = useHabits((s) => s.habits);
  useHabits((s) => s.log); // re-render on log changes
  const [tab, setTab] = useState<'today' | 'heatmap' | 'all'>('today');
  const [sheet, setSheet] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const today = todayISO();
  const items = habitItems(today).sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
  const done = items.filter((i) => i.done).length;

  return (
    <div className="page">
      <TopBar
        title="Hábitos"
        actions={
          <RoundBtn label="Nuevo hábito" onClick={() => setSheet({ open: true, id: null })}>
            <Plus size={24} />
          </RoundBtn>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        label="Vista de hábitos"
        options={[
          { value: 'today', label: 'Hoy' },
          { value: 'heatmap', label: 'Mapa' },
          { value: 'all', label: 'Todos' },
        ]}
      >
        {tab === 'today' &&
          (items.length ? (
            <>
              <section className="card">
                <div className="row between">
                  <h2 className="card-title">Progreso de hoy</h2>
                  <span className="muted">
                    {done} de {items.length} completados
                  </span>
                </div>
                <ProgressBar value={done / items.length} />
              </section>
              <h2 className="section-title">Hábitos de hoy</h2>
              <div className="list">
                {items.map((i) => (
                  <AgendaRow key={i.id} item={{ ...i, open: undefined }} />
                ))}
              </div>
            </>
          ) : (
            <Empty>
              Empieza con uno solo. De verdad, uno.
              <button className="btn primary" onClick={() => setSheet({ open: true, id: null })}>
                <Plus size={18} /> Crear hábito
              </button>
            </Empty>
          ))}

        {tab === 'heatmap' && <Heatmap />}

        {tab === 'all' && (
          <div className="list">
            {habits.map((h) => (
              <div key={h.id} className="agenda-row">
                <span className="agenda-icon" style={cssVar('--kc', COLOR)}>
                  <KIND_META.habit.icon size={24} />
                </span>
                <span className="agenda-main">
                  <span className="agenda-title">{h.name}</span>
                  <span className="agenda-sub">
                    {[fmtDays(h.days), h.time, h.target > 1 ? `${h.target} ${h.unit ?? ''}`.trim() : null].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <button className="icon-btn touch" onClick={() => setSheet({ open: true, id: h.id })} aria-label={`Editar ${h.name}`}>
                  <Pencil size={18} />
                </button>
              </div>
            ))}
            {!habits.length && <Empty>Aún no hay hábitos.</Empty>}
          </div>
        )}
      </Tabs>
      <HabitSheet key={sheet.id ?? 'new'} id={sheet.id} open={sheet.open} onClose={() => setSheet({ open: false, id: null })} />
    </div>
  );
}

export const habitsModule: ModuleDefinition = {
  id: 'habits',
  name: 'Hábitos',
  icon: Flame,
  color: COLOR,
  description: 'Hábitos simples o con contador (10/20 páginas), rachas amables y mapa de calor.',
  Page: HabitsPage,
  Overlay: HabitOverlay,
  agenda: { subscribe: (l) => useHabits.subscribe(l), getItems: habitItems },
  capture: {
    kinds: ['habit'],
    create: (d) => {
      useHabits.getState().add({ name: d.title, time: d.time, target: 1, days: d.days });
    },
  },
};
