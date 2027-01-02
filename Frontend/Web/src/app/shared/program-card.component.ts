import { Component, Input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DateRangePipe } from './date-range.pipe';
import { Program, Show, isUpcoming } from '../core/programs.service';

/** A programme (event group). Closed by default; tap to list its shows. */
@Component({
  selector: 'app-program-card',
  standalone: true,
  imports: [DatePipe, DateRangePipe],
  template: `
    <article class="card" [class.open]="open" [style.--c]="color">
      <button type="button" class="head" (click)="toggle()" [attr.aria-expanded]="open" [disabled]="!list.length">
        <span class="when">
          {{ program.startDate | dateRange: program.endDate }}
          @if (upcoming) { <span class="badge">Upcoming</span> }
        </span>
        <h3>{{ program.eventGroupName }}</h3>
        <span class="tags">
          @for (c of categoryTags(); track c) { <span class="tag cat">{{ c }}</span> }
          @for (l of program.languages; track l) { <span class="tag">{{ l }}</span> }
        </span>
        <span class="foot">
          <span>{{ list.length ? list.length + (list.length === 1 ? ' show' : ' shows') : 'Details to be added' }}</span>
          @if (list.length) { <span class="chev" aria-hidden="true">{{ open ? '−' : '+' }}</span> }
        </span>
      </button>
      @if (open) {
        <ol class="shows">
          @for (s of list; track s.eventKey) {
            <li>
              @if (s.eventNameK) {
                <span class="name" lang="kn">{{ s.eventNameK }}</span>
                @if (s.eventNameK !== s.eventName) { <span class="en">{{ s.eventName }}</span> }
              } @else {
                <span class="name">{{ s.eventName }}</span>
              }
              <span class="meta">{{ s.eventDate | date: 'dd MMM' }}{{ meta(s) }}</span>
            </li>
          }
        </ol>
      }
    </article>
  `,
  styles: [`
    :host { display: block; }
    .card { --c: #3d3db4; display: flex; flex-direction: column; background: #fff; border-radius: 22px; overflow: hidden; border-top: 10px solid var(--c);
            box-shadow: 0 8px 24px rgba(30,27,46,.07); transition: transform .2s, box-shadow .2s; }
    .card:hover { transform: translateY(-2px); box-shadow: 0 14px 32px rgba(30,27,46,.12); }
    .head { all: unset; box-sizing: border-box; width: 100%; cursor: pointer; display: flex; flex-direction: column; gap: 8px; padding: 18px 22px 16px; flex: 1 0 auto; }
    .head:disabled { cursor: default; }
    .head:focus-visible { outline: 3px solid var(--c); outline-offset: -3px; }
    .when { font-size: 13px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: var(--c); display: flex; gap: 8px; align-items: center; }
    .badge { background: var(--red); color: #fff; border-radius: 999px; padding: 2px 9px; font-size: 11px; }
    h3 { margin: 0; font-family: var(--display); font-weight: 400; font-size: 28px; line-height: 1.1; text-transform: uppercase; color: var(--ink); letter-spacing: .01em; }
    /* Room for two lines of tags on every card, so all cards are the same height. */
    .tags { display: flex; flex-wrap: wrap; gap: 6px; align-content: flex-start; min-height: 54px; }
    .tag { font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: color-mix(in srgb, var(--c) 12%, #fff); color: var(--c); }
    .tag.cat { background: var(--c); color: #fff; }
    .foot { margin-top: auto; display: flex; justify-content: space-between; align-items: center; font-size: 14px; font-weight: 700; color: var(--muted); padding-top: 4px; }
    .chev { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--c) 14%, #fff); color: var(--c); font-size: 20px; font-weight: 800; }
    .open .chev { background: var(--c); color: #fff; }
    .shows { list-style: none; margin: 0; padding: 4px 22px 14px; background: color-mix(in srgb, var(--c) 9%, #fff); }
    .shows li { display: flex; flex-direction: column; gap: 1px; padding: 10px 0; border-bottom: 2px solid #fff; }
    .shows li:last-child { border-bottom: 0; }
    .name { font-weight: 700; font-size: 17px; color: var(--ink); line-height: 1.35; }
    .en { font-size: 13px; color: var(--muted); }
    .meta { color: var(--c); font-weight: 600; font-size: 15px; }
  `]
})
export class ProgramCardComponent {
  @Input({ required: true }) program!: Program;
  @Input() color = '#3d3db4';
  /** Shows to list (the filtered ones on the Events page); defaults to all of the programme's shows. */
  @Input() shows: Show[] | null = null;
  open = false;

  get list(): Show[] { return this.shows ?? this.program.shows; }
  get upcoming() { return isUpcoming(this.program); }
  toggle() { if (this.list.length) this.open = !this.open; }
  /** Tags for the card header: a show's sub category (e.g. "Spiritual Music") when it has one, otherwise its category. */
  categoryTags(): string[] {
    const tags = this.program.shows.map(s => s.eventSubCategory || s.categoryName).filter((t): t is string => !!t);
    return tags.length ? [...new Set(tags)] : this.program.categories;
  }
  meta(s: Show) { return [s.eventSubCategory || s.categoryName, s.languageName].filter(Boolean).map(x => ' · ' + x).join(''); }
}
