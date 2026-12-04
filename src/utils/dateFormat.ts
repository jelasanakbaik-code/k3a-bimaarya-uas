const MONTHS_MMM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/**
 * Global Date Format: DD-MMM-YYYY (e.g. 03-Dec-2026)
 * Used consistently across Backoffice Management and Employee Mobile PWA.
 */
export function formatDateDisplay(input?: string | Date | null): string {
  if (!input) return '-';
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return '-';
    const dd = String(input.getDate()).padStart(2, '0');
    const mmm = MONTHS_MMM[input.getMonth()];
    const yyyy = input.getFullYear();
    return `${dd}-${mmm}-${yyyy}`;
  }

  const trimmed = String(input).trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIdx = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, '0')}-${MONTHS_MMM[monthIdx]}-${year}`;
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mmm = MONTHS_MMM[parsed.getMonth()];
  const yyyy = parsed.getFullYear();
  return `${dd}-${mmm}-${yyyy}`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthRangeISO(): { start: string; end: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const first = new Date(y, m, 1);
  const last = new Date(y, m + 1, 0);
  const toIso = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  return { start: toIso(first), end: toIso(last) };
}

export function nowTimeHHMMSS(): string {
  const now = new Date();
  return [
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join(':');
}

export function calculateDaysInclusive(startISO: string, endISO: string): number {
  const s = new Date(`${startISO}T00:00:00`);
  const e = new Date(`${endISO}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(90, diff));
}

export function isClockInLate(clockInHHMMSS: string, scheduleStartHHMM: string, toleranceMinutes: number): boolean {
  const [ch, cm] = clockInHHMMSS.split(':').map(Number);
  const [sh, sm] = scheduleStartHHMM.split(':').map(Number);
  if ([ch, cm, sh, sm].some(Number.isNaN)) return false;
  const actualMins = ch * 60 + cm;
  const limitMins = sh * 60 + sm + toleranceMinutes;
  return actualMins > limitMins;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function getDayCodeIndonesian(date: Date = new Date()): 'Sen' | 'Sel' | 'Rab' | 'Kam' | 'Jum' | 'Sab' | 'Min' {
  const map = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
  return map[date.getDay()];
}
