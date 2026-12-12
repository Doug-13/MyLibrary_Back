import { computeStreak, dayKey } from './streak';

const at = (iso: string) => new Date(iso);

describe('computeStreak', () => {
  const now = at('2026-12-12T15:00:00-03:00');

  it('sem leituras', () => {
    expect(computeStreak([], now).current).toBe(0);
  });

  it('conta dias seguidos até hoje', () => {
    const s = computeStreak(
      [at('2026-12-10T10:00:00-03:00'), at('2026-12-11T22:00:00-03:00'), at('2026-12-12T08:00:00-03:00')],
      now,
    );
    expect(s.current).toBe(3);
    expect(s.readToday).toBe(true);
    expect(s.atRisk).toBe(false);
  });

  it('leu até ontem: sequência viva, mas em risco', () => {
    const s = computeStreak([at('2026-12-10T10:00:00-03:00'), at('2026-12-11T10:00:00-03:00')], now);
    expect(s.current).toBe(2);
    expect(s.atRisk).toBe(true);
  });

  it('pulou um dia: zera, mas guarda o recorde', () => {
    const s = computeStreak(
      [at('2026-12-01T10:00:00-03:00'), at('2026-12-02T10:00:00-03:00'), at('2026-12-03T10:00:00-03:00'), at('2026-12-10T10:00:00-03:00')],
      now,
    );
    expect(s.current).toBe(0);
    expect(s.longest).toBe(3);
  });

  it('usa o fuso de São Paulo (23h local ainda é o mesmo dia)', () => {
    expect(dayKey(at('2026-12-12T02:30:00Z'))).toBe('2026-12-11');
  });
});
