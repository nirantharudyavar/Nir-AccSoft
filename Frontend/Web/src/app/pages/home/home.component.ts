import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CATEGORY_LABEL, CATEGORY_TEXT, PALETTE, Program, ProgramsService, buildSeasons, languageCounts, summarize, yearColor, yearOf } from '../../core/programs.service';
import { ProgramCardComponent } from '../../shared/program-card.component';
import { KnFestSlideComponent } from '../../shared/kn-fest-slide.component';
import { Announcement, SITE } from '../../core/site.config';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SLIDE_MS = 7000;

interface FestSlide extends Announcement { dateText: string; status: string; days: number; }

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, ProgramCardComponent, KnFestSlideComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent {
  site = SITE;
  palette = PALETTE;
  state = signal<'loading' | 'ready' | 'error'>('loading');
  programs = signal<Program[]>([]);

  /** The art forms shown on the brochure cover. */
  arts = [
    { label: 'Theatre', color: 'var(--red)', q: { category: 'Drama' } as Record<string, string> | null },
    { label: 'Film', color: 'var(--blue)', q: { q: 'film' } },
    { label: 'Poetry', color: 'var(--purple)', q: { category: 'Kavi Ghosti' } },
    { label: 'Music', color: 'var(--teal)', q: { category: 'Music' } },
    { label: 'Workshop', color: 'var(--rust)', q: null }
  ];

  stats = computed(() => summarize(this.programs()));
  seasons = computed(() => buildSeasons(this.programs()));
  /** The three most recent programmes (the API returns them newest first). */
  latest = computed(() => this.programs().slice(0, 3).map(p => ({ program: p, color: yearColor(yearOf(p) ?? 2018) })));
  lastYear = computed(() => this.seasons()[0]?.year ?? null);
  languages = computed(() => languageCounts(this.programs()));
  categoryText = CATEGORY_TEXT;
  categoryLabel = CATEGORY_LABEL;

  /** Banner slides: 0 = brochure cover, then any announcement that has not ended yet. */
  fests: FestSlide[] = SITE.announcements
    .map(a => this.toSlide(a))
    .filter((a): a is FestSlide => a !== null);
  /** Slides after the cover: each announcement in English, then its Kannada version if it has one. */
  extra = this.fests.flatMap(f => f.kn ? [{ kind: 'en' as const, f }, { kind: 'kn' as const, f }] : [{ kind: 'en' as const, f }]);
  slideCount = 1 + this.extra.length;
  slideIndexes = Array.from({ length: this.slideCount }, (_, i) => i);
  slide = signal(0);
  private paused = false;
  private touchX: number | null = null;

  constructor() {
    // ?slide=N opens the banner on slide N (handy for sharing a specific slide)
    const start = Number(inject(ActivatedRoute).snapshot.queryParamMap.get('slide'));
    if (start >= 1 && start <= this.slideCount) this.slide.set(start - 1);

    if (this.slideCount > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const timer = setInterval(() => { if (!this.paused && !document.hidden) this.next(); }, SLIDE_MS);
      inject(DestroyRef).onDestroy(() => clearInterval(timer));
    }

    inject(ProgramsService).programs$.pipe(takeUntilDestroyed()).subscribe({
      next: list => { this.programs.set(list); this.state.set('ready'); },
      error: () => this.state.set('error')
    });
  }

  color(i: number) { return this.palette[i % this.palette.length]; }

  go(i: number) { this.slide.set((i + this.slideCount) % this.slideCount); }
  next() { this.go(this.slide() + 1); }
  prev() { this.go(this.slide() - 1); }
  pause(on: boolean) { this.paused = on; }
  touchStart(e: TouchEvent) { this.touchX = e.touches[0]?.clientX ?? null; }
  touchEnd(e: TouchEvent) {
    if (this.touchX === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? this.touchX) - this.touchX;
    if (Math.abs(dx) > 50) { if (dx < 0) this.next(); else this.prev(); }
    this.touchX = null;
  }

  private toSlide(a: Announcement): FestSlide | null {
    const s = new Date(a.start + 'T00:00:00'), e = new Date(a.end + 'T23:59:59');
    const now = new Date();
    if (isNaN(s.getTime()) || isNaN(e.getTime()) || now > e) return null;
    const sameMonth = s.getMonth() === e.getMonth();
    const dateText = sameMonth
      ? `${s.getDate()} – ${e.getDate()} ${MONTHS[s.getMonth()]} ${s.getFullYear()}`
      : `${s.getDate()} ${MONTHS[s.getMonth()]} – ${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Math.round((s.getTime() - today.getTime()) / 86400000);
    const status = days > 1 ? `Starts in ${days} days` : days === 1 ? 'Starts tomorrow' : 'On now';
    return { ...a, dateText, status, days };
  }
}
