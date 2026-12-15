// Founder rule (2026-12-15, BRAND_RULES "Interaction"): nothing is ever drawn around a
// checkbox or radio. The app-wide text-field focus ring once leaked onto them.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => fs.readFileSync(path.resolve(__dirname, '../../..', p), 'utf8').replace(/\r\n/g, '\n');

describe('checkbox and radio focus', () => {
  it('the app-wide ring is switched off for them', () => {
    const rule = read('client/src/index.css').match(/input:is\(\[type="checkbox"\], \[type="radio"\]\):focus \{([^}]*)\}/)?.[1] || '';
    expect(rule).toContain('outline: none');
    expect(rule).toContain('box-shadow: none');
  });

  it.each(['client/src/styles/brand.css', 'design-system/components/components.css'])('the kit checkbox in %s draws no ring', (file) => {
    const rules = read(file).split('\n').filter((l) => l.startsWith('.mt-check') && /focus/.test(l));
    expect(rules.length).toBeGreaterThan(0);
    expect(rules.join('\n')).not.toMatch(/box-shadow|outline/);
  });
});
