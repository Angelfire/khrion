export const pad = (n: number) => String(n).padStart(2, '0');

export const uid = () => crypto.randomUUID();

export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayISO = () => toISODate(new Date());

export const parseISODate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (iso: string, n: number) => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
};

export const daysBetween = (a: string, b: string) =>
  Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Martes, 12 de enero de 2027" */
export const fmtLongDate = (iso: string) =>
  cap(parseISODate(iso).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));

/** "Martes, 12 de enero" */
export const fmtDay = (iso: string) =>
  cap(parseISODate(iso).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }));

/** "12 ene" */
export const fmtShortDay = (iso: string) =>
  parseISODate(iso).toLocaleDateString('es', { day: 'numeric', month: 'short' });

/** "12 ene 2027" */
export const fmtMedDate = (iso: string) =>
  parseISODate(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });

/** "Hoy", "Mañana", "Ayer" or "12 ene" */
export const fmtRelDay = (iso: string) => {
  const diff = daysBetween(todayISO(), iso);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Mañana';
  if (diff === -1) return 'Ayer';
  return fmtShortDay(iso);
};

/** A day that slipped by, said without judging: "De ayer", "Pendiente desde el lun", "Pendiente desde el 3 dic". */
export const fmtPendingSince = (iso: string) => {
  const ago = daysBetween(iso, todayISO());
  if (ago <= 1) return 'De ayer';
  const day = ago < 7 ? parseISODate(iso).toLocaleDateString('es', { weekday: 'short' }).replace('.', '') : fmtShortDay(iso);
  return `Pendiente desde el ${day}`;
};

export const weekdayNarrow = (iso: string) =>
  parseISODate(iso).toLocaleDateString('es', { weekday: 'narrow' }).toUpperCase();

export const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export const fmtTime = (ms: number) => hhmm(new Date(ms));

/** "hoy 18:30", "mañana 09:00", "12 ene 10:00" */
export const fmtWhen = (ms: number) => `${fmtRelDay(toISODate(new Date(ms))).toLowerCase()} ${fmtTime(ms)}`;

export const addMinutes = (time: string, minutes: number) => {
  const [h, m] = time.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
};

/** Combine date + time into epoch ms (local). */
export const toMs = (date: string, time = '09:00') => {
  const d = parseISODate(date);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};

export const toLocalInput = (ms: number) => {
  const d = new Date(ms);
  return `${toISODate(d)}T${hhmm(d)}`;
};

export const fmtDuration = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
};

export const greeting = () => {
  const h = new Date().getHours();
  if (h < 6) return 'Buenas noches';
  if (h < 12) return 'Buenos días';
  if (h < 20) return 'Buenas tardes';
  return 'Buenas noches';
};
