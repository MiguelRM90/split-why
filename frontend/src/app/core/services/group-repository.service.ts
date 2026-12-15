import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SAMPLE_TRIP_SEED } from '../data/sample-scenarios';
import {
  CreateExpensePayload,
  CreateGroupPayload,
  GroupDetail,
  RecentGroupSummary,
} from '../models/group.model';

const GROUPS_STORAGE_KEY = 'splitwhy_groups_v1';
const RECENT_STORAGE_KEY = 'splitwhy_recent_groups_v1';
const API_BASE = '/api';
const OFFLINE_MUTATION_ERROR =
  'You appear to be offline or the server is unreachable. Reconnect to create or modify shared groups.';

export type SyncMode = 'api' | 'cached';

@Injectable({
  providedIn: 'root',
})
export class GroupRepositoryService {
  private readonly http = inject(HttpClient);

  private readonly activeGroupState = signal<GroupDetail | null>(null);
  private readonly recentGroupsState = signal<readonly RecentGroupSummary[]>(
    this.readRecentGroups()
  );
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);
  private readonly syncModeState = signal<SyncMode>('api');

  private loadRequestId = 0;

  readonly activeGroup = this.activeGroupState.asReadonly();
  readonly recentGroups = this.recentGroupsState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly syncMode = this.syncModeState.asReadonly();
  readonly isCachedReadOnly = computed(() => this.syncModeState() === 'cached');

  async createGroup(payload: CreateGroupPayload): Promise<GroupDetail> {
    this.loadingState.set(true);
    this.errorState.set(null);

    try {
      const group = await firstValueFrom(
        this.http.post<GroupDetail>(`${API_BASE}/groups`, payload)
      );
      this.syncModeState.set('api');
      this.setAndPersistGroup(group);
      return group;
    } catch (err) {
      const message = this.isBackendUnreachable(err)
        ? OFFLINE_MUTATION_ERROR
        : this.extractApiError(err, 'Could not create group.');
      this.errorState.set(message);
      throw new Error(message);
    } finally {
      this.loadingState.set(false);
    }
  }

  async createSampleGroup(): Promise<GroupDetail> {
    const group = await this.createGroup({
      name: SAMPLE_TRIP_SEED.groupName,
      currency: SAMPLE_TRIP_SEED.currency,
      participantNames: SAMPLE_TRIP_SEED.participantNames,
    });

    const expensePayloads = SAMPLE_TRIP_SEED.buildExpenses(group.participants);
    let latestGroup = group;
    for (const expensePayload of expensePayloads) {
      latestGroup = await this.addExpense(latestGroup.publicSlug, expensePayload);
    }

    return latestGroup;
  }

  async loadGroup(slug: string): Promise<GroupDetail | null> {
    const requestId = ++this.loadRequestId;
    this.loadingState.set(true);
    this.errorState.set(null);

    try {
      const group = await firstValueFrom(
        this.http.get<GroupDetail>(`${API_BASE}/groups/${encodeURIComponent(slug)}`)
      );
      if (requestId !== this.loadRequestId) {
        return null;
      }
      this.syncModeState.set('api');
      this.setAndPersistGroup(group);
      return group;
    } catch (err) {
      if (requestId !== this.loadRequestId) {
        return null;
      }

      if (this.isBackendUnreachable(err)) {
        const cachedGroup = this.readCachedGroup(slug);
        if (cachedGroup) {
          this.syncModeState.set('cached');
          this.activeGroupState.set(cachedGroup);
          this.recordRecentGroup(cachedGroup);
          return cachedGroup;
        }

        this.activeGroupState.set(null);
        this.errorState.set(
          'Cannot reach the SplitWhy server and no offline copy of this group is cached on this device.'
        );
        return null;
      }

      if (err instanceof HttpErrorResponse && err.status === 404) {
        this.removeCachedGroup(slug);
        this.activeGroupState.set(null);
        this.errorState.set('Group not found. Check the link or create a new group.');
        return null;
      }

      this.activeGroupState.set(null);
      this.errorState.set(this.extractApiError(err, 'Could not load this group.'));
      return null;
    } finally {
      if (requestId === this.loadRequestId) {
        this.loadingState.set(false);
      }
    }
  }

  async addParticipant(slug: string, name: string): Promise<GroupDetail> {
    return this.executeMutation(
      () =>
        firstValueFrom(
          this.http.post<GroupDetail>(
            `${API_BASE}/groups/${encodeURIComponent(slug)}/participants`,
            { name }
          )
        ),
      'Could not add participant.'
    );
  }

  async removeParticipant(slug: string, participantId: string): Promise<GroupDetail> {
    return this.executeMutation(
      () =>
        firstValueFrom(
          this.http.delete<GroupDetail>(
            `${API_BASE}/groups/${encodeURIComponent(slug)}/participants/${encodeURIComponent(participantId)}`
          )
        ),
      'Could not remove participant.'
    );
  }

  async addExpense(slug: string, payload: CreateExpensePayload): Promise<GroupDetail> {
    return this.executeMutation(
      () =>
        firstValueFrom(
          this.http.post<GroupDetail>(
            `${API_BASE}/groups/${encodeURIComponent(slug)}/expenses`,
            payload
          )
        ),
      'Could not save expense.'
    );
  }

  async deleteExpense(slug: string, expenseId: string): Promise<GroupDetail> {
    return this.executeMutation(
      () =>
        firstValueFrom(
          this.http.delete<GroupDetail>(
            `${API_BASE}/groups/${encodeURIComponent(slug)}/expenses/${encodeURIComponent(expenseId)}`
          )
        ),
      'Could not delete expense.'
    );
  }

  removeRecentGroup(slug: string): void {
    const filtered = this.recentGroupsState().filter((g) => g.publicSlug !== slug);
    this.recentGroupsState.set(filtered);
    this.writeStorage(RECENT_STORAGE_KEY, filtered);
  }

  private async executeMutation(
    request: () => Promise<GroupDetail>,
    fallbackMessage: string
  ): Promise<GroupDetail> {
    try {
      const group = await request();
      this.syncModeState.set('api');
      this.errorState.set(null);
      this.setAndPersistGroup(group);
      return group;
    } catch (err) {
      const message = this.isBackendUnreachable(err)
        ? OFFLINE_MUTATION_ERROR
        : this.extractApiError(err, fallbackMessage);
      if (!this.activeGroupState()) {
        this.errorState.set(message);
      }
      throw new Error(message);
    }
  }

  private setAndPersistGroup(group: GroupDetail): void {
    this.activeGroupState.set(group);
    const allGroups = this.readAllCachedGroups();
    allGroups[group.publicSlug] = group;
    this.writeStorage(GROUPS_STORAGE_KEY, allGroups);
    this.recordRecentGroup(group);
  }

  private recordRecentGroup(group: GroupDetail): void {
    const summary: RecentGroupSummary = {
      publicSlug: group.publicSlug,
      name: group.name,
      currency: group.currency,
      participantCount: group.participants.length,
      totalExpensesInCents: group.settlement.totalExpensesInCents,
      updatedAt: new Date().toISOString(),
    };

    const next = [
      summary,
      ...this.recentGroupsState().filter((g) => g.publicSlug !== group.publicSlug),
    ].slice(0, 8);
    this.recentGroupsState.set(next);
    this.writeStorage(RECENT_STORAGE_KEY, next);
  }

  private readCachedGroup(slug: string): GroupDetail | null {
    const allGroups = this.readAllCachedGroups();
    return allGroups[slug] ?? null;
  }

  private removeCachedGroup(slug: string): void {
    const allGroups = this.readAllCachedGroups();
    if (!(slug in allGroups)) {
      return;
    }
    delete allGroups[slug];
    this.writeStorage(GROUPS_STORAGE_KEY, allGroups);
  }

  private readAllCachedGroups(): Record<string, GroupDetail> {
    if (typeof localStorage === 'undefined') {
      return {};
    }

    try {
      const raw = localStorage.getItem(GROUPS_STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {};
      }
      return parsed as Record<string, GroupDetail>;
    } catch {
      return {};
    }
  }

  private readRecentGroups(): readonly RecentGroupSummary[] {
    if (typeof localStorage === 'undefined') {
      return [];
    }

    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed as RecentGroupSummary[];
    } catch {
      return [];
    }
  }

  private writeStorage(key: string, value: unknown): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  private isBackendUnreachable(err: unknown): boolean {
    if (!(err instanceof HttpErrorResponse)) {
      return true;
    }

    // 0 = offline / CORS / refused, 502/503/504 = dev proxy or cold backend unreachable
    return err.status === 0 || err.status === 502 || err.status === 503 || err.status === 504;
  }

  private extractApiError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse && err.error && typeof err.error === 'object') {
      const record = err.error as { error?: unknown; detail?: unknown };
      if (typeof record.error === 'string' && record.error.trim().length > 0) {
        return record.error;
      }
      if (typeof record.detail === 'string' && record.detail.trim().length > 0) {
        return record.detail;
      }
    }

    if (err instanceof Error && err.message.trim().length > 0) {
      return err.message;
    }

    return fallback;
  }
}
