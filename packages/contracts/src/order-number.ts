const ORDER_NUMBER_PREFIX = 'RC-';
const ORDER_NUMBER_DIGITS = 6;

/** Public code of an order, the same on every screen, email and audit entry: 123 becomes "RC-000123". */
export function orderNumber(id: number): string {
  return `${ORDER_NUMBER_PREFIX}${String(id).padStart(ORDER_NUMBER_DIGITS, '0')}`;
}
