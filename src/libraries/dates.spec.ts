import { addDays, isRealDay, lastMonths, today } from './dates';

describe('datas de empréstimo', () => {
  it('usa o dia do Brasil, não o do UTC', () => {
    expect(today(new Date('2026-03-02T01:30:00Z'))).toBe('2026-03-01');
  });
  it('soma dias atravessando mês e ano', () => {
    expect(addDays('2026-12-25', 14)).toBe('2027-01-08');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('recusa datas que não existem', () => {
    expect(isRealDay('2026-02-30')).toBe(false);
    expect(isRealDay('2026-13-01')).toBe(false);
    expect(isRealDay('2026-02-28')).toBe(true);
  });
  it('lista os últimos meses na virada do ano', () => {
    expect(lastMonths('2026-02-10', 4)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });
});
