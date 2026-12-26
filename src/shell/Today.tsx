import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LayoutGrid, Sparkles, Sun, Undo2 } from 'lucide-react';
import { addDays, fmtDay, fmtLongDate, greeting, todayISO, weekdayNarrow } from '../core/date';
import { useApp } from '../core/appStore';
import { useAgenda, useAgendaGetter, useUndated } from '../core/modules';
import { KIND_META, KIND_ORDER } from '../core/kinds';
import type { AgendaItem, ItemKind } from '../core/types';
import { AgendaRow, ChoiceGroup, ChoiceItem, cssVar, Empty, ProgressBar, ToggleChip, ToggleChips } from '../core/ui';
import { Composer } from './Assistant';
import { useAssistant } from '../core/assistantStore';
import { EXAMPLES } from '../core/assistant';

function WeekStrip({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const today = todayISO();
  const days = Array.from({ length: 21 }, (_, i) => addDays(today, i - 7));
  const ref = useRef<HTMLDivElement>(null);
  const getItems = useAgendaGetter();
  // Habits repeat almost daily, so only one-off items mark a day as "busy".
  const busy = new Set(days.filter((d) => getItems(d).some((i) => i.kind !== 'habit' && !i.done && !i.past)));
  useEffect(() => {
    const strip = ref.current;
    const sel = strip?.querySelector<HTMLElement>('.selected');
    if (!strip || !sel) return;
    const a = strip.getBoundingClientRect();
    const b = sel.getBoundingClientRect();
    strip.scrollTo({ left: strip.scrollLeft + b.left - a.left - (a.width - b.width) / 2 });
  }, [value]);
  return (
    <div ref={ref} className="week-strip">
      <ChoiceGroup className="week-days" value={value} onChange={onChange} label="Día">
        {days.map((d) => (
          <ChoiceItem
            key={d}
            value={d}
            className={`day-chip ${d === value ? 'selected' : ''} ${d === today ? 'is-today' : ''}`}
            label={`${d === today ? 'Hoy, ' : ''}${fmtDay(d)}${busy.has(d) ? ', con pendientes' : ''}`}
          >
            <span>{weekdayNarrow(d)}</span>
            <strong>{Number(d.slice(8))}</strong>
            <i className={`day-dot ${busy.has(d) ? 'on' : ''}`} aria-hidden />
          </ChoiceItem>
        ))}
      </ChoiceGroup>
    </div>
  );
}

const PLURAL: Record<ItemKind, string> = {
  task: 'tareas',
  event: 'eventos',
  habit: 'hábitos',
  reminder: 'recordatorios',
  workout: 'entrenos',
  med: 'medicinas',
};

/** Captured with no day: folded at the end of today, so nothing goes out of sight. */
function Undated({ items }: { items: AgendaItem[] }) {
  const [open, setOpen] = useState(false);
  const today = todayISO();
  const ref = useRef<HTMLElement>(null);
  // the planned row leaves the fold: keep the keyboard on the next "Para hoy" (or the fold itself)
  const plan = (i: AgendaItem, index: number) => {
    i.planFor?.(today);
    requestAnimationFrame(() => {
      const next = ref.current?.querySelectorAll<HTMLButtonElement>('.undated-plan');
      (next?.[Math.min(index, next.length - 1)] ?? ref.current?.querySelector<HTMLButtonElement>('.undated-toggle'))?.focus();
    });
  };
  return (
    <section className="undated" ref={ref}>
      <button className="undated-toggle" aria-expanded={open} aria-controls="undated-list" onClick={() => setOpen((o) => !o)}>
        <span>
          Sin fecha <span className="muted">({items.length})</span>
        </span>
        <ChevronDown size={20} aria-hidden className="undated-chevron" />
      </button>
      {open && (
        <div className="list" id="undated-list">
          {items.map((i, index) => {
            const Icon = KIND_META[i.kind].icon;
            return (
              <div key={`${i.moduleId}-${i.id}`} className="agenda-row">
                <span className="agenda-icon" style={cssVar('--kc', KIND_META[i.kind].color)}>
                  <Icon size={24} />
                </span>
                <button className="agenda-main" onClick={i.open}>
                  <span className="agenda-title">
                    <span className="agenda-title-text">{i.title}</span>
                  </span>
                </button>
                <button className="btn small touch undated-plan" onClick={() => plan(i, index)} aria-label={`Para hoy: ${i.title}`}>
                  Para hoy
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function Today() {
  const { tab, enabled } = useApp();
  const propose = useAssistant((s) => s.propose);
  const [text, setText] = useState('');
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [hidden, setHidden] = useState<Set<ItemKind>>(new Set());
  const items = useAgenda(date);
  // re-read the agenda each minute (and on return to the app): an event that just ended steps back
  const [, setMinute] = useState(0);
  useEffect(() => {
    const tick = () => setMinute((m) => m + 1);
    const i = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const undated = useUndated();

  const kinds = KIND_ORDER.filter((k) => items.some((i) => i.kind === k));
  // finished items, skipped doses and events already over sink to the end (stable), so what's
  // still ahead leads the list
  const settled = (i: AgendaItem) => Boolean(i.done || i.skipped || i.past);
  const visible = items.filter((i) => !hidden.has(i.kind)).sort((a, b) => Number(settled(a)) - Number(settled(b)));
  // the day's progress counts only what you check off (filters included): an event passing,
  // or a dose skipped, isn't something you did, so neither pads the count
  const trackable = visible.filter((i) => !i.skipped && (i.toggle || i.counter));
  const done = trackable.filter((i) => i.done).length;

  const title = date === today ? 'Hoy' : date === addDays(today, 1) ? 'Mañana' : date === addDays(today, -1) ? 'Ayer' : fmtDay(date);

  return (
    <div className="page today-page">
      <header className="today-head">
        <div>
          <p className="muted">{fmtLongDate(today)}</p>
          <h1 className="greeting">
            <Sun size={34} className="sun" /> {greeting()}
          </h1>
        </div>
      </header>

      <WeekStrip value={date} onChange={setDate} />

      <div className="today-title-row">
        {/* a full date ("Miércoles, 30 de diciembre") steps down so it fits on one line */}
        <h2 className={title.includes(',') ? 'long' : undefined}>{title}</h2>
        <ToggleChips
          className="kind-filters"
          value={kinds.filter((k) => !hidden.has(k))}
          onChange={(shown) => setHidden(new Set(kinds.filter((k) => !shown.includes(k))))}
          label="Mostrar"
        >
          {kinds.map((k) => {
            const meta = KIND_META[k];
            const Icon = meta.icon;
            return (
              <ToggleChip
                key={k}
                value={k}
                className={`kind-filter ${hidden.has(k) ? 'off' : ''}`}
                style={cssVar('--c', meta.color)}
                label={meta.label}
                title={hidden.has(k) ? `Mostrar ${meta.label.toLowerCase()}` : `Ocultar ${meta.label.toLowerCase()}`}
              >
                <Icon size={22} />
              </ToggleChip>
            );
          })}
        </ToggleChips>
      </div>

      {date !== today && (
        <button className="btn small touch back-today" onClick={() => setDate(today)}>
          <Undo2 size={16} aria-hidden /> Volver a hoy
        </button>
      )}

      {trackable.length > 0 && (
        <div className="today-progress">
          {/* keyed by day: changing days shows that day's progress at once; only marking something animates */}
          <ProgressBar key={date} value={done / trackable.length} />
          <span className="meta">
            {done} de {trackable.length} hechos
          </span>
        </div>
      )}

      {visible.length ? (
        <div className="list">
          {visible.map((i) => (
            <AgendaRow key={`${i.moduleId}-${i.id}`} item={i} />
          ))}
        </div>
      ) : null}
      {visible.length > 0 && hidden.size > 0 && (
        <p className="muted small hidden-note">
          Ocultando {kinds.filter((k) => hidden.has(k)).map((k) => PLURAL[k]).join(', ')}.{' '}
          <button className="link-btn" onClick={() => setHidden(new Set())}>
            Mostrar todo
          </button>
        </p>
      )}
      {date === today && trackable.length > 0 && done === trackable.length && hidden.size === 0 && (
        <p className="muted center-text">Todo hecho por hoy 🌿</p>
      )}
      {visible.length ? null : items.length ? (
        <Empty>
          Ocultaste todo con los filtros.
          <button className="btn" onClick={() => setHidden(new Set())}>
            Mostrar todo
          </button>
        </Empty>
      ) : enabled.length && date !== today ? (
        <Empty>Nada por aquí. Respira 🌿</Empty>
      ) : null}

      {date === today && undated.length > 0 && <Undated items={undated} />}

      {!enabled.length && (
        <section className="card stack">
          <h3>Empieza activando módulos</h3>
          <p className="muted small">Tareas, Calendario, Hábitos… Activa solo lo que necesites; lo que crees aparecerá aquí.</p>
          <button className="btn primary" onClick={() => tab('modules')}>
            <LayoutGrid size={18} /> Ir a Módulos
          </button>
        </section>
      )}

      {enabled.length > 0 && items.length === 0 && date === today && (
        <section className="card stack">
          <h3>
            <Sparkles size={18} /> Escribe abajo lo que tienes en la cabeza
          </h3>
          <p className="muted small">Lo convierto en tareas, eventos, hábitos o recordatorios, y te lo muestro antes de guardar. Por ejemplo:</p>
          {EXAMPLES.map((e) => (
            <button key={e} className="example" onClick={() => setText(e)}>
              “{e}”
            </button>
          ))}
        </section>
      )}

      <div className="composer-dock">
        <Composer value={text} onChange={setText} onSubmit={(t) => propose(t, date)} />
      </div>
    </div>
  );
}
