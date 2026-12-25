/**
 * Local "AI-lite" text helpers for notes and journal: organize, summarize, extract actions.
 * Pure functions, no network. Same seam as the assistant parser: swap for an LLM later.
 */

const STOP = new Set(
  (
    'a al algo algunas algunos ante antes como con contra cual cuando de del desde donde durante e el ella ellas ellos en entre era es esa ese eso esta este esto estoy fue ha hay la las le les lo los mas me mi mis mucho muy nada ni no nos o otra otro para pero poco por porque que quien se ser si sin sobre su sus también te tengo ti tu tus un una uno unos y ya yo ' +
    'a about after again all also am an and any are as at be because been before being but by can could did do does doing for from had has have he her here him his how i if in into is it its just me more most my no nor not of on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who why will with you your'
  ).split(' '),
);

export const splitSentences = (text: string) =>
  text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((s) => s.length > 1);

const words = (s: string) => s.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];

/** Extractive summary: the N most "central" sentences, in original order. */
export function summarize(text: string, max = 3): string[] {
  const sentences = splitSentences(text);
  if (sentences.length <= max) return sentences;
  const freq = new Map<string, number>();
  for (const w of words(text)) if (!STOP.has(w) && w.length > 2) freq.set(w, (freq.get(w) ?? 0) + 1);
  const scored = sentences.map((s, i) => {
    const ws = words(s).filter((w) => !STOP.has(w));
    const score = ws.reduce((a, w) => a + (freq.get(w) ?? 0), 0) / Math.pow(Math.max(ws.length, 1), 0.4);
    return { s, i, score: score + (i === 0 ? 0.5 : 0) };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s);
}

const ACTION_RE =
  /^(?:tengo que|hay que|debo|necesito|recordar|recuerda|no olvidar|acu[eé]rdate|i need to|need to|have to|i have to|should|remember to|don't forget|todo:?|pendiente:?)\b|^\p{L}+(?:ar|er|ir)\b|^(?:call|buy|send|book|pay|email|write|fix|finish|schedule|clean|read|llama|compra|env[ií]a|reserva|paga|escribe|termina|agenda|limpia|lee)\b/iu;

export const isAction = (s: string) => ACTION_RE.test(s.trim());

/** Sentences that look like things to do. */
export const extractActions = (text: string) => splitSentences(text).filter(isAction).map((s) => s.replace(/[.!]+$/, ''));

/** Restructure a messy brain-dump into "Pendientes" + "Ideas y notas" bullet lists. */
export function organize(text: string): string {
  const sentences = splitSentences(text);
  const actions = sentences.filter(isAction);
  const rest = sentences.filter((s) => !isAction(s));
  const bullets = (xs: string[]) => xs.map((s) => `• ${s.replace(/[.]+$/, '')}`).join('\n');
  return [actions.length && `Pendientes\n${bullets(actions)}`, rest.length && `Ideas y notas\n${bullets(rest)}`]
    .filter(Boolean)
    .join('\n\n');
}
