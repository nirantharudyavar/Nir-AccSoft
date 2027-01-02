import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PALETTE, Program, ProgramsService, Show, summarize, yearColor, yearOf } from '../../core/programs.service';
import { ProgramCardComponent } from '../../shared/program-card.component';
import { DropdownComponent, DropdownOption } from '../../shared/dropdown.component';

interface Row { program: Program; shows: Show[]; }
interface YearGroup { year: number; color: string; rows: Row[]; showCount: number; }

@Component({
  selector: 'app-events',
  standalone: true,
  imports: [FormsModule, ProgramCardComponent, DropdownComponent],
  templateUrl: './events.component.html',
  styleUrl: './events.component.css'
})
export class EventsComponent {
  /** Colour for each category chip (same palette as the rest of the site). */
  chipColor(i: number) { return PALETTE[i % PALETTE.length]; }
  yearOptions = computed<DropdownOption[]>(() => [{ value: '', label: 'All years' }, ...this.years().map(y => ({ value: '' + y, label: '' + y }))]);
  languageOptions = computed<DropdownOption[]>(() => [{ value: '', label: 'All languages' }, ...this.languages().map(l => ({ value: l, label: l }))]);

  private router = inject(Router);

  state = signal<'loading' | 'ready' | 'error'>('loading');
  programs = signal<Program[]>([]);

  search = signal('');
  year = signal('');
  category = signal('');
  language = signal('');

  years = computed(() => [...new Set(this.programs().map(yearOf).filter((y): y is number => y !== null))].sort((a, b) => b - a));
  categories = computed(() => summarize(this.programs()).categories.map(c => c.name));
  languages = computed(() => summarize(this.programs()).languages);
  hasFilters = computed(() => !!(this.search() || this.year() || this.category() || this.language()));

  /** Years (newest first) → programmes (newest first) → the shows that match the filters. */
  groups = computed<YearGroup[]>(() => {
    const q = this.search().trim().toLowerCase();
    const y = this.year(), c = this.category(), l = this.language();
    const showMatch = (s: Show) =>
      (!c || s.categoryName === c) && (!l || s.languageName === l) &&
      (!q || [s.eventName, s.eventNameK, s.teamName, s.categoryName, s.eventSubCategory].some(v => (v ?? '').toLowerCase().includes(q)));
    const showFilter = !!(q || c || l);

    const map = new Map<number, YearGroup>();
    for (const p of this.programs()) {
      const py = yearOf(p);
      if (py === null || (y && String(py) !== y)) continue;
      const nameHit = !!q && p.eventGroupName.toLowerCase().includes(q) && !c && !l;
      const shows = nameHit ? p.shows : p.shows.filter(showMatch);
      if (showFilter && !shows.length && !nameHit) continue;
      if (!map.has(py)) map.set(py, { year: py, color: yearColor(py), rows: [], showCount: 0 });
      const g = map.get(py)!;
      g.rows.push({ program: p, shows });
      g.showCount += shows.length;
    }
    return [...map.values()].sort((a, b) => b.year - a.year);
  });
  programCount = computed(() => this.groups().reduce((n, g) => n + g.rows.length, 0));
  showCount = computed(() => this.groups().reduce((n, g) => n + g.showCount, 0));

  constructor() {
    const qp = inject(ActivatedRoute).snapshot.queryParamMap;
    this.search.set(qp.get('q') ?? '');
    this.year.set(qp.get('year') ?? '');
    this.category.set(qp.get('category') ?? '');
    this.language.set(qp.get('language') ?? '');

    inject(ProgramsService).programs$.pipe(takeUntilDestroyed()).subscribe({
      next: list => { this.programs.set(list); this.state.set('ready'); },
      error: () => this.state.set('error')
    });
  }

  setCategory(c: string) { this.category.set(this.category() === c ? '' : c); this.syncUrl(); }

  syncUrl() {
    this.router.navigate([], {
      replaceUrl: true,
      queryParams: { q: this.search() || null, year: this.year() || null, category: this.category() || null, language: this.language() || null }
    });
  }

  clear() {
    this.search.set(''); this.year.set(''); this.category.set(''); this.language.set('');
    this.syncUrl();
  }
}
