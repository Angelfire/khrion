import { useState } from 'react';
import { CalendarDays, Flame, Plus, Target, Trash, X } from 'lucide-react';
import { create } from 'zustand';
import { persist } from '../../core/persist';
import type { ModuleDefinition } from '../../core/types';
import { parseISODate, uid } from '../../core/date';
import { useIsEnabled } from '../../core/modules';
import { removeWithUndo, toast } from '../../core/toast';
import { CheckCircle, Chips, cssVar, Empty, Field, ProgressBar, RoundBtn, Sheet, ToggleChip, ToggleChips, TopBar } from '../../core/ui';
import { completionRate, streakOf, useHabits } from '../habits/store';

interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

interface Goal {
  id: string;
  title: string;
  description?: string;
  category: string;
  due?: string;
  /** Manual progress, used only when there are no milestones. */
  progress: number;
  milestones: Milestone[];
  /** Habits that move this goal forward. */
  habitIds: string[];
  done: boolean;
  createdAt: number;
}

type GoalDraft = Omit<Goal, 'id' | 'createdAt'> & { id?: string };

const CATEGORIES = ['Aprendizaje', 'Negocio', 'Personal', 'Finanzas', 'Salud'] as const;
const CAT_COLORS: Record<string, string> = {
  Aprendizaje: '#9b87d4',
  Negocio: '#e5906a',
  Personal: '#5b9bd5',
  Finanzas: '#d4a843',
  Salud: '#7cb87c',
};

interface GoalsState {
  goals: Goal[];
  save: (g: GoalDraft) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => void;
  remove: (id: string) => void;
}

export const progressOf = (g: Pick<Goal, 'milestones' | 'progress'>) =>
  g.milestones.length ? Math.round((g.milestones.filter((m) => m.done).length / g.milestones.length) * 100) : g.progress;

const useGoals = create<GoalsState>()(
  persist(
    (set) => ({
      goals: [],
      save: (g) =>
        set((s) =>
          g.id && s.goals.some((x) => x.id === g.id)
            ? { goals: s.goals.map((x) => (x.id === g.id ? { ...x, ...g } : x)) }
            : { goals: [...s.goals, { ...g, id: uid(), createdAt: Date.now() }] },
        ),
      toggleMilestone: (goalId, milestoneId) =>
        set((s) => ({
          goals: s.goals.map((g) => {
            if (g.id !== goalId) return g;
            const milestones = g.milestones.map((m) => (m.id === milestoneId ? { ...m, done: !m.done } : m));
            const done = milestones.length > 0 && milestones.every((m) => m.done);
            if (done && !g.done) toast('🏆 ¡Meta cumplida! Celébralo.');
            else if (milestones.find((m) => m.id === milestoneId)?.done) toast('🎯 ¡Hito alcanzado!');
            return { ...g, milestones, done };
          }),
        })),
      remove: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id) })),
    }),
    {
      name: 'khrion:goals',
      version: 1,
      // v0 goals had no milestones/habitIds
      migrate: (state) => {
        const s = state as { goals: Goal[] };
        return { ...s, goals: s.goals.map((g) => ({ ...g, milestones: g.milestones ?? [], habitIds: g.habitIds ?? [] })) };
      },
    },
  ),
);

const fmtLong = (iso: string) => parseISODate(iso).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });

const blank = (): GoalDraft => ({ title: '', category: 'Personal', progress: 0, milestones: [], habitIds: [], done: false });

function GoalSheet({ goal, open, onClose }: { goal?: Goal; open: boolean; onClose: () => void }) {
  const { save } = useGoals();
  const habits = useHabits((s) => s.habits);
  const habitsOn = useIsEnabled('habits');
  const [d, setD] = useState<GoalDraft>(goal ?? blank());
  const [step, setStep] = useState('');
  const patch = (p: Partial<Goal>) => setD({ ...d, ...p });
  const pct = progressOf(d);

  const addStep = () => {
    if (!step.trim()) return;
    patch({ milestones: [...d.milestones, { id: uid(), title: step.trim(), done: false }] });
    setStep('');
  };

  return (
    <Sheet open={open} onClose={onClose} title={goal ? 'Editar meta' : 'Nueva meta'}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!d.title.trim()) return;
          const done = progressOf(d) >= 100;
          if (done && !goal?.done) toast('🏆 ¡Meta cumplida! Celébralo.');
          save({ ...d, title: d.title.trim(), done });
          onClose();
        }}
      >
        <input className="input-lg" placeholder="¿Qué quieres lograr?" aria-label="Meta" value={d.title} autoFocus onChange={(e) => patch({ title: e.target.value })} />
        <textarea rows={2} placeholder="¿Por qué importa? (opcional)" aria-label="Por qué importa (opcional)" value={d.description ?? ''} onChange={(e) => patch({ description: e.target.value })} />
        <Field label="Categoría" group>
          <Chips options={CATEGORIES} value={d.category as never} colors={CAT_COLORS} onChange={(c) => patch({ category: c ?? 'Personal' })} />
        </Field>
        <Field label="Fecha objetivo">
          <input type="date" value={d.due ?? ''} onChange={(e) => patch({ due: e.target.value || undefined })} />
        </Field>

        <Field label={`Hitos · ${d.milestones.length ? `${pct}%` : 'divide la meta en pasos pequeños'}`}>
          <div className="stack tight">
            {d.milestones.map((m) => (
              <div key={m.id} className="milestone-row">
                <CheckCircle
                  done={m.done}
                  color={CAT_COLORS[d.category]}
                  label={m.title || 'Hito'}
                  onClick={() => patch({ milestones: d.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)) })}
                />
                <input
                  value={m.title}
                  onChange={(e) => patch({ milestones: d.milestones.map((x) => (x.id === m.id ? { ...x, title: e.target.value } : x)) })}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => patch({ milestones: d.milestones.filter((x) => x.id !== m.id) })}
                  aria-label="Quitar hito"
                >
                  <X size={18} />
                </button>
              </div>
            ))}
            <div className="quick-add">
              <input
                placeholder="Nuevo hito (Enter)" aria-label="Nuevo hito"
                value={step}
                onChange={(e) => setStep(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addStep();
                  }
                }}
              />
              <button type="button" className="round-btn accent" onClick={addStep} disabled={!step.trim()} aria-label="Agregar hito">
                <Plus size={20} />
              </button>
            </div>
          </div>
        </Field>

        {!d.milestones.length && (
          <Field label={`Progreso manual: ${d.progress}%`}>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={d.progress}
              style={cssVar('--c', CAT_COLORS[d.category])}
              onChange={(e) => patch({ progress: Number(e.target.value) })}
            />
          </Field>
        )}

        {habitsOn && (
          <Field label="Hábitos que la impulsan" group>
            {habits.length ? (
              <ToggleChips value={d.habitIds} onChange={(habitIds) => patch({ habitIds })}>
                {habits.map((h) => (
                  <ToggleChip key={h.id} value={h.id} className={`chip ${d.habitIds.includes(h.id) ? 'active' : ''}`} style={cssVar('--c', '#5cb15c')}>
                    <Flame size={14} /> {h.name}
                  </ToggleChip>
                ))}
              </ToggleChips>
            ) : (
              <span className="muted small">Crea hábitos para enlazarlos aquí.</span>
            )}
          </Field>
        )}

        <div className="row between">
          {goal ? (
            <button
              type="button"
              className="btn ghost danger"
              onClick={() => {
                removeWithUndo(useGoals, 'goals', goal.id, goal.title);
                onClose();
              }}
            >
              <Trash size={18} /> Borrar
            </button>
          ) : (
            <span />
          )}
          <button className="btn primary" disabled={!d.title.trim()}>
            Guardar
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function GoalCard({ g, onOpen }: { g: Goal; onOpen: () => void }) {
  const toggleMilestone = useGoals((s) => s.toggleMilestone);
  const { habits, log } = useHabits();
  const habitsOn = useIsEnabled('habits');
  const linked = habitsOn ? habits.filter((h) => g.habitIds.includes(h.id)) : [];
  const pct = progressOf(g);
  const color = CAT_COLORS[g.category];
  const next = g.milestones.find((m) => !m.done);

  return (
    <div className="card goal-card">
      <button className="goal-open" onClick={onOpen}>
        <div className="goal-head">
          <i className="goal-dot" />
          <h3>{g.title}</h3>
          <span className="soft-tag" style={cssVar('--c', color)}>
            {g.category}
          </span>
        </div>
        {g.description && <p className="muted">{g.description}</p>}
        <div className="row between muted small">
          <span className="row">
            {g.due && (
              <>
                <CalendarDays size={16} /> {fmtLong(g.due)}
              </>
            )}
          </span>
          <span>
            {g.done
              ? '✓ Cumplida'
              : g.milestones.length
                ? `${g.milestones.filter((m) => m.done).length}/${g.milestones.length} hitos · ${pct}%`
                : `${pct}% completado`}
          </span>
        </div>
        <ProgressBar value={pct / 100} color={color} />
      </button>

      {next && (
        <div className="milestone-row next">
          <CheckCircle color={color} onClick={() => toggleMilestone(g.id, next.id)} label={next.title} />
          <span className="grow">
            <span className="muted small">Siguiente paso</span>
            <br />
            {next.title}
          </span>
        </div>
      )}

      {linked.length > 0 && (
        <div className="row wrap">
          {linked.map((h) => (
            <span key={h.id} className="habit-link" title={`${Math.round(completionRate(h, log) * 100)}% en los últimos 30 días`}>
              <Flame size={14} /> {h.name} · {streakOf(h, log)} días · {Math.round(completionRate(h, log) * 100)}%
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function GoalsPage() {
  const goals = useGoals((s) => s.goals);
  const [status, setStatus] = useState<'active' | 'done' | 'all'>('active');
  const [cat, setCat] = useState<string>('all');
  const [sheet, setSheet] = useState<{ open: boolean; id?: string }>({ open: false });

  // filters only earn their place once there's something to sift; until then, show everything
  const filtering = goals.length > 1;
  const visible = goals
    .filter((g) => !filtering || (status === 'all' ? true : status === 'done' ? g.done : !g.done))
    .filter((g) => !filtering || cat === 'all' || g.category === cat)
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'));

  return (
    <div className="page">
      <TopBar
        title="Metas"
        actions={
          <RoundBtn label="Nueva meta" onClick={() => setSheet({ open: true })}>
            <Plus size={24} />
          </RoundBtn>
        }
      />
      {filtering && (
        <div className="row">
          <select className="pill-select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="active">Activas</option>
            <option value="done">Cumplidas</option>
            <option value="all">Todas</option>
          </select>
          <select className="pill-select" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">Todas las categorías</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      )}

      {visible.length ? (
        <div className="list">
          {visible.map((g) => (
            <GoalCard key={g.id} g={g} onOpen={() => setSheet({ open: true, id: g.id })} />
          ))}
        </div>
      ) : (
        <Empty>
          {goals.length ? 'Nada con estos filtros.' : 'Una meta grande se cumple con pasos pequeños. ¿Cuál es la tuya?'}
          {!goals.length && (
            <button className="btn primary" onClick={() => setSheet({ open: true })}>
              <Plus size={18} /> Nueva meta
            </button>
          )}
        </Empty>
      )}

      <GoalSheet
        key={sheet.id ?? `new-${sheet.open}`}
        goal={goals.find((g) => g.id === sheet.id)}
        open={sheet.open}
        onClose={() => setSheet({ open: false })}
      />
    </div>
  );
}

export const goalsModule: ModuleDefinition = {
  id: 'goals',
  name: 'Metas',
  icon: Target,
  color: '#e26d5a',
  description: 'Metas con hitos, fecha objetivo y hábitos enlazados que muestran tu constancia.',
  Page: GoalsPage,
};
