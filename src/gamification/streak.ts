// src/gamification/streak.ts
//
// Sequência de leitura (streak): dias seguidos, no fuso do usuário, com pelo
// menos um registro de páginas lidas. Hoje sem leitura ainda conta a sequência
// que terminou ontem (o usuário ainda pode ler hoje).

export const DEFAULT_TZ = process.env.APP_TIMEZONE || 'America/Sao_Paulo';

/** "2026-12-12" no fuso informado. */
export function dayKey(d: Date, tz = DEFAULT_TZ): string {
  // en-CA formata como YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/** Hora local (0-23) e dia da semana (0=domingo) no fuso. */
export function localClock(d: Date, tz = DEFAULT_TZ) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(d);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const wd = parts.find((p) => p.type === 'weekday')?.value ?? 'Sun';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd);
  return { hour, weekday };
}

function shiftKey(key: string, days: number) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export type StreakInfo = {
  current: number;
  longest: number;
  lastReadingDay: string | null;
  readToday: boolean;
  /** Leu ontem mas ainda não hoje: a sequência acaba se não ler hoje. */
  atRisk: boolean;
};

export function computeStreak(readDates: Date[], now = new Date(), tz = DEFAULT_TZ): StreakInfo {
  const days = new Set(readDates.filter(Boolean).map((d) => dayKey(new Date(d), tz)));
  if (!days.size) return { current: 0, longest: 0, lastReadingDay: null, readToday: false, atRisk: false };

  const sorted = [...days].sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    run = shiftKey(sorted[i - 1], 1) === sorted[i] ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  const today = dayKey(now, tz);
  const yesterday = shiftKey(today, -1);
  const readToday = days.has(today);
  let cursor = readToday ? today : days.has(yesterday) ? yesterday : null;

  let current = 0;
  while (cursor && days.has(cursor)) {
    current++;
    cursor = shiftKey(cursor, -1);
  }

  return {
    current,
    longest: Math.max(longest, current),
    lastReadingDay: sorted[sorted.length - 1],
    readToday,
    atRisk: !readToday && current > 0,
  };
}
