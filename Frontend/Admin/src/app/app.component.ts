import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterModule, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatMenuModule } from '@angular/material/menu';
import { AuthService, User } from './core/services/auth.service';
import { PermissionService, Menu } from './core/services/permission.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule, 
    RouterOutlet, 
    RouterModule,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatDividerModule,
    MatMenuModule
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {
  title = 'DemoProject';
  currentUser: User | null = null;
  menus: Menu[] = [];

  // Mobile slide-in menu
  mobileNavOpen = false;

  /** Pages available on phones (everything else is hidden from the phone menu). */
  static readonly MOBILE_ROUTES = ['/masters/donors', '/reports/donor-not-paid'];
  /** Same width at which the phone layout starts (see app.component.css). */
  static readonly MOBILE_QUERY = '(max-width: 768px)';

  isMobile = window.matchMedia(AppComponent.MOBILE_QUERY).matches;

  constructor(
    private authService: AuthService,
    private permissionService: PermissionService,
    private router: Router
  ) {}

  /** Phone menu: only the mobile pages this user is allowed to see, as a flat list. */
  mobileMenus: Menu[] = [];

  private buildMobileMenus(menus: Menu[]): Menu[] {
    const pages = menus.flatMap(parent => parent.children || []);
    return AppComponent.MOBILE_ROUTES
      .map(route => pages.find(p => p.menuRoute === route))
      .filter((p): p is Menu => !!p);
  }

  get homeRoute(): string {
    return this.isMobile ? AppComponent.MOBILE_ROUTES[0] : '/dashboard';
  }

  ngOnInit() {
    // Track phone vs desktop width (e.g. when a phone is rotated)
    window.matchMedia(AppComponent.MOBILE_QUERY).addEventListener('change', e => {
      this.isMobile = e.matches;
      if (!e.matches) this.mobileNavOpen = false;
    });

    // Close the mobile menu after navigating
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => {
      this.mobileNavOpen = false;
    });

    this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
      if (user) {
        this.permissionService.fetchAuthorizedMenus().subscribe(menus => {
          this.menus = menus;
          this.mobileMenus = this.buildMobileMenus(menus);
        });
        this.permissionService.fetchMyPermissions().subscribe();
      } else {
        this.menus = [];
        this.mobileMenus = [];
      }
    });
  }

  /** Display-only: initials for the avatar chip in the top bar. */
  get userInitials(): string {
    const name = (this.currentUser?.fullName || '').trim();
    if (!name) { return 'U'; }
    const parts = name.split(/\s+/);
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }

  /** Display-only: highlight a top-level menu when one of its child routes is open. */
  isParentActive(parent: Menu): boolean {
    const url = this.router.url.split('?')[0];
    return (parent.children || []).some(c => {
      const route = (c.menuRoute || '').replace(/^\/?/, '/');
      return route.length > 1 && (url === route || url.startsWith(route + '/'));
    });
  }

  logout() {
    this.mobileNavOpen = false;
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
