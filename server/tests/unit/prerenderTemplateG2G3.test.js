// Audit G-2 / G-3 (template level only — host data is never written):
// no summary line that just repeats the title, "More from {host}" internal links,
// service durations and quoted reviews in the host shell.
jest.mock('../../controllers/hostController', () => ({ buildHostProfile: jest.fn() }));
jest.mock('../../controllers/serviceController', () => ({ buildPublicServiceByProfileAndSlug: jest.fn() }));

const { buildHostProfile } = require('../../controllers/hostController');
const { buildPublicServiceByProfileAndSlug } = require('../../controllers/serviceController');
const { renderServiceMeta, renderProfileMeta } = require('../../controllers/prerenderController');
const { serviceDescription, serviceSummary } = require('../../services/seo/catalogSeo');

const fakeRes = () => ({ status: jest.fn().mockReturnThis(), set: jest.fn(), send: jest.fn(), redirect: jest.fn() });

describe('serviceSummary / serviceDescription (G-3)', () => {
  test('a short description that only repeats the title is dropped', () => {
    const svc = { title: 'Code review', short_description: 'Code review', price: 0, duration: 30 };
    expect(serviceSummary(svc)).toBe('');
    expect(serviceDescription({ service: svc, vendor: { name: 'Asha' } })).not.toMatch(/Code review\. Code review/);
  });
  test('falls back to the description, and keeps a real summary', () => {
    expect(serviceSummary({ title: 'SEO culsantancy', short_description: 'Seo culsantancy.', description: 'A 30-minute audit of your site.' }))
      .toBe('A 30-minute audit of your site.');
    expect(serviceSummary({ title: 'Mock', short_description: 'Full-loop mock with feedback' })).toBe('Full-loop mock with feedback');
  });
});

describe('service shell', () => {
  test('lists "More from {host}" with links, no duplicated title line', async () => {
    buildPublicServiceByProfileAndSlug.mockResolvedValueOnce({
      payload: {
        service: { title: 'Code review', slug: 'code', short_description: 'Code review', price: 0, duration: 30, is_indexable: true },
        vendor: { username: 'asha', name: 'Asha Rao' },
        reviews: [],
        moreServices: [{ title: 'Mock Interview', slug: 'mock', price: 1499, duration: 60, meeting_mode: 'online' }],
      },
    });
    const res = fakeRes();
    await renderServiceMeta({ params: { username: 'asha', serviceSlug: 'code' } }, res);
    const html = res.send.mock.calls[0][0];
    expect(html).toContain('<h2>More from Asha Rao</h2>');
    expect(html).toContain('<a href="https://meeticulous.com/asha/mock">Mock Interview</a> — 60 min · Online · ₹1,499');
    expect(html).not.toContain('<p>Code review</p>');
  });
});

describe('host shell (G-2)', () => {
  test('service durations and quoted review text are rendered', async () => {
    buildHostProfile.mockResolvedValueOnce({
      payload: {
        host: { username: 'asha', name: 'Asha Rao', profession: 'Software Engineer', is_indexable: true },
        services: [{ title: 'Mock Interview', slug: 'mock', price: 1499, duration: 60 }],
        reviews: [{ rating: 5, comment: 'Showed up prepared and did not waste the hour.' }],
        avgRating: 5,
      },
    });
    const res = fakeRes();
    await renderProfileMeta({ params: { username: 'asha' } }, res);
    const html = res.send.mock.calls[0][0];
    expect(html).toContain('Mock Interview</a> — ₹1,499 · 60 min');
    expect(html).toContain('“Showed up prepared and did not waste the hour.”');
  });
});
