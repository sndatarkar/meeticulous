// AnalyticsBridge sends one page view per address. A page that sends its own makes that
// visit count twice in every tool.
import { readdirSync, readFileSync } from 'node:fs';
import { it, expect } from 'vitest';

it('only AnalyticsBridge calls analytics.page()', () => {
  const callers = readdirSync('src', { recursive: true })
    .filter((f) => /\.jsx?$/.test(f) && !/\.test\.jsx?$/.test(f))
    .filter((f) => /\banalytics\??\.page\s*(\?\.)?\(/.test(readFileSync(`src/${f}`, 'utf8').replace(/^\s*\/\/.*$/gm, '')));
  expect(callers.map((f) => f.split(/[\\/]/).pop())).toEqual(['AnalyticsBridge.jsx']);
});
