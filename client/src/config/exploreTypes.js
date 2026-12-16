// What the Explore hub shows, in tab order. A type opens here, in server/lib/exploreTypes.js,
// and gets its route, sitemap and prerender entries in the same PR (spec 2026-12-16, section 8).
export const OPEN_TYPES = ['services', 'hosts', 'courses', 'products'];

// Everything that differs between the results pages. `filters` are the ones that make
// sense there, in display order; the server keeps the same lists. `action` is the card's
// button: fixed wording, free or paid (design-system/BRAND_RULES.md, "Explore card buttons").
export const TYPES = {
  services: {
    label: 'Services', one: 'service', many: 'services', action: 'Schedule It',
    placeholder: 'Service or person',
    filters: ['category', 'city', 'mode', 'price'],
    title: 'Book 1:1 Services Online or In Person — Meeticulous',
    description: 'Browse 1:1 sessions with mentors, consultants and coaches. Filter by profession, city and price, then book in minutes.',
  },
  hosts: {
    label: 'Hosts', one: 'host', many: 'hosts', action: 'Visit Profile',
    placeholder: 'Name or profession',
    filters: ['category', 'city', 'mode'],
    title: 'Find Mentors, Consultants and Coaches — Meeticulous',
    description: 'Meet the people you can book on Meeticulous. Filter by profession, city, and online or in person.',
  },
  courses: {
    label: 'Courses', one: 'course', many: 'courses', action: 'Learn It',
    placeholder: 'Topic or person',
    filters: ['category', 'price'],
    title: 'Online Courses by Working Professionals — Meeticulous',
    description: 'Learn from people who do the work. Browse courses by profession and price, and start with a free one.',
  },
  products: {
    label: 'Products', one: 'product', many: 'products', action: 'Get It',
    placeholder: 'Topic or person',
    filters: ['category', 'kind', 'price'],
    title: 'Templates, eBooks and Guides to Download — Meeticulous',
    description: 'Download templates, eBooks, PDFs and prompt packs made by hosts on Meeticulous. Filter by type and price.',
  },
};

// Values are the API's; labels are what guests read.
export const MODE_OPTIONS = [
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'In person' },
];
export const PRICE_OPTIONS = [
  { value: 'free', label: 'Free' },
  { value: 'under-1000', label: 'Under ₹1,000' },
  { value: '1000-plus', label: '₹1,000 and up' },
];
export const KIND_OPTIONS = [
  { value: 'pdf', label: 'PDF' },
  { value: 'template', label: 'Template' },
  { value: 'ebook', label: 'eBook' },
  { value: 'prompt_pack', label: 'Prompt Pack' },
  { value: 'resource', label: 'Resource' },
  { value: 'other', label: 'Other' },
];
