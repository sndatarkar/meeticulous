// What the Explore hub shows today. A type opens here, in server/lib/exploreTypes.js,
// and gets its route, sitemap and prerender entries in the same PR (spec 2026-12-16, section 8).
export const OPEN_TYPES = ['services'];

// Filters that make sense on each results page, in display order.
export const TYPE_FILTERS = {
  services: ['category', 'city', 'mode', 'price'],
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
