const DECIMAL_INPUT_PATTERN = /^(\d+)(?:[.,](\d{1,2}))?$/;

export function formatCents(amountInCents: number, currencyCode = 'EUR'): string {
  const safeCents = Math.trunc(amountInCents);
  const sign = safeCents < 0 ? '-' : '';
  const abs = Math.abs(safeCents);
  const whole = Math.floor(abs / 100);
  const cents = String(abs % 100).padStart(2, '0');
  const upper = currencyCode.toUpperCase();

  let symbol = `${upper} `;
  if (upper === 'EUR') {
    symbol = '€';
  } else if (upper === 'USD') {
    symbol = '$';
  } else if (upper === 'GBP') {
    symbol = '£';
  }

  return `${sign}${symbol}${whole}.${cents}`;
}

export function parseDecimalToCents(rawInput: string): number | null {
  const normalized = rawInput.trim().replace(/\s+/g, '');
  if (!normalized) {
    return null;
  }

  const match = DECIMAL_INPUT_PATTERN.exec(normalized);
  if (!match) {
    return null;
  }

  const wholePart = Number.parseInt(match[1], 10);
  const fractionalRaw = match[2] ?? '';
  const fractionalPart = Number.parseInt(fractionalRaw.padEnd(2, '0'), 10);
  const totalCents = wholePart * 100 + fractionalPart;

  if (!Number.isSafeInteger(totalCents) || totalCents < 0) {
    return null;
  }

  return totalCents;
}
