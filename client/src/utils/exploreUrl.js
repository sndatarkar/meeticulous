// Explore keeps its whole search in the address, so any view can be shared,
// reloaded or reached with Back. These two functions are the only place that
// reads or writes those parameters.
import { MODE_OPTIONS, PRICE_OPTIONS } from '../config/exploreTypes';

const KEYS = ['q', 'category', 'service', 'city', 'mode', 'price'];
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
    page: Math.max(1, Math.min(MAX_PAGE, parseInt(params.get('page'), 10) || 1)),
  };
}

// `extra` carries the current parameters over, so campaign tags survive a search.
export function exploreHref(type, filters = {}, extra) {
  const params = new URLSearchParams();
  for (const key of KEYS) if (filters[key]) params.set(key, filters[key]);
  if (Number(filters.page) > 1) params.set('page', String(filters.page));
  extra?.forEach((value, key) => { if (!EXPLORE_PARAMS.includes(key)) params.append(key, value); });
  const query = params.toString();
  return `/explore/${type}${query ? `?${query}` : ''}`;
}

// A search or filter is on; paging alone is still browsing.
export const hasSearch = filters => KEYS.some(key => filters[key]);
