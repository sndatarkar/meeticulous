'use strict';
// Explore pages that are open to guests. The client keeps the same list in
// client/src/config/exploreTypes.js; tests/unit/exploreTypesSync.test.js holds
// the two equal. A type missing here is refused by the API.
const OPEN_TYPES = ['services'];

module.exports = { OPEN_TYPES };
