import { TestBed } from '@angular/core/testing';
import { Participant } from '../../../../core';
import { AddExpenseModalComponent } from './add-expense-modal.component';

describe('AddExpenseModalComponent', () => {
  const participants: readonly Participant[] = [
    { id: 'p-ana', name: 'Ana' },
    { id: 'p-luis', name: 'Luis' },
    { id: 'p-marta', name: 'Marta' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddExpenseModalComponent],
    }).compileComponents();
  });

  it('computes exact and approximate equal split summaries without remainder assignment logic', () => {
    const fixture = TestBed.createComponent(AddExpenseModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('participants', participants);
    fixture.componentRef.setInput('currency', 'EUR');
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.equalSplitSummary()).toBeNull();

    component.amountText.set('12.00');
    expect(component.equalSplitSummary()).toEqual({
      participantCount: 3,
      approximateShareInCents: 400,
      hasRemainderCents: false,
    });

    component.amountText.set('10.00');
    expect(component.equalSplitSummary()).toEqual({
      participantCount: 3,
      approximateShareInCents: 333,
      hasRemainderCents: true,
    });

    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Split across 3 people');
    expect(el.textContent).toContain('~€3.33 each');
    expect(el.textContent).toContain('Remainder cents are assigned deterministically when saved.');
  });

  it('computes exact split remaining difference accurately in cents', () => {
    const fixture = TestBed.createComponent(AddExpenseModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('participants', participants);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.setSplitMode('Exact');
    component.amountText.set('25.00');
    component.exactInputs.set(
      new Map([
        ['p-ana', '10.00'],
        ['p-luis', '9.50'],
        ['p-marta', ''],
      ])
    );

    expect(component.exactTotalCents()).toBe(1950);
    expect(component.exactDifferenceCents()).toBe(550);
  });
});
