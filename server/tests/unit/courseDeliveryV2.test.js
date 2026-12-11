/**
 * tests/unit/courseDeliveryV2.test.js
 * v3.247: delivery_mode (watch|online), access_url, free-preview lessons.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), rpc: jest.fn() } }));
jest.mock('../../services/planService', () => ({}));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn().mockResolvedValue({ platformFee: 10, gstRate: 0.18 }) }));
jest.mock('../../services/razorpayConfig', () => ({}));
jest.mock('../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));
jest.mock('../../services/catalogSlug', () => ({ resolveCatalogItem: jest.fn(), UUID_RE: /./ }));

const { supabaseAdmin } = require('../../config/supabase');
const { resolveCatalogItem } = require('../../services/catalogSlug');
const { createCourse, getCoursePublic, getCourseContent } = require('../../controllers/courseController');

const res = () => {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json = jest.fn().mockReturnValue(r);
  return r;
};
const req = (body = {}, params = {}, user = { id: 'host-1' }) => ({ body, params, user });

beforeEach(() => jest.clearAllMocks());

const wireHost = () => supabaseAdmin.from.mockImplementation((table) => {
  if (table === 'profiles') return { select: () => ({ eq: () => ({ single: () => ({ data: { id: 'host-1' } }) }) }) };
  return {};
});

describe('getCoursePublic', () => {
  test('strips video_url except on preview lessons and never sends access_url', async () => {
    wireHost();
    resolveCatalogItem.mockResolvedValue({
      error: null,
      data: {
        id: 'c1', title: 'C', price: 100, delivery_mode: 'online', access_url: 'https://drive/x',
        course_lessons: [
          { id: 'a', title: 'One', video_url: 'https://v/1', is_preview: true, sort_order: 0 },
          { id: 'b', title: 'Two', video_url: 'https://v/2', is_preview: false, sort_order: 1 },
        ],
      },
    });
    const r = res();
    await getCoursePublic(req({}, { username: 'u', slug: 's' }), r);
    const json = r.json.mock.calls[0][0];
    expect(json.course_lessons[0].video_url).toBe('https://v/1');
    expect('video_url' in json.course_lessons[1]).toBe(false);
    expect('access_url' in json).toBe(false);
    expect(json.delivery_mode).toBe('online');
  });

  test('falls back to legacy columns when v3.247 is missing', async () => {
    wireHost();
    resolveCatalogItem
      .mockResolvedValueOnce({ data: null, error: { message: 'column courses.delivery_mode does not exist' } })
      .mockResolvedValueOnce({
        error: null,
        data: { id: 'c1', title: 'C', price: 100, course_lessons: [{ id: 'a', title: 'One', sort_order: 0 }] },
      });
    const r = res();
    await getCoursePublic(req({}, { username: 'u', slug: 's' }), r);
    expect(r.status).not.toHaveBeenCalled();
    const json = r.json.mock.calls[0][0];
    expect(json.delivery_mode).toBe('watch');
    expect('video_url' in json.course_lessons[0]).toBe(false);
  });
});

describe('createCourse delivery', () => {
  const wireCreate = (captured) => supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'courses') return {
      select: () => ({ eq: () => ({ like: () => ({ data: [] }) }) }),
      insert: (p) => { captured.course = p; return { select: () => ({ single: () => ({ data: { id: 'c1', ...p }, error: null }) }) }; },
    };
    if (table === 'course_lessons') return {
      delete: () => ({ eq: () => ({}) }),
      insert: (rows) => { captured.lessons = rows; return {}; },
    };
    return {};
  });

  test('rejects online mode without an https access link', async () => {
    const r = res();
    await createCourse(req({ title: 'X', price: 100, delivery_mode: 'online', access_url: 'drive.google.com/x' }), r);
    expect(r.status).toHaveBeenCalledWith(400);
  });

  test('stores delivery fields and lesson previews', async () => {
    const cap = {};
    wireCreate(cap);
    const r = res();
    await createCourse(req({
      title: 'X', price: 100, delivery_mode: 'online', access_url: 'https://drive.google.com/x',
      lessons: [{ title: 'Intro', video_url: 'https://v/1', is_preview: true }, { title: 'Title only' }],
    }), r);
    expect(r.status).toHaveBeenCalledWith(201);
    expect(cap.course).toMatchObject({ delivery_mode: 'online', access_url: 'https://drive.google.com/x' });
    expect(cap.lessons).toHaveLength(2);
    expect(cap.lessons[0]).toMatchObject({ is_preview: true });
    expect(cap.lessons[1]).toMatchObject({ title: 'Title only', video_url: '', is_preview: false });
  });
});

describe('getCourseContent', () => {
  test('returns access_url and the buyer google email to a paid buyer', async () => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => ({ data: { host_id: 'someone' } }),
            single: () => ({ data: { id: 'c1', title: 'C', delivery_mode: 'online', access_url: 'https://drive/x', course_lessons: [] }, error: null }),
          }),
        }),
      };
      if (table === 'course_purchases') return {
        select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ limit: () => ({ maybeSingle: () => ({ data: { id: 'p1', buyer_google_email: 'b@gmail.com' } }) }) }) }) }) }),
      };
      return {};
    });
    const r = res();
    await getCourseContent(req({}, { id: 'c1' }, { id: 'buyer-1' }), r);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({
      delivery_mode: 'online', access_url: 'https://drive/x', google_email: 'b@gmail.com',
    }));
  });
});
