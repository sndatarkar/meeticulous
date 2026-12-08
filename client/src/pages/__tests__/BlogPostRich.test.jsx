import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { rich } from '../BlogPost';

const html = (text) => renderToStaticMarkup(<MemoryRouter>{rich(text, '#000')}</MemoryRouter>);

describe('rich', () => {
  it('renders <b> as strong, not literal tags', () => {
    const out = html('<b>You make it once.</b> Then sell it.');
    expect(out).toContain('<strong>You make it once.</strong> Then sell it.');
    expect(out).not.toContain('&lt;b&gt;');
  });

  it('keeps links working inside and beside bold', () => {
    const out = html('<b>See [pricing](/pricing)</b> or [GST](https://gst.gov.in).');
    expect(out).toContain('<strong>See <a');
    expect(out).toContain('href="/pricing"');
    expect(out).toContain('href="https://gst.gov.in"');
  });

  it('passes plain text through untouched', () => {
    expect(rich('plain', '#000')).toBe('plain');
  });
});
