// Explore keeps its whole search in the address, so any view can be shared,
// reloaded or reached with Back. This file is the only place that reads or writes
// those parameters.
import { KIND_OPTIONS, MODE_OPTIONS, PRICE_OPTIONS, TYPES } from '../config/exploreTypes';

// `plain`: the order without team picks, or ads once there are any (Surprise Me).
const KEYS = ['q', 'category', 'service', 'city', 'mode', 'price', 'kind', 'plain'];
export const EXPLORE_PARAMS = [...KEYS, 'page'];
// The server caps results at 96, so 8 pages of 12 (exploreController.paginate).
const MAX_PAGE = 8;

const oneOf = (options, value) => (options.some(option => option.value === value) ? value : '');

export function readFilters(params) {
  const text = key => (params.get(key) || '').trim();
  const category = text('category');
  return {
    q: text('q'),
    category,
    // Service slugs repeat across professions: the API refuses one without the other.
    service: category ? text('service') : '',
    city: text('city'),
    mode: oneOf(MODE_OPTIONS, text('mode')),
    price: oneOf(PRICE_OPTIONS, text('price')),
    kind: oneOf(KIND_OPTIONS, text('kind')),
    ...(text('q') && params.get('plain') === '1' ? { plain: '1' } : {}),
    page: Math.max(1, Math.min(MAX_PAGE, parseInt(params.get('page'), 10) || 1)),
  };
}

// `extra` carries the current parameters over, so campaign tags survive a search.
function withQuery(path, filters, extra) {
  const params = new URLSearchParams();
  for (const key of KEYS) if (filters[key]) params.set(key, filters[key]);
  if (Number(filters.page) > 1) params.set('page', String(filters.page));
  extra?.forEach((value, key) => { if (!EXPLORE_PARAMS.includes(key)) params.append(key, value); });
  const query = params.toString();
  return `${path}${query ? `?${query}` : ''}`;
}
export const exploreHref = (type, filters = {}, extra) => withQuery(`/explore/${type}`, filters, extra);

// A search that has not been given a page yet: /explore finds the one that fits.
export const chooseHref = (filters, extra) => withQuery('/explore', filters, extra);

// Switching pages keeps the words, profession and city. City stays in the address even
// where it does nothing, so it is back on Services. Other filters need a box on the new page.
export function tabHref(type, filters, extra) {
  const { q, category, city, plain } = filters;
  const kept = Object.fromEntries(TYPES[type].filters.map(key => [key, filters[key]]));
  return exploreHref(type, { ...kept, q, category, city, plain }, extra);
}

// A search or filter this page acts on is set; paging alone is still browsing.
export const hasSearch = (filters, type) => ['q', 'service', ...TYPES[type].filters].some(key => filters[key]);
