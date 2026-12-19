// Social share cards (og:image / twitter:image).
//
// Self-hosted 1200x630 JPEGs in client/public/og/<name>.jpg, generated
// deterministically by scripts/generateOgCards.mjs from src/config/ogManifest.js
// and served directly from Vercel's static CDN (zero Supabase storage, zero
// external CDN dependency, <200 KB per card for WhatsApp compatibility).
//
// Blog posts (/blog/:slug) do NOT use this — their cards are generated per post
// and stored on Supabase (blogs.og_image).
export const OG_BASE = 'https://meeticulous.com/og';

// Legacy second argument (`ext`) is accepted and ignored so existing callers
// like `ogCard('how-it-works', 'png')` resolve cleanly without churn.
export const ogCard = (name) => `${OG_BASE}/${name}.jpg`;
