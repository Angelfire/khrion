import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, CalendarDays, Check, Compass, Download, LayoutGrid, ListChecks, Plus, Settings as Gear, Sparkles, Upload, X } from 'lucide-react';
import { useApp, type Theme } from '../core/appStore';
import { useCapture, useEnabledModules } from '../core/modules';
import { useToasts, toast } from '../core/toast';
import { addMinutes, todayISO, uid } from '../core/date';
import { KIND_META } from '../core/kinds';
import type { DraftKind } from '../core/types';
import { cssVar, Field, RoundBtn, Segmented, Sheet, TopBar } from '../core/ui';
import { MODULES } from '../modules/registry';
import { Avatar } from './Avatar';
import { Composer } from './Assistant';
import { useAssistant } from '../core/assistantStore';

/* ---------- bottom navigation ---------- */

export function BottomNav() {
  const { view, tab, setAddOpen, history } = useApp();
  const modules = useEnabledModules();
  const hasTasks = modules.some((m) => m.id === 'tasks');
  // Highlight the root tab the user came from when inside a module page.
  const root = ['today', 'tasks', 'assistant', 'life'].includes(view) ? view : (history.find((h) => ['today', 'life'].includes(h)) ?? 'life');
  const item = (id: string, label: string, icon: ReactNode) => (
    <button className={`nav-btn ${root === id ? 'active' : ''}`} onClick={() => tab(id)} aria-label={label} title={label}>
      {icon}
    </button>
  );
  return (
    <nav className="bottom-nav">
      {item('today', 'Hoy', <CalendarDays size={28} />)}
      {hasTasks ? item('tasks', 'Tareas', <ListChecks size={28} />) : <span className="nav-btn placeholder" />}
      <button className="fab" onClick={() => setAddOpen(true)} aria-label="Agregar">
        <Plus size={32} strokeWidth={2.5} />
      </button>
      {item('assistant', 'Asistente', <Avatar size={38} />)}
      {item('life', 'Vida', <LayoutGrid size={28} />)}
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
  const { addOpen, setAddOpen } = useApp();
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
            value={text}
            onChange={setText}
            onSubmit={(t) => {
              propose(t);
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
          <div className="row wrap">
            {kinds.map((kk) => {
              const meta = KIND_META[kk];
              const Icon = meta.icon;
              return (
                <button type="button" key={kk} className={`chip ${k === kk ? 'active' : ''}`} style={cssVar('--c', meta.color)} onClick={() => setKind(kk)}>
                  <Icon size={16} /> {meta.label}
                </button>
              );
            })}
          </div>
          <input className="input-lg" autoFocus placeholder="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
          {k === 'note' && <textarea rows={4} placeholder="Escribe…" value={body} onChange={(e) => setBody(e.target.value)} />}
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
              useApp.getState().go('store');
            }}
          >
            <Compass size={18} /> Explorar módulos
          </button>
        </div>
      )}
    </Sheet>
  );
}

/* ---------- Vida: grid of enabled modules ---------- */

export function Life() {
  const modules = useEnabledModules();
  const go = useApp((s) => s.go);
  return (
    <div className="page">
      <header className="life-head">
        <h1 className="display">Vida</h1>
        <div className="row">
          <button className="pill-btn" onClick={() => go('store')}>
            <Compass size={22} /> Explorar
          </button>
          <RoundBtn label="Ajustes" onClick={() => go('settings')}>
            <Gear size={24} />
          </RoundBtn>
        </div>
      </header>
      <div className="life-grid">
        {modules.map((m) => {
          const Icon = m.icon;
          return (
            <button key={m.id} className="life-card" onClick={() => go(m.id)}>
              <Icon size={40} color={m.color} strokeWidth={1.8} />
              <span>{m.name}</span>
            </button>
          );
        })}
        <button className="life-card add" onClick={() => go('store')}>
          <Plus size={36} strokeWidth={1.6} />
          <span>Agregar</span>
        </button>
      </div>
    </div>
  );
}

/* ---------- Explorar: module store ---------- */

export function ModuleStore() {
  const { enabled, enable, disable, go } = useApp();
  return (
    <div className="page">
      <TopBar title="Explorar" />
      <p className="muted">Agrega solo lo que necesitas. Si algo estorba, quítalo: tus datos se quedan guardados por si vuelves.</p>
      <div className="list">
        {MODULES.map((m) => {
          const on = enabled.includes(m.id);
          const Icon = m.icon;
          return (
            <div key={m.id} className="card store-row">
              <span className="store-icon" style={cssVar('--c', m.color)}>
                <Icon size={28} color={m.color} />
              </span>
              <div className="grow">
                <h3>{m.name}</h3>
                <p className="muted small">{m.description}</p>
              </div>
              {on ? (
                <div className="stack tight">
                  <button className="btn small" onClick={() => go(m.id)}>
                    Abrir
                  </button>
                  <button className="btn small ghost" onClick={() => disable(m.id)}>
                    Quitar
                  </button>
                </div>
              ) : (
                <button className="btn small primary" onClick={() => enable(m.id)}>
                  <Plus size={16} /> Agregar
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Ajustes ---------- */

const exportData = () => {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith('khrion:')) data[k] = JSON.parse(localStorage.getItem(k)!);
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `khrion-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
};

const importData = (file: File) =>
  file.text().then((txt) => {
    const data = JSON.parse(txt) as Record<string, unknown>;
    Object.entries(data).forEach(([k, v]) => k.startsWith('khrion:') && localStorage.setItem(k, JSON.stringify(v)));
    location.reload();
  });

export function Settings() {
  const { theme, setTheme, enabled, move } = useApp();
  const modules = useEnabledModules();
  return (
    <div className="page">
      <TopBar title="Ajustes" />
      <section className="card stack">
        <h3>Tema</h3>
        <Segmented<Theme>
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'system', label: 'Sistema' },
            { value: 'light', label: 'Claro' },
            { value: 'dark', label: 'Oscuro' },
          ]}
        />
      </section>

      {modules.length > 1 && (
        <section className="card stack">
          <h3>Orden en "Vida"</h3>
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
                  <button className="icon-btn" disabled={i === 0} onClick={() => move(id, -1)} aria-label="Subir">
                    <ArrowUp size={18} />
                  </button>
                  <button className="icon-btn" disabled={i === enabled.length - 1} onClick={() => move(id, 1)} aria-label="Bajar">
                    <ArrowDown size={18} />
                  </button>
                </span>
              </div>
            );
          })}
        </section>
      )}

      <section className="card stack">
        <h3>Tus datos</h3>
        <p className="muted small">Todo se guarda en este navegador. Nada sale de tu dispositivo.</p>
        <div className="row wrap">
          <button className="btn" onClick={exportData}>
            <Download size={18} /> Exportar
          </button>
          <label className="btn">
            <Upload size={18} /> Importar
            <input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
          </label>
          <button
            className="btn ghost danger"
            onClick={() => {
              if (!confirm('¿Borrar TODOS los datos? No se puede deshacer.')) return;
              Object.keys(localStorage)
                .filter((k) => k.startsWith('khrion:'))
                .forEach((k) => localStorage.removeItem(k));
              location.reload();
            }}
          >
            Borrar todo
          </button>
        </div>
      </section>
    </div>
  );
}

/* ---------- Onboarding ---------- */

export function Onboarding() {
  const finish = useApp((s) => s.finishOnboarding);
  const [picked, setPicked] = useState<string[]>(['tasks', 'calendar', 'habits']);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <div className="onboarding">
      <div className="onboarding-inner">
        <Avatar size={72} />
        <h1 className="display">Hola. Empecemos pequeño.</h1>
        <p className="muted">
          ¿Qué necesitas <em>ahora</em>? Elige pocas cosas: siempre puedes agregar más desde <strong>Explorar</strong>.
        </p>
        <div className="pick-grid">
          {MODULES.map((m) => {
            const Icon = m.icon;
            const on = picked.includes(m.id);
            return (
              <button key={m.id} className={`pick-card ${on ? 'on' : ''}`} style={cssVar('--c', m.color)} onClick={() => toggle(m.id)}>
                <span className="pick-check">{on ? <Check size={16} strokeWidth={3} /> : null}</span>
                <Icon size={32} color={m.color} strokeWidth={1.8} />
                <strong>{m.name}</strong>
                <span className="muted small">{m.description}</span>
              </button>
            );
          })}
        </div>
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
  const { toasts, dismiss } = useToasts();
  return (
    <div className="toaster" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span className="grow">{t.text}</span>
          {t.actions?.map((a) => (
            <button
              key={a.label}
              className="btn small"
              onClick={() => {
                a.onClick();
                dismiss(t.id);
              }}
            >
              {a.label}
            </button>
          ))}
          <button className="icon-btn" onClick={() => dismiss(t.id)} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}
