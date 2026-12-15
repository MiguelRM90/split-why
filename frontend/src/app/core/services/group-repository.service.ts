import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  calculateEqualSplits,
  createValidatedExactSplits,
} from '../engine/expense-split-calculator';
import { calculateSettlement } from '../engine/explainable-debt-simplifier';
import { SAMPLE_TRIP_SEED } from '../engine/sample-scenarios';
import {
  CreateExpensePayload,
  CreateGroupPayload,
  Expense,
  GroupDetail,
  Participant,
  RecentGroupSummary,
} from '../models/group.model';

const GROUPS_STORAGE_KEY = 'splitwhy_groups_v1';
const RECENT_STORAGE_KEY = 'splitwhy_recent_groups_v1';
const API_BASE = '/api';

export type SyncMode = 'api' | 'local';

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
      if (this.shouldFallbackLocally(err)) {
        const localGroup = this.createGroupLocally(payload);
        this.syncModeState.set('local');
        this.setAndPersistGroup(localGroup);
        return localGroup;
      }

      const message = this.extractApiError(err, 'Could not create group.');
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

      const localGroup = this.readLocalGroup(slug);
      if (localGroup) {
        this.syncModeState.set('local');
        this.activeGroupState.set(localGroup);
        this.recordRecentGroup(localGroup);
        return localGroup;
      }

      if (err instanceof HttpErrorResponse && err.status === 404) {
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
    this.errorState.set(null);

    if (this.syncModeState() === 'api') {
      try {
        const group = await firstValueFrom(
          this.http.post<GroupDetail>(
            `${API_BASE}/groups/${encodeURIComponent(slug)}/participants`,
            {
              name,
            }
          )
        );
        this.setAndPersistGroup(group);
        return group;
      } catch (err) {
        if (!this.shouldFallbackLocally(err)) {
          const message = this.extractApiError(err, 'Could not add participant.');
          this.errorState.set(message);
          throw new Error(message);
        }
        this.syncModeState.set('local');
      }
    }

    const updated = this.addParticipantLocally(slug, name);
    this.setAndPersistGroup(updated);
    return updated;
  }

  async removeParticipant(slug: string, participantId: string): Promise<GroupDetail> {
    this.errorState.set(null);

    if (this.syncModeState() === 'api') {
      try {
        const group = await firstValueFrom(
          this.http.delete<GroupDetail>(
            `${API_BASE}/groups/${encodeURIComponent(slug)}/participants/${encodeURIComponent(participantId)}`
          )
        );
        this.setAndPersistGroup(group);
        return group;
      } catch (err) {
        if (!this.shouldFallbackLocally(err)) {
          const message = this.extractApiError(err, 'Could not remove participant.');
          this.errorState.set(message);
          throw new Error(message);
        }
        this.syncModeState.set('local');
      }
    }

    const updated = this.removeParticipantLocally(slug, participantId);
    this.setAndPersistGroup(updated);
    return updated;
  }

  async addExpense(slug: string, payload: CreateExpensePayload): Promise<GroupDetail> {
    this.errorState.set(null);

    if (this.syncModeState() === 'api') {
      try {
        const group = await firstValueFrom(
          this.http.post<GroupDetail>(
            `${API_BASE}/groups/${encodeURIComponent(slug)}/expenses`,
            payload
          )
        );
        this.setAndPersistGroup(group);
        return group;
      } catch (err) {
        if (!this.shouldFallbackLocally(err)) {
          const message = this.extractApiError(err, 'Could not save expense.');
          this.errorState.set(message);
          throw new Error(message);
        }
        this.syncModeState.set('local');
      }
    }

    const updated = this.addExpenseLocally(slug, payload);
    this.setAndPersistGroup(updated);
    return updated;
  }

  async deleteExpense(slug: string, expenseId: string): Promise<GroupDetail> {
    this.errorState.set(null);

    if (this.syncModeState() === 'api') {
      try {
        const group = await firstValueFrom(
          this.http.delete<GroupDetail>(
            `${API_BASE}/groups/${encodeURIComponent(slug)}/expenses/${encodeURIComponent(expenseId)}`
          )
        );
        this.setAndPersistGroup(group);
        return group;
      } catch (err) {
        if (!this.shouldFallbackLocally(err)) {
          const message = this.extractApiError(err, 'Could not delete expense.');
          this.errorState.set(message);
          throw new Error(message);
        }
        this.syncModeState.set('local');
      }
    }

    const updated = this.deleteExpenseLocally(slug, expenseId);
    this.setAndPersistGroup(updated);
    return updated;
  }

  removeRecentGroup(slug: string): void {
    const filtered = this.recentGroupsState().filter((g) => g.publicSlug !== slug);
    this.recentGroupsState.set(filtered);
    this.writeStorage(RECENT_STORAGE_KEY, filtered);
  }

  private createGroupLocally(payload: CreateGroupPayload): GroupDetail {
    const cleanName = payload.name.trim();
    if (!cleanName) {
      throw new Error('Group name is required.');
    }

    const uniqueNames = this.dedupeParticipantNames(payload.participantNames);
    if (uniqueNames.length < 2) {
      throw new Error('At least two distinct participants are required.');
    }

    const participants: Participant[] = uniqueNames
      .map((name) => ({ id: this.generateId(), name }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'accent' }));

    const slug = this.generateSlug(cleanName);
    const expenses: Expense[] = [];

    return {
      id: this.generateId(),
      publicSlug: slug,
      name: cleanName,
      currency: payload.currency,
      createdAt: new Date().toISOString(),
      participants,
      expenses,
      settlement: calculateSettlement(participants, expenses, payload.currency),
    };
  }

  private addParticipantLocally(slug: string, rawName: string): GroupDetail {
    const group = this.requireLocalGroup(slug);
    const name = rawName.trim();
    if (!name) {
      throw new Error('Participant name is required.');
    }

    if (group.participants.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`Participant '${name}' already exists in this group.`);
    }

    const participants = [...group.participants, { id: this.generateId(), name }].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'accent' })
    );

    return this.recomputeLocalGroup({ ...group, participants });
  }

  private removeParticipantLocally(slug: string, participantId: string): GroupDetail {
    const group = this.requireLocalGroup(slug);
    const participant = group.participants.find((p) => p.id === participantId);
    if (!participant) {
      throw new Error('Participant not found.');
    }

    const isReferenced = group.expenses.some(
      (e) =>
        e.paidByParticipantId === participantId ||
        e.splits.some((s) => s.participantId === participantId && s.owedAmountInCents > 0)
    );

    if (isReferenced) {
      throw new Error(`Cannot remove '${participant.name}' while referenced in recorded expenses.`);
    }

    const participants = group.participants.filter((p) => p.id !== participantId);
    return this.recomputeLocalGroup({ ...group, participants });
  }

  private addExpenseLocally(slug: string, payload: CreateExpensePayload): GroupDetail {
    const group = this.requireLocalGroup(slug);
    const description = payload.description.trim();
    if (!description) {
      throw new Error('Expense description is required.');
    }

    const byId = new Map(group.participants.map((p) => [p.id, p]));
    const payer = byId.get(payload.paidByParticipantId);
    if (!payer) {
      throw new Error('Payer does not belong to this group.');
    }

    const splits =
      payload.splitMode === 'Exact'
        ? createValidatedExactSplits(
            payload.amountInCents,
            byId,
            new Map(
              (payload.exactSplits ?? []).map((item) => [
                item.participantId,
                item.owedAmountInCents,
              ])
            )
          )
        : calculateEqualSplits(
            payload.amountInCents,
            payer.id,
            (payload.involvedParticipantIds && payload.involvedParticipantIds.length > 0
              ? payload.involvedParticipantIds
              : group.participants.map((p) => p.id)
            )
              .map((id) => byId.get(id))
              .filter((p): p is Participant => p !== undefined)
          );

    const expense: Expense = {
      id: this.generateId(),
      description,
      amountInCents: payload.amountInCents,
      paidByParticipantId: payer.id,
      paidByParticipantName: payer.name,
      date: payload.date ?? new Date().toISOString(),
      splitMode: payload.splitMode,
      splits,
    };

    const expenses = [expense, ...group.expenses];
    return this.recomputeLocalGroup({ ...group, expenses });
  }

  private deleteExpenseLocally(slug: string, expenseId: string): GroupDetail {
    const group = this.requireLocalGroup(slug);
    const expenses = group.expenses.filter((e) => e.id !== expenseId);
    return this.recomputeLocalGroup({ ...group, expenses });
  }

  private recomputeLocalGroup(group: GroupDetail): GroupDetail {
    return {
      ...group,
      settlement: calculateSettlement(group.participants, group.expenses, group.currency),
    };
  }

  private requireLocalGroup(slug: string): GroupDetail {
    const group = this.activeGroup() ?? this.readLocalGroup(slug);
    if (!group || group.publicSlug !== slug) {
      throw new Error('Group not found locally.');
    }
    return group;
  }

  private setAndPersistGroup(group: GroupDetail): void {
    this.activeGroupState.set(group);
    const allGroups = this.readAllLocalGroups();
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

  private readLocalGroup(slug: string): GroupDetail | null {
    const allGroups = this.readAllLocalGroups();
    return allGroups[slug] ?? null;
  }

  private readAllLocalGroups(): Record<string, GroupDetail> {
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

  private shouldFallbackLocally(err: unknown): boolean {
    if (!(err instanceof HttpErrorResponse)) {
      return true;
    }

    // 0 = offline / CORS / refused, 502/503/504 = dev proxy or cold backend unreachable
    return err.status === 0 || err.status === 502 || err.status === 503 || err.status === 504;
  }

  private extractApiError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse && err.error && typeof err.error === 'object') {
      const record = err.error as { error?: unknown };
      if (typeof record.error === 'string' && record.error.trim().length > 0) {
        return record.error;
      }
    }

    if (err instanceof Error && err.message.trim().length > 0) {
      return err.message;
    }

    return fallback;
  }

  private dedupeParticipantNames(names: readonly string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];

    for (const raw of names) {
      const trimmed = raw.trim();
      if (!trimmed) {
        continue;
      }
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(trimmed);
      }
    }

    return result;
  }

  private generateSlug(name: string): string {
    const prefix = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'group';
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    const bytes = new Uint8Array(8);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    return `${prefix}-${suffix}`;
  }

  private generateId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `id-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  }
}
