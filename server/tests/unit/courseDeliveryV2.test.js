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
const { createCourse, updateCourse, getMyCourses, getCoursePublic, getCourseContent } = require('../../controllers/courseController');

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

const MISSING = { message: 'column courses.delivery_mode does not exist' };

describe('v3.247 missing-column handling', () => {
  const coursesTable = (insertImpl) => supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'courses') return {
      select: () => ({ eq: () => ({ like: () => ({ data: [] }) }) }),
      insert: insertImpl,
    };
    return { delete: () => ({ eq: () => ({}) }), insert: () => ({}) };
  });

  test('createCourse: online + missing columns -> 503, no retry', async () => {
    const insert = jest.fn(() => ({ select: () => ({ single: () => ({ data: null, error: MISSING }) }) }));
    coursesTable(insert);
    const r = res();
    await createCourse(req({ title: 'X', price: 1, delivery_mode: 'online', access_url: 'https://d/x' }), r);
    expect(r.status).toHaveBeenCalledWith(503);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  test('createCourse: watch + missing columns -> silent retry without delivery fields', async () => {
    const calls = [];
    coursesTable((p) => { calls.push(p); return { select: () => ({ single: () => (calls.length === 1 ? { data: null, error: MISSING } : { data: { id: 'c1', ...p }, error: null }) }) }; });
    const r = res();
    await createCourse(req({ title: 'X', price: 1 }), r);
    expect(r.status).toHaveBeenCalledWith(201);
    expect('delivery_mode' in calls[1]).toBe(false);
  });

  test('updateCourse: online + missing columns -> 503', async () => {
    const update = jest.fn(() => ({ eq: () => ({ eq: () => ({ select: () => ({ single: () => ({ data: null, error: MISSING }) }) }) }) }));
    supabaseAdmin.from.mockImplementation(() => ({ update }));
    const r = res();
    await updateCourse(req({ delivery_mode: 'online', access_url: 'https://d/x' }, { id: 'c1' }), r);
    expect(r.status).toHaveBeenCalledWith(503);
    expect(update).toHaveBeenCalledTimes(1);
  });

  test('replaceLessons retries without is_preview on a missing column', async () => {
    const inserts = [];
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return {
        select: () => ({ eq: () => ({ like: () => ({ data: [] }) }) }),
        insert: (p) => ({ select: () => ({ single: () => ({ data: { id: 'c1', ...p }, error: null }) }) }),
      };
      return { delete: () => ({ eq: () => ({}) }), insert: (rows) => { inserts.push(rows); return inserts.length === 1 ? { error: { message: 'Could not find the is_preview column' } } : {}; } };
    });
    const r = res();
    await createCourse(req({ title: 'X', price: 1, lessons: [{ title: 'A', is_preview: true }] }), r);
    expect(r.status).toHaveBeenCalledWith(201);
    expect('is_preview' in inserts[1][0]).toBe(false);
  });

  test('replaceLessons: a real insert error surfaces as 500 (no silent loss)', async () => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return {
        select: () => ({ eq: () => ({ like: () => ({ data: [] }) }) }),
        insert: (p) => ({ select: () => ({ single: () => ({ data: { id: 'c1', ...p }, error: null }) }) }),
      };
      return { delete: () => ({ eq: () => ({}) }), insert: () => ({ error: { message: 'boom' } }) };
    });
    const r = res();
    await createCourse(req({ title: 'X', price: 1, lessons: [{ title: 'A' }] }), r);
    expect(r.status).toHaveBeenCalledWith(500);
  });
});

describe('updateCourse partial delivery merge', () => {
  const wire = (stored, captured) => supabaseAdmin.from.mockImplementation(() => ({
    select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: () => ({ data: stored }) }) }) }),
    update: (u) => { captured.u = u; return { eq: () => ({ eq: () => ({ select: () => ({ single: () => ({ data: { id: 'c1', ...u }, error: null }) }) }) }) }; },
  }));

  test('PUT {access_url} on an online course stays online', async () => {
    const cap = {};
    wire({ delivery_mode: 'online', access_url: 'https://old' }, cap);
    const r = res();
    await updateCourse(req({ access_url: 'https://new' }, { id: 'c1' }), r);
    expect(cap.u).toMatchObject({ delivery_mode: 'online', access_url: 'https://new' });
  });

  test('PUT {delivery_mode:online} uses the stored link', async () => {
    const cap = {};
    wire({ delivery_mode: 'watch', access_url: 'https://stored' }, cap);
    const r = res();
    await updateCourse(req({ delivery_mode: 'online' }, { id: 'c1' }), r);
    expect(cap.u).toMatchObject({ delivery_mode: 'online', access_url: 'https://stored' });
  });
});

describe('legacy fallbacks and payload hygiene', () => {
  test('non-http preview video_url is stripped from the public payload', async () => {
    wireHost();
    resolveCatalogItem.mockResolvedValue({ error: null, data: { id: 'c1', price: 1, course_lessons: [{ id: 'a', title: 'A', video_url: 'javascript:alert(1)', is_preview: true, sort_order: 0 }] } });
    const r = res();
    await getCoursePublic(req({}, { username: 'u', slug: 's' }), r);
    expect('video_url' in r.json.mock.calls[0][0].course_lessons[0]).toBe(false);
  });

  test('getCoursePublic fallback fires through the real resolveCatalogItem', async () => {
    resolveCatalogItem.mockImplementation(jest.requireActual('../../services/catalogSlug').resolveCatalogItem);
    const cols = [];
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'profiles') return { select: () => ({ eq: () => ({ single: () => ({ data: { id: 'host-1' } }) }) }) };
      return { select: (c) => {
        cols.push(c);
        const q = { eq: () => q, maybeSingle: () => (c.includes('delivery_mode') ? { data: null, error: MISSING } : { data: { id: 'c1', price: 1, course_lessons: [] }, error: null }) };
        return q;
      } };
    });
    const r = res();
    await getCoursePublic(req({}, { username: 'u', slug: 's' }), r);
    expect(cols).toHaveLength(2);
    expect(r.json.mock.calls[0][0].delivery_mode).toBe('watch');
  });

  test('getMyCourses falls back to legacy lesson columns', async () => {
    const sel = [];
    supabaseAdmin.from.mockImplementation(() => ({
      select: (c) => { sel.push(c); return { eq: () => ({ order: () => (c.includes('is_preview') ? { data: null, error: { message: 'column course_lessons.is_preview does not exist' } } : { data: [], error: null }) }) }; },
    }));
    const r = res();
    await getMyCourses(req(), r);
    expect(sel).toHaveLength(2);
    expect(r.status).not.toHaveBeenCalled();
  });

  test('getCourseContent: hasAccess falls back to id-only select on missing buyer_google_email', async () => {
    const cols = [];
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return { select: () => ({ eq: () => ({
        maybeSingle: () => ({ data: { host_id: 'x' } }),
        single: () => ({ data: { id: 'c1', course_lessons: [] }, error: null }),
      }) }) };
      return { select: (c) => { cols.push(c); const q = { eq: () => q, limit: () => q, maybeSingle: () => (c.includes('buyer_google_email') ? { data: null, error: { message: 'column course_purchases.buyer_google_email does not exist' } } : { data: { id: 'p1' } }) }; return q; } };
    });
    const r = res();
    await getCourseContent(req({}, { id: 'c1' }, { id: 'b' }), r);
    expect(r.status).not.toHaveBeenCalled();
    expect(r.json.mock.calls[0][0].google_email).toBeNull();
  });

  test('getCourseContent: a non-missing-column purchase error is a 500, not a false 403', async () => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return { select: () => ({ eq: () => ({ maybeSingle: () => ({ data: { host_id: 'x' } }) }) }) };
      return { select: () => { const q = { eq: () => q, limit: () => q, maybeSingle: () => ({ data: null, error: { message: 'connection reset' } }) }; return q; } };
    });
    const r = res();
    await getCourseContent(req({}, { id: 'c1' }, { id: 'b' }), r);
    expect(r.status).toHaveBeenCalledWith(500);
  });
});
