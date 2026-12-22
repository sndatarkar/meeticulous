/**
 * changelogRss.mjs — post-`vite build` step that writes dist/changelog/rss.xml
 * from src/data/changelog.js, so the feed can never drift from /changelog.
 * Vercel serves real files before the SPA rewrite, so this file wins.
 */
import { mkdirSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { SORTED_RELEASES, releaseIso } from '../src/data/changelog.js';

const SITE = 'https://meeticulous.com';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'changelog');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rfc822 = (r) => new Date(`${releaseIso(r)}T12:00:00+05:30`).toUTCString();

export const buildRss = (releases = SORTED_RELEASES) => {
  const items = releases.map((r) => {
    const url = `${SITE}/changelog/${r.version}`;
    const body = r.tags.map((t) => `<h3>${esc(t)}</h3><ul>${r.sections[t].map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`).join('');
    return `    <item>
      <title>${esc(`v${r.version}${r.name ? ` · ${r.name}` : ''} — ${r.title}`)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${rfc822(r)}</pubDate>
      ${r.tags.map((t) => `<category>${esc(t)}</category>`).join('')}
      <description>${esc(body)}</description>
    </item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Meeticulous — What's new</title>
    <link>${SITE}/changelog</link>
    <atom:link href="${SITE}/changelog/rss.xml" rel="self" type="application/rss+xml" />
    <description>Every feature, improvement and fix shipped to Meeticulous.</description>
    <language>en-in</language>
    ${releases[0] ? `<lastBuildDate>${rfc822(releases[0])}</lastBuildDate>` : ''}
${items}
  </channel>
</rss>
`;
};

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/').replace(/^\//, '')}`) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'rss.xml'), buildRss());
  console.log(`changelogRss: wrote ${SORTED_RELEASES.length} releases to dist/changelog/rss.xml`);
}
