// Social platforms a host can link from their page. Free on every plan (founder
// ruling 2026-12-18): every saved link renders on the public page.
//
// Each platform takes just the handle; we prefill the rest. `prefix` is the grey
// label shown before the input, `base` is the full URL we store (public pages
// render the stored value as an href). `plain` platforms take a full value
// (website URL / email). Kept here, not in ProfileSetup.jsx, so the public pages
// can read the list without pulling in the dashboard page.
export const SOCIAL_PLATFORMS = [
  { key: 'instagram', label: 'Instagram',    prefix: 'instagram.com/',    base: 'https://instagram.com/',    ph: 'yourhandle' },
  { key: 'facebook',  label: 'Facebook',     prefix: 'facebook.com/',     base: 'https://facebook.com/',     ph: 'yourpage' },
  { key: 'linkedin',  label: 'LinkedIn',     prefix: 'linkedin.com/in/',  base: 'https://linkedin.com/in/',  ph: 'you' },
  { key: 'email',     label: 'Public Email', type: 'email', plain: true,  ph: 'hello@you.com' },
  { key: 'youtube',   label: 'YouTube',      prefix: 'youtube.com/@',     base: 'https://youtube.com/@',     ph: 'yourchannel' },
  { key: 'twitter',   label: 'X (Twitter)',  prefix: 'x.com/',            base: 'https://x.com/',            ph: 'yourhandle' },
  { key: 'whatsapp',  label: 'WhatsApp',     prefix: 'wa.me/',            base: 'https://wa.me/',            ph: '919876543210' },
  { key: 'github',    label: 'GitHub',       prefix: 'github.com/',       base: 'https://github.com/',       ph: 'you' },
  { key: 'website',   label: 'Website',      type: 'url',   plain: true,  ph: 'https://yourwebsite.com' },
  { key: 'tiktok',    label: 'TikTok',       prefix: 'tiktok.com/@',      base: 'https://tiktok.com/@',      ph: 'yourhandle' },
  { key: 'threads',   label: 'Threads',      prefix: 'threads.net/@',     base: 'https://threads.net/@',     ph: 'yourhandle' },
  { key: 'pinterest', label: 'Pinterest',    prefix: 'pinterest.com/',    base: 'https://pinterest.com/',    ph: 'yourhandle' },
  { key: 'telegram',  label: 'Telegram',     prefix: 't.me/',             base: 'https://t.me/',             ph: 'yourhandle' },
  { key: 'snapchat',  label: 'Snapchat',     prefix: 'snapchat.com/add/', base: 'https://snapchat.com/add/', ph: 'yourhandle' },
  { key: 'dribbble',  label: 'Dribbble',     prefix: 'dribbble.com/',     base: 'https://dribbble.com/',     ph: 'yourhandle' },
];

// The order public pages render saved links in.
export const SOCIAL_ORDER = SOCIAL_PLATFORMS.map((p) => p.key);

// Human label for a platform key ("X (Twitter)" → "X").
export const socialLabel = (key) =>
  (SOCIAL_PLATFORMS.find((p) => p.key === key)?.label || key).replace(/ \(.*\)$/, '');
