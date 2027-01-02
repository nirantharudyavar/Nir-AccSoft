// Organisation details shown on the website.
// Anything left as an empty string is hidden on the site, so fill these in when ready.
export const SITE = {
  name: 'Niranthar Udyavar',
  legalName: 'Niranthar Udyavar®',   // plain-text form; headings add a raised ® instead
  tagline: 'Theatre, poetry and film from Udyavara',
  addressLines: ['Udyavara', 'Udupi, Karnataka 574118'],
  mapQuery: 'Udyavara, Udupi, Karnataka 574118',

  phone: '',      // e.g. '+91 98450 00000'
  email: '',      // e.g. 'contact@nirantharudyavar.org'
  whatsapp: '',   // digits with country code, e.g. '919845000000'
  facebook: '',   // full URL
  instagram: '',  // full URL
  youtube: '',    // full URL

  adminUrl: '',   // link to the admin (accounts) site, shown as "Member login" in the footer

  // Extra slides in the home page banner (shown after the brochure cover).
  // A slide is hidden automatically once its end date has passed.
  announcements: [
    {
      kicker: 'Coming up',
      edition: '9th year · Multilingual',
      title: 'Theatre Festival',
      year: '2027',
      start: '2027-02-11',
      end: '2027-02-14',
      note: 'Four days of multilingual theatre in Udyavara. More details coming soon.',
      linkText: 'Past festivals',
      linkQuery: { q: 'Drama Fest' } as Record<string, string>,
      // Kannada version, shown as its own stage-style slide (like the festival poster)
      kn: {
        kicker: 'ನಿರೀಕ್ಷಿಸಿ',
        edition: '9ನೇ ವರ್ಷದ ಬಹುಭಾಷಾ',
        title: 'ನಿರಂತರ್ ನಾಟಕೋತ್ಸವ',
        date: '2027 ಫೆಬ್ರವರಿ 11 – 14',
        note: 'ಉದ್ಯಾವರದಲ್ಲಿ ನಾಲ್ಕು ದಿನಗಳ ಬಹುಭಾಷಾ ನಾಟಕೋತ್ಸವ. ಹೆಚ್ಚಿನ ವಿವರಗಳು ಶೀಘ್ರದಲ್ಲೇ.',
        badgeTop: '9ನೇ ವರ್ಷ',
        badgeLabel: 'ನಾಟಕೋತ್ಸವ'
      }
    }
  ] as Announcement[]
};

export interface Announcement {
  kicker: string;
  edition?: string;
  title: string;
  year: string;
  start: string;   // yyyy-mm-dd
  end: string;     // yyyy-mm-dd
  note: string;
  linkText: string;
  linkQuery: Record<string, string>;
  kn?: { kicker: string; edition: string; title: string; date: string; note?: string; badgeTop: string; badgeLabel: string };
}
