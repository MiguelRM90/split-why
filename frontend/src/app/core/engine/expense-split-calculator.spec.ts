import { Participant } from '../models/group.model';
import {
  calculateEqualSplits,
  createValidatedExactSplits,
} from './expense-split-calculator';

describe('expense-split-calculator', () => {
  const ana: Participant = { id: 'p-1', name: 'Ana' };
  const luis: Participant = { id: 'p-2', name: 'Luis' };
  const marta: Participant = { id: 'p-3', name: 'Marta' };

  it('distributes divisible amounts evenly without remainder flags', () => {
    const splits = calculateEqualSplits(900, ana.id, [ana, luis, marta]);

    expect(splits).toHaveLength(3);
    expect(splits.every((s) => s.owedAmountInCents === 300 && !s.hasRemainderCent)).toBe(true);
    expect(splits.reduce((acc, s) => acc + s.owedAmountInCents, 0)).toBe(900);
  });

  it('assigns remainder cent deterministically to payer first regardless of input order', () => {
    const forward = calculateEqualSplits(1000, marta.id, [ana, luis, marta]);
    const reversed = calculateEqualSplits(1000, marta.id, [marta, luis, ana]);

    const martaSplit = forward.find((s) => s.participantId === marta.id);
    const anaSplit = forward.find((s) => s.participantId === ana.id);

    expect(forward.reduce((acc, s) => acc + s.owedAmountInCents, 0)).toBe(1000);
    expect(martaSplit?.owedAmountInCents).toBe(334);
    expect(martaSplit?.hasRemainderCent).toBe(true);
    expect(anaSplit?.owedAmountInCents).toBe(333);
    expect(anaSplit?.hasRemainderCent).toBe(false);

    const mapForward = new Map(forward.map((s) => [s.participantId, s.owedAmountInCents]));
    const mapReversed = new Map(reversed.map((s) => [s.participantId, s.owedAmountInCents]));
    expect(mapForward).toEqual(mapReversed);
  });

  it('validates exact splits and throws on mismatch or invalid amounts', () => {
    const byId = new Map<string, Participant>([
      [ana.id, ana],
      [luis.id, luis],
    ]);

    const valid = createValidatedExactSplits(
      1250,
      byId,
      new Map([
        [ana.id, 750],
        [luis.id, 500],
      ])
    );
    expect(valid.reduce((acc, s) => acc + s.owedAmountInCents, 0)).toBe(1250);

    expect(() =>
      createValidatedExactSplits(
        1000,
        byId,
        new Map([
          [ana.id, 400],
          [luis.id, 400],
        ])
      )
    ).toThrowError();

    expect(() =>
      createValidatedExactSplits(
        1000,
        byId,
        new Map([
          [ana.id, -10],
          [luis.id, 1010],
        ])
      )
    ).toThrowError();
  });
});
