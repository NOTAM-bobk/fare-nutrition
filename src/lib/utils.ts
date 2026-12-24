import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { addDays, format, parseISO, isToday, isYesterday, subDays } from 'date-fns';
import type { Units } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(prefix = '') {
  const raw =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}${raw}`;
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function round(value: number, digits = 0) {
  const p = 10 ** digits;
  return Math.round((value + Number.EPSILON) * p) / p;
}

export function round1(value: number) {
  return round(value, 1);
}

/** Local-time YYYY-MM-DD key for a Date or ISO string. */
export function dateKeyOf(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayKey() {
  return dateKeyOf(new Date());
}

/** Parse YYYY-MM-DD as a local calendar date. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDaysKey(key: string, delta: number): string {
  return dateKeyOf(addDays(parseDateKey(key), delta));
}

export function daysBetweenKeys(startKey: string, endKey: string): string[] {
  const out: string[] = [];
  let cur = startKey;
  let guard = 0;
  while (cur <= endKey && guard < 1000) {
    out.push(cur);
    cur = addDaysKey(cur, 1);
    guard += 1;
  }
  return out;
}

export function formatDateLong(key: string): string {
  return format(parseDateKey(key), 'EEEE, MMMM d');
}

export function formatDateShort(key: string): string {
  return format(parseDateKey(key), 'MMM d');
}

export function dayLabel(key: string): string {
  const date = parseDateKey(key);
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'EEE, MMM d');
}

export function formatTime(iso: string): string {
  return format(new Date(iso), 'h:mm a');
}

/** Combine a local calendar date and an HH:mm string into an ISO timestamp. */
export function combineDateAndTime(dateKey: string, time: string): string {
  const [h, m] = time.split(':').map(Number);
  const d = parseDateKey(dateKey);
  d.setHours(h || 0, m || 0, 0, 0);
  return d.toISOString();
}

export function timeInputValue(iso: string): string {
  return format(new Date(iso), 'HH:mm');
}

export function datetimeLocalValue(iso: string): string {
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
}

export function fromDatetimeLocal(value: string): string {
  return new Date(value).toISOString();
}

export function defaultMealType(date = new Date()): 'breakfast' | 'lunch' | 'dinner' | 'snack' {
  const h = date.getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 18) return 'snack';
  return 'dinner';
}

export const OZ_TO_ML = 29.5735;
export const LB_TO_KG = 0.45359237;
export const IN_TO_CM = 2.54;

export function mlToOz(ml: number) {
  return ml / OZ_TO_ML;
}

export function ozToMl(oz: number) {
  return oz * OZ_TO_ML;
}

export function formatWater(ml: number, units: Units, options: { compact?: boolean } = {}): string {
  if (units === 'metric') {
    return `${Math.round(ml)} ml`;
  }
  const oz = Math.round(mlToOz(ml));
  return `${oz} ${options.compact ? 'oz' : 'fl oz'}`;
}

export function formatWeight(kg: number | null | undefined, units: Units): string {
  if (kg == null) return '—';
  if (units === 'metric') return `${round(kg, 1)} kg`;
  return `${Math.round(kg / LB_TO_KG)} lb`;
}

export function formatHeight(cm: number | null | undefined, units: Units): string {
  if (cm == null) return '—';
  if (units === 'metric') return `${Math.round(cm)} cm`;
  const totalIn = cm / IN_TO_CM;
  const ft = Math.floor(totalIn / 12);
  const inches = Math.round(totalIn - ft * 12);
  return `${ft}'${inches}"`;
}

export function formatGrams(value: number): string {
  if (value >= 100) return `${Math.round(value)} g`;
  return `${round(value, value < 10 ? 1 : 0)} g`;
}

export function formatNumber(value: number, digits = 0): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatKcal(value: number): string {
  return formatNumber(Math.round(value));
}

export function pct(value: number, target: number | null | undefined): number {
  if (!target || target <= 0) return 0;
  return clamp(Math.round((value / target) * 100), 0, 999);
}

export function confidenceTone(confidence: number | null | undefined): 'high' | 'medium' | 'low' {
  if (confidence == null) return 'medium';
  if (confidence >= 0.8) return 'high';
  if (confidence >= 0.58) return 'medium';
  return 'low';
}

export function confidenceLabel(confidence: number | null | undefined): string {
  const tone = confidenceTone(confidence);
  if (confidence == null) return 'Estimate';
  return tone === 'high' ? 'High confidence' : tone === 'medium' ? 'Likely' : 'Check this';
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function firstName(name: string | null | undefined): string {
  if (!name) return 'there';
  return name.trim().split(/\s+/)[0] || 'there';
}

export function initials(name: string | null | undefined): string {
  if (!name) return 'F';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function lastNDates(n: number, endKey = todayKey()): string[] {
  return Array.from({ length: n }, (_, i) => dateKeyOf(subDays(parseDateKey(endKey), n - 1 - i)));
}

export function safeError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error instanceof Error && error.message) {
    const msg = error.message;
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
      return 'We could not reach the server. Check your connection and try again.';
    }
    if (/Invalid login credentials/i.test(msg)) return 'That email and password do not match.';
    if (/Email not confirmed/i.test(msg)) return 'Check your inbox and confirm your email before signing in.';
    if (/User already registered/i.test(msg)) return 'An account with this email already exists. Try signing in.';
    if (/Password should be at least/i.test(msg)) return 'Use a password with at least 8 characters.';
    return msg;
  }
  return fallback;
}

export function parseIsoSafe(key: string): Date {
  return parseISO(`${key}T12:00:00`);
}
