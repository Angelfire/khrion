/**
 * Minimal iCalendar (.ics) export/import — the format Apple Calendar, Google Calendar
 * and Outlook all understand. Lets a web-only app interoperate without OAuth.
 */
import { addDays, pad, toISODate } from './date';

export interface IcsEvent {
  id: string;
  title: string;
  date: string;
  time?: string;
  endTime?: string;
  category?: string;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const unesc = (s: string) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
const compactDate = (iso: string) => iso.replace(/-/g, '');
const compactTime = (t: string) => `${t.replace(':', '')}00`;

/** Fold lines longer than 75 octets as RFC 5545 requires (approximated by chars). */
const fold = (line: string) => line.replace(/(.{74})(?=.)/g, '$1\r\n ');

export function toICS(events: IcsEvent[]): string {
  const stamp = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Khrion//Planner//ES', 'CALSCALE:GREGORIAN'];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.id}@khrion`, `DTSTAMP:${stamp}`);
    if (e.time) {
      lines.push(`DTSTART:${compactDate(e.date)}T${compactTime(e.time)}`);
      lines.push(`DTEND:${compactDate(e.date)}T${compactTime(e.endTime ?? e.time)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(e.date)}`, `DTEND;VALUE=DATE:${compactDate(addDays(e.date, 1))}`);
    }
    lines.push(fold(`SUMMARY:${esc(e.title)}`));
    if (e.category) lines.push(`CATEGORIES:${esc(e.category)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/** Parse "20270115", "20270115T190000" or "20270115T180000Z" into local date + time. */
function parseDateValue(v: string): { date: string; time?: string } {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
  if (!m) return { date: v };
  const [, y, mo, d, h, mi, , z] = m;
  if (!h) return { date: `${y}-${mo}-${d}` };
  if (z) {
    const local = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi));
    return { date: toISODate(local), time: `${pad(local.getHours())}:${pad(local.getMinutes())}` };
  }
  return { date: `${y}-${mo}-${d}`, time: `${h}:${mi}` };
}

export function parseICS(text: string): Omit<IcsEvent, 'id'>[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const out: Omit<IcsEvent, 'id'>[] = [];
  let cur: Record<string, string> | null = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') cur = {};
    else if (line === 'END:VEVENT' && cur) {
      if (cur.DTSTART && cur.SUMMARY) {
        const start = parseDateValue(cur.DTSTART);
        const end = cur.DTEND ? parseDateValue(cur.DTEND) : undefined;
        out.push({
          title: unesc(cur.SUMMARY),
          date: start.date,
          time: start.time,
          endTime: start.time && end?.date === start.date ? end.time : undefined,
          category: cur.CATEGORIES ? unesc(cur.CATEGORIES.split(',')[0]) : undefined,
        });
      }
      cur = null;
    } else if (cur) {
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const key = line.slice(0, idx).split(';')[0].toUpperCase();
      cur[key] = line.slice(idx + 1);
    }
  }
  return out;
}

export function downloadFile(name: string, content: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
