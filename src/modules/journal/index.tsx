import { useState } from 'react';
import { BookOpen, FileText } from 'lucide-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModuleDefinition } from '../../core/types';
import { addDays, daysBetween, fmtDay, todayISO } from '../../core/date';
import { Empty, Sheet, ToggleChip, ToggleChips, TopBar } from '../../core/ui';
import { summarize } from '../../core/textTools';

interface Entry {
  date: string;
  mood?: number;
  text: string;
  updatedAt: number;
}

interface JournalState {
  entries: Record<string, Entry>;
  save: (date: string, patch: Partial<Entry>) => void;
}

const useJournal = create<JournalState>()(
  persist(
    (set) => ({
      entries: {},
      save: (date, patch) =>
        set((s) => ({
          entries: { ...s.entries, [date]: { ...((s.entries[date] as Entry | undefined) ?? { date, text: '' }), ...patch, updatedAt: Date.now() } },
        })),
    }),
    { name: 'khrion:journal' },
  ),
);

const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
const MOOD_NAMES = ['Muy mal', 'Mal', 'Normal', 'Bien', 'Muy bien'];
const PROMPTS = [
  '¿Qué salió bien hoy, aunque sea pequeño?',
  '¿Qué te está ocupando la cabeza ahora mismo?',
  '¿Por qué estás agradecido hoy?',
  '¿Qué te dio energía hoy? ¿Qué te la quitó?',
  'Una línea basta. ¿Cómo estuvo tu día?',
  '¿Qué harías distinto mañana?',
  '¿De qué te sientes orgulloso esta semana?',
];

function JournalPage() {
  const { entries, save } = useJournal();
  const today = todayISO();
  const [date, setDate] = useState(today);
  const entry = entries[date] as Entry | undefined;
  const [weekly, setWeekly] = useState(false);
  const week = Array.from({ length: 7 }, (_, i) => entries[addDays(today, -i)] as Entry | undefined).filter(
    (e): e is Entry => Boolean(e && (e.text.trim() || e.mood)),
  );
  const moods = week.filter((e) => e.mood).map((e) => e.mood!);
  const avgMood = moods.length ? Math.round(moods.reduce((a, b) => a + b, 0) / moods.length) : 0;
  const prompt = PROMPTS[Math.abs(daysBetween('2026-01-01', date)) % PROMPTS.length];
  const past = Object.values(entries)
    .filter((e) => e.date !== date && (e.text.trim() || e.mood))
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="page">
      <TopBar title="Diario" />
      <section className="card stack">
        <div className="row between">
          <h3>{fmtDay(date)}</h3>
          {date !== today && (
            <button className="btn small ghost" onClick={() => setDate(today)}>
              Volver a hoy
            </button>
          )}
        </div>
        <ToggleChips
          className="moods"
          multiple={false}
          value={entry?.mood ? [String(entry.mood)] : []}
          onChange={(v) => save(date, { mood: v[0] ? Number(v[0]) : undefined })}
          label="Ánimo"
        >
          {MOODS.map((m, i) => (
            <ToggleChip key={m} value={String(i + 1)} className={`mood ${entry?.mood === i + 1 ? 'active' : ''}`} label={MOOD_NAMES[i]}>
              {m}
            </ToggleChip>
          ))}
        </ToggleChips>
        <p className="muted">{prompt}</p>
        <textarea
          className="journal-text"
          rows={8}
          placeholder="Escribe sin filtro. Nadie más lo ve." aria-label="Entrada del diario"
          value={entry?.text ?? ''}
          onChange={(e) => save(date, { text: e.target.value })}
        />
        <span className="muted small">Se guarda solo.</span>
      </section>

      {week.length >= 2 && (
        <button className="btn outline-pill small" onClick={() => setWeekly(true)}>
          <FileText size={18} /> Resumen de la semana
        </button>
      )}
      <Sheet open={weekly} onClose={() => setWeekly(false)} title="Tu semana">
        <div className="stack">
          <p>
            <strong>{week.length}</strong> {week.length === 1 ? 'entrada' : 'entradas'} en los últimos 7 días
            {avgMood ? (
              <>
                {' '}
                · ánimo promedio {MOODS[avgMood - 1]}
              </>
            ) : null}
          </p>
          <div className="moods">
            {[...week].reverse().map((e) => (
              <span key={e.date} className="mood-day" title={e.date}>
                {e.mood ? MOODS[e.mood - 1] : '·'}
                <small>{fmtDay(e.date).slice(0, 3)}</small>
              </span>
            ))}
          </div>
          <h3>Lo más importante</h3>
          <pre className="tool-preview">
            {summarize(
              [...week]
                .reverse()
                .map((e) => e.text)
                .join('\n'),
              4,
            )
              .map((x) => `• ${x}`)
              .join('\n') || 'Escribe un poco más para ver un resumen.'}
          </pre>
          <p className="muted small">Resumen hecho en tu dispositivo.</p>
        </div>
      </Sheet>

      <h2 className="section-title">Entradas anteriores</h2>
      {past.length ? (
        <div className="list">
          {past.map((e) => (
            <button key={e.date} className="card note-card" onClick={() => setDate(e.date)}>
              <h3>
                {e.mood ? `${MOODS[e.mood - 1]} ` : ''}
                {fmtDay(e.date)}
              </h3>
              {e.text && <p className="note-preview">{e.text}</p>}
            </button>
          ))}
        </div>
      ) : (
        <Empty>Tu historia empieza hoy.</Empty>
      )}
    </div>
  );
}

export const journalModule: ModuleDefinition = {
  id: 'journal',
  name: 'Diario',
  icon: BookOpen,
  color: '#9b87d4',
  description: 'Una entrada por día con estado de ánimo y una pregunta para arrancar.',
  Page: JournalPage,
};
