/**
 * server/tests/unit/communityEmailSystem.test.js
 *
 * Automated QA suite for the Meeticulous Community Email System (System C: CM-01..CM-12).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const { COMMUNITY_TEMPLATES } = require('../../services/email/community/templates');
const { interpolate } = require('../../services/email/p0/templates');

const ROOT = path.resolve(__dirname, '../../..');
const COMM_DIR = path.resolve(__dirname, '../../services/email/community');
const STANDALONE_DIR = path.join(ROOT, 'meeticulous-email-system/standalone/community');
const HEX_RE = /(?<=[:'"=\s`])#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u;

describe('System C: Community Email System (CM-01..CM-12)', () => {
  test('zero raw hex values in server/services/email/community/*.js', () => {
    const files = fs.readdirSync(COMM_DIR).filter((f) => f.endsWith('.js'));
    const offenders = [];
    for (const f of files) {
      const src = fs.readFileSync(path.join(COMM_DIR, f), 'utf8').replace(/\/\/.*$/gm, '');
      const hits = src.match(HEX_RE) || [];
      if (hits.length) offenders.push(`${f}: ${hits.join(', ')}`);
    }
    expect(offenders).toEqual([]);
  });

  test('all 18 Community templates (CM-01..CM-18) are defined', () => {
    expect(COMMUNITY_TEMPLATES).toHaveLength(18);
    for (let i = 1; i <= 18; i += 1) {
      expect(COMMUNITY_TEMPLATES.map((t) => t.id)).toContain(`CM-${String(i).padStart(2, '0')}`);
    }
  });

  test.each(COMMUNITY_TEMPLATES.map((t) => [t.id, t.name, t]))('%s (%s)', (_id, _name, tpl) => {
    const subject = interpolate(tpl.subjectBank.primary, tpl.sampleData);
    const preheader = interpolate(tpl.subjectBank.preheader, tpl.sampleData);
    const html = tpl.renderHtml(tpl.sampleData, { assetBase: '' });
    const text = tpl.renderText(tpl.sampleData);

    expect(subject.length).toBeGreaterThan(5);
    expect(preheader.length).toBeGreaterThan(5);
    expect(tpl.subjectBank.alternatives).toHaveLength(2);
    expect(subject + preheader + html + text).not.toMatch(/\{\{[^}]+\}\}/);
    expect(subject + preheader + html + text).not.toMatch(EMOJI_RE);
    expect(html).toContain("'Poppins', sans-serif");
    expect(html).toContain('content="light only"');
    expect(html).not.toMatch(/<script\b|\bonclick=/i);
    expect(text.trim().length).toBeGreaterThan(30);
  });

  test('XSS sanitization in Community quote excerpts', () => {
    const cm01 = COMMUNITY_TEMPLATES.find((t) => t.id === 'CM-01');
    const html = cm01.renderHtml({ excerpt: '<script>alert(1)</script>' }, { assetBase: '' });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  test('all 18 standalone Community HTML files exist and are self-contained', () => {
    const files = fs.readdirSync(STANDALONE_DIR).filter((f) => f.endsWith('.html'));
    expect(files).toHaveLength(18);
    for (const f of files) {
      const html = fs.readFileSync(path.join(STANDALONE_DIR, f), 'utf8');
      expect(html).toContain('data:image/png;base64,');
      expect(html).not.toMatch(/src="\/images\/|src="\.\.\//);
      expect(html).not.toMatch(/<script\b/i);
    }
  });
});
