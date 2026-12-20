import { describe, it, expect } from 'vitest';
import { articleGraphJsonLd } from '../seo';

describe('articleGraphJsonLd itemList', () => {
  const url = 'https://meeticulous.com/blog/x';
  const types = (g) => g['@graph'].map((n) => n['@type']);

  it('adds an ItemList of the listed items, in order', () => {
    const g = articleGraphJsonLd({ url, headline: 'X', itemList: { name: 'Apps', items: [{ name: 'A', url: `${url}#a` }, { name: 'B', url: '/b' }] } });
    const list = g['@graph'].find((n) => n['@type'] === 'ItemList');
    expect(list.numberOfItems).toBe(2);
    expect(list.itemListElement.map((i) => [i.position, i.name, i.url])).toEqual([[1, 'A', `${url}#a`], [2, 'B', 'https://meeticulous.com/b']]);
  });

  it('emits no ItemList without items', () => {
    expect(types(articleGraphJsonLd({ url, headline: 'X' }))).not.toContain('ItemList');
    expect(types(articleGraphJsonLd({ url, headline: 'X', itemList: { name: 'Apps', items: [] } }))).not.toContain('ItemList');
  });
});
