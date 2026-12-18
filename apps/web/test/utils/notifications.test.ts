import { describe, expect, it } from 'vitest';
import { dayLabel, groupByDay } from '~/utils/notifications';

describe('notification days', () => {
  it('names today, yesterday and older days', () => {
    expect(dayLabel('2026-10-05', '2026-10-05')).toBe('Hoje');
    expect(dayLabel('2026-10-04', '2026-10-05')).toBe('Ontem');
    expect(dayLabel('2026-10-03', '2026-10-05')).toBe('sábado, 3 de outubro');
  });

  it('groups a newest first list by store day', () => {
    const items = [
      { id: 1, createdAt: '2026-10-05T12:00:00.000Z' },
      { id: 2, createdAt: '2026-10-05T02:00:00.000Z' },
      { id: 3, createdAt: '2026-10-03T15:00:00.000Z' },
    ];
    const days = groupByDay(items, '2026-10-05');
    expect(days.map((day) => [day.label, day.items.map((item) => item.id)])).toEqual([
      ['Hoje', [1]],
      ['Ontem', [2]],
      ['sábado, 3 de outubro', [3]],
    ]);
    expect(groupByDay([])).toEqual([]);
  });
});
