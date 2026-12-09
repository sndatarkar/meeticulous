import { describe, it, expect } from 'vitest';
import { productGraphJsonLd, courseGraphJsonLd } from '../seo.js';

// Audit G-5: spec facts in Product / Course schema, from real fields only.
const node = (g, t) => g['@graph'].find((n) => n['@type'] === t);

describe('catalog schema specs', () => {
  it('Product carries Format + Delivery', () => {
    const p = node(productGraphJsonLd({ product: { title: 'Notes', slug: 'notes', type: 'pdf', price: 699 }, username: 'asha' }), 'Product');
    expect(p.additionalProperty).toEqual([
      { '@type': 'PropertyValue', name: 'Format', value: 'PDF' },
      { '@type': 'PropertyValue', name: 'Delivery', value: 'Instant download' },
    ]);
  });

  it('Course lists its lessons as syllabusSections, and none when there are none', () => {
    const c = node(courseGraphJsonLd({ course: { title: 'SD', slug: 'sd', price: 0, course_lessons: [{ title: 'Intro' }, { title: 'Caching' }] }, username: 'asha' }), 'Course');
    expect(c.syllabusSections.map((s) => s.name)).toEqual(['Intro', 'Caching']);
    const empty = node(courseGraphJsonLd({ course: { title: 'SD', slug: 'sd', price: 0 }, username: 'asha' }), 'Course');
    expect(empty.syllabusSections).toBeUndefined();
  });
});
