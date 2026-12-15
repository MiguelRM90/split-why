import { CentsCurrencyPipe } from './cents-currency.pipe';

describe('CentsCurrencyPipe', () => {
  const pipe = new CentsCurrencyPipe();

  it('formats positive, negative, and zero cent amounts across currencies', () => {
    expect(pipe.transform(1050, 'EUR')).toBe('€10.50');
    expect(pipe.transform(-250, 'USD')).toBe('-$2.50');
    expect(pipe.transform(0, 'GBP')).toBe('£0.00');
  });

  it('falls back to zero when given null, undefined, or NaN', () => {
    expect(pipe.transform(null, 'EUR')).toBe('€0.00');
    expect(pipe.transform(undefined, 'USD')).toBe('$0.00');
    expect(pipe.transform(Number.NaN, 'GBP')).toBe('£0.00');
  });
});
