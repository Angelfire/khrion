/**
 * Local, rule-based natural-language parser (ES + EN).
 * "Cena con Sara el viernes a las 7, leer 10 páginas cada noche, comprar comida
 *  después del trabajo y guarda el wifi de la cabaña: PineHouse"
 *  → event + habit + task + note
 *
 * It's deliberately simple and runs offline. The `parse()` signature is the seam
 * where an LLM (e.g. Claude with tool use) can be swapped in later.
 */
import { addDays, addMinutes, hhmm, pad, toISODate, todayISO, uid } from './date';
import type { Draft, DraftKind } from './types';

/** Word-bounded, accent-aware, case-insensitive regex. */
const w = (src: string) => new RegExp(`(?<![\\p{L}\\d])(?:${src})(?![\\p{L}\\d])`, 'iu');

interface Ctx {
  text: string;
}

/** Remove the first match from ctx.text and return it. */
const take = (ctx: Ctx, re: RegExp) => {
  const m = ctx.text.match(re);
  if (m && m.index !== undefined) ctx.text = `${ctx.text.slice(0, m.index)} ${ctx.text.slice(m.index + m[0].length)}`;
  return m;
};

const WEEKDAYS: [string, number][] = [
  ['sunday|sun|domingo', 0],
  ['monday|mon|lunes', 1],
  ['tuesday|tue|martes', 2],
  ['wednesday|wed|mi[eé]rcoles', 3],
  ['thursday|thu|jueves', 4],
  ['friday|fri|viernes', 5],
  ['saturday|sat|s[aá]bado', 6],
];

const HABIT_RE = w(
  'every (?:single )?(?:day|night|morning|evening)|each (?:day|night|morning|evening)|daily|nightly|' +
    'cada (?:d[ií]a|noche|mañana|tarde)|todos los d[ií]as|todas las (?:noches|mañanas|tardes)|diariamente|a diario',
);
const DAY_NAMES = WEEKDAYS.map(([src]) => src).join('|');
/** "every Monday", "on Mondays and Thursdays", "cada lunes", "los lunes y jueves" */
const WEEKLY_RE = w(
  `(?:every|each|on|cada|todos los|todas las|los)\\s+((?:${DAY_NAMES})s?(?:\\s*(?:,|and|y|e)\\s*(?:${DAY_NAMES})s?)*)`,
);
const WEEKDAYS_RE = w('every weekday|weekdays|on weekdays|entre semana|de lunes a viernes');
const WEEKENDS_RE = w('every weekend|on weekends|weekends|los fines de semana|cada fin de semana|fines de semana');

const daysIn = (list: string) =>
  WEEKDAYS.filter(([src]) => w(`(?:${src})s?`).test(list)).map(([, dow]) => dow);

const REMIND_RE = /^(?:please\s+|por favor\s+)?(?:remind me(?: to)?|recu[eé]rdame(?: que| de)?|av[ií]same(?: que| de| para)?)\s+/iu;
const NOTE_RE = /^(?:save|store|note(?: down)?|write down|jot down|guarda(?:r)?|anota(?:r)?|apunta(?:r)?)\s+/iu;
const SOCIAL_RE = w(
  'dinner|lunch|breakfast|brunch|coffee|meeting|meet|appointment|party|date|dentist|doctor|interview|class|flight|' +
    'cena|almuerzo|comida con|desayuno|caf[eé]|reuni[oó]n|cita|fiesta|entrevista|clase|dentista|m[eé]dico|vuelo|quedada|junta',
);
const WITH_PERSON_RE = /(?:^|\s)(?:with|con)\s+\p{Lu}/u;
/** A colon that isn't part of a time like 4:30. */
const NOTE_COLON = /(?<!\d):(?!\d)/;
const LONG_EVENT_RE = w('dinner|cena|party|fiesta|brunch|comida con');

const VERB_HINT =
  '(?:save|guarda|anota|apunta|remind|recu[eé]rdame|av[ií]same|buy|call|read|go|send|pay|book|clean|write|email|' +
  'compra|llama|lee|ve|env[ií]a|paga|reserva|limpia|escribe|\\p{L}+(?:ar|er|ir))';

function splitClauses(text: string): string[] {
  const andSplit = new RegExp(`\\s+(?:and|y|e)\\s+(?=${VERB_HINT}(?![\\p{L}]))`, 'iu');
  const parts = text
    .split(/[\n;]|,|\.\s+/)
    .flatMap((p) => p.split(andSplit))
    .map((p) => p.trim())
    .filter(Boolean);

  // A note with ":" swallows the following comma-separated items ("pack: socks, headlamp, coffee").
  const out: string[] = [];
  let inNote = false;
  for (const p of parts) {
    if (inNote && !REMIND_RE.test(p) && !NOTE_RE.test(p)) {
      out[out.length - 1] += `, ${p}`;
      continue;
    }
    out.push(p);
    inNote = NOTE_COLON.test(p);
  }
  return out;
}

function to24(hour: number, minute: number, marker?: string, dayPart?: string) {
  let h = hour;
  const mk = marker?.toLowerCase().replace(/\./g, '');
  if (mk === 'pm' && h < 12) h += 12;
  else if (mk === 'am' && h === 12) h = 0;
  else if (dayPart && /tarde|noche/i.test(dayPart) && h < 12) h += 12;
  else if (!mk && !dayPart && h >= 1 && h <= 7) h += 12; // "at 7" almost always means 19:00
  return `${pad(Math.min(h, 23))}:${pad(Math.min(minute, 59))}`;
}

function extractWhen(ctx: Ctx): { date?: string; time?: string } {
  const today = todayISO();
  let date: string | undefined;
  let time: string | undefined;

  const rel = take(ctx, w('in (\\d+) ?(min(?:ute)?s?|hours?|hrs?|h)|en (\\d+) ?(min(?:uto)?s?|horas?|h)'));
  if (rel) {
    const n = Number(rel[1] ?? rel[3]);
    const unit = (rel[2] ?? rel[4]).toLowerCase();
    const d = new Date(Date.now() + n * (unit.startsWith('h') ? 3_600_000 : 60_000));
    return { date: toISODate(d), time: hhmm(d) };
  }

  if (take(ctx, w('today|hoy'))) date = today;
  else if (take(ctx, w('day after tomorrow|pasado mañana'))) date = addDays(today, 2);
  else if (take(ctx, w('tomorrow|(?<!(?:la|las|cada|por la|de la) )mañana'))) date = addDays(today, 1);
  else {
    for (const [src, dow] of WEEKDAYS) {
      const m = take(ctx, w(`(?:(on|this|next|el|este|el pr[oó]ximo|pr[oó]ximo) )?(?:${src})`));
      if (m) {
        let ahead = (dow - new Date().getDay() + 7) % 7;
        if (ahead === 0 && m[1] && /next|pr[oó]ximo/i.test(m[1])) ahead = 7;
        date = addDays(today, ahead);
        break;
      }
    }
  }

  const phrases: [string, string][] = [
    ['after work|after the office|despu[eé]s del trabajo|al salir del trabajo|saliendo del trabajo', '18:00'],
    ['tonight|this evening|esta noche', '20:00'],
    ['this afternoon|esta tarde|por la tarde', '17:00'],
    ['this morning|esta mañana|por la mañana', '09:00'],
    ['at noon|noon|al mediod[ií]a|a mediod[ií]a|mediod[ií]a', '12:00'],
  ];
  for (const [src, t] of phrases) {
    if (take(ctx, w(src))) {
      time = t;
      date ??= today;
      break;
    }
  }

  const explicit =
    take(
      ctx,
      w('(?:at|a las|a la|sobre las|@)\\s*(\\d{1,2})(?:[:.h](\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?(?:\\s*(?:de la|por la) (mañana|tarde|noche))?'),
    ) ??
    take(ctx, w('(\\d{1,2}):(\\d{2})\\s*(am|pm)?')) ??
    take(ctx, w('(\\d{1,2})\\s*(am|pm)'));
  if (explicit) {
    const [, hRaw, a, b, dayPart] = explicit;
    // Third pattern puts the marker in group 2.
    const minutes = a && /^\d+$/.test(a) ? Number(a) : 0;
    const marker = a && !/^\d+$/.test(a) ? a : b;
    time = to24(Number(hRaw), minutes, marker, dayPart);
  }

  return { date, time };
}

const cleanTitle = (s: string) => {
  let t = s
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.;:–-]+|[\s,.;:–-]+$/g, '')
    .trim();
  t = t.replace(/^(?:and|then|also|y|e|luego|tambi[eé]n|que)\s+/iu, '');
  t = t.replace(/^(?:i need to|i have to|i should|need to|have to|tengo que|hay que|debo|necesito)\s+/iu, '');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
};

const stripArticles = (s: string) => s.replace(/^(?:the|my|a|an|el|la|los|las|mi|mis|un|una)\s+/iu, '');

function parseClause(clause: string): Draft | null {
  const ctx: Ctx = { text: clause.replace(/^(?:and|y|e|then|luego)\s+/iu, '') };
  let kind: DraftKind | undefined;

  // Notes: "save the cabin wifi: PineHouse"
  if (NOTE_RE.test(ctx.text) || NOTE_COLON.test(ctx.text)) {
    const rest = ctx.text.replace(NOTE_RE, '');
    const idx = rest.search(NOTE_COLON);
    const title = idx >= 0 ? rest.slice(0, idx) : rest.slice(0, 60);
    const body = idx >= 0 ? rest.slice(idx + 1).trim() : rest.trim();
    const t = cleanTitle(stripArticles(cleanTitle(title)));
    return t ? { id: uid(), kind: 'note', title: t, body: body.replace(/\.$/, '') } : null;
  }

  if (REMIND_RE.test(ctx.text)) {
    kind = 'reminder';
    ctx.text = ctx.text.replace(REMIND_RE, '');
  }

  let habitTime: string | undefined;
  let days: number[] | undefined;
  if (!kind) {
    const weekly = take(ctx, WEEKLY_RE);
    if (weekly) {
      kind = 'habit';
      days = daysIn(weekly[1]);
    } else if (take(ctx, WEEKDAYS_RE)) {
      kind = 'habit';
      days = [1, 2, 3, 4, 5];
    } else if (take(ctx, WEEKENDS_RE)) {
      kind = 'habit';
      days = [0, 6];
    }
  }
  const habit = !kind && take(ctx, HABIT_RE);
  if (habit) {
    kind = 'habit';
    if (/night|evening|noche/i.test(habit[0])) habitTime = '21:00';
    else if (/morning|mañana/i.test(habit[0])) habitTime = '08:00';
  }

  const original = ctx.text;
  let { date, time } = extractWhen(ctx);

  if (!kind) {
    const social = SOCIAL_RE.test(original) || WITH_PERSON_RE.test(original);
    // Appointments → event. Errands with a specific time → reminder (so it actually pings you). Else → task.
    kind = social && (date || time) ? 'event' : time ? 'reminder' : 'task';
  }

  const title = cleanTitle(ctx.text);
  if (!title) return null;

  const today = todayISO();
  if (kind === 'habit') return { id: uid(), kind, title, time: time ?? habitTime, days };

  if (kind === 'reminder') {
    if (!time && !date) {
      const d = new Date(Date.now() + 3_600_000);
      return { id: uid(), kind, title, date: toISODate(d), time: hhmm(d) };
    }
    return { id: uid(), kind, title, date: date ?? today, time: time ?? '09:00' };
  }

  if (kind === 'event') {
    const endTime = time ? addMinutes(time, LONG_EVENT_RE.test(original) ? 90 : 60) : undefined;
    return { id: uid(), kind, title, date: date ?? today, time, endTime };
  }

  return { id: uid(), kind, title, date: date ?? (time ? today : undefined), time };
}

export function parse(text: string): Draft[] {
  return splitClauses(text)
    .map(parseClause)
    .filter((d): d is Draft => Boolean(d));
}

export const EXAMPLES = [
  'Dentista el jueves a las 3, recoger vitaminas el viernes a las 5, gym cada lunes a las 6',
  'Cena con Sara el viernes a las 7, leer 10 páginas cada noche y guarda el wifi de la cabaña: PineHouse',
  'Recuérdame tomar la medicación en 30 minutos',
  'Reunión con Pablo mañana a las 10, llamar al banco y meditar entre semana',
];
