// The Explore hub is wired in several places that nothing else ties together:
// router, edge redirects, prerender list, homepage search action.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import fs from 'node:fs';
import path from 'node:path';
import { OPEN_TYPES } from '../config/exploreTypes';
import ToExplore from '../components/explore/ToExplore';

const read = file => fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');
const app = read('src/App.jsx');

describe('Explore hub wiring', () => {
  it.each(OPEN_TYPES)('%s has a route and a prerender entry', type => {
    expect(app).toContain(`path="/explore/${type}"`);
    expect(read('scripts/prerender.mjs')).toContain(`'/explore/${type}'`);
  });

  it.each(['/find', '/search'])('%s redirects to /explore: temporary, exact path only', source => {
    const { redirects } = JSON.parse(read('vercel.json'));
    expect(redirects.filter(rule => rule.source === source)).toEqual([{ source, destination: '/explore', statusCode: 302 }]);
    expect(app).toContain(`path="${source}" element={<ToExplore />}`);
  });

  it('an in-app link to an old page keeps its query', () => {
    const Where = () => { const { pathname, search } = useLocation(); return <p>{pathname + search}</p>; };
    render(
      <MemoryRouter initialEntries={['/find?q=x&utm_source=y']}>
        <Routes><Route path="/find" element={<ToExplore />} /><Route path="*" element={<Where />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('/explore?q=x&utm_source=y')).toBeTruthy();
  });

  it('the homepage search action points at a page that reads it', () => {
    expect(read('src/pages/Home.jsx')).toContain('/explore?q={search_term_string}');
  });
});
