import { Injectable } from '@angular/core';
import { formatCents } from '../engine/money-format.util';
import { GroupDetail } from '../models/group.model';

@Injectable({
  providedIn: 'root',
})
export class WhatsAppSummaryService {
  buildSummary(group: GroupDetail, shareUrl?: string): string {
    const { settlement, currency } = group;
    const lines: string[] = [
      `*SplitWhy — ${group.name}*`,
      `Total spent: ${formatCents(settlement.totalExpensesInCents, currency)} (${settlement.expenseCount} expenses)`,
      '',
    ];

    if (settlement.finalTransfers.length === 0) {
      lines.push('All settled! Zero transfers needed.');
    } else {
      lines.push('*Final Transfers:*');
      for (const transfer of settlement.finalTransfers) {
        lines.push(
          `• ${transfer.fromParticipantName} -> ${transfer.toParticipantName}: ${formatCents(transfer.amountInCents, currency)}`
        );
      }
    }

    if (settlement.steps.length > 0) {
      lines.push('');
      lines.push(
        `*Why these transfers?* (${settlement.transfersSavedCount} intermediate transfers eliminated)`
      );
      for (const step of settlement.steps) {
        lines.push(`${step.stepNumber}. ${step.explanation}`);
      }
    }

    if (shareUrl) {
      lines.push('');
      lines.push(`Open group breakdown: ${shareUrl}`);
    }

    return lines.join('\n');
  }
}
