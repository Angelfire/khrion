import { useState } from 'react';
import { ArrowUp, Pencil, X } from 'lucide-react';
import { useAssistant } from '../core/assistantStore';
import { useApp } from '../core/appStore';
import { useCapture } from '../core/modules';
import { DRAFT_KINDS, fmtDays, KIND_META } from '../core/kinds';
import { toast } from '../core/toast';
import { fmtRelDay } from '../core/date';
import { navigate } from '../core/appStore';
import { useTasksTab } from '../modules/tasks/store';
import type { Draft, DraftKind } from '../core/types';
import { ChoiceGroup, ChoiceItem, cssVar, Empty, Field, Sheet } from '../core/ui';
import { MODULES } from '../modules/registry';
import { Avatar } from './Avatar';

/* ---------- composer ---------- */

export function Composer({
  placeholder = '¿Qué tienes en mente?',
  onSubmit,
  value: controlled,
  onChange,
  autoFocus,
}: {
  autoFocus?: boolean;
  placeholder?: string;
  onSubmit: (text: string) => void;
  value?: string;
  onChange?: (v: string) => void;
}) {
  const [inner, setInner] = useState('');
  const value = controlled ?? inner;
  const setValue = onChange ?? setInner;

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        onSubmit(value.trim());
        setValue('');
      }}
    >
      <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoFocus={autoFocus} />
      <button type="submit" className="send-btn" disabled={!value.trim()} aria-label="Enviar">
        <ArrowUp size={24} />
      </button>
    </form>
  );
}

/* ---------- draft preview cards ---------- */

function DraftCard({ draft }: { draft: Draft }) {
  const { updateDraft, removeDraft } = useAssistant();
  const { resolve } = useCapture();
  const enable = useApp((s) => s.enable);
  const [editing, setEditing] = useState(false);
  const meta = KIND_META[draft.kind];
  const Icon = meta.icon;
  const route = resolve(draft.kind);
  const ideal = MODULES.find((m) => m.capture?.kinds.includes(draft.kind));
  const missing = !route && ideal;

  const details =
    draft.kind === 'note'
      ? draft.body && `Detalle: ${draft.body}`
      : draft.kind === 'habit'
        ? [fmtDays(draft.days), draft.time].filter(Boolean).join(' · ')
        : [draft.date && fmtRelDay(draft.date), draft.time && (draft.endTime ? `${draft.time} – ${draft.endTime}` : draft.time)]
            .filter(Boolean)
            .join(' · ') || (draft.kind === 'task' ? 'Sin fecha · va a Bandeja' : 'Sin fecha');

  return (
    <div className={`draft-card card ${missing || !draft.title.trim() ? 'warn' : ''}`}>
      <div className="row">
        <span className="agenda-icon" style={cssVar('--kc', meta.color)}>
          <Icon size={24} />
        </span>
        <div className="grow stack tight">
          <input
            className="draft-title"
            value={draft.title}
            onChange={(e) => updateDraft(draft.id, { title: e.target.value })}
            aria-label={`Texto de ${meta.label.toLowerCase()}`}
          />
          <span className="agenda-sub">{[meta.label, details].filter(Boolean).join(' · ')}</span>
        </div>
        <button
          className={`icon-btn touch ${editing ? 'on' : ''}`}
          onClick={() => setEditing(!editing)}
          aria-label={`Editar ${draft.title || meta.label.toLowerCase()}`}
          aria-expanded={editing}
        >
          <Pencil size={18} />
        </button>
        <button className="icon-btn touch" onClick={() => removeDraft(draft.id)} aria-label={`Quitar ${draft.title || meta.label.toLowerCase()}`}>
          <X size={18} />
        </button>
      </div>
      {editing && (
      <div className="draft-edit">
        <ChoiceGroup className="row wrap draft-kinds" value={draft.kind} onChange={(kind: DraftKind) => updateDraft(draft.id, { kind })} label="Tipo">
          {DRAFT_KINDS.map((k) => {
            const KIcon = KIND_META[k].icon;
            return (
              <ChoiceItem key={k} value={k} className={`chip ${draft.kind === k ? 'active' : ''}`} style={cssVar('--c', KIND_META[k].color)}>
                <KIcon size={16} /> {KIND_META[k].label}
              </ChoiceItem>
            );
          })}
        </ChoiceGroup>
        {draft.kind !== 'note' && draft.kind !== 'habit' && (
          <Field label="Fecha">
            <input type="date" value={draft.date ?? ''} onChange={(e) => updateDraft(draft.id, { date: e.target.value || undefined })} />
          </Field>
        )}
        {draft.kind !== 'note' && (
          <Field label="Hora">
            <input type="time" value={draft.time ?? ''} onChange={(e) => updateDraft(draft.id, { time: e.target.value || undefined })} />
          </Field>
        )}
      </div>
      )}
      {route && route.as !== draft.kind && ideal && (
        <div className="banner subtle">
          Se guardará como {KIND_META[route.as].label.toLowerCase()}.
          <button className="btn small" onClick={() => enable(ideal.id)}>
            Activar {ideal.name}
          </button>
        </div>
      )}
      {missing && (
        <div className="banner">
          Necesitas el módulo {missing.name}.
          <button className="btn small primary" onClick={() => enable(missing.id)}>
            Activar
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- review sheet: opens whenever there is something to approve ---------- */

export function AssistantSheet() {
  const { pending, propose, clear, record, removeDraft } = useAssistant();
  const { capture, resolve } = useCapture();
  const [text, setText] = useState('');

  const drafts = pending?.drafts ?? [];
  const ready = drafts.filter((d) => resolve(d.kind) && d.title.trim());
  const held = drafts.filter((d) => !ready.includes(d));
  /** Why a draft can't be saved yet, in a few words. */
  const reason = (d: Draft) =>
    !d.title.trim()
      ? 'le falta el texto'
      : `necesita ${MODULES.find((m) => m.capture?.kinds.includes(d.kind))?.name ?? 'un módulo'}`;
  const heldNote = [...new Set(held.map(reason))].join(' · ');

  /** Cancel never loses what the user typed: offer to bring the whole review back. */
  const discard = () => {
    if (!pending) return;
    const prev = pending;
    clear();
    const said = prev.text.length > 40 ? `${prev.text.slice(0, 39)}…` : prev.text;
    toast(`Descartaste «${said}»`, {
      timeout: 6000,
      actions: [{ label: 'Deshacer', onClick: () => useAssistant.setState({ pending: prev }) }],
    });
  };

  const approve = () => {
    if (!pending) return;
    ready.forEach((d) => capture(d));
    record(pending.text, ready.length);
    const saved = `${ready.length} ${ready.length === 1 ? 'elemento creado' : 'elementos creados'}`;
    // say where undated tasks went, so nothing "vanishes" from the screen you're on
    const inbox = ready.filter((d) => d.kind === 'task' && !d.date && resolve(d.kind)?.as === 'task').length;
    const seeInbox = inbox
      ? {
          actions: [
            {
              label: 'Ver',
              onClick: () => {
                useTasksTab.setState({ tab: 'inbox' as const });
                navigate('tasks');
              },
            },
          ],
          timeout: 6000,
        }
      : undefined;
    const where = inbox ? ` · ${inbox} en Bandeja` : '';
    if (!held.length) {
      clear();
      toast(`✨ Listo: ${saved}${where}`, seeInbox);
      return;
    }
    // keep what couldn't be saved on screen instead of dropping it
    ready.forEach((d) => removeDraft(d.id));
    toast(`✨ ${saved}${where}. ${held.length === 1 ? 'Queda 1' : `Quedan ${held.length}`} por revisar.`, seeInbox);
  };

  // focus lands on the sheet, not in a draft: on a phone the keyboard would cover the drafts and Aprobar
  return (
    <Sheet open={Boolean(pending)} onClose={discard} label="Revisa antes de guardar" editsExisting>
      {pending && (
        <>
          <header className="assistant-head">
            <Avatar size={44} />
            <div>
              <h2>Revisa antes de guardar</h2>
              <p className="muted small">Nada se guarda hasta que lo apruebes. Toca un texto para corregirlo.</p>
            </div>
          </header>
          <div className="bubble">{pending.text}</div>
          {pending.drafts.length ? (
            <div className="list">
              {pending.drafts.map((d) => (
                <DraftCard key={d.id} draft={d} />
              ))}
            </div>
          ) : (
            <Empty>No encontré nada que crear. Prueba con algo como "llamar al dentista mañana a las 10".</Empty>
          )}
          <Composer value={text} onChange={setText} placeholder="Agrega algo más…" onSubmit={(t) => propose(t)} />
          {held.length > 0 && (
            <p className="muted small" role="status">
              {held.length === 1 ? '1 no se guardará todavía' : `${held.length} no se guardarán todavía`}: {heldNote}.
            </p>
          )}
          <div className="grid-2 sheet-actions">
            <button className="btn outline-pill" onClick={discard}>
              Cancelar
            </button>
            <button className="btn outline-pill primary" onClick={approve} disabled={!ready.length}>
              {held.length && ready.length ? `Aprobar ${ready.length} de ${drafts.length}` : `Aprobar ${ready.length ? `(${ready.length})` : ''}`}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
