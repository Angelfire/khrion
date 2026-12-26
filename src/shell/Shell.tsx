import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, CalendarDays, Check, Download, LayoutGrid, Plus, Settings as Gear, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import { useApp, type Theme } from '../core/appStore';
import { useCapture, useEnabledModules } from '../core/modules';
import { Toast } from '@base-ui/react/toast';
import { toast, toastManager, toasterMounted, type ToastData } from '../core/toast';
import { addMinutes, daysBetween, fmtMedDate, toISODate, todayISO, uid } from '../core/date';
import { exportData, lastExport, readBackup, restoreBackup, type Backup } from '../core/backup';
import { isIOS, LOCAL_LIMIT, localUsage, promptInstall, useStorageSafety } from '../core/storage';
import { KIND_META } from '../core/kinds';
import type { DraftKind } from '../core/types';
import { ChoiceGroup, ChoiceItem, ConfirmButton, ConfirmDialog, cssVar, Field, RoundBtn, Segmented, Sheet, ToggleChip, ToggleChips, TopBar } from '../core/ui';
import { MODULES } from '../modules/registry';
import { Avatar } from './Avatar';
import { Composer } from './Assistant';
import { useAssistant } from '../core/assistantStore';

/* ---------- bottom navigation: Hoy · + · Módulos ---------- */

export function BottomNav() {
  const { view, tab, setAddOpen, history } = useApp();
  // Inside a module page, highlight the root the user came from.
  const root = view === 'today' || view === 'modules' ? view : history.includes('today') && !history.includes('modules') ? 'today' : 'modules';
  const item = (id: string, label: string, icon: ReactNode) => (
    <button className={`nav-btn ${root === id ? 'active' : ''}`} onClick={() => tab(id)} aria-current={root === id ? 'page' : undefined}>
      {icon}
      <span>{label}</span>
    </button>
  );
  return (
    <nav className="bottom-nav">
      {item('today', 'Hoy', <CalendarDays size={26} />)}
      <button className="fab" onClick={() => setAddOpen(true)} aria-label="Agregar">
        <Plus size={32} strokeWidth={2.5} />
      </button>
      {item('modules', 'Módulos', <LayoutGrid size={26} />)}
    </nav>
  );
}

/* ---------- + quick add sheet ---------- */

const CREATED: Record<DraftKind, string> = {
  task: 'Tarea creada ✓',
  event: 'Evento creado ✓',
  habit: 'Hábito creado ✓',
  note: 'Nota guardada ✓',
  reminder: 'Recordatorio creado ✓',
};

export function AddSheet() {
  const { addOpen, setAddOpen, tab } = useApp();
  const propose = useAssistant((s) => s.propose);
  const { kinds, capture } = useCapture();
  const [describe, setDescribe] = useState(false);
  const [text, setText] = useState('');
  const [kind, setKind] = useState<DraftKind | undefined>();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('');
  const [body, setBody] = useState('');
  const k = kind && kinds.includes(kind) ? kind : kinds[0];

  const close = () => {
    setAddOpen(false);
    setTitle('');
    setBody('');
    setTime('');
    setText('');
    setDescribe(false);
  };

  return (
    <Sheet open={addOpen} onClose={close} title={describe ? 'Descríbelo' : 'Agregar'}>
      {describe ? (
        <div className="stack">
          <p className="muted small">Escribe como hablas: "dentista el jueves a las 3, gym cada lunes". Te muestro qué voy a crear antes de guardar.</p>
          <Composer
            autoFocus // the "Descríbelo" button that had focus is gone; keep the keyboard up
            value={text}
            onChange={setText}
            onSubmit={(t) => {
              propose(t, todayISO()); // same default as the form
              close();
            }}
          />
          <button type="button" className="btn ghost block" onClick={() => setDescribe(false)}>
            Volver al formulario
          </button>
        </div>
      ) : kinds.length ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || !k) return;
            capture({
              id: uid(),
              kind: k,
              title: title.trim(),
              date: k === 'habit' || k === 'note' ? undefined : date,
              time: time || undefined,
              endTime: k === 'event' && time ? addMinutes(time, 60) : undefined,
              body: k === 'note' ? body : undefined,
            });
            toast(CREATED[k]);
            close();
          }}
        >
          <ChoiceGroup value={k} onChange={setKind} label="Tipo">
            {kinds.map((kk) => {
              const meta = KIND_META[kk];
              const Icon = meta.icon;
              return (
                <ChoiceItem key={kk} value={kk} className={`chip ${k === kk ? 'active' : ''}`} style={cssVar('--c', meta.color)}>
                  <Icon size={16} /> {meta.label}
                </ChoiceItem>
              );
            })}
          </ChoiceGroup>
          <input className="input-lg" autoFocus placeholder="Título" aria-label="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
          {k === 'note' && <textarea rows={4} placeholder="Escribe…" aria-label="Texto de la nota" value={body} onChange={(e) => setBody(e.target.value)} />}
          {k !== 'note' && (
            <div className="grid-2">
              {k !== 'habit' && (
                <Field label="Fecha">
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
              )}
              <Field label="Hora (opcional)">
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </Field>
            </div>
          )}
          {k === 'reminder' && !time && (
            <p className="muted small">Sin hora te aviso a las 9:00, o en la próxima hora en punto si ya pasaron.</p>
          )}
          <button className="btn primary block" disabled={!title.trim()}>
            Guardar
          </button>
          <button
            type="button"
            className="btn ghost block"
            onClick={() => setDescribe(true)}
          >
            <Sparkles size={18} /> O descríbelo con tus palabras
          </button>
        </form>
      ) : (
        <div className="stack">
          <p className="muted">Activa un módulo (Tareas, Calendario, Hábitos…) para poder agregar cosas.</p>
          <button
            className="btn primary"
            onClick={() => {
              close();
              tab('modules');
            }}
          >
            <LayoutGrid size={18} /> Ir a Módulos
          </button>
        </div>
      )}
    </Sheet>
  );
}

/* ---------- Módulos: open yours, add more ---------- */

export function Modules() {
  const { enabled, enable, go } = useApp();
  const modules = useEnabledModules();
  const available = MODULES.filter((m) => !enabled.includes(m.id));
  return (
    <div className="page">
      <header className="life-head">
        <h1 className="display">Módulos</h1>
        <RoundBtn label="Ajustes" onClick={() => go('settings')}>
          <Gear size={24} />
        </RoundBtn>
      </header>

      {modules.length > 0 ? (
        <>
          <h2 className="section-title">Tus módulos</h2>
          <div className="life-grid">
            {modules.map((m) => {
              const Icon = m.icon;
              return (
                <button key={m.id} className="life-card" onClick={() => go(m.id)}>
                  <Icon size={36} color={m.color} strokeWidth={1.8} />
                  <span>{m.name}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <p className="muted">Aún no tienes módulos. Activa abajo lo que necesites.</p>
      )}

      {available.length > 0 && (
        <>
          <h2 className="section-title">Añadir más</h2>
          <p className="muted small">Activa solo lo que necesites. Si algo estorba, quítalo en Ajustes: tus datos se quedan guardados.</p>
          <div className="list">
            {available.map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.id} className="card store-row">
                  <span className="store-icon" style={cssVar('--c', m.color)}>
                    <Icon size={26} color={m.color} />
                  </span>
                  <div className="grow">
                    <h3>{m.name}</h3>
                    <p className="muted small">{m.description}</p>
                  </div>
                  <button
                    className="btn small primary"
                    onClick={() => {
                      enable(m.id);
                      toast(`${m.name} activado ✓`, { actions: [{ label: 'Abrir', onClick: () => go(m.id) }] });
                    }}
                  >
                    <Plus size={16} /> Activar
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Ajustes ---------- */

/** How safe the browser keeps the data, and the one step that makes it safer. */
function StorageSafetyNote() {
  const { safety, canInstall } = useStorageSafety();
  if (safety === 'unknown') return null;
  if (safety !== 'at-risk')
    return (
      <p className="safety-ok small">
        <ShieldCheck size={18} aria-hidden />
        {safety === 'installed'
          ? 'Khrion está instalada en este dispositivo, así que el navegador conserva tus datos.'
          : 'El navegador conserva tus datos aunque necesite espacio.'}
      </p>
    );
  return (
    <div className="banner subtle" role="note">
      <span>
        El navegador podría borrar estos datos si necesita espacio o si pasas días sin abrir Khrion. Instalarla en tu pantalla de inicio los
        protege{isIOS() && !canInstall ? ': en Safari, toca Compartir y luego «Añadir a pantalla de inicio».' : '.'}
      </span>
      {canInstall && (
        <button className="btn small primary" onClick={() => void promptInstall()}>
          Instalar
        </button>
      )}
    </div>
  );
}

const kb = new Intl.NumberFormat('es', { maximumFractionDigits: 0 });
const mb = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });
/** Text is mostly one byte per character, so characters read as bytes closely enough. */
const fmtSize = (n: number) => (n < 1_000_000 ? `${kb.format(Math.max(1, n / 1000))} KB` : `${mb.format(n / 1_000_000)} MB`);

/** How much of the browser's room for Khrion is in use; a warning once it's getting full. */
function StorageUse() {
  const used = localUsage();
  const share = used / LOCAL_LIMIT;
  const pct = share < 0.01 ? 'menos del 1 %' : `el ${Math.round(share * 100)} %`;
  if (share < 0.7) return <p className="muted small">Tus datos ocupan {fmtSize(used)}, {pct} del espacio que el navegador da a Khrion.</p>;
  return (
    <div className="banner subtle" role="note">
      <span>
        Tus datos ocupan {fmtSize(used)}, {pct} del espacio que el navegador da a Khrion. Cuando se llene, los cambios nuevos no se
        podrán guardar: descarga una copia y borra lo que ya no necesites.
      </span>
    </div>
  );
}

function DataCard() {
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLButtonElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [confirming, setConfirming] = useState(false);
  const errorToast = useRef<string | null>(null);
  const [exportedAt, setExportedAt] = useState(lastExport);
  const ago = exportedAt === null ? null : daysBetween(toISODate(new Date(exportedAt)), todayISO());

  const pick = async (file: File) => {
    const parsed = await readBackup(file);
    if (errorToast.current) toastManager.close(errorToast.current);
    if (!parsed || parsed === 'newer') {
      errorToast.current = toast(
        parsed
          ? 'Esa copia es de una versión más nueva de Khrion. Recarga la app para actualizarla y vuelve a intentarlo.'
          : 'Ese archivo no es una copia de Khrion. Elige el .json que descargaste con Exportar.',
      );
      importRef.current?.focus();
      return;
    }
    errorToast.current = null;
    setBackup(parsed);
    setConfirming(true);
  };

  return (
    <section className="card stack">
      <h2 className="card-title">Tus datos</h2>
      <p className="muted small">
        Todo se guarda en este navegador. Nada sale de tu dispositivo, así que una copia es tu red de seguridad.
      </p>
      <StorageSafetyNote />
      <StorageUse />
      <p className="muted small">
        {ago === null ? 'Aún no has descargado una copia' : `Última copia: ${ago === 0 ? 'hoy' : ago === 1 ? 'ayer' : `hace ${ago} días`}`}
      </p>
      <div className="row wrap">
        <button
          className="btn"
          onClick={() => {
            exportData();
            setExportedAt(lastExport());
          }}
        >
          <Download size={18} /> Exportar
        </button>
        <button className="btn" ref={importRef} onClick={() => fileRef.current?.click()}>
          <Upload size={18} /> Importar
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ''; // picking the same file again must fire change
            if (file) void pick(file);
          }}
        />
      </div>
      <div className="row between danger-row">
        <span className="muted small">Empezar de cero en este navegador.</span>
        <ConfirmButton
          className="btn ghost danger"
          title="¿Borrar todos tus datos?"
          description="Se eliminan tus módulos, tareas, notas y registros de este navegador. No se puede deshacer; si quieres conservarlos, exporta antes."
          confirmLabel="Borrar todo"
          onConfirm={() => {
            Object.keys(localStorage)
              .filter((k) => k.startsWith('khrion:'))
              .forEach((k) => localStorage.removeItem(k));
            location.reload();
          }}
        >
          Borrar todo
        </ConfirmButton>
      </div>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        finalFocus={importRef}
        title="¿Restaurar esta copia?"
        description={
          backup
            ? `Todo lo que tienes ahora se reemplaza por la copia del ${fmtMedDate(backup.date)}. Si cambias de idea, podrás deshacerlo justo después.`
            : undefined
        }
        confirmLabel="Reemplazar mis datos"
        onConfirm={() => backup && restoreBackup(backup)}
      />
    </section>
  );
}

export function Settings() {
  const { theme, setTheme, enabled, move, disable } = useApp();
  const modules = useEnabledModules();
  return (
    <div className="page">
      <TopBar title="Ajustes" />
      <DataCard />
      <section className="card stack">
        <h2 className="card-title">Tema</h2>
        <Segmented<Theme>
          label="Tema"
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'system', label: 'Sistema' },
            { value: 'light', label: 'Claro' },
            { value: 'dark', label: 'Oscuro' },
          ]}
        />
      </section>

      {modules.length > 0 && (
        <section className="card stack">
          <h2 className="card-title">Tus módulos</h2>
          <p className="muted small">Ordénalos o quítalos. Al quitar uno, sus datos se conservan por si vuelves a activarlo.</p>
          {enabled.map((id, i) => {
            const m = modules.find((x) => x.id === id);
            if (!m) return null;
            const Icon = m.icon;
            return (
              <div key={id} className="row between">
                <span className="row">
                  <Icon size={20} color={m.color} /> {m.name}
                </span>
                <span className="row">
                  <button className="icon-btn touch" disabled={i === 0} onClick={() => move(id, -1)} aria-label={`Subir ${m.name}`}>
                    <ArrowUp size={18} />
                  </button>
                  <button
                    className="icon-btn touch"
                    disabled={i === enabled.length - 1}
                    onClick={() => move(id, 1)}
                    aria-label={`Bajar ${m.name}`}
                  >
                    <ArrowDown size={18} />
                  </button>
                  <button
                    className="btn small ghost touch"
                    aria-label={`Quitar ${m.name}`}
                    onClick={() => {
                      disable(id);
                      toast(`${m.name} quitado. Tus datos se conservan.`, {
                        timeout: 6000,
                        actions: [
                          {
                            label: 'Deshacer',
                            onClick: () =>
                              useApp.setState((s) => {
                                if (s.enabled.includes(id)) return s;
                                const next = [...s.enabled];
                                next.splice(Math.min(i, next.length), 0, id);
                                return { enabled: next };
                              }),
                          },
                        ],
                      });
                    }}
                  >
                    Quitar
                  </button>
                </span>
              </div>
            );
          })}
        </section>
      )}

    </div>
  );
}

/* ---------- Onboarding ---------- */

export function Onboarding() {
  const finish = useApp((s) => s.finishOnboarding);
  const [picked, setPicked] = useState<string[]>(['tasks', 'calendar', 'habits']);
  return (
    <div className="onboarding">
      <div className="onboarding-inner">
        <Avatar size={72} />
        <h1 className="display">Hola. Empecemos pequeño.</h1>
        <p className="muted">
          ¿Qué necesitas <em>ahora</em>? Elige pocas cosas: siempre puedes agregar más desde <strong>Módulos</strong>.
        </p>
        <ToggleChips className="pick-grid" value={picked} onChange={setPicked} label="Módulos">
          {MODULES.map((m) => {
            const Icon = m.icon;
            const on = picked.includes(m.id);
            return (
              <ToggleChip key={m.id} value={m.id} className={`pick-card ${on ? 'on' : ''}`} style={cssVar('--c', m.color)}>
                <span className="pick-check">{on ? <Check size={16} strokeWidth={3} /> : null}</span>
                <Icon size={32} color={m.color} strokeWidth={1.8} />
                <strong>{m.name}</strong>
                <span className="muted small">{m.description}</span>
              </ToggleChip>
            );
          })}
        </ToggleChips>
        {picked.length > 4 && <p className="muted small">Tip: menos es más. Puedes agregar después 🙂</p>}
        <button className="btn primary big" disabled={!picked.length} onClick={() => finish(picked)}>
          Empezar con {picked.length} {picked.length === 1 ? 'módulo' : 'módulos'}
        </button>
      </div>
    </div>
  );
}

/* ---------- Toasts ---------- */

export function Toaster() {
  // runs after Toast.Provider's own effect has subscribed to the manager
  useEffect(toasterMounted, []);
  return (
    <Toast.Provider toastManager={toastManager} limit={3}>
      <Toast.Portal>
        <Toast.Viewport className="toaster" aria-label="Avisos">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function ToastList() {
  const { toasts, close } = Toast.useToastManager<ToastData>();
  return toasts.map((t) => (
    // two or more actions get their own row under the text, so neither gets squeezed
    <Toast.Root key={t.id} toast={t} className={`toast ${(t.data?.actions?.length ?? 0) > 1 ? 'stacked' : ''}`}>
      <Toast.Title className="grow" />
      {t.data?.actions?.length ? (
        <div className="toast-actions">
          {t.data.actions.map((a) => (
            <button
              key={a.label}
              className="btn small"
              onClick={() => {
                a.onClick();
                close(t.id);
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
      ) : null}
      <Toast.Close className="icon-btn" aria-label="Cerrar">
        <X size={18} />
      </Toast.Close>
    </Toast.Root>
  ));
}
