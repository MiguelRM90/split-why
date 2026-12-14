import { Pipe, PipeTransform } from '@angular/core';
import { formatCents } from '../../core';

@Pipe({
  name: 'centsCurrency',
  standalone: true,
  pure: true,
})
export class CentsCurrencyPipe implements PipeTransform {
  transform(amountInCents: number | null | undefined, currencyCode = 'EUR'): string {
    if (amountInCents === null || amountInCents === undefined || Number.isNaN(amountInCents)) {
      return formatCents(0, currencyCode);
    }
    return formatCents(amountInCents, currencyCode);
  }
}
