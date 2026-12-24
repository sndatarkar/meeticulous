import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// "Calm" was the promise of the old BookASloth brand (founder call 2026-12-24). It must not come
// back as what we promise. Plain uses stay fine: a spa sells calm, a yoga class calms your week.
const SRC = path.resolve(__dirname, '..');
const PUBLIC = path.resolve(__dirname, '../../public');
const BRAND_CALM = /keep your calm|the calm (way|starts|dispatch|economy)|calm by design|\bcalm(er)?,? (\w+,? )?(way|link|platform|dashboard|booking|scheduling|place|clinic|clinics|helpers|software|team|view|hours)\b|stays? calm|calmly/i;
const SKIP = /[\\/](tests|__tests__|dev|admin)[\\/]|blogPosts\.js$|\.test\./; // the blog tells the story of dropping "calm"; admin holds email drafts

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? files(p) : [p];
});

describe('brand voice', () => {
  it('never promises "calm" on the site or its share cards', () => {
    const hits = [...files(SRC).filter((f) => /\.(jsx?|json)$/.test(f) && !SKIP.test(f)), path.join(PUBLIC, 'llms.txt'), path.join(PUBLIC, 'site.webmanifest')]
      .flatMap((f) => fs.readFileSync(f, 'utf-8').split('\n')
        .map((line, i) => ({ line: line.trim(), at: `${path.basename(f)}:${i + 1}` }))
        .filter(({ line }) => !/^(\/\/|\*|\/\*|\{\/\*)/.test(line) && BRAND_CALM.test(line))
        .map(({ line, at }) => `${at}  ${line.slice(0, 120)}`));
    expect(hits).toEqual([]);
  });
});
