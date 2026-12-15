import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GroupDetail } from '../models/group.model';
import { GroupRepositoryService } from './group-repository.service';

const GROUPS_STORAGE_KEY = 'splitwhy_groups_v1';
const RECENT_STORAGE_KEY = 'splitwhy_recent_groups_v1';

function createSampleGroupDetail(slug = 'lisbon-abc12345'): GroupDetail {
  return {
    id: 'group-1',
    publicSlug: slug,
    name: 'Lisbon Trip',
    currency: 'EUR',
    createdAt: '2026-12-10T10:00:00.000Z',
    participants: [
      { id: 'p-ana', name: 'Ana' },
      { id: 'p-luis', name: 'Luis' },
    ],
    expenses: [],
    settlement: {
      totalExpensesInCents: 0,
      expenseCount: 0,
      balances: [
        {
          participantId: 'p-ana',
          participantName: 'Ana',
          totalPaidInCents: 0,
          totalOwedInCents: 0,
          netBalanceInCents: 0,
        },
        {
          participantId: 'p-luis',
          participantName: 'Luis',
          totalPaidInCents: 0,
          totalOwedInCents: 0,
          netBalanceInCents: 0,
        },
      ],
      initialDirectDebts: [],
      steps: [],
      finalTransfers: [],
      transfersSavedCount: 0,
    },
  };
}

describe('GroupRepositoryService', () => {
  let service: GroupRepositoryService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GroupRepositoryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('caches fetched group on API success and sets syncMode to api', async () => {
    const sample = createSampleGroupDetail();
    const loadPromise = service.loadGroup(sample.publicSlug);

    const req = httpMock.expectOne(`/api/groups/${sample.publicSlug}`);
    expect(req.request.method).toBe('GET');
    req.flush(sample);

    const loaded = await loadPromise;
    expect(loaded).toEqual(sample);
    expect(service.syncMode()).toBe('api');
    expect(service.isCachedReadOnly()).toBe(false);

    const stored = JSON.parse(localStorage.getItem(GROUPS_STORAGE_KEY) ?? '{}') as Record<
      string,
      GroupDetail
    >;
    expect(stored[sample.publicSlug]).toEqual(sample);
  });

  it('serves cached group in read-only mode when backend returns 503', async () => {
    const sample = createSampleGroupDetail();
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify({ [sample.publicSlug]: sample }));

    const loadPromise = service.loadGroup(sample.publicSlug);
    const req = httpMock.expectOne(`/api/groups/${sample.publicSlug}`);
    req.flush('Service Unavailable', { status: 503, statusText: 'Service Unavailable' });

    const loaded = await loadPromise;
    expect(loaded).toEqual(sample);
    expect(service.syncMode()).toBe('cached');
    expect(service.isCachedReadOnly()).toBe(true);
  });

  it('does not fall back to cache when backend returns 404 Not Found', async () => {
    const sample = createSampleGroupDetail();
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify({ [sample.publicSlug]: sample }));

    const loadPromise = service.loadGroup(sample.publicSlug);
    const req = httpMock.expectOne(`/api/groups/${sample.publicSlug}`);
    req.flush({ error: 'Group not found.' }, { status: 404, statusText: 'Not Found' });

    const loaded = await loadPromise;
    expect(loaded).toBeNull();
    expect(service.activeGroup()).toBeNull();
    expect(service.error()).toContain('Group not found');

    const stored = JSON.parse(localStorage.getItem(GROUPS_STORAGE_KEY) ?? '{}') as Record<
      string,
      GroupDetail
    >;
    expect(stored[sample.publicSlug]).toBeUndefined();
  });

  it('rejects createGroup when offline and never writes local groups', async () => {
    const createPromise = service.createGroup({
      name: 'Offline Trip',
      currency: 'EUR',
      participantNames: ['Ana', 'Luis'],
    });

    const req = httpMock.expectOne('/api/groups');
    expect(req.request.method).toBe('POST');
    req.error(new ProgressEvent('error'));

    await expect(createPromise).rejects.toThrow(/offline|unreachable/i);
    expect(localStorage.getItem(GROUPS_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(RECENT_STORAGE_KEY)).toBeNull();
  });

  it('rejects addExpense when backend is unreachable without mutating cached group', async () => {
    const sample = createSampleGroupDetail();
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify({ [sample.publicSlug]: sample }));

    const loadPromise = service.loadGroup(sample.publicSlug);
    httpMock
      .expectOne(`/api/groups/${sample.publicSlug}`)
      .flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });
    await loadPromise;
    expect(service.isCachedReadOnly()).toBe(true);

    const addPromise = service.addExpense(sample.publicSlug, {
      description: 'Dinner',
      amountInCents: 2000,
      paidByParticipantId: 'p-ana',
      splitMode: 'Equal',
      involvedParticipantIds: ['p-ana', 'p-luis'],
    });

    const postReq = httpMock.expectOne(`/api/groups/${sample.publicSlug}/expenses`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });

    await expect(addPromise).rejects.toThrow(/offline|unreachable/i);
    expect(service.activeGroup()?.expenses.length).toBe(0);
    expect(service.isCachedReadOnly()).toBe(true);
  });

  it('restores syncMode to api when a subsequent write succeeds after cached load', async () => {
    const sample = createSampleGroupDetail();
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify({ [sample.publicSlug]: sample }));

    const loadPromise = service.loadGroup(sample.publicSlug);
    httpMock
      .expectOne(`/api/groups/${sample.publicSlug}`)
      .flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });
    await loadPromise;
    expect(service.syncMode()).toBe('cached');

    const updated: GroupDetail = {
      ...sample,
      expenses: [
        {
          id: 'exp-1',
          description: 'Coffee',
          amountInCents: 600,
          paidByParticipantId: 'p-ana',
          paidByParticipantName: 'Ana',
          date: '2026-12-11T10:00:00.000Z',
          splitMode: 'Equal',
          splits: [
            {
              participantId: 'p-ana',
              participantName: 'Ana',
              owedAmountInCents: 300,
              hasRemainderCent: false,
            },
            {
              participantId: 'p-luis',
              participantName: 'Luis',
              owedAmountInCents: 300,
              hasRemainderCent: false,
            },
          ],
        },
      ],
    };

    const addPromise = service.addExpense(sample.publicSlug, {
      description: 'Coffee',
      amountInCents: 600,
      paidByParticipantId: 'p-ana',
      splitMode: 'Equal',
      involvedParticipantIds: ['p-ana', 'p-luis'],
    });

    httpMock.expectOne(`/api/groups/${sample.publicSlug}/expenses`).flush(updated);

    const result = await addPromise;
    expect(result).toEqual(updated);
    expect(service.syncMode()).toBe('api');
    expect(service.isCachedReadOnly()).toBe(false);
  });
});
