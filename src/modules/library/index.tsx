import { useState } from 'react';
import { Check, Library, Play, Plus, Star, Trash } from 'lucide-react';
import { create } from 'zustand';
import { persist } from '../../core/persist';
import type { ModuleDefinition } from '../../core/types';
import { uid } from '../../core/date';
import { removeWithUndo, toast } from '../../core/toast';
import { ChoiceGroup, ChoiceItem, Empty, Field, ProgressBar, RoundBtn, Sheet, Tabs, TopBar } from '../../core/ui';

type Status = 'want' | 'doing' | 'done';
type MediaType = 'book' | 'movie' | 'series' | 'game' | 'podcast' | 'course';

interface Item {
  id: string;
  title: string;
  author?: string;
  type: MediaType;
  status: Status;
  current?: number;
  total?: number;
  rating?: number;
  createdAt: number;
}

const TYPES: Record<MediaType, { label: string; emoji: string; unit: string }> = {
  book: { label: 'Libro', emoji: '📖', unit: 'págs' },
  movie: { label: 'Película', emoji: '🎬', unit: '' },
  series: { label: 'Serie', emoji: '📺', unit: 'caps' },
  game: { label: 'Juego', emoji: '🎮', unit: 'horas' },
  podcast: { label: 'Podcast', emoji: '🎧', unit: 'eps' },
  course: { label: 'Curso', emoji: '🎓', unit: 'lecciones' },
};

interface LibraryState {
  items: Item[];
  add: (i: Omit<Item, 'id' | 'createdAt'>) => void;
  update: (id: string, patch: Partial<Item>) => void;
  remove: (id: string) => void;
}

const useLibrary = create<LibraryState>()(
  persist(
    (set) => ({
      items: [],
      add: (i) => set((s) => ({ items: [{ ...i, id: uid(), createdAt: Date.now() }, ...s.items] })),
      update: (id, patch) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
    }),
    { name: 'khrion:library' },
  ),
);

function ItemSheet({ item, status, open, onClose }: { item?: Item; status: Status; open: boolean; onClose: () => void }) {
  const { add, update } = useLibrary();
  const [d, setD] = useState<Omit<Item, 'id' | 'createdAt'>>(item ?? { title: '', type: 'book', status });
  const patch = (p: Partial<Item>) => setD({ ...d, ...p });
  return (
    <Sheet open={open} onClose={onClose} title={item ? 'Editar' : 'Agregar a la biblioteca'}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!d.title.trim()) return;
          if (item) update(item.id, { ...d, title: d.title.trim() });
          else add({ ...d, title: d.title.trim() });
          onClose();
        }}
      >
        <ChoiceGroup value={d.type} onChange={(type: MediaType) => patch({ type })} label="Tipo">
          {(Object.keys(TYPES) as MediaType[]).map((t) => (
            <ChoiceItem key={t} value={t} className={`chip ${d.type === t ? 'active' : ''}`}>
              {TYPES[t].emoji} {TYPES[t].label}
            </ChoiceItem>
          ))}
        </ChoiceGroup>
        <input className="input-lg" placeholder="Título" aria-label="Título" value={d.title} autoFocus onChange={(e) => patch({ title: e.target.value })} />
        <input placeholder="Autor / creador (opcional)" aria-label="Autor o creador (opcional)" value={d.author ?? ''} onChange={(e) => patch({ author: e.target.value || undefined })} />
        {d.type !== 'movie' && (
          <div className="grid-2">
            <Field label={`Vas en (${TYPES[d.type].unit})`}>
              <input type="number" min={0} value={d.current ?? ''} onChange={(e) => patch({ current: e.target.value ? Number(e.target.value) : undefined })} />
            </Field>
            <Field label="Total">
              <input type="number" min={0} value={d.total ?? ''} onChange={(e) => patch({ total: e.target.value ? Number(e.target.value) : undefined })} />
            </Field>
          </div>
        )}
        <div className="row between">
          {item ? (
            <button
              type="button"
              className="btn ghost danger"
              onClick={() => {
                removeWithUndo(useLibrary, 'items', item.id, item.title);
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

function LibraryPage() {
  const { items, update } = useLibrary();
  const [tab, setTab] = useState<Status>('doing');
  const [sheet, setSheet] = useState<{ open: boolean; id?: string }>({ open: false });
  const list = items.filter((i) => i.status === tab);
  const count = (s: Status) => items.filter((i) => i.status === s).length || undefined;

  return (
    <div className="page">
      <TopBar
        title="Biblioteca"
        actions={
          <RoundBtn label="Agregar" onClick={() => setSheet({ open: true })}>
            <Plus size={24} />
          </RoundBtn>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        label="Estado"
        options={[
          { value: 'want', label: 'Pendientes', sub: count('want') },
          { value: 'doing', label: 'En curso', sub: count('doing') },
          { value: 'done', label: 'Terminados', sub: count('done') },
        ]}
      >
        {list.length ? (
          <div className="list">
            {list.map((i) => {
              const t = TYPES[i.type];
              return (
                <div key={i.id} className="card lib-card">
                  <div className="row">
                    <span className="lib-emoji">{t.emoji}</span>
                    <button className="agenda-main" onClick={() => setSheet({ open: true, id: i.id })}>
                      <span className="agenda-title">{i.title}</span>
                      <span className="agenda-sub">{[t.label, i.author].filter(Boolean).join(' · ')}</span>
                    </button>
                    {i.status === 'want' && (
                      <button className="btn small" onClick={() => update(i.id, { status: 'doing' })}>
                        <Play size={14} fill="currentColor" /> Empezar
                      </button>
                    )}
                    {i.status === 'doing' && (
                      <button
                        className="btn small"
                        onClick={() => {
                          update(i.id, { status: 'done', current: i.total ?? i.current });
                          toast(`${t.emoji} ¡Terminado! ¿Qué te pareció?`);
                        }}
                      >
                        <Check size={14} /> Terminar
                      </button>
                    )}
                  </div>
                  {i.status === 'doing' && i.total ? (
                    <div className="row">
                      <div className="grow">
                        <ProgressBar value={(i.current ?? 0) / i.total} color="#9b87d4" />
                      </div>
                      <span className="muted small">
                        {i.current ?? 0}/{i.total} {t.unit}
                      </span>
                      <button className="btn small ghost" onClick={() => update(i.id, { current: Math.min(i.total!, (i.current ?? 0) + 1) })}>
                        +1
                      </button>
                    </div>
                  ) : null}
                  {i.status === 'done' && (
                    <ChoiceGroup
                      className="stars"
                      value={i.rating ?? 0}
                      onChange={(rating: number) => update(i.id, { rating })}
                      label={`Valoración de ${i.title}`}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <ChoiceItem key={n} value={n} className="star" label={n === 1 ? '1 estrella' : `${n} estrellas`}>
                          <Star size={20} fill={(i.rating ?? 0) >= n ? '#e2ac2c' : 'none'} color="#e2ac2c" />
                        </ChoiceItem>
                      ))}
                    </ChoiceGroup>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <Empty>
            {tab === 'doing'
              ? 'Nada en curso. ¿Empiezas algo de tus pendientes?'
              : tab === 'want'
                ? 'Guarda aquí ese libro o serie que te recomendaron.'
                : 'Lo que termines aparecerá aquí.'}
            {tab !== 'done' && (
              <button className="btn primary" onClick={() => setSheet({ open: true })}>
                <Plus size={18} /> Agregar
              </button>
            )}
          </Empty>
        )}
      </Tabs>
      <ItemSheet
        key={sheet.id ?? `new-${sheet.open}-${tab}`}
        item={items.find((i) => i.id === sheet.id)}
        status={tab}
        open={sheet.open}
        onClose={() => setSheet({ open: false })}
      />
    </div>
  );
}

export const libraryModule: ModuleDefinition = {
  id: 'library',
  name: 'Biblioteca',
  icon: Library,
  color: '#8e72d4',
  description: 'Libros, películas, series, juegos, podcasts y cursos: pendientes, en curso y terminados.',
  Page: LibraryPage,
};
