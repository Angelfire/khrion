import { useEffect, useState } from 'react';
import { Check, Pencil, Pill, Plus, Trash, X } from 'lucide-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AgendaItem, ModuleDefinition } from '../../core/types';
import { addDays, fmtTime, parseISODate, todayISO, toMs, uid } from '../../core/date';
import { dayValues, daysFrom, fmtDays, KIND_META, WEEK_ORDER, WEEKDAY_LETTERS, WEEKDAY_NAMES } from '../../core/kinds';
import { notify, removeWithUndo, toast } from '../../core/toast';
import { NotifyNote } from '../../core/NotifyNote';
import { cssVar, Empty, Field, ProgressBar, RoundBtn, Sheet, Tabs, ToggleChip, ToggleChips, TopBar, useLastId } from '../../core/ui';

interface Med {
  id: string;
  name: string;
  dose: string;
  /** HH:MM, one per daily dose */
  times: string[];
  /** Days of week (0 = Sunday). Undefined = every day. */
  days?: number[];
  notes?: string;
  createdAt: number;
}

type DoseStatus = { status: 'taken' | 'skipped'; at: number };

interface MedsState {
  meds: Med[];
  /** log[medId][date][time] */
  log: Record<string, Record<string, Record<string, DoseStatus>>>;
  save: (m: Omit<Med, 'id' | 'createdAt'> & { id?: string }) => void;
  mark: (id: string, date: string, time: string, status: DoseStatus['status'] | null) => void;
}

const COLOR = KIND_META.med.color;

const useMeds = create<MedsState>()(
  persist(
    (set) => ({
      meds: [],
      log: {},
      save: (m) =>
        set((s) =>
          m.id && s.meds.some((x) => x.id === m.id)
            ? { meds: s.meds.map((x) => (x.id === m.id ? { ...x, ...m } : x)) }
            : { meds: [...s.meds, { ...m, id: uid(), createdAt: Date.now() }] },
        ),
      mark: (id, date, time, status) =>
        set((s) => {
          const day = { ...s.log[id]?.[date] };
          if (status) day[time] = { status, at: Date.now() };
          else delete day[time];
          return { log: { ...s.log, [id]: { ...s.log[id], [date]: day } } };
        }),
    }),
    { name: 'khrion:meds' },
  ),
);

const scheduledOn = (m: Med, date: string) => !m.days || m.days.includes(parseISODate(date).getDay());
const statusOf = (log: MedsState['log'], id: string, date: string, time: string) => log[id]?.[date]?.[time];

interface Dose {
  med: Med;
  time: string;
  status?: DoseStatus;
}

const dosesOn = (date: string): Dose[] => {
  const { meds, log } = useMeds.getState();
  return meds
    .filter((m) => scheduledOn(m, date))
    .flatMap((m) => m.times.map((time) => ({ med: m, time, status: statusOf(log, m.id, date, time) })))
    .sort((a, b) => a.time.localeCompare(b.time));
};

/** Adherence over the last N days for one med (taken / scheduled, up to now). */
const adherence = (m: Med, log: MedsState['log'], days = 7) => {
  let due = 0;
  let taken = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(todayISO(), -i);
    if (!scheduledOn(m, d)) continue;
    for (const t of m.times) {
      if (toMs(d, t) > Date.now()) continue;
      due++;
      if (statusOf(log, m.id, d, t)?.status === 'taken') taken++;
    }
  }
  return due ? taken / due : null;
};

/* ---------- dose-time alerts ---------- */

function MedScheduler() {
  useEffect(() => {
    const alerted = new Set<string>();
    const snoozed = new Map<string, number>();
    const check = () => {
      const date = todayISO();
      const now = Date.now();
      for (const d of dosesOn(date)) {
        const key = `${d.med.id}|${date}|${d.time}`;
        const due = snoozed.get(key) ?? toMs(date, d.time);
        // alert once when due, only within the last 2 hours (don't spam old doses on app open)
        if (d.status || alerted.has(key) || now < due || now - due > 2 * 3_600_000) continue;
        alerted.add(key);
        notify(`💊 ${d.med.name}`, `${d.med.dose} · ${d.time}`);
        toast(`💊 Hora de ${d.med.name} (${d.med.dose})`, {
          sticky: true,
          actions: [
            { label: 'Tomada', onClick: () => useMeds.getState().mark(d.med.id, date, d.time, 'taken') },
            { label: 'Omitir', onClick: () => useMeds.getState().mark(d.med.id, date, d.time, 'skipped') },
            {
              label: '+10 min',
              onClick: () => {
                alerted.delete(key);
                snoozed.set(key, Date.now() + 10 * 60_000);
              },
            },
          ],
        });
      }
    };
    // first look after this commit: the toaster mounts after the Background modules, and a toast
    // raised before it subscribes is lost (an alert due when the app opens would never show)
    const first = setTimeout(check, 0);
    const i = setInterval(check, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(i);
    };
  }, []);
  return null;
}

/* ---------- UI ---------- */

/** The medication opened from a dose in Hoy (its sheet shows over that screen). */
const useMedUI = create<{ editing: string | null }>(() => ({ editing: null }));

function MedOverlay() {
  const editing = useMedUI((s) => s.editing);
  const shown = useLastId(editing);
  const med = useMeds((s) => s.meds.find((m) => m.id === shown));
  return <MedSheet key={shown ?? 'none'} med={med} open={Boolean(editing && med)} onClose={() => useMedUI.setState({ editing: null })} />;
}

function MedSheet({ med, open, onClose }: { med?: Med; open: boolean; onClose: () => void }) {
  const { save } = useMeds();
  const [d, setD] = useState<Omit<Med, 'id' | 'createdAt'> & { id?: string }>(med ?? { name: '', dose: '', times: ['08:00'] });
  const patch = (p: Partial<Med>) => setD({ ...d, ...p });

  return (
    <Sheet open={open} onClose={onClose} title={med ? 'Editar medicación' : 'Nueva medicación'} editsExisting={Boolean(med)}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!d.name.trim() || !d.times.length) return;
          save({ ...d, name: d.name.trim(), times: [...new Set(d.times)].sort() });
          onClose();
        }}
      >
        <input className="input-lg" placeholder="Nombre (ej. Metilfenidato)" aria-label="Nombre del medicamento" value={d.name} autoFocus={!med} onChange={(e) => patch({ name: e.target.value })} />
        <input placeholder="Dosis (ej. 10 mg, 1 pastilla)" aria-label="Dosis" value={d.dose} onChange={(e) => patch({ dose: e.target.value })} />
        <Field label="Horarios">
          <div className="stack tight">
            {d.times.map((t, i) => (
              <div key={i} className="milestone-row">
                <input type="time" value={t} onChange={(e) => patch({ times: d.times.map((x, j) => (j === i ? e.target.value : x)) })} />
                <button
                  type="button"
                  className="icon-btn"
                  disabled={d.times.length === 1}
                  onClick={() => patch({ times: d.times.filter((_, j) => j !== i) })}
                  aria-label="Quitar horario"
                >
                  <X size={18} />
                </button>
              </div>
            ))}
            <button type="button" className="btn small ghost" onClick={() => patch({ times: [...d.times, '20:00'] })}>
              <Plus size={16} /> Otro horario
            </button>
          </div>
        </Field>
        <Field label={`Días · ${fmtDays(d.days)}`} group>
          <ToggleChips className="day-picker teal" value={dayValues(d.days)} onChange={(ds) => ds.length > 0 && patch({ days: daysFrom(ds) })} label="Días">
            {WEEK_ORDER.map((day) => (
              <ToggleChip key={day} value={String(day)} className={!d.days || d.days.includes(day) ? 'on' : ''} label={WEEKDAY_NAMES[day]}>
                {WEEKDAY_LETTERS[day]}
              </ToggleChip>
            ))}
          </ToggleChips>
        </Field>
        <textarea rows={2} placeholder="Notas (con comida, etc.)" aria-label="Notas" value={d.notes ?? ''} onChange={(e) => patch({ notes: e.target.value || undefined })} />
        <p className="muted small">Khrion no da consejo médico. Sigue siempre las indicaciones de tu profesional de salud.</p>
        <div className="row between">
          {med ? (
            // same rule as every other item: delete at once, with Deshacer (its dose log stays, so undo is whole)
            <button
              type="button"
              className="btn ghost danger"
              onClick={() => {
                removeWithUndo(useMeds, 'meds', med.id, med.name);
                onClose();
              }}
            >
              <Trash size={18} /> Borrar
            </button>
          ) : (
            <span />
          )}
          <button className="btn primary" disabled={!d.name.trim()}>
            Guardar
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function DoseRow({ dose, date }: { dose: Dose; date: string }) {
  const mark = useMeds((s) => s.mark);
  const late = !dose.status && date === todayISO() && toMs(date, dose.time) < Date.now() - 30 * 60_000;
  return (
    <div className={`agenda-row ${dose.status?.status === 'taken' ? 'done' : ''}`}>
      <span className="agenda-icon" style={cssVar('--kc', COLOR)}>
        <Pill size={24} />
      </span>
      <span className="agenda-main">
        <span className="agenda-title">{dose.med.name}</span>
        {/* a late dose is a nudge, not a failure: muted words, no alarm red */}
        <span className="agenda-sub">
          {[dose.time, dose.med.dose, dose.status ? (dose.status.status === 'taken' ? `Tomada ${fmtTime(dose.status.at)}` : 'Omitida') : late ? 'Aún pendiente' : null]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
      {dose.status ? (
        <button className="btn small ghost" onClick={() => mark(dose.med.id, date, dose.time, null)}>
          Deshacer
        </button>
      ) : (
        <>
          <button className="btn small ghost" onClick={() => mark(dose.med.id, date, dose.time, 'skipped')}>
            Omitir
          </button>
          <button className="btn small med-take" onClick={() => mark(dose.med.id, date, dose.time, 'taken')}>
            <Check size={16} /> Tomada
          </button>
        </>
      )}
    </div>
  );
}

function MedsPage() {
  const { meds, log } = useMeds();
  const [tab, setTab] = useState<'today' | 'meds' | 'history'>('today');
  const [sheet, setSheet] = useState<{ open: boolean; id?: string }>({ open: false });
  const today = todayISO();
  const doses = dosesOn(today);
  const taken = doses.filter((d) => d.status?.status === 'taken').length;

  return (
    <div className="page">
      <TopBar
        title="Medicación"
        actions={
          meds.length > 0 && (
            <RoundBtn label="Nueva medicación" onClick={() => setSheet({ open: true })}>
              <Plus size={24} />
            </RoundBtn>
          )
        }
      />
      {/* with nothing to track, tabs and the top + are noise: one invitation is enough */}
      {!meds.length ? (
        <Empty>
          Agrega tu medicación y te aviso a cada hora de toma mientras Khrion esté abierta.
          <button className="btn primary" onClick={() => setSheet({ open: true })}>
            <Plus size={18} /> Agregar medicación
          </button>
        </Empty>
      ) : (
        <>
          <NotifyNote whenClosed="Si la cierras, las tomas pendientes te esperan en Hoy al volver." />
          <Tabs
            value={tab}
            onChange={setTab}
            label="Vista de medicación"
            options={[
              { value: 'today', label: 'Hoy' },
              { value: 'meds', label: 'Medicinas' },
              { value: 'history', label: 'Historial' },
            ]}
          >
            {tab === 'today' &&
              (doses.length ? (
                <>
                  <section className="card">
                    <div className="row between">
                      <h3>Dosis de hoy</h3>
                      <span className="muted">
                        {taken} de {doses.length} tomadas
                      </span>
                    </div>
                    <ProgressBar value={taken / doses.length} color={COLOR} />
                  </section>
                  <div className="list">
                    {doses.map((d) => (
                      <DoseRow key={`${d.med.id}-${d.time}`} dose={d} date={today} />
                    ))}
                  </div>
                </>
              ) : (
                <Empty>No hay dosis programadas hoy.</Empty>
              ))}

            {tab === 'meds' && (
              <div className="list">
                {meds.map((m) => (
                  <div key={m.id} className="agenda-row">
                    <span className="agenda-icon" style={cssVar('--kc', COLOR)}>
                      <Pill size={24} />
                    </span>
                    <span className="agenda-main">
                      <span className="agenda-title">{m.name}</span>
                      <span className="agenda-sub">{[m.dose, m.times.join(', '), fmtDays(m.days)].filter(Boolean).join(' · ')}</span>
                    </span>
                    <button className="icon-btn" onClick={() => setSheet({ open: true, id: m.id })} aria-label="Editar">
                      <Pencil size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {tab === 'history' && (
              <div className="list">
                {meds.map((m) => {
                  const rate = adherence(m, log);
                  return (
                    <section key={m.id} className="card">
                      <div className="row between">
                        <h3>{m.name}</h3>
                        <span className="muted small">{rate === null ? '—' : `${Math.round(rate * 100)}% últimos 7 días`}</span>
                      </div>
                      <div className="dose-week">
                        {Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((d) => (
                          <div key={d} className="dose-day">
                            <small>{WEEKDAY_LETTERS[parseISODate(d).getDay()]}</small>
                            {scheduledOn(m, d) ? (
                              m.times.map((t) => {
                                const st = statusOf(log, m.id, d, t)?.status;
                                const future = toMs(d, t) > Date.now();
                                return <i key={t} className={st ?? (future ? 'future' : 'missed')} title={`${d} ${t}`} />;
                              })
                            ) : (
                              <i className="off" />
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </Tabs>
        </>
      )}
      <MedSheet
        key={sheet.id ?? `new-${sheet.open}`}
        med={meds.find((m) => m.id === sheet.id)}
        open={sheet.open}
        onClose={() => setSheet({ open: false })}
      />
    </div>
  );
}

export const medsModule: ModuleDefinition = {
  id: 'meds',
  name: 'Medicación',
  icon: Pill,
  color: COLOR,
  description: 'Horarios de toma, aviso a la hora y registro de dosis tomadas u omitidas.',
  Page: MedsPage,
  Overlay: MedOverlay,
  Background: MedScheduler,
  agenda: {
    subscribe: (l) => useMeds.subscribe(l),
    getItems: (date) => {
      const { mark } = useMeds.getState();
      return dosesOn(date).map<AgendaItem>((d) => ({
        id: `${d.med.id}-${d.time}`,
        moduleId: 'meds',
        kind: 'med',
        date,
        time: d.time,
        title: d.med.name,
        subtitle: [d.med.dose, d.status?.status === 'skipped' ? 'Omitida' : null].filter(Boolean).join(' · ') || undefined,
        done: d.status?.status === 'taken',
        skipped: d.status?.status === 'skipped',
        toggle: () => mark(d.med.id, date, d.time, d.status ? null : 'taken'),
        skip: () => mark(d.med.id, date, d.time, 'skipped'),
        open: () => useMedUI.setState({ editing: d.med.id }),
      }));
    },
  },
};
