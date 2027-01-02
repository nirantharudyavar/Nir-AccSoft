import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { SITE } from '../../core/site.config';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.css'
})
export class ContactComponent {
  site = SITE;
  mapUrl = inject(DomSanitizer).bypassSecurityTrustResourceUrl(
    'https://www.google.com/maps?q=' + encodeURIComponent(SITE.mapQuery) + '&output=embed');
  mapLink = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(SITE.mapQuery);
  canMessage = !!(SITE.email || SITE.whatsapp);
  social = [
    { label: 'Facebook', url: SITE.facebook },
    { label: 'Instagram', url: SITE.instagram },
    { label: 'YouTube', url: SITE.youtube }
  ].filter(s => !!s.url);

  form = { name: '', reply: '', message: '' };
  error = '';

  private body(): string {
    return `${this.form.message.trim()}\n\n— ${this.form.name.trim()}${this.form.reply.trim() ? ' (' + this.form.reply.trim() + ')' : ''}`;
  }

  private valid(): boolean {
    this.error = !this.form.name.trim() || !this.form.message.trim() ? 'Please enter your name and a message.' : '';
    return !this.error;
  }

  sendEmail() {
    if (!this.valid()) return;
    const subject = encodeURIComponent('Message from website – ' + this.form.name.trim());
    window.location.href = `mailto:${SITE.email}?subject=${subject}&body=${encodeURIComponent(this.body())}`;
  }

  sendWhatsApp() {
    if (!this.valid()) return;
    window.open(`https://wa.me/${SITE.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(this.body())}`, '_blank', 'noopener');
  }
}
