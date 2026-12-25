import { useState } from 'react';
import { ArrowUp, Pencil, X } from 'lucide-react';
import { useAssistant } from '../core/assistantStore';
import { useApp } from '../core/appStore';
import { useCapture } from '../core/modules';
import { DRAFT_KINDS, fmtDays, KIND_META } from '../core/kinds';
import { toast } from '../core/toast';
import { fmtRelDay } from '../core/date';
import type { Draft, DraftKind } from '../core/types';
import { Empty, Sheet } from '../core/ui';
import { MODULES } from '../modules/registry';
import { Avatar } from './Avatar';

/* ---------- composer ---------- */

export function Composer({
  placeholder = '¿Qué tienes en mente?',
  onSubmit,
  value: controlled,
  onChange,
}: {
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
      <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} />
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
            .join(' · ') || 'Sin fecha';

  return (
    <div className={`draft-card card ${missing ? 'warn' : ''}`}>
      <div className="row">
        <span className="agenda-icon" style={{ color: meta.color }}>
          <Icon size={24} />
        </span>
        <div className="grow stack tight">
          <input className="draft-title" value={draft.title} onChange={(e) => updateDraft(draft.id, { title: e.target.value })} />
          <span className="agenda-sub">{details}</span>
        </div>
        <button className={`icon-btn ${editing ? 'on' : ''}`} onClick={() => setEditing(!editing)} aria-label="Editar">
          <Pencil size={18} />
        </button>
        <button className="icon-btn" onClick={() => removeDraft(draft.id)} aria-label="Quitar">
          <X size={18} />
        </button>
      </div>
      {editing && (
      <div className="draft-edit">
        <select value={draft.kind} onChange={(e) => updateDraft(draft.id, { kind: e.target.value as DraftKind })}>
          {DRAFT_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_META[k].label}
            </option>
          ))}
        </select>
        {draft.kind !== 'note' && draft.kind !== 'habit' && (
          <input type="date" value={draft.date ?? ''} onChange={(e) => updateDraft(draft.id, { date: e.target.value || undefined })} />
        )}
        {draft.kind !== 'note' && (
          <input type="time" value={draft.time ?? ''} onChange={(e) => updateDraft(draft.id, { time: e.target.value || undefined })} />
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
  const { pending, propose, clear, record } = useAssistant();
  const { capture, resolve } = useCapture();
  const [text, setText] = useState('');

  const ready = pending?.drafts.filter((d) => resolve(d.kind) && d.title.trim()) ?? [];

  const approve = () => {
    if (!pending) return;
    ready.forEach((d) => capture(d));
    record(pending.text, ready.length);
    clear();
    toast(`✨ Listo: ${ready.length} ${ready.length === 1 ? 'elemento creado' : 'elementos creados'}`);
  };

  return (
    <Sheet open={Boolean(pending)} onClose={clear} label="Revisa antes de guardar">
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
          <div className="grid-2 sheet-actions">
            <button className="btn outline-pill" onClick={clear}>
              Cancelar
            </button>
            <button className="btn outline-pill primary-outline" onClick={approve} disabled={!ready.length}>
              Aprobar {ready.length ? `(${ready.length})` : ''}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
