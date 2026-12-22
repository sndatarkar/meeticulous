// SEO audit S-8 / S-9: the build-time llms.txt + llms-full.txt generator, and the
// robots.txt AI-crawler group.
import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import { buildLlmsTxt, buildLlmsFull, readHelpDocs, TOP_HELP } from '../../scripts/llmsTxt.mjs';
import { FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PLATFORM_FEE_INR } from '../data/plans.js';

const PUBLIC = path.resolve(__dirname, '../../public');
const BASE = fs.readFileSync(path.join(PUBLIC, 'llms.txt'), 'utf8');
const POSTS = [
  { slug: 'how-to-get-clients', title: 'How to get clients', excerpt: 'A guide.' },
  { slug: 'digital-products', title: 'Digital products\nin India', excerpt: '' },
];
const inr = (n) => `₹${n.toLocaleString('en-IN')}`;

describe('llms.txt generator', () => {
  const help = readHelpDocs();
  const out = buildLlmsTxt(BASE, { posts: POSTS, helpDocs: help });

  it('reads every top help article from docs/help', () => {
    expect(help.map((d) => d.slug)).toEqual(TOP_HELP);
    for (const d of help) expect(d.body.length).toBeGreaterThan(100);
  });

  it('lists every blog post and the help articles before ## Community', () => {
    expect(out).toContain('- [How to get clients](https://meeticulous.com/blog/how-to-get-clients): A guide.');
    expect(out).toContain('- [Digital products in India](https://meeticulous.com/blog/digital-products)');
    expect(out).toContain('https://meeticulous.com/help/docs/pricing-and-commission');
    expect(out).toContain('https://meeticulous.com/glossary');
    expect(out.indexOf('/blog/how-to-get-clients')).toBeLessThan(out.indexOf('## Community'));
    expect(out.indexOf('## Help articles')).toBeLessThan(out.indexOf('## Community'));
    // the curated content is kept
    expect(out).toContain('## Notes for crawlers');
  });
});

describe('llms-full.txt generator', () => {
  const full = buildLlmsFull({ intro: '> Meeticulous is…', posts: POSTS, helpDocs: readHelpDocs(), date: '2026-12-09' });

  it('is a substantial plain-markdown document, not the SPA shell', () => {
    expect(full.length).toBeGreaterThan(10000);
    expect(full).not.toMatch(/<html|<!doctype/i);
    expect(full.startsWith('# Meeticulous')).toBe(true);
  });

  it('carries the plan prices from plans.js', () => {
    expect(full).toContain(`| Monthly price | ${inr(FREE_PLAN.monthly)} | ${inr(PREMIUM_PLAN.monthly)} |`);
    expect(full).toContain(`| Yearly price | ${inr(FREE_PLAN.yearly)} | ${inr(PREMIUM_PLAN.yearly)} |`);
    expect(full).toContain(`| Commission on appointments | ${STARTER_COMMISSION_PCT}% |`);
    expect(full).toContain(`₹${PLATFORM_FEE_INR} Platform Fee`);
  });

  it('includes help article text, the glossary and the blog index with absolute links', () => {
    expect(full).toContain('### Pricing and commission');
    expect(full).toContain('https://meeticulous.com/glossary/buffer-time');
    expect(full).toContain('https://meeticulous.com/blog/how-to-get-clients');
    expect(full).not.toMatch(/\]\(\/[^)]/); // no root-relative links left
  });
});

describe('robots.txt AI crawler groups', () => {
  const groups = fs.readFileSync(path.join(PUBLIC, 'robots.txt'), 'utf8').replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => block.split('\n').filter((l) => l && !l.startsWith('#')))
    .filter((lines) => lines.some((l) => l.startsWith('User-agent:')))
    .map((lines) => ({
      agents: lines.filter((l) => l.startsWith('User-agent:')).map((l) => l.split(':')[1].trim()),
      rules: lines.filter((l) => /^(Allow|Disallow):/.test(l)),
    }));
  const star = groups.find((g) => g.agents.includes('*'));
  const aiSearch = groups.find((g) => g.agents.includes('OAI-SearchBot'));
  const aiTraining = groups.find((g) => g.agents.includes('GPTBot'));

  it('separates AI search/retrieval crawlers from model-training crawlers and control tokens', () => {
    expect(aiSearch).toBeTruthy();
    expect(aiTraining).toBeTruthy();
    expect(aiSearch).not.toBe(aiTraining);
    for (const a of ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User']) {
      expect(aiSearch.agents).toContain(a);
    }
    for (const a of ['GPTBot', 'ClaudeBot', 'Claude-Web', 'Google-Extended', 'Applebot-Extended', 'meta-externalagent']) {
      expect(aiTraining.agents).toContain(a);
    }
  });

  it('gives both AI groups the same private-path protection as *', () => {
    expect(aiSearch.rules).toEqual(star.rules);
    expect(aiTraining.rules).toEqual(star.rules);
  });
});
