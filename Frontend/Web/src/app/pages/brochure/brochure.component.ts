import { AfterViewInit, Component, DestroyRef, ElementRef, NgZone, QueryList, ViewChildren, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Program, ProgramsService, Season, YearShow, buildSeasons, languageCounts, summarize } from '../../core/programs.service';

/** Page size of the original brochure artwork (px). A4 ratio. */
const PAGE_W = 1588;
const PAGE_H = 2245;
const LANG_COLORS = ['#d7263d', '#1f5fc1', '#0e7a6e', '#6b2d90', '#b5500b', '#b5179e', '#2e7d32', '#8a5a00', '#3d3db4'];

interface Card { season: Season; tint: string; line: string; }

/** Mix a #rrggbb colour with white (amount = share of the colour). Done in code, not CSS color-mix, so the PDF export can read it. */
function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c * amount + 255 * (1 - amount));
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

@Component({
  selector: 'app-brochure',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './brochure.component.html',
  styleUrl: './brochure.component.css'
})
export class BrochureComponent implements AfterViewInit {
  @ViewChildren('page') pages!: QueryList<ElementRef<HTMLElement>>;
  private host = inject(ElementRef<HTMLElement>);
  private destroyRef = inject(DestroyRef);
  private zone = inject(NgZone);

  state = signal<'loading' | 'ready' | 'error'>('loading');
  programs = signal<Program[]>([]);
  scale = signal(0.6);
  busy = signal(false);
  pageW = PAGE_W;
  pageH = PAGE_H;

  stats = computed(() => summarize(this.programs()));
  /** Seasons oldest first, each with its brochure colours. */
  cards = computed<Card[]>(() => buildSeasons(this.programs()).reverse()
    .map(s => ({ season: s, tint: tint(s.color, 0.12), line: tint(s.color, 0.22) })));
  firstYear = computed(() => this.cards()[0]?.season.year ?? null);
  lastYear = computed(() => this.cards()[this.cards().length - 1]?.season.year ?? null);
  /** Page 1 holds the first five seasons (three columns), page 2 the rest (2 x 2 grid), as in the printed brochure. */
  page1 = computed(() => this.cards().slice(0, 5));
  page2 = computed(() => this.cards().slice(5));
  languages = computed(() => languageCounts(this.programs()).map((l, i) => ({ ...l, color: LANG_COLORS[i % LANG_COLORS.length] })));

  arts = [
    { label: 'Theatre', color: '#d7263d' }, { label: 'Film', color: '#1f5fc1' }, { label: 'Poetry', color: '#6b2d90' },
    { label: 'Music', color: '#0e7a6e' }, { label: 'Workshop', color: '#b5500b' }
  ];

  constructor() {
    inject(ProgramsService).programs$.pipe(takeUntilDestroyed()).subscribe({
      next: list => { this.programs.set(list); this.state.set('ready'); },
      error: () => this.state.set('error')
    });
  }

  ngAfterViewInit() {
    const el = this.host.nativeElement.querySelector('.sheet') as HTMLElement;
    const ro = new ResizeObserver(() => this.zone.run(() => this.scale.set(Math.min(1, el.clientWidth / PAGE_W))));
    ro.observe(el);
    this.destroyRef.onDestroy(() => ro.disconnect());
  }

  month(d: string) { return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(d.substring(5, 7)) - 1] ?? ''; }
  meta(s: YearShow) { return [s.eventSubCategory || s.categoryName, s.languageName].filter(Boolean).map(x => ' · ' + x).join(''); }
  showCount(n: number) { return `${n} ${n === 1 ? 'show/event' : 'shows/events'}`; }

  /** Builds a 2-page A4 PDF from the two brochure pages and downloads it. */
  async download() {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await document.fonts.ready;
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      const els = this.pages.toArray().map(p => p.nativeElement);
      for (let i = 0; i < els.length; i++) {
        const canvas = await html2canvas(els[i], {
          scale: 2, useCORS: true, backgroundColor: '#fff8ec', logging: false,
          width: PAGE_W, height: PAGE_H, windowWidth: PAGE_W + 100,
          onclone: (_doc, clone) => {
            clone.style.transform = 'none';
            if (clone.parentElement) { clone.parentElement.style.height = PAGE_H + 'px'; clone.parentElement.style.overflow = 'visible'; }
          }
        });
        if (i > 0) pdf.addPage('a4', 'portrait');
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
      }
      pdf.save(`Niranthar-Udyavar-Programmes-${this.firstYear()}-${this.lastYear()}.pdf`);
    } finally {
      this.busy.set(false);
    }
  }
}
