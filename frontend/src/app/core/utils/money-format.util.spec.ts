import { formatCents, parseDecimalToCents } from './money-format.util';

describe('money-format.util', () => {
  describe('formatCents', () => {
    it('formats positive, zero, and negative euro amounts accurately', () => {
      expect(formatCents(0, 'EUR')).toBe('€0.00');
      expect(formatCents(1050, 'EUR')).toBe('€10.50');
      expect(formatCents(-333, 'EUR')).toBe('-€3.33');
    });

    it('formats USD and GBP symbols', () => {
      expect(formatCents(2499, 'USD')).toBe('$24.99');
      expect(formatCents(505, 'GBP')).toBe('£5.05');
    });
  });

  describe('parseDecimalToCents', () => {
    it('parses integer and decimal strings without floating-point drift', () => {
      expect(parseDecimalToCents('10.50')).toBe(1050);
      expect(parseDecimalToCents('19,99')).toBe(1999);
      expect(parseDecimalToCents('24')).toBe(2400);
      expect(parseDecimalToCents('10.5')).toBe(1050);
      expect(parseDecimalToCents(' 0.01 ')).toBe(1);
    });

    it('returns null for empty, negative, or malformed inputs', () => {
      expect(parseDecimalToCents('')).toBeNull();
      expect(parseDecimalToCents('   ')).toBeNull();
      expect(parseDecimalToCents('-5.00')).toBeNull();
      expect(parseDecimalToCents('12.345')).toBeNull();
      expect(parseDecimalToCents('abc')).toBeNull();
    });
  });
});
