import { useEffect, useRef, useState } from 'react';
import { Sun } from 'lucide-react';
import { addDays, fmtDay, fmtLongDate, greeting, todayISO, weekdayNarrow } from '../core/date';
import { useApp } from '../core/appStore';
import { useAgenda } from '../core/modules';
import { KIND_META, KIND_ORDER } from '../core/kinds';
import type { ItemKind } from '../core/types';
import { AgendaRow, cssVar, Empty, ProgressBar } from '../core/ui';
import { Avatar } from './Avatar';
import { Composer } from './Assistant';
import { useAssistant } from '../core/assistantStore';

function WeekStrip({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const today = todayISO();
  const days = Array.from({ length: 21 }, (_, i) => addDays(today, i - 7));
  const ref = useRef<HTMLDivElement>(null);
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
        </button>
      ))}
    </div>
  );
}

export function Today() {
  const { tab, enabled } = useApp();
  const propose = useAssistant((s) => s.propose);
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
        <button className="avatar-btn" onClick={() => tab('assistant')} aria-label="Asistente">
          <Avatar size={52} />
        </button>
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
                aria-label={`Mostrar ${meta.label}`}
                title={meta.label}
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
      ) : (
        <Empty>
          {enabled.length ? 'Nada por aquí. Respira 🌿' : 'Tu espacio está vacío.'}
          <span className="muted small">Escribe abajo lo que tienes en la cabeza o usa el botón +.</span>
        </Empty>
      )}

      <div className="composer-dock">
        <Composer
          onSubmit={(t) => {
            propose(t);
            tab('assistant');
          }}
        />
      </div>
    </div>
  );
}
