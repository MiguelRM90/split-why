import { TestBed } from '@angular/core/testing';
import { DebtEdge } from '../../../core';
import { DebtFlowRowComponent } from './debt-flow-row.component';

describe('DebtFlowRowComponent', () => {
  const sampleEdge: DebtEdge = {
    fromParticipantId: 'p-ana',
    fromParticipantName: 'Ana',
    toParticipantId: 'p-luis',
    toParticipantName: 'Luis',
    amountInCents: 1250,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DebtFlowRowComponent],
    }).compileComponents();
  });

  it('renders debtor, amount, creditor, and accessible connectors outside aria-hidden', () => {
    const fixture = TestBed.createComponent(DebtFlowRowComponent);
    fixture.componentRef.setInput('edge', sampleEdge);
    fixture.componentRef.setInput('currency', 'EUR');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Ana');
    expect(el.textContent).toContain('pays');
    expect(el.textContent).toContain('€12.50');
    expect(el.textContent).toContain('to');
    expect(el.textContent).toContain('Luis');

    const amountEl = el.querySelector('.sw-flow-amount');
    expect(amountEl?.closest('[aria-hidden="true"]')).toBeNull();
  });

  it('includes a cancelled debt announcement when variant is removed', () => {
    const fixture = TestBed.createComponent(DebtFlowRowComponent);
    fixture.componentRef.setInput('edge', sampleEdge);
    fixture.componentRef.setInput('currency', 'USD');
    fixture.componentRef.setInput('variant', 'removed');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Cancelled debt:');
    expect(el.textContent).toContain('$12.50');
  });
});
