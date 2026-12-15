/**
 * server/tests/unit/p0EmailSystem.test.js
 *
 * Automated brand, typography, WCAG 2.2 AA contrast, security, responsiveness,
 * asset, System A vs System B, standalone HTML export, and ZIP archive
 * verification for the complete Meeticulous Email System (P0 + P1 + P2 = 51).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const {
  P0_TEMPLATES,
  P1_TEMPLATES,
  P2_TEMPLATES,
  ALL_TEMPLATES,
  renderEmailById,
  renderComponentShowcase,
  auditColorPairs,
  tokens,
} = require('../../services/email/p0');

const ROOT = path.resolve(__dirname, '../../..');
const P0_DIR = path.resolve(__dirname, '../../services/email/p0');
const CLIENT_PUBLIC = path.join(ROOT, 'client/public');
const SYS_DIR = path.join(ROOT, 'meeticulous-email-system');
const ZIP_PATH = path.join(ROOT, 'artifacts/meeticulous-complete-email-library.zip');
const HEX_RE = /(?<=[:'"=\s`])#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u;

describe('Complete Email System — tokens, WCAG 2.2 AA & inventory', () => {
  test('zero raw hex values in server/services/email/p0/*.js (except mascots.js per BRAND_RULES.md)', () => {
    const files = fs
      .readdirSync(P0_DIR)
      .filter((f) => f.endsWith('.js') && f !== 'mascots.js');
    const offenders = [];
    for (const f of files) {
      const src = fs
        .readFileSync(path.join(P0_DIR, f), 'utf8')
        .replace(/\/\/.*$/gm, '');
      const hits = src.match(HEX_RE) || [];
      if (hits.length) offenders.push(`${f}: ${hits.join(', ')}`);
    }
    expect(offenders).toEqual([]);
  });

  test('font token is strictly Poppins ONLY', () => {
    expect(tokens.font.family).toBe("'Poppins', sans-serif");
    expect(tokens.font.googleUrl).toContain('family=Poppins');
    expect(tokens.font.googleUrl).not.toMatch(/Bricolage|Instrument|Inter|Roboto/i);
  });

  test('all 28 foreground/background color pairs pass WCAG 2.2 AA (>= 4.5:1)', () => {
    const report = auditColorPairs();
    expect(report.failed).toBe(0);
    expect(report.passed).toBe(report.total);
  });

  test('complete inventory: 15 P0 + 14 P1 + 22 P2 = 51 unique emails', () => {
    expect(P0_TEMPLATES).toHaveLength(15);
    expect(P1_TEMPLATES).toHaveLength(14);
    expect(P2_TEMPLATES).toHaveLength(22);
    expect(ALL_TEMPLATES).toHaveLength(51);
    const ids = new Set(ALL_TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(51);
  });
});

describe('Complete Email System — per-template rendering & quality guard (51 emails)', () => {
  test.each(ALL_TEMPLATES.map((t) => [t.id, t.priority, t.name, t]))(
    '%s [%s] (%s)',
    (_id, _priority, _name, tpl) => {
      const rendered = renderEmailById(tpl.id, { assetBase: '' });
      const { html, text, subject, preheader, alternatives, timing } = rendered;

      // 1. Subject-line bank & timing metadata completeness
      expect(subject.length).toBeGreaterThan(5);
      expect(preheader.length).toBeGreaterThan(10);
      expect(alternatives).toHaveLength(2);
      expect(rendered.emotionalTone).toBeTruthy();
      expect(rendered.subjectRationale).toBeTruthy();
      expect(timing.triggerEvent).toBeTruthy();
      expect(timing.suppressionConditions).toBeTruthy();
      expect(timing.duplicatePrevention).toBeTruthy();

      // 2. Zero unresolved placeholders, zero emojis, zero banned claims
      const combined = subject + preheader + html + text;
      expect(combined).not.toMatch(/\{\{[^}]+\}\}/);
      expect(combined).not.toMatch(EMOJI_RE);
      expect(combined).not.toMatch(/keep every rupee|zero commission/i);

      // 3. Strictly Poppins ONLY
      expect(html).toContain("'Poppins', sans-serif");
      expect(html).not.toMatch(/Bricolage Grotesque|Instrument Serif|\bInter\b|\bRoboto\b|Helvetica Neue/i);

      // 4. Plain-text fallback present
      expect(text.trim().length).toBeGreaterThan(50);

      // 5. Email-client engineering: preheader, responsive @media, light-mode lock, size < 60KB, no JS
      expect(html).toMatch(/display:none;max-height:0;overflow:hidden;mso-hide:all/);
      expect(html).toContain('@media only screen and (max-width:620px)');
      expect(html).toContain('content="light only"');
      expect(html).not.toContain('@media (prefers-color-scheme:dark)');
      expect(rendered.byteSize).toBeLessThan(60 * 1024);
      expect(html).not.toMatch(/<script\b|\bonclick=|\bonload=/i);

      // 6. Every <img> has alt= and resolves to a real file in client/public/
      const imgsWithoutAlt = html.match(/<img\b(?![^>]*\balt=)[^>]*>/g) || [];
      expect(imgsWithoutAlt).toEqual([]);
      const assetRefs = [...html.matchAll(/src="(\/(?:images\/email\/ds|about)\/[^"]+)"/g)].map((m) => m[1]);
      expect(assetRefs.length).toBeGreaterThan(0);
      for (const rel of assetRefs) {
        const fullPath = path.join(CLIENT_PUBLIC, rel.replace(/^\//, ''));
        expect(fs.existsSync(fullPath)).toBe(true);
      }

      // 7. System A (Lifecycle) vs System B (Transactional) separation
      if (tpl.system === 'lifecycle') {
        expect(html).toContain('mt-ee-thread-rose-bleed.png');
      } else {
        expect(html).not.toContain('mt-ee-thread-rose-bleed.png');
        expect(html).not.toMatch(/>Unsubscribe</);
        expect(html).toContain('height:4px;line-height:4px');
      }
    }
  );

  test('dual-audience templates (P0-11, P0-12) render distinct Guest and Host variants', () => {
    for (const id of ['P0-11', 'P0-12']) {
      const guest = renderEmailById(id, { variant: 'guest', assetBase: '' });
      const host = renderEmailById(id, { variant: 'host', assetBase: '' });
      expect(guest.html).not.toBe(host.html);
      expect(guest.html).not.toMatch(/\{\{[^}]+\}\}/);
      expect(host.html).not.toMatch(/\{\{[^}]+\}\}/);
    }
  });

  test('XSS & unsafe URL sanitization in dynamic placeholders', () => {
    const rendered = renderEmailById('P0-09', {
      data: {
        guest_first_name: '<script>alert("xss")</script>',
        meeting_url: 'javascript:alert(1)',
      },
      assetBase: '',
    });
    expect(rendered.html).not.toContain('<script>alert("xss")</script>');
    expect(rendered.html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(rendered.html).not.toContain('href="javascript:');
  });

  test('System B Confirmed & Payment Received pills use dark green (#1F7A4D) icons', () => {
    for (const id of ['P0-08', 'P0-09', 'P0-13', 'P2-16']) {
      const rendered = renderEmailById(id, { assetBase: '' });
      expect(rendered.html).toContain('stroke="#1F7A4D"');
    }
  });

  test('Booking cards use tabular "Join It" link instead of exposing raw Google Meet URLs', () => {
    for (const id of ['P0-08', 'P0-09', 'P0-10', 'P0-11']) {
      const rendered = renderEmailById(id, { assetBase: '' });
      expect(rendered.html).toContain('>Join It</a>');
      expect(rendered.html).not.toContain('Join link: https://meet.google.com');
    }
  });

  test('Lifecycle mascot emails render crisp inline Server Room SVGs (no mascot PNGs)', () => {
    for (const id of ['P0-01', 'P0-05', 'P0-06', 'P0-07', 'P1-01', 'P1-06', 'P2-01', 'P2-05', 'P2-20']) {
      const rendered = renderEmailById(id, { assetBase: '' });
      expect(rendered.html).toContain('<svg role="img"');
      expect(rendered.html).not.toContain('/about/mascot-');
    }
  });

  test('component showcase renders all reusable components cleanly', () => {
    const showcase = renderComponentShowcase({ assetBase: '' });
    expect(showcase.length).toBeGreaterThanOrEqual(15);
    for (const item of showcase) {
      expect(item.html).toContain("'Poppins', sans-serif");
      expect(item.html).not.toMatch(/<script\b/i);
    }
  });
});

describe('Standalone HTML Export, Catalogue & Downloadable ZIP Verification', () => {
  test('manifest, catalogue, reports, and all 51 self-contained HTML files exist in repo', () => {
    const manifestPath = path.join(SYS_DIR, 'manifest/email-manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.counts).toEqual({ total: 51, p0: 15, p1: 14, p2: 22 });

    expect(fs.existsSync(path.join(SYS_DIR, 'previews/index.html'))).toBe(true);
    for (const rep of [
      'accessibility-audit.md',
      'subject-line-bank.md',
      'email-sequence-map.md',
      'implementation-report.md',
    ]) {
      expect(fs.existsSync(path.join(SYS_DIR, 'reports', rep))).toBe(true);
    }

    for (const item of manifest.emails) {
      const htmlPath = path.join(SYS_DIR, item.standalonePath);
      expect(fs.existsSync(htmlPath)).toBe(true);
      const html = fs.readFileSync(htmlPath, 'utf8');
      // Self-contained: images embedded as data URIs, zero relative image refs, zero <script>
      expect(html).toContain('data:image/png;base64,');
      expect(html).not.toMatch(/src="\/images\/|src="\.\.\//);
      expect(html).not.toMatch(/<script\b/i);
    }
  });

  test('artifacts/meeticulous-complete-email-library.zip exists, opens cleanly, and holds all 51 emails', () => {
    expect(fs.existsSync(ZIP_PATH)).toBe(true);
    const stat = fs.statSync(ZIP_PATH);
    expect(stat.size).toBeGreaterThan(50 * 1024);

    // Programmatically open ZIP via .NET System.IO.Compression.ZipFile and list entries
    const output = execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        `Add-Type -AssemblyName System.IO.Compression.FileSystem; ` +
          `$z = [System.IO.Compression.ZipFile]::OpenRead('${ZIP_PATH}'); ` +
          `$z.Entries | ForEach-Object { $_.FullName }; $z.Dispose()`,
      ],
      { encoding: 'utf8' }
    );
    const entries = output
      .split(/\r?\n/)
      .map((s) => s.trim().replace(/\\/g, '/'))
      .filter(Boolean);

    const p0Html = entries.filter((e) => /\/emails\/p0\/.*\.html$/i.test(e));
    const p1Html = entries.filter((e) => /\/emails\/p1\/.*\.html$/i.test(e));
    const p2Html = entries.filter((e) => /\/emails\/p2\/.*\.html$/i.test(e));

    expect(p0Html).toHaveLength(15);
    expect(p1Html).toHaveLength(14);
    expect(p2Html).toHaveLength(22);
    expect(entries.some((e) => /\/index\.html$/i.test(e))).toBe(true);
    expect(entries.some((e) => /\/README\.md$/i.test(e))).toBe(true);
    expect(entries.some((e) => /\/email-manifest\.json$/i.test(e))).toBe(true);
    expect(entries.some((e) => /\/reports\/accessibility-audit\.md$/i.test(e))).toBe(true);
    expect(entries.some((e) => /node_modules|\.env/i.test(e))).toBe(false);
  });
});
