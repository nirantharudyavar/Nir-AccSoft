import { Component, Input } from '@angular/core';
import { Announcement } from '../core/site.config';

/** Kannada festival slide: same flat, circles-on-colour style as the other banner slides. */
@Component({
  selector: 'app-kn-fest-slide',
  standalone: true,
  template: `
    <div class="kslide" lang="kn">
      <div class="circles" aria-hidden="true">
        <span class="c1"></span><span class="c2"></span><span class="c3"></span><span class="c4"></span><span class="c5"></span>
      </div>
      <div class="container inner">
        <div>
          <div class="tags">
            <span class="kn-kicker">{{ kn.kicker }}</span>
            <span class="edition">{{ kn.edition }}</span>
          </div>
          <h2 class="title">{{ kn.title }}</h2>
          <div class="when">
            <span class="date">{{ kn.date }}</span>
            <span class="status">{{ status }}</span>
          </div>
          @if (kn.note) { <p class="note">{{ kn.note }}</p> }
        </div>
        <div class="badge" aria-hidden="true">
          <span class="b-top">{{ kn.badgeTop }}</span>
          <span class="b-year">{{ year }}</span>
          <span class="b-label">{{ kn.badgeLabel }}</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .kslide { position: relative; overflow: hidden; height: 100%; display: flex; align-items: center; color: #fff; font-family: var(--kn);
              background: linear-gradient(120deg, var(--teal), #0b5f7a 55%, var(--blue)); }
    .circles span { position: absolute; border-radius: 50%; }
    .c1 { width: 360px; height: 360px; background: var(--yellow); right: -100px; top: -140px; }
    .c2 { width: 110px; height: 110px; background: var(--magenta); right: 430px; top: 30px; }
    .c3 { width: 260px; height: 260px; background: var(--red); right: 250px; bottom: -170px; }
    .c4 { width: 150px; height: 150px; background: var(--rust); right: -40px; bottom: 30px; }
    .c5 { width: 90px; height: 90px; background: var(--purple); right: 560px; bottom: -30px; }

    .inner { position: relative; width: 100%; display: grid; grid-template-columns: 1.4fr 1fr; gap: 30px; align-items: center; padding-top: 40px; padding-bottom: 48px; }
    .tags { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .kn-kicker { display: inline-block; background: var(--yellow); color: var(--ink); font-weight: 700; font-size: clamp(16px, 1.7vw, 22px); padding: 6px 18px; border-radius: 999px; }
    .edition { display: inline-block; background: #fff; color: var(--teal); font-weight: 700; font-size: clamp(16px, 1.7vw, 22px);
               padding: 6px 18px; border-radius: 999px; }
    .title { margin: 12px 0 16px; font-family: var(--kn); font-weight: 700; text-transform: none; letter-spacing: 0;
             font-size: clamp(40px, 5.6vw, 78px); line-height: 1.2; color: #fff; }
    .when { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
    .date { display: inline-block; background: #fff; color: var(--teal); font-weight: 700; font-size: clamp(20px, 2.3vw, 30px);
            padding: 6px 22px; border-radius: 14px; }
    .note { margin: 14px 0 0; font-size: clamp(16px, 1.6vw, 20px); color: #e6f4f2; max-width: 560px; line-height: 1.6; }
    .status { background: var(--ink); color: var(--yellow); font-weight: 700; font-size: clamp(14px, 1.4vw, 17px); padding: 7px 16px; border-radius: 999px; }

    .badge { justify-self: end; margin-right: 20px; width: 230px; height: 230px; border-radius: 50%; background: var(--yellow); color: var(--ink);
             display: grid; place-content: center; text-align: center; gap: 2px; box-shadow: 0 20px 50px rgba(0,0,0,.25);
             transform: rotate(-8deg); border: 8px dashed var(--ink); }
    .b-top { font-weight: 700; font-size: 18px; }
    .b-year { font-family: var(--display); font-size: 72px; line-height: .9; color: var(--red); }
    .b-label { font-weight: 700; font-size: 26px; line-height: 1.2; }

    @media (max-width: 820px) {
      .inner { grid-template-columns: 1fr; padding-top: 24px; padding-bottom: 44px; gap: 14px; }
      .badge { order: -1; justify-self: start; width: 104px; height: 104px; margin: 0; border-width: 4px; }
      .b-top { font-size: 10px; } .b-year { font-size: 30px; } .b-label { font-size: 12px; }
      .c2, .c4, .c5 { display: none; }
      .c1 { width: 200px; height: 200px; right: -80px; top: -80px; }
      .c3 { width: 160px; height: 160px; right: -40px; bottom: -90px; }
    }
  `]
})
export class KnFestSlideComponent {
  @Input({ required: true }) kn!: NonNullable<Announcement['kn']>;
  @Input({ required: true }) year!: string;
  /** Days until the festival starts (0 or less = running). */
  @Input() days = 0;

  /** Remaining days in Kannada, with the number in English digits. */
  get status(): string {
    if (this.days > 1) return `ಇನ್ನು ${this.days} ದಿನಗಳು ಬಾಕಿ`;
    if (this.days === 1) return 'ನಾಳೆ ಆರಂಭ';
    return 'ಈಗ ನಡೆಯುತ್ತಿದೆ';
  }
}
