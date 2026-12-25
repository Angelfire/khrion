import { useEffect, useRef, useState } from 'react';
import { LayoutGrid, Sparkles, Sun } from 'lucide-react';
import { addDays, fmtDay, fmtLongDate, greeting, todayISO, weekdayNarrow } from '../core/date';
import { useApp } from '../core/appStore';
import { useAgenda, useAgendaGetter } from '../core/modules';
import { KIND_META, KIND_ORDER } from '../core/kinds';
import type { ItemKind } from '../core/types';
import { AgendaRow, cssVar, Empty, ProgressBar } from '../core/ui';
import { Composer } from './Assistant';
import { useAssistant } from '../core/assistantStore';
import { EXAMPLES } from '../core/assistant';

function WeekStrip({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const today = todayISO();
  const days = Array.from({ length: 21 }, (_, i) => addDays(today, i - 7));
  const ref = useRef<HTMLDivElement>(null);
  const getItems = useAgendaGetter();
  // Habits repeat almost daily, so only one-off items mark a day as "busy".
  const busy = new Set(days.filter((d) => getItems(d).some((i) => i.kind !== 'habit' && !i.done)));
  useEffect(() => {
    const strip = ref.current;
    const sel = strip?.querySelector<HTMLElement>('.selected');
    if (!strip || !sel) return;
    const a = strip.getBoundingClientRect();
    const b = sel.getBoundingClientRect();
    strip.scrollTo({ left: strip.scrollLeft + b.left - a.left - (a.width - b.width) / 2 });
  }, [value]);
  return (
    <div className="week-strip" ref={ref}>
      {days.map((d) => (
        <button
          key={d}
          className={`day-chip ${d === value ? 'selected' : ''} ${d === today ? 'is-today' : ''}`}
          onClick={() => onChange(d)}
        >
          <span>{weekdayNarrow(d)}</span>
          <strong>{Number(d.slice(8))}</strong>
          <i className={`day-dot ${busy.has(d) ? 'on' : ''}`} aria-hidden />
        </button>
      ))}
    </div>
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

  const kinds = KIND_ORDER.filter((k) => items.some((i) => i.kind === k));
  const visible = items.filter((i) => !hidden.has(i.kind));
  const trackable = items.filter((i) => i.toggle || i.counter);
  const done = trackable.filter((i) => i.done).length;

  const toggleKind = (k: ItemKind) => {
    const next = new Set(hidden);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setHidden(next);
  };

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
        <h2>{title}</h2>
        <div className="kind-filters">
          {kinds.map((k) => {
            const meta = KIND_META[k];
            const Icon = meta.icon;
            return (
              <button
                key={k}
                className={`kind-filter ${hidden.has(k) ? 'off' : ''}`}
                style={cssVar('--c', meta.color)}
                onClick={() => toggleKind(k)}
                aria-label={meta.label}
                aria-pressed={!hidden.has(k)}
                title={hidden.has(k) ? `Mostrar ${meta.label.toLowerCase()}` : `Ocultar ${meta.label.toLowerCase()}`}
              >
                <Icon size={22} />
              </button>
            );
          })}
        </div>
      </div>

      {trackable.length > 0 && (
        <div className="today-progress">
          <ProgressBar value={done / trackable.length} />
          <span className="muted small">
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
      ) : items.length ? (
        <Empty>Ocultaste todo con los filtros.</Empty>
      ) : enabled.length && date !== today ? (
        <Empty>Nada por aquí. Respira 🌿</Empty>
      ) : null}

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
        <Composer value={text} onChange={setText} onSubmit={(t) => propose(t)} />
      </div>
    </div>
  );
}
