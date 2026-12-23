'use strict';
// A member must accept the version they were shown.
const fs = require('fs');
const path = require('path');
const { MEMBERSHIP_TERMS_VERSION } = require('../../../config/membershipTerms');
test('client and server name the same terms version', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../../../client/src/config/membershipTerms.js'), 'utf8');
  expect(src).toContain(`MEMBERSHIP_TERMS_VERSION = '${MEMBERSHIP_TERMS_VERSION}'`);
});
