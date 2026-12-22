import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import ThreadArt from '../ThreadArt';
import { DRAWINGS, LOOPS, SCENES, layout, sceneFor, threadPath } from '../threadScenes';

const SIZES = [
  ['small phone', { width: 360, height: 160, phone: true }],
  ['phone', { width: 390, height: 263, phone: true }],
  ['tablet', { width: 768, height: 360, phone: false }],
  ['laptop', { width: 1280, height: 128, phone: false }],
  ['wide screen', { width: 1920, height: 345, phone: false }],
];

describe('threadScenes', () => {
  it('every drawing is one line, from the left edge of its box to the right', () => {
    for (const [name, { line }] of Object.entries(DRAWINGS)) {
      expect([name, line[0][0], line.at(-1)[0]]).toEqual([name, 0, 300]);
      expect(line.flat().some(Number.isNaN), name).toBe(false);
    }
    for (const scene of [...SCENES, LOOPS]) expect(DRAWINGS[scene.left] && DRAWINGS[scene.right]).toBeTruthy();
  });

  it.each([
    ['SEO consultation', 'to fix your SEO'], ['System design', 'to learn system design'], ['mock interview in Nagpur', 'to prep your interview'],
    ['CV', 'to polish your resume'], ['AI', 'to build your chatbot'], ['Yoga', 'to calm your week'], ['wedding photographer', 'to take your photos'],
  ])('typing "%s" brings up "%s"', (words, line) => expect(sceneFor(words).line).toBe(line));

  it('never claims a topic the words are not about', () => {
    for (const words of ['interior design', 'email marketing', 'painting', 'discover', 'tax filing']) expect(sceneFor(words)).toBe(LOOPS);
    expect(sceneFor('  a ')).toBeNull();
    expect(sceneFor('')).toBeNull();
  });

  it.each(SIZES)('on a %s the drawings stay on screen, apart, and clear of the search box', (_name, size) => {
    const at = layout(size);
    expect(at.leftX).toBeGreaterThan(0);
    expect(at.leftX + at.size).toBeLessThan(at.rightX);
    expect(at.rightX + at.size).toBeLessThan(size.width);
    const aboveSpace = at.size * 0.95 > at.base;
    if (aboveSpace) expect(at.leftX + at.size).toBeLessThanOrEqual((size.width - 680) / 2);
    for (const scene of [...SCENES, LOOPS]) expect(threadPath(scene, at)).toMatch(/^M-40\.0 [-\d. CLQ]+$/);
  });
});

describe('<ThreadArt>', () => {
  afterEach(() => vi.restoreAllMocks());

  it('draws the new scene and lets the old line go, keeping its shape', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 1280, height: 240, top: 0 });
    const { container, rerender } = render(<ThreadArt scene={SCENES[0]} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    const first = container.querySelector('.xh-line').getAttribute('d');
    expect(first).toBe(threadPath(SCENES[0], layout({ width: 1280, height: 240 })));

    rerender(<ThreadArt scene={SCENES[1]} />);
    const [old, now] = container.querySelectorAll('.xh-line');
    expect(old.classList).toContain('xh-line--out');
    expect(old.getAttribute('d')).toBe(first);
    expect(now.getAttribute('d')).not.toBe(first);
    expect(container.querySelectorAll('.xh-dot')).toHaveLength(3); // the laptop's

    rerender(<ThreadArt scene={SCENES[2]} />);
    expect(container.querySelectorAll('.xh-line')).toHaveLength(2); // never more than one leaving
  });
});
