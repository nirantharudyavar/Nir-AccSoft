import { Component, inject } from '@angular/core';
import { IsActiveMatchOptions, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SITE } from './core/site.config';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  site = SITE;
  menuOpen = false;
  /** Pages shown on their own, without the site header and footer (the brochure opens in a new tab). */
  private static readonly BARE = ['/brochure'];
  bare = AppComponent.isBare(typeof location !== 'undefined' ? location.pathname : '');
  private static isBare(url: string) { return AppComponent.BARE.some(p => url.split(/[?#]/)[0].endsWith(p)); }
  /** Highlight menu items by path only, so ?slide=2 or Events filters keep the right item active. */
  exactMatch: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' };
  partialMatch: IsActiveMatchOptions = { paths: 'subset', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' };
  year = new Date().getFullYear();
  links = [
    { path: '/', label: 'Home', exact: true },
    { path: '/about', label: 'About Us', exact: false },
    { path: '/events', label: 'Events', exact: false }
    // Contact Us is hidden until contact details are available: add { path: '/contact', label: 'Contact Us', exact: false } back here.
  ];
  social = [
    { label: 'Facebook', url: SITE.facebook },
    { label: 'Instagram', url: SITE.instagram },
    { label: 'YouTube', url: SITE.youtube }
  ].filter(s => !!s.url);

  constructor() {
    inject(Router).events
      .pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(e => { this.menuOpen = false; this.bare = AppComponent.isBare((e as NavigationEnd).urlAfterRedirects); });
  }
}
