import { describe, expect, it } from 'vitest';
import { orderNumber } from './order-number.js';

describe('orderNumber', () => {
  it('pads the id to six digits after the RC prefix', () => {
    expect(orderNumber(123)).toBe('RC-000123');
  });

  it('keeps every digit of ids longer than six digits', () => {
    expect(orderNumber(1234567)).toBe('RC-1234567');
  });
});
