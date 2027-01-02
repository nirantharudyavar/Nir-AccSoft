import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Program, ProgramsService, summarize, yearColor, yearOf } from '../../core/programs.service';
import { SITE } from '../../core/site.config';

interface Series { key: string; title: string; text: string; editions: number; since: number | null; category: string; color: string; }

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './about.component.html',
  styleUrl: './about.component.css'
})
export class AboutComponent {
  site = SITE;
  state = signal<'loading' | 'ready' | 'error'>('loading');
  programs = signal<Program[]>([]);
  stats = computed(() => summarize(this.programs()));

  /** Recurring programmes, recognised by name, with edition counts from the data. */
  series = computed<Series[]>(() => {
    const defs = [
      { key: 'drama fest', title: 'Drama Fest', category: 'Drama', color: '#d7263d', text: 'Our annual theatre festival: several evenings of plays by teams from across the region.' },
      { key: 'kavi gosti', title: 'Kavi Gosti', category: 'Kavi Ghosti', color: '#6b2d90', text: 'A gathering of poets reading their work to an audience of poetry lovers.' },
      { key: 'film festival', title: 'Film Festival', category: 'Film Festival', color: '#1f5fc1', text: 'A weekend of film screenings for audiences in Udyavara.' }
    ];
    return defs.map(d => {
      const hits = this.programs().filter(p => p.eventGroupName.toLowerCase().includes(d.key));
      const years = hits.map(yearOf).filter((y): y is number => y !== null);
      return { ...d, editions: hits.length, since: years.length ? Math.min(...years) : null };
    }).filter(s => s.editions > 0);
  });

  timeline = computed(() => {
    const map = new Map<number, Program[]>();
    for (const p of this.programs()) {
      const y = yearOf(p);
      if (y === null) continue;
      if (!map.has(y)) map.set(y, []);
      map.get(y)!.push(p);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0])
      .map(([year, items]) => ({ year, color: yearColor(year), items: [...items].reverse() }));
  });

  constructor() {
    inject(ProgramsService).programs$.pipe(takeUntilDestroyed()).subscribe({
      next: list => { this.programs.set(list); this.state.set('ready'); },
      error: () => this.state.set('error')
    });
  }
}
