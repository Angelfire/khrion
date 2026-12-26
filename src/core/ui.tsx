import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Checkbox } from '@base-ui/react/checkbox';
import { Drawer } from '@base-ui/react/drawer';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { Check, ChevronLeft, Flame, Minus, Plus, X } from 'lucide-react';
import { useApp } from './appStore';
import { pushLayer } from './history';
import { KIND_META } from './kinds';
import type { AgendaItem } from './types';

export const cssVar = (name: string, value: string | number) => ({ [name]: value }) as CSSProperties;

/* ---------- top bar: "‹ Atrás   Título   [acciones]" ---------- */

export function TopBar({ title, actions, onBack }: { title: string; actions?: ReactNode; onBack?: () => void }) {
  const back = useApp((s) => s.back);
  return (
    <header className="topbar">
      <button className="pill-btn" onClick={onBack ?? back}>
        <ChevronLeft size={22} /> Atrás
      </button>
      <h1 className="topbar-title">{title}</h1>
      <div className="topbar-actions">{actions}</div>
    </header>
  );
}

export function RoundBtn({
  children,
  onClick,
  label,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  label: string;
  className?: string;
}) {
  return (
    <button className={`round-btn ${className}`} onClick={onClick} aria-label={label} title={label}>
      {children}
    </button>
  );
}

/* ---------- basics ---------- */

type SegmentOption<T> = { value: T; label: ReactNode; sub?: ReactNode };

/** Pick one of a few options (theme, priority, timer mode): a radio group, so one is always chosen. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  big,
  label,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  big?: boolean;
  /** Accessible name for the group when no visible label is attached. */
  label?: string;
}) {
  return (
    <RadioGroup
      className={`segmented ${big ? 'big' : ''}`}
      value={value}
      onValueChange={(v) => onChange(v as T)}
      aria-label={label}
    >
      {options.map((o) => (
        <Radio.Root key={o.value} value={o.value} className={`seg-item ${o.value === value ? 'active' : ''}`}>
          <span>{o.label}</span>
          {o.sub && <small>{o.sub}</small>}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}

/** Segmented tabs that switch the content below them; pass that content as children. */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  label,
  children,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <BaseTabs.Root className="tabs" value={value} onValueChange={(v) => onChange(v as T)}>
      <BaseTabs.List className="segmented" aria-label={label}>
        {options.map((o) => (
          <BaseTabs.Tab key={o.value} value={o.value} className={`seg-item ${o.value === value ? 'active' : ''}`}>
            <span>{o.label}</span>
            {o.sub && <small>{o.sub}</small>}
          </BaseTabs.Tab>
        ))}
      </BaseTabs.List>
      <BaseTabs.Panel value={value} className="tab-panel">
        {children}
      </BaseTabs.Panel>
    </BaseTabs.Root>
  );
}

export function ProgressBar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="progress">
      <span style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
    </div>
  );
}

/** Mark color on a filled hue: the darker ink unless the hue is too deep for it (WCAG luminance). */
const lum = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const inkOn = (color: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return '#fff';
  const l = lum(color);
  return (l + 0.05) / (lum('#141517') + 0.05) >= 1.05 / (l + 0.05) ? '#141517' : '#fff';
};

export const PRIORITY_LABELS = ['Ninguna', 'Baja', 'Media', 'Alta'] as const;

/** "!!" reads fast at a glance; assistive tech hears the word. */
export function Prio({ level }: { level: number }) {
  if (!level) return null;
  return (
    <span className="prio" title={`Prioridad ${PRIORITY_LABELS[level].toLowerCase()}`}>
      <span aria-hidden>{'!'.repeat(level)}</span>
      <span className="sr-only">Prioridad {PRIORITY_LABELS[level].toLowerCase()}</span>
    </span>
  );
}

/**
 * Round "done" checkbox. With `onClick` it is a real checkbox (role, checked state,
 * Space to toggle); `label` should name the item, e.g. the task title.
 */
export function CheckCircle({
  done,
  color = 'var(--accent)',
  onClick,
  label = 'Completar',
}: {
  done?: boolean;
  color?: string;
  onClick?: () => void;
  label?: string;
}) {
  // Without a handler it's purely visual (e.g. inside a clickable row) — avoid nesting buttons.
  if (!onClick)
    return (
      <span className={`check ${done ? 'done' : ''}`} style={{ ...cssVar('--c', color), ...cssVar('--ink', inkOn(color)) }} aria-hidden>
        {done && <Check size={18} strokeWidth={3} />}
      </span>
    );
  return (
    <Checkbox.Root
      className={`check ${done ? 'done' : ''}`}
      style={{ ...cssVar('--c', color), ...cssVar('--ink', inkOn(color)) }}
      checked={Boolean(done)}
      onCheckedChange={onClick}
      aria-label={label}
    >
      <Checkbox.Indicator className="check-mark">
        <Check size={18} strokeWidth={3} />
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function QuickAdd({
  placeholder,
  onAdd,
  autoFocus,
}: {
  placeholder: string;
  onAdd: (value: string) => void;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState('');
  return (
    <form
      className="quick-add"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        onAdd(value.trim());
        setValue('');
      }}
    >
      <input value={value} autoFocus={autoFocus} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      <button type="submit" className="round-btn accent" disabled={!value.trim()} aria-label="Agregar">
        <Plus size={20} />
      </button>
    </form>
  );
}

/* ---------- choice primitives (Base UI) ----------
 * ChoiceGroup/ChoiceItem: exactly one option is chosen (radio group, arrows move and select).
 * ToggleChips/ToggleChip: independent on/off buttons; with `multiple={false}` at most one
 * is pressed and pressing it again clears it. Both give one tab stop and arrow-key focus.
 */

export function ChoiceGroup<T>({
  value,
  onChange,
  label,
  className = 'row wrap',
  children,
}: {
  value: T;
  onChange: (v: T) => void;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <RadioGroup className={className} value={value} onValueChange={(v) => onChange(v as T)} aria-label={label}>
      {children}
    </RadioGroup>
  );
}

export function ChoiceItem<T>({
  value,
  className,
  style,
  label,
  children,
}: {
  value: T;
  className?: string;
  style?: CSSProperties;
  label?: string;
  children: ReactNode;
}) {
  return (
    <Radio.Root value={value} className={className} style={style} aria-label={label}>
      {children}
    </Radio.Root>
  );
}

export function ToggleChips({
  value,
  onChange,
  multiple = true,
  label,
  className = 'row wrap',
  children,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  multiple?: boolean;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <ToggleGroup className={className} value={value} onValueChange={onChange} multiple={multiple} aria-label={label}>
      {children}
    </ToggleGroup>
  );
}

export function ToggleChip({
  value,
  className,
  style,
  label,
  title,
  children,
}: {
  value: string;
  className?: string;
  style?: CSSProperties;
  label?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <Toggle value={value} className={className} style={style} aria-label={label} title={title}>
      {children}
    </Toggle>
  );
}

/** Optional single choice among text chips (e.g. a tag): press again to clear. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  colors,
  label,
}: {
  options: readonly T[];
  value?: T;
  onChange: (v: T | undefined) => void;
  colors?: Record<string, string>;
  label?: string;
}) {
  return (
    <ToggleChips multiple={false} value={value ? [value] : []} onChange={(v) => onChange(v[0] as T | undefined)} label={label}>
      {options.map((o) => (
        <ToggleChip
          key={o}
          value={o}
          className={`chip ${value === o ? 'active' : ''}`}
          style={colors ? cssVar('--c', colors[o]) : undefined}
        >
          {colors && <i className="dot" />}
          {o}
        </ToggleChip>
      ))}
    </ToggleChips>
  );
}

/**
 * Labelled form row. Use `group` when the control is a set of buttons (chips,
 * segmented): a <label> around buttons would forward label clicks to the first one.
 */
export function Field({ label, group, children }: { label: string; group?: boolean; children: ReactNode }) {
  const id = useId();
  if (group)
    return (
      <div className="field" role="group" aria-labelledby={id}>
        <span id={id}>{label}</span>
        {children}
      </div>
    );
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

/* ---------- bottom sheet (Base UI Drawer: focus trap, scroll lock, swipe down to close) ---------- */

/** The last non-null id: keeps a closing sheet keyed to its item so it can animate out. */
export function useLastId(id: string | null) {
  const last = useRef(id);
  if (id) last.current = id;
  return last.current;
}

/** While `open`, the system back button/gesture calls `onClose` instead of leaving the screen. */
function useBackLayer(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    return pushLayer(() => closeRef.current());
  }, [open]);
}

export function Sheet({
  open,
  onClose,
  title,
  label,
  children,
  editsExisting = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Editing an item that already exists: fields save as you type, so focus lands on the
   *  sheet itself, not in a field (no keyboard popping up, no accidental edits). */
  editsExisting?: boolean;
  /** Accessible name when the sheet has no visible title bar. */
  label?: string;
  children: ReactNode;
}) {
  // Keep the last content on screen while the sheet animates out, since
  // callers usually clear their data at the same moment they close it.
  const last = useRef({ title, children });
  if (open) last.current = { title, children };
  const shown = open ? { title, children } : last.current;

  // Base UI only restores focus to its own <Drawer.Trigger>; our sheets are opened
  // by state, so remember what had focus at the moment of opening.
  const returnTo = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current) returnTo.current = document.activeElement as HTMLElement | null;
  wasOpen.current = open;

  // an open sheet is a history layer: the system back button closes it first
  useBackLayer(open, onClose);
  const popupRef = useRef<HTMLDivElement>(null);

  return (
    <Drawer.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Drawer.Portal>
        <Drawer.Backdrop className="sheet-backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup
            ref={popupRef}
            className="sheet"
            aria-label={shown.title ? undefined : label}
            initialFocus={editsExisting ? popupRef : true}
            finalFocus={returnTo}
          >
            <div className="sheet-handle" aria-hidden />
            <Drawer.Content className="sheet-body">
              {shown.title && (
                <div className="sheet-head">
                  <Drawer.Title>{shown.title}</Drawer.Title>
                  <Drawer.Close className="icon-btn" aria-label="Cerrar">
                    <X size={20} />
                  </Drawer.Close>
                </div>
              )}
              {shown.children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/* ---------- the unified agenda row (Hoy, Calendario, Hábitos) ---------- */

export function AgendaRow({ item }: { item: AgendaItem }) {
  const meta = KIND_META[item.kind];
  const Icon = meta.icon;
  const time = item.time ? (item.endTime ? `${item.time} – ${item.endTime}` : item.time) : undefined;

  const counter = item.counter && item.counter.target > 1 ? item.counter : undefined;

  // Omitir and Deshacer swap places: carry the keyboard focus to whichever replaced the one just pressed
  const rowRef = useRef<HTMLDivElement>(null);
  const refocus = useRef<string | null>(null);
  useEffect(() => {
    if (!refocus.current) return;
    rowRef.current?.querySelector<HTMLElement>(refocus.current)?.focus();
    refocus.current = null;
  });
  const settle = (run: () => void, next: string) => () => {
    refocus.current = next;
    run();
  };

  return (
    <div ref={rowRef} className={`agenda-row ${item.done ? 'done' : ''} ${item.past ? 'past' : ''} ${item.skipped ? 'skipped' : ''}`}>
      <span className="agenda-icon" style={item.past || item.skipped ? undefined : cssVar('--kc', meta.color)}>
        <Icon size={24} />
      </span>
      <button className="agenda-main" onClick={item.open} tabIndex={item.open ? 0 : -1}>
        <span className="agenda-title">
          <span className="agenda-title-text">{item.title}</span>
          {item.priority ? <Prio level={item.priority} /> : null}
          {item.streak && item.streak > 1 ? (
            <span className="streak">
              <Flame size={14} /> {item.streak}
            </span>
          ) : null}
        </span>
        {(time || item.subtitle) && (
          <span className="agenda-sub">
            {time && <span className="num">{time}</span>}
            {time && item.subtitle && ' · '}
            {item.subtitle}
          </span>
        )}
      </button>
      {item.tag && (
        <span className="tag" style={cssVar('--c', item.tag.color)}>
          {item.tag.label}
        </span>
      )}
      {counter ? (
        <span className="counter">
          <button className="counter-btn" onClick={item.dec} aria-label={`Menos ${item.title}`} disabled={counter.value <= 0}>
            <Minus size={16} />
          </button>
          <span className="counter-value">
            {counter.value}/{counter.target}
          </span>
          <button className="counter-btn plus" onClick={item.inc} aria-label={`Más ${item.title}`}>
            <Plus size={16} />
          </button>
        </span>
      ) : item.skipped ? (
        // skipped isn't done: no filled check, just a way back
        item.toggle && (
          <button className="btn small ghost touch undo-skip" onClick={settle(item.toggle, '.check')} aria-label={`Deshacer omitida: ${item.title}`}>
            Deshacer
          </button>
        )
      ) : (
        <>
          {item.skip && !item.done && (
            <button className="btn small ghost touch" onClick={settle(item.skip, '.undo-skip')} aria-label={`Omitir ${item.title}`}>
              Omitir
            </button>
          )}
          {item.toggle && <CheckCircle done={item.done} color={meta.color} onClick={item.toggle} label={item.title} />}
        </>
      )}
    </div>
  );
}

type ConfirmContent = {
  title: string;
  description?: string;
  confirmLabel: string;
  onConfirm: () => void;
};

function ConfirmPopup({ title, description, confirmLabel, onConfirm, finalFocus }: ConfirmContent & { finalFocus?: RefObject<HTMLElement | null> }) {
  return (
    <AlertDialog.Portal>
      <AlertDialog.Backdrop forceRender className="sheet-backdrop confirm-backdrop" />
      <AlertDialog.Popup className="confirm" finalFocus={finalFocus}>
        <div>
          <AlertDialog.Title>{title}</AlertDialog.Title>
          {description && <AlertDialog.Description className="muted">{description}</AlertDialog.Description>}
        </div>
        <div className="confirm-actions">
          <AlertDialog.Close className="btn">Cancelar</AlertDialog.Close>
          <AlertDialog.Close className="btn danger-fill" onClick={onConfirm}>
            {confirmLabel}
          </AlertDialog.Close>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  );
}

/** A button that asks before running a destructive action (Base UI AlertDialog).
 *  Focus starts on "Cancelar" and returns to the trigger when dismissed. */
export function ConfirmButton({
  className,
  label,
  children,
  ...content
}: ConfirmContent & { className?: string; label?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useBackLayer(open, () => setOpen(false));
  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Trigger className={className} aria-label={label}>
        {children}
      </AlertDialog.Trigger>
      <ConfirmPopup {...content} />
    </AlertDialog.Root>
  );
}

/** The same confirmation, opened from code (e.g. after picking a file).
 *  Keep `content` set while closing so the exit animation still has text. */
export function ConfirmDialog({
  open,
  onClose,
  finalFocus,
  ...content
}: ConfirmContent & { open: boolean; onClose: () => void; finalFocus?: RefObject<HTMLElement | null> }) {
  useBackLayer(open, onClose);
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <ConfirmPopup {...content} finalFocus={finalFocus} />
    </AlertDialog.Root>
  );
}
