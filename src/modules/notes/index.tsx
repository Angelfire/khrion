import { useMemo, useState } from 'react';
import { ListTodo, Pin, Plus, Search, Share, StickyNote, Trash, WandSparkles, FileText } from 'lucide-react';
import { create } from 'zustand';
import { persist } from '../../core/persist';
import type { ModuleDefinition } from '../../core/types';
import { fmtMedDate, fmtWhen, toISODate, uid } from '../../core/date';
import { removeWithUndo, toast } from '../../core/toast';
import { Empty, Sheet, TopBar } from '../../core/ui';
import { extractActions, organize, summarize } from '../../core/textTools';
import { useAssistant } from '../../core/assistantStore';
import { KIND_META } from '../../core/kinds';

interface Note {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  updatedAt: number;
}

interface NotesState {
  notes: Note[];
  selectedId: string | null;
  create: (partial?: Partial<Note>) => string;
  update: (id: string, patch: Partial<Note>) => void;
  remove: (id: string) => void;
  select: (id: string | null) => void;
}

const useNotes = create<NotesState>()(
  persist(
    (set) => ({
      notes: [],
      selectedId: null,
      create: (partial) => {
        const note: Note = { id: uid(), title: '', body: '', pinned: false, updatedAt: Date.now(), ...partial };
        set((s) => ({ notes: [note, ...s.notes] }));
        return note.id;
      },
      update: (id, patch) =>
        set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)) })),
      remove: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id), selectedId: null })),
      // leaving a note you never wrote in drops it, so "Nueva nota" can't leave blanks behind
      select: (selectedId) =>
        set((s) => {
          const prev = s.notes.find((n) => n.id === s.selectedId);
          const blank = prev && prev.id !== selectedId && !prev.title.trim() && !prev.body.trim();
          return { selectedId, notes: blank ? s.notes.filter((n) => n !== prev) : s.notes };
        }),
    }),
    { name: 'khrion:notes', partialize: (s) => ({ notes: s.notes }) },
  ),
);

const titleOf = (n: Note) => n.title.trim() || n.body.trim().split('\n')[0]?.slice(0, 60) || 'Sin título';

const shareText = async (text: string) => {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch {
      /* cancelled */
    }
  }
  await navigator.clipboard.writeText(text);
  toast('Copiado al portapapeles 📋');
};

function NoteEditor({ note }: { note: Note }) {
  const { update, select } = useNotes();
  const propose = useAssistant((s) => s.propose);
  const [tool, setTool] = useState<{ title: string; text: string; mode: 'replace' | 'prepend' } | null>(null);

  const toTasks = () => {
    const actions = extractActions(note.body);
    if (!actions.length) {
      toast('No encontré tareas en esta nota. Prueba con frases como "llamar al dentista mañana".');
      return;
    }
    propose(actions.join('\n'));
  };

  return (
    <div className="page">
      <TopBar
        title=""
        onBack={() => select(null)}
        actions={
          <div className="btn-group">
            <button onClick={() => update(note.id, { pinned: !note.pinned })} aria-label="Fijar" aria-pressed={note.pinned} className={note.pinned ? 'on' : ''}>
              <Pin size={20} />
            </button>
            <button onClick={() => shareText(`${titleOf(note)}\n\n${note.body}`)} aria-label="Compartir">
              <Share size={20} />
            </button>
            <button
              onClick={() => {
                removeWithUndo(useNotes, 'notes', note.id, titleOf(note));
                select(null);
              }}
              aria-label="Borrar"
            >
              <Trash size={20} />
            </button>
          </div>
        }
      />
      <input
        className="editor-title"
        placeholder="Título" aria-label="Título de la nota"
        value={note.title}
        onChange={(e) => update(note.id, { title: e.target.value })}
      />
      <div className="tool-row">
        <button
          className="chip"
          disabled={!note.body.trim()}
          onClick={() => setTool({ title: 'Organizada', text: organize(note.body), mode: 'replace' })}
        >
          <WandSparkles size={16} /> Organizar
        </button>
        <button
          className="chip"
          disabled={!note.body.trim()}
          onClick={() =>
            setTool({ title: 'Resumen', text: summarize(note.body).map((x) => `• ${x}`).join('\n'), mode: 'prepend' })
          }
        >
          <FileText size={16} /> Resumir
        </button>
        <button className="chip" disabled={!note.body.trim()} onClick={toTasks}>
          <ListTodo size={16} /> Extraer tareas
        </button>
      </div>
      <p className="muted small">Se guarda solo · {fmtWhen(note.updatedAt)}</p>
      <textarea
        className="editor-body"
        placeholder="Escribe lo que sea…" aria-label="Texto de la nota"
        value={note.body}
        autoFocus={!note.body}
        onChange={(e) => update(note.id, { body: e.target.value })}
      />

      <Sheet open={Boolean(tool)} onClose={() => setTool(null)} title={tool?.title}>
        {tool && (
          <div className="stack">
            <pre className="tool-preview">{tool.text || 'Nada que mostrar.'}</pre>
            <p className="muted small">Hecho en tu dispositivo. Revisa antes de aplicarlo.</p>
            <div className="grid-2">
              <button className="btn" onClick={() => navigator.clipboard.writeText(tool.text).then(() => toast('Copiado 📋'))}>
                Copiar
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  const before = note.body;
                  update(note.id, {
                    body: tool.mode === 'replace' ? tool.text : `${tool.title}:\n${tool.text}\n\n${note.body}`,
                  });
                  setTool(null);
                  toast(tool.mode === 'replace' ? 'Nota reemplazada' : 'Resumen insertado arriba', {
                    timeout: 6000,
                    actions: [{ label: 'Deshacer', onClick: () => update(note.id, { body: before }) }],
                  });
                }}
              >
                {tool.mode === 'replace' ? 'Reemplazar nota' : 'Insertar arriba'}
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function NotesPage() {
  const { notes, selectedId, create, select } = useNotes();
  const [q, setQ] = useState('');
  const selected = notes.find((n) => n.id === selectedId);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return notes
      .filter((n) => !needle || `${n.title} ${n.body}`.toLowerCase().includes(needle))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [notes, q]);

  if (selected) return <NoteEditor note={selected} />;

  return (
    <div className="page">
      <TopBar
        title="Notas"
        actions={
          // with no notes yet, the empty state's button is the one way in (and an empty group draws a stray dot)
          notes.length > 0 && (
            <div className="btn-group">
              <button
                aria-label="Compartir todas"
                onClick={() => shareText(visible.map((n) => `# ${titleOf(n)}\n${n.body}`).join('\n\n'))}
                disabled={!visible.length}
              >
                <Share size={20} />
              </button>
              <button aria-label="Nueva nota" onClick={() => select(create())}>
                <Plus size={24} />
              </button>
            </div>
          )
        }
      />
      {notes.length > 0 && (
        <label className="search">
          <Search size={22} />
          <input placeholder="Buscar notas" aria-label="Buscar notas" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      )}
      {visible.length ? (
        <div className="list">
          {visible.map((n) => (
            <button key={n.id} className="card note-card" onClick={() => select(n.id)}>
              <h3>
                {n.pinned && <Pin size={16} className="pin" />}
                {titleOf(n)}
              </h3>
              <span className="muted small">{fmtMedDate(toISODate(new Date(n.updatedAt)))}</span>
              {n.body && <p className="note-preview">{n.body}</p>}
            </button>
          ))}
        </div>
      ) : (
        <Empty>
          {q ? (
            'Nada coincide.'
          ) : (
            <>
              Aún no hay notas. Captura algo antes de que se escape.
              <button className="btn primary" onClick={() => select(create())}>
                <Plus size={18} /> Nueva nota
              </button>
            </>
          )}
        </Empty>
      )}
    </div>
  );
}

export const notesModule: ModuleDefinition = {
  id: 'notes',
  name: 'Notas',
  icon: StickyNote,
  color: KIND_META.note.color,
  description: 'Escribe. Organiza, resume y convierte notas en tareas con un toque.',
  Page: NotesPage,
  capture: {
    kinds: ['note'],
    create: (d) => {
      useNotes.getState().create({ title: d.title, body: d.body ?? '' });
    },
  },
};
