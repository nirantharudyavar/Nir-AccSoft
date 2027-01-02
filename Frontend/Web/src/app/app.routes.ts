import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', title: 'Niranthar Udyavar® – Theatre, poetry and film from Udyavara',
    loadComponent: () => import('./pages/home/home.component').then(m => m.HomeComponent) },
  { path: 'about', title: 'About Us – Niranthar Udyavar®',
    loadComponent: () => import('./pages/about/about.component').then(m => m.AboutComponent) },
  { path: 'events', title: 'Events – Niranthar Udyavar®',
    loadComponent: () => import('./pages/events/events.component').then(m => m.EventsComponent) },
  { path: 'brochure', title: 'Brochure – Niranthar Udyavar®',
    loadComponent: () => import('./pages/brochure/brochure.component').then(m => m.BrochureComponent) },
  // Contact page is hidden for now (no contact details yet). Uncomment to bring it back.
  // { path: 'contact', title: 'Contact Us – Niranthar Udyavar®',
  //   loadComponent: () => import('./pages/contact/contact.component').then(m => m.ContactComponent) },
  { path: '**', redirectTo: '' }
];
