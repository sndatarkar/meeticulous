const { parsePublicSupportUrl } = require('../../scripts/moveSupportAttachments');

const T = 'ed10bda4-60fa-4042-ab88-99eb571a5100';
test('maps a public support url to its public and private keys', () => {
  expect(parsePublicSupportUrl(`https://x.supabase.co/storage/v1/object/public/images/support/${T}/1793712999099_l9m0q7.png`))
    .toEqual({ publicKey: `support/${T}/1793712999099_l9m0q7.png`, privateKey: `${T}/1793712999099_l9m0q7.png`, threadId: T });
});
test.each([
  'support://x/y.png',
  `https://x.supabase.co/storage/v1/object/public/images/avatars/${T}/a.png`,
  `https://x.supabase.co/storage/v1/object/public/images/support/${T}/../a.png`,
  null,
])('rejects %s', (u) => expect(parsePublicSupportUrl(u)).toBeNull());
