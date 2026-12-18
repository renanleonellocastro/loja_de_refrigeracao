import { addDays, formatLongDay, storeDay } from '~/utils/agenda';

/** Notifications of one store day, under a heading such as "Hoje", "Ontem" or "sábado, 3 de outubro". */
export interface NotificationDay<T> {
  day: string;
  label: string;
  items: T[];
}

/** Heading of a store day seen from `today`. */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'Hoje';
  if (day === addDays(today, -1)) return 'Ontem';
  return formatLongDay(day);
}

/** Splits a newest first list into store days, keeping the order inside each day. */
export function groupByDay<T extends { createdAt: string }>(
  items: readonly T[],
  today: string = storeDay(),
): NotificationDay<T>[] {
  const days: NotificationDay<T>[] = [];
  for (const item of items) {
    const day = storeDay(item.createdAt);
    if (days.at(-1)?.day !== day) days.push({ day, label: dayLabel(day, today), items: [] });
    days.at(-1)!.items.push(item);
  }
  return days;
}
