import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Show {
  eventKey: number;
  eventGroupKey: number;
  eventName: string;
  eventNameK: string | null;
  eventSubCategory?: string | null;  // optional, e.g. 'Philosophical music'; shown instead of the category
  eventDate: string | null;
  categoryName: string | null;
  languageName: string | null;
  teamName: string | null;
}

export interface Program {
  eventGroupId: number;
  eventGroupName: string;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
  categories: string[];
  languages: string[];
  shows: Show[];
}

export interface ProgramStats {
  programmes: number;
  shows: number;
  languages: string[];
  firstYear: number | null;
  categories: { name: string; count: number }[];
}

@Injectable({ providedIn: 'root' })
export class ProgramsService {
  private http = inject(HttpClient);

  /** All programmes, newest first. Loaded once per visit and shared by every page. */
  readonly programs$: Observable<Program[]> = this.http
    .get<Program[]>(`${environment.apiUrl}/public/programs`)
    .pipe(map(list => list ?? []), shareReplay({ bufferSize: 1, refCount: false }));
}

export function toDate(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

export function yearOf(p: Program): number | null {
  return toDate(p.startDate)?.getFullYear() ?? null;
}

export function isUpcoming(p: Program): boolean {
  const end = toDate(p.endDate) ?? toDate(p.startDate);
  if (!end) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return end >= today;
}

export function summarize(list: Program[]): ProgramStats {
  const langs = new Set<string>();
  const cats = new Map<string, number>();
  let shows = 0;
  let firstYear: number | null = null;
  for (const p of list) {
    const y = yearOf(p);
    if (y !== null && (firstYear === null || y < firstYear)) firstYear = y;
    for (const s of p.shows) {
      shows++;
      if (s.languageName) langs.add(s.languageName);
      if (s.categoryName) cats.set(s.categoryName, (cats.get(s.categoryName) ?? 0) + 1);
    }
  }
  return {
    programmes: list.length,
    shows,
    languages: [...langs].sort(),
    firstYear,
    categories: [...cats.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
  };
}

/** Short descriptions for the programme categories kept in the admin system. */
export const CATEGORY_TEXT: Record<string, string> = {
  'Drama': 'Full-length plays on our stage, including the annual Drama Fest.',
  'Kavi Ghosti': 'Poetry evenings that bring poets and listeners together.',
  'Film Festival': 'Screenings of films over a festival weekend.',
  'Film': 'Film screenings for our audience, including the annual Film Festival.',
  'Tele Film': 'Tele film screenings for our audience.',
  'Felicitation': 'Evenings honouring people for their achievements.',
  'Music': 'Live music and song performances.',
  'Singing': 'Live music and song performances.',
  'Comedy Show': 'Evenings of stand-up and comedy.'
};

/** Display names for category tiles on the home page, where they differ from the database name. */
export const CATEGORY_LABEL: Record<string, string> = {
  'Music': 'Musical Shows'
};

/** Year colours, in the same order as the brochure (2018 red ... 2026 indigo). */
const YEAR_PALETTE = ['#d7263d', '#6b2d90', '#0e7a6e', '#b5500b', '#1f5fc1', '#b5179e', '#2e7d32', '#8a5a00', '#3d3db4'];
export function yearColor(year: number): string {
  const i = ((year - 2018) % YEAR_PALETTE.length + YEAR_PALETTE.length) % YEAR_PALETTE.length;
  return YEAR_PALETTE[i];
}
export const PALETTE = YEAR_PALETTE;

export interface YearShow extends Show { program: Program; }
export interface Festival { title: string; range: string; count: string; }
export interface Season { year: number; color: string; shows: YearShow[]; festivals: Festival[]; }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function shortRange(start: string | null, end: string | null): string {
  const s = toDate(start); if (!s) return '';
  const e = toDate(end) ?? s;
  const d = (x: Date) => `${x.getDate()} ${MONTHS[x.getMonth()]}`;
  if (e <= s) return `${d(s)} ${s.getFullYear()}`;
  if (s.getMonth() === e.getMonth()) return `${s.getDate()}–${e.getDate()} ${MONTHS[s.getMonth()]}`;
  return `${d(s)} – ${d(e)}`;
}

function plural(n: number, cat: string): string {
  const c = cat.toLowerCase();
  const word = c.includes('film') ? 'film' : c.includes('drama') ? 'drama' : 'show';
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Groups every show by year (oldest show first in each year), like the brochure. */
export function buildSeasons(list: Program[]): Season[] {
  const map = new Map<number, Season>();
  const firstYear = Math.min(...list.map(p => yearOf(p) ?? 9999));
  for (const p of list) {
    const y = yearOf(p);
    if (y === null) continue;
    if (!map.has(y)) map.set(y, { year: y, color: yearColor(y), shows: [], festivals: [] });
    const season = map.get(y)!;
    for (const s of p.shows) season.shows.push({ ...s, program: p });
  }
  for (const season of map.values()) {
    season.shows.sort((a, b) => (a.eventDate ?? '').localeCompare(b.eventDate ?? '') || a.eventKey - b.eventKey);
    const inYear = list.filter(p => yearOf(p) === season.year && p.shows.length > 0)
      .sort((a, b) => (a.startDate ?? '').localeCompare(b.startDate ?? ''));
    for (const p of inYear) {
      const n = p.eventGroupName.toLowerCase();
      const title = n.includes('drama fest') ? 'Theatre Festival' : n.includes('film festival') ? 'Film Festival' : '';
      if (title) season.festivals.push({ title, range: shortRange(p.startDate, p.endDate), count: plural(p.shows.length, p.shows[0].categoryName ?? '') });
    }
    if (season.year === firstYear && !season.festivals.length && season.shows.length) {
      const s = season.shows[0];
      season.festivals.push({ title: 'Where it all began', range: shortRange(s.eventDate, s.eventDate), count: plural(season.shows.length, s.categoryName ?? '') });
    }
  }
  return [...map.values()].filter(s => s.shows.length).sort((a, b) => b.year - a.year);
}

export function languageCounts(list: Program[]): { name: string; count: number }[] {
  const m = new Map<string, number>();
  for (const p of list) for (const s of p.shows) if (s.languageName) m.set(s.languageName, (m.get(s.languageName) ?? 0) + 1);
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}
