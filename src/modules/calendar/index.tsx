import { useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Download, Plus, Trash, Upload } from 'lucide-react';
import { create } from 'zustand';
import { persist } from '../../core/persist';
import type { AgendaItem, ModuleDefinition } from '../../core/types';
import { addDays, addMinutes, fmtDay, hhmm, todayISO, toISODate, uid } from '../../core/date';
import { sinkSettled, useAgendaGetter } from '../../core/modules';
import { AgendaRow, Chips, cssVar, Empty, Field, Sheet, TopBar, useLastId } from '../../core/ui';
import { downloadFile, parseICS, toICS } from '../../core/ics';
import { removeWithUndo, toast } from '../../core/toast';
import { KIND_META } from '../../core/kinds';

interface CalEvent {
  id: string;
  title: string;
  date: string;
  time?: string;
  endTime?: string;
  cal?: string;
}

const CALS = ['Personal', 'Trabajo', 'Familia', 'Salud'] as const;
const CAL_COLORS: Record<string, string> = { Personal: '#dc5f9b', Trabajo: '#3b82f6', Familia: '#ee8a5b', Salud: '#4fa65a' };

interface CalendarState {
  events: CalEvent[];
  add: (e: Omit<CalEvent, 'id'>) => void;
  addMany: (es: Omit<CalEvent, 'id'>[]) => void;
  update: (id: string, patch: Partial<CalEvent>) => void;
  remove: (id: string) => void;
}

const useCalendar = create<CalendarState>()(
  persist(
    (set) => ({
      events: [],
      add: (e) => set((s) => ({ events: [...s.events, { ...e, id: uid() }] })),
      addMany: (es) =>
        set((s) => {
          // skip exact duplicates (same title + date + time) so re-importing is safe
          const key = (e: Omit<CalEvent, 'id'>) => `${e.title}|${e.date}|${e.time ?? ''}`;
          const seen = new Set(s.events.map(key));
          return { events: [...s.events, ...es.filter((e) => !seen.has(key(e))).map((e) => ({ ...e, id: uid() }))] };
        }),
      update: (id, patch) => set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
      remove: (id) => set((s) => ({ events: s.events.filter((e) => e.id !== id) })),
    }),
    { name: 'khrion:calendar.v2' },
  ),
);

/** Small bridge so agenda rows can open the editor of a specific event. */
const useCalUI = create<{ editing: string | null; setEditing: (id: string | null) => void }>()((set) => ({
  editing: null,
  setEditing: (editing) => set({ editing }),
}));

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function EventSheet({ id, date, open, onClose }: { id?: string | null; date: string; open: boolean; onClose: () => void }) {
  const { events, add, update } = useCalendar();
  const existing = events.find((e) => e.id === id);
  const [draft, setDraft] = useState<Omit<CalEvent, 'id'>>({ title: '', date, cal: 'Personal' });
  const value = existing ?? draft;
  const patch = (p: Partial<CalEvent>) => (existing ? update(existing.id, p) : setDraft({ ...draft, ...p }));

  return (
    <Sheet open={open} onClose={onClose} title={existing ? 'Evento' : 'Nuevo evento'} editsExisting={Boolean(existing)}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!existing && value.title.trim()) add({ ...draft, title: draft.title.trim() });
          setDraft({ title: '', date, cal: 'Personal' });
          onClose();
        }}
      >
        <input className="input-lg" autoFocus={!existing} placeholder="Título" aria-label="Título" value={value.title} onChange={(e) => patch({ title: e.target.value })} />
        <Field label="Fecha">
          <input type="date" value={value.date} onChange={(e) => e.target.value && patch({ date: e.target.value })} />
        </Field>
        <div className="grid-2">
          <Field label="Empieza">
            <input
              type="time"
              value={value.time ?? ''}
              onChange={(e) =>
                patch({ time: e.target.value || undefined, endTime: value.endTime ?? (e.target.value ? addMinutes(e.target.value, 60) : undefined) })
              }
            />
          </Field>
          <Field label="Termina">
            <input type="time" value={value.endTime ?? ''} onChange={(e) => patch({ endTime: e.target.value || undefined })} />
          </Field>
        </div>
        <Field label="Calendario" group>
          <Chips options={CALS} value={value.cal as never} colors={CAL_COLORS} onChange={(cal) => patch({ cal })} />
        </Field>
        <div className="row between">
          {existing ? (
            <button
              type="button"
              className="btn ghost danger"
              onClick={() => {
                removeWithUndo(useCalendar, 'events', existing.id, existing.title);
                onClose();
              }}
            >
              <Trash size={18} /> Borrar
            </button>
          ) : (
            <span />
          )}
          <button className="btn primary" disabled={!value.title.trim()}>
            {existing ? 'Listo' : 'Agregar'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function CalendarPage() {
  const getItems = useAgendaGetter();
  const today = todayISO();
  const [cursor, setCursor] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const [selected, setSelected] = useState(today);
  const [adding, setAdding] = useState(false);

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = toISODate(new Date(cursor.y, cursor.m, 1 - offset));
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [cursor]);

  const shift = (delta: number) =>
    setCursor(({ y, m }) => {
      const d = new Date(y, m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const exportIcs = () => {
    const { events } = useCalendar.getState();
    if (!events.length) return toast('No hay eventos para exportar.');
    downloadFile('khrion.ics', toICS(events.map((e) => ({ ...e, category: e.cal }))), 'text/calendar');
    toast('📅 Ábrelo para añadirlo a Apple Calendar, o impórtalo en Google Calendar.');
  };

  const importIcs = async (file: File) => {
    const parsed = parseICS(await file.text());
    if (!parsed.length) return toast('Ese archivo no tiene eventos que pueda leer. Prueba con uno exportado desde Apple o Google Calendar.');
    useCalendar.getState().addMany(parsed.map(({ category, ...e }) => ({ ...e, cal: CALS.includes(category as never) ? category : 'Personal' })));
    toast(`📥 ${parsed.length} ${parsed.length === 1 ? 'evento importado' : 'eventos importados'}`);
  };

  const fileRef = useRef<HTMLInputElement>(null);
  const monthLabel = new Date(cursor.y, cursor.m, 1).toLocaleDateString('es', { month: 'long', year: 'numeric' });
  const dayItems = sinkSettled(getItems(selected));

  return (
    <div className="page">
      <TopBar
        title="Calendario"
        actions={
          <div className="btn-group">
            <button onClick={exportIcs} aria-label="Exportar a Apple o Google Calendar" title="Exportar a Apple o Google Calendar">
              <Download size={20} />
            </button>
            <button onClick={() => fileRef.current?.click()} aria-label="Importar desde Apple o Google Calendar" title="Importar desde Apple o Google Calendar">
              <Upload size={20} />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".ics,text/calendar"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void importIcs(f);
              }}
            />
            <button onClick={() => setAdding(true)} aria-label="Nuevo evento">
              <Plus size={24} />
            </button>
          </div>
        }
      />
      <section className="card">
        <div className="row between">
          <button className="icon-btn touch" onClick={() => shift(-1)} aria-label="Mes anterior">
            <ChevronLeft />
          </button>
          <h2 className="card-title capitalize">{monthLabel}</h2>
          <button className="icon-btn touch" onClick={() => shift(1)} aria-label="Mes siguiente">
            <ChevronRight />
          </button>
        </div>
        <div className="cal-grid">
          {WEEKDAYS.map((d) => (
            <div key={d} className="cal-wd">
              {d}
            </div>
          ))}
          {cells.map((iso) => {
            const items = getItems(iso).filter((i) => i.kind !== 'habit');
            const inMonth = Number(iso.slice(5, 7)) - 1 === cursor.m;
            return (
              <button
                key={iso}
                className={`cal-cell ${inMonth ? '' : 'out'} ${iso === today ? 'today' : ''} ${iso === selected ? 'selected' : ''}`}
                onClick={() => setSelected(iso)}
                aria-label={`${iso === today ? 'Hoy, ' : ''}${fmtDay(iso)}${items.length ? `, ${items.length} ${items.length === 1 ? 'cosa' : 'cosas'}` : ''}`}
                aria-pressed={iso === selected}
              >
                <span className="cal-num">{Number(iso.slice(8))}</span>
                <span className="cal-dots">
                  {items.slice(0, 4).map((i) => (
                    <i key={`${i.moduleId}-${i.id}`} style={cssVar('--kc', i.tag?.color ?? KIND_META[i.kind].color)} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="section-title">
        <h2>{selected === today ? 'Hoy' : fmtDay(selected)}</h2>
      </div>
      {dayItems.length ? (
        <div className="list">
          {dayItems.map((i) => (
            <AgendaRow key={`${i.moduleId}-${i.id}`} item={i} />
          ))}
        </div>
      ) : (
        <Empty>Nada por aquí. Respira 🌿</Empty>
      )}

      <EventSheet key={`${selected}-new`} date={selected} open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

/** Editing an event opens over whatever screen it was tapped on (Hoy or the calendar). */
function EventOverlay() {
  const { editing, setEditing } = useCalUI();
  const shown = useLastId(editing);
  const date = useCalendar((s) => s.events.find((e) => e.id === shown)?.date) ?? todayISO();
  return <EventSheet key={shown ?? 'none'} id={shown} date={date} open={Boolean(editing)} onClose={() => setEditing(null)} />;
}

export const calendarModule: ModuleDefinition = {
  id: 'calendar',
  name: 'Calendario',
  icon: CalendarDays,
  color: KIND_META.event.color,
  description: 'Eventos con calendarios de colores. Importa y exporta .ics para Apple Calendar y Google Calendar.',
  Page: CalendarPage,
  Overlay: EventOverlay,
  agenda: {
    subscribe: (l) => useCalendar.subscribe(l),
    getItems: (date) =>
      useCalendar
        .getState()
        .events.filter((e) => e.date === date)
        .map<AgendaItem>((e) => ({
          id: e.id,
          moduleId: 'calendar',
          kind: 'event',
          date,
          time: e.time,
          endTime: e.endTime,
          title: e.title,
          // all-day events last until midnight; timed ones until they end (or start, without an end)
          past: date < todayISO() || (date === todayISO() && !!e.time && (e.endTime ?? e.time) <= hhmm(new Date())),
          tag: e.cal ? { label: e.cal, color: CAL_COLORS[e.cal] ?? '#999' } : undefined,
          open: () => useCalUI.getState().setEditing(e.id),
        })),
  },
  capture: {
    kinds: ['event'],
    create: (d) =>
      useCalendar.getState().add({ title: d.title, date: d.date ?? todayISO(), time: d.time, endTime: d.endTime, cal: 'Personal' }),
  },
};
