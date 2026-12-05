import { Language } from '../types';

export const COMMON_TIMEZONES: { value: string; label: string }[] = [
  { value: 'Asia/Kolkata', label: 'IST (Asia/Kolkata, UTC+05:30)' },
  { value: 'Asia/Dhaka', label: 'BST (Asia/Dhaka, UTC+06:00)' },
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { value: 'Europe/London', label: 'GMT/BST (Europe/London)' },
  { value: 'America/New_York', label: 'ET (America/New_York)' },
  { value: 'Asia/Dubai', label: 'GST (Asia/Dubai, UTC+04:00)' },
  { value: 'Asia/Singapore', label: 'SGT (Asia/Singapore, UTC+08:00)' }
];

export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

export function formatDateTimeInTz(
  iso?: string,
  timezone = 'Asia/Kolkata',
  lang: Language = 'en'
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN';
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timezone || 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short'
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

export function formatDateOnlyInTz(
  iso?: string,
  timezone = 'Asia/Kolkata',
  lang: Language = 'en'
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN';
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timezone || 'Asia/Kolkata',
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: '2-digit'
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

export function formatTimeOnlyInTz(
  iso?: string,
  timezone = 'Asia/Kolkata',
  lang: Language = 'en'
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN';
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timezone || 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(d);
  } catch {
    return d.toLocaleTimeString();
  }
}

/**
 * Extracts YYYY-MM-DD and HH:mm in the specified IANA timezone
 * so edit/reschedule forms show wall-clock time in that class's timezone.
 */
export function splitIsoToLocalDateTimeInTz(
  iso?: string,
  timezone = 'Asia/Kolkata'
): { date: string; time: string } {
  const d = iso ? new Date(iso) : new Date();
  const valid = Number.isNaN(d.getTime()) ? new Date() : d;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(valid);
    const get = (type: string) => parts.find(p => p.type === type)?.value || '';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return {
      date: `${get('year')}-${get('month')}-${get('day')}`,
      time: `${hour}:${get('minute')}`
    };
  } catch {
    const isoStr = valid.toISOString();
    return { date: isoStr.slice(0, 10), time: isoStr.slice(11, 16) };
  }
}

/**
 * Converts a YYYY-MM-DD + HH:mm wall-clock input in the given IANA timezone
 * into a canonical UTC ISO string.
 */
export function utcIsoFromDateTimeInTz(
  dateStr: string,
  timeStr: string,
  timezone = 'Asia/Kolkata'
): string {
  if (!dateStr) return new Date().toISOString();
  const [y, m, day] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  const utcGuess = Date.UTC(y, (m || 1) - 1, day || 1, hh || 0, mm || 0, 0);
  try {
    const d = new Date(utcGuess);
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).formatToParts(d);
    const get = (type: string) => Number(parts.find(p => p.type === type)?.value || 0);
    const tzAsUtc = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour') === 24 ? 0 : get('hour'),
      get('minute'),
      get('second')
    );
    const offsetMs = tzAsUtc - d.getTime();
    return new Date(utcGuess - offsetMs).toISOString();
  } catch {
    return new Date(`${dateStr}T${timeStr || '09:00'}:00Z`).toISOString();
  }
}

export function safeHttpUrl(url?: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/api/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
