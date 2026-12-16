'use strict';
// Explore pages that are open to guests. The client keeps the same list in
// client/src/config/exploreTypes.js; tests/unit/exploreTypesSync.test.js holds
// the two equal. A type missing here is refused by the API.
const OPEN_TYPES = ['services', 'hosts', 'courses', 'products']; // in tab order

// The filters each page has. Anything else in the address is ignored there.
const TYPE_FILTERS = {
  services: ['category', 'service', 'city', 'mode', 'price'],
  hosts: ['category', 'city', 'mode'],
  courses: ['category', 'price'],
  products: ['category', 'kind', 'price'],
};

// products.type â†’ what guests read, in display order.
const PRODUCT_KINDS = {
  pdf: 'PDF', template: 'Template', ebook: 'eBook', prompt_pack: 'Prompt Pack', resource: 'Resource', other: 'Other',
};

module.exports = { OPEN_TYPES, TYPE_FILTERS, PRODUCT_KINDS };
