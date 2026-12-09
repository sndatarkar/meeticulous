// Audit T-1: host/service pages are scored from the prerender meta shell, whose JSON-LD
// is ONE { @context, @graph: [...] } wrapper (prerenderController buildProfileGraph /
// buildServiceGraph). The scorer must read the entities inside @graph exactly as it reads
// the same nodes when they arrive flat (seoParse already flattens live HTML).
const v2 = require('../../services/seo/scoring');
const signals = require('../../services/seo/scoring/signals');
const { flattenJsonLd } = require('../../services/seo/seoParse');

const site = 'https://meeticulous.com';
const url = `${site}/host-x`;
const graphNodes = () => [
  { '@type': 'WebSite', '@id': `${site}/#website`, url: site },
  { '@type': 'Organization', '@id': `${site}/#organization`, name: 'Meeticulous', sameAs: ['https://x.com/meeticulous'] },
  { '@type': 'ProfilePage', '@id': url, mainEntity: { '@id': `${url}#person` } },
  { '@type': 'Person', '@id': `${url}#person`, name: 'Host X', sameAs: ['https://www.linkedin.com/in/hostx'] },
  { '@type': 'Service', '@id': `${url}/call#service`, name: 'Call', provider: { '@id': `${url}#person` } },
  { '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: [] },
];
const hostRow = (jsonLd) => ({
  page_type: 'host', url, http_status: 200, indexable: true, robots: 'index,follow',
  title: 'Host X | Meeticulous', meta_description: 'd', canonical: url, h1: [], word_count: 0,
  raw_signals: { headings: [], links: { internal: [], external: [] }, images: [], jsonLd, contentModel: null },
});
const allow = { googlebot: true, oaiSearchBot: true, claudeSearchBot: true, claudeUser: true, gptBot: false, claudeBot: false };

describe('scorer reads JSON-LD @graph entities (audit T-1)', () => {
  const wrapped = hostRow([{ '@context': 'https://schema.org', '@graph': graphNodes() }]);
  const flat = hostRow(graphNodes());

  it('a @graph wrapper yields the same entity/author/sameAs signals as flat nodes', () => {
    const g = signals.extract(wrapped);
    const f = signals.extract(flat);
    expect(g.hasEntitySchema).toBe(true);
    expect(g.hasAuthor).toBe(true);
    expect(g.author).toBe('Host X');
    expect(g.hasSameAs).toBe(true);
    expect(g.sameAs).toEqual(expect.arrayContaining(['https://www.linkedin.com/in/hostx', 'https://x.com/meeticulous']));
    expect(g.jsonLdTypes.sort()).toEqual(f.jsonLdTypes.sort());
    expect(v2.scorePage(wrapped, { robots: allow }).geo.score).toBe(v2.scorePage(flat, { robots: allow }).geo.score);
  });

  it('flattenJsonLd unwraps arrays and nested @graph, and passes invalid markers through', () => {
    const out = flattenJsonLd([[{ '@graph': [{ '@type': 'A' }, { '@graph': [{ '@type': 'B' }] }] }], { __invalid: true }, null]);
    expect(out).toEqual([{ '@type': 'A' }, { '@type': 'B' }, { __invalid: true }]);
  });
});
