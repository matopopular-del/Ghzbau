import { TIMEZONE } from '../config';

/** Dnešní datum v Německu ve tvaru YYYY-MM-DD. */
export function today(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const v = `${get('year')}-${get('month')}-${get('day')}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  } catch {}
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Pondělí týdne, do kterého patří datum. */
export function mondayOf(iso: string): string {
  const d = new Date(iso + 'T12:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7; // Po = 0
  return addDays(iso, -dow);
}

/** Číslo týdne podle ISO 8601. */
export function isoWeek(iso: string): number {
  const d = new Date(iso + 'T12:00:00Z');
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
}

export function dowIndex(iso: string): number {
  return (new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7;
}

export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${+d}. ${+m}. ${y}`;
}

export function fmtShort(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${+d}. ${+m}.`;
}

export function toMin(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

export function calcHours(start: string, end: string, brk: number): number {
  const a = toMin(start), b = toMin(end);
  if (a == null || b == null) return 0;
  return Math.max(0, b - a - (brk || 0)) / 60;
}

export function fmtH(h: number): string {
  return (Math.round(h * 100) / 100).toString().replace('.', ',') + ' h';
}

export function hhmm(t: string): string {
  return t ? t.slice(0, 5) : '';
}
