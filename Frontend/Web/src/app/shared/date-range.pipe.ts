import { Pipe, PipeTransform } from '@angular/core';
import { toDate } from '../core/programs.service';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "5 May 2019", "5–8 Feb 2026" or "31 Jul – 2 Aug 2026". */
@Pipe({ name: 'dateRange', standalone: true })
export class DateRangePipe implements PipeTransform {
  transform(start: string | null, end?: string | null): string {
    const s = toDate(start);
    if (!s) return '';
    const e = toDate(end ?? null) ?? s;
    const fmt = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    if (e.getTime() <= s.getTime()) return fmt(s);
    if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth())
      return `${s.getDate()}–${e.getDate()} ${MONTHS[s.getMonth()]} ${s.getFullYear()}`;
    if (s.getFullYear() === e.getFullYear())
      return `${s.getDate()} ${MONTHS[s.getMonth()]} – ${fmt(e)}`;
    return `${fmt(s)} – ${fmt(e)}`;
  }
}
