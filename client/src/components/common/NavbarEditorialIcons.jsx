// The supplied vector set lives in public/nav/editorial so Vite can serve the
// same artwork in the desktop dropdown, mobile sheet, and featured cards.
export const editorialIconFiles = {
  '1:1 Bookings': 'icon-1on1-bookings.svg',
  'Digital Products': 'icon-digital-products.svg',
  Courses: 'icon-courses.svg',
  Memberships: 'icon-memberships.svg',
  'UPI & Cards': 'icon-upi-payments.svg',
  'WhatsApp Reminders': 'icon-whatsapp-reminders.svg',
  'Google Calendar': 'icon-google-calendar.svg',
  'Availability Rules': 'icon-availability-rules.svg',
  'Booking Pages': 'icon-booking-pages.svg',
  'Client CRM': 'icon-client-crm.svg',
  'Reviews & Ratings': 'icon-reviews-wall-of-love.svg',
  Analytics: 'icon-analytics-stats.svg',
  Dentists: 'icon-dentists.svg',
  Doctors: 'icon-doctors.svg',
  Dermatologists: 'icon-dermatologists.svg',
  'All Healthcare': 'icon-doctors.svg',
  'Chartered Accountants': 'icon-chartered-accountants-calculator.svg',
  Lawyers: 'icon-lawyers.svg',
  Astrologers: 'icon-astrologers.svg',
  'All Advisory': 'icon-business-consultants-careers.svg',
  Salons: 'icon-salons.svg',
  Physiotherapists: 'icon-physiotherapists.svg',
  'Life Coaches': 'icon-coaches-educators.svg',
  Spas: 'icon-spas.svg',
  'All Wellness & Creators': 'icon-content-creators.svg',
  'Educators & Coaches': 'icon-coaches-educators.svg',
  'Engineers & Managers': 'icon-business-consultants-careers.svg',
  'Turfs & Arena': 'icon-sports-turf.svg',
  Therapists: 'icon-therapists.svg',
  Agencies: 'icon-agencies.svg',
  'Event Planners': 'icon-events.svg',
  'Fitness Trainers': 'icon-fitness.svg',
  'Yoga Instructors': 'icon-yoga.svg',
  Tutors: 'icon-tutors.svg',
  Photographers: 'icon-photographers.svg',
  'Explore all 30+ industries': 'icon-all-industries.svg',
  'How it Works': 'icon-how-it-works.svg',
  Blogs: 'icon-blogs.svg',
  'How to Guides': 'icon-how-to-guides.svg',
  'Help Center': 'icon-help-support.svg',
  'No-Show Cost Calculator': 'icon-chartered-accountants-calculator.svg',
  'Earnings Calculator': 'icon-earnings-calculator.svg',
  'GST Calculator': 'icon-gst-calculator.svg',
  'Message Templates': 'icon-whatsapp-reminders.svg',
  About: 'icon-about.svg',
  Careers: 'icon-business-consultants-careers.svg',
  'Wall of Love': 'icon-reviews-wall-of-love.svg',
  Community: 'icon-community.svg',
  Contact: 'icon-contact.svg',
  Enterprise: 'icon-coworking-enterprise.svg',
  'Help & Support': 'icon-help-support.svg',
  FAQ: 'icon-help-support.svg',
  Instagram: 'icon-social-instagram.svg',
  LinkedIn: 'icon-social-linkedin.svg',
  Twitter: 'icon-social-twitter.svg',
  Facebook: 'icon-social-facebook.svg',
  'YouTube Channel': 'icon-youtube-channel.svg',
};

export const editorialLabels = new Set(Object.keys(editorialIconFiles));

export const EditorialMenuIcon = ({ label, size = 26 }) => (
  <img
    src={`/nav/editorial/${editorialIconFiles[label]}`}
    alt=""
    aria-hidden="true"
    width={size}
    height={size}
    decoding="async"
    className="block shrink-0"
  />
);
