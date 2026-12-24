const { computeIndexable } = require('../../../services/community/indexable');
const b = (n) => 'a'.repeat(n);
const base = { status: 'visible', kind: 'thread', format: 'text', body: '', otherVisibleReplies: 0, visibleReplies: 0 };
test.each([
  [{ body: b(200) }, true],
  [{ body: b(50) }, false],
  [{ body: b(50), otherVisibleReplies: 1 }, true],
  [{ kind: 'post', body: b(139), visibleReplies: 1 }, false],
  [{ kind: 'post', body: b(139), visibleReplies: 2 }, true],
  [{ kind: 'post', body: b(140) }, true],
  [{ kind: 'post', format: 'announcement', body: 'x' }, true],
  [{ kind: 'post', format: 'slot_drop', body: 'x' }, true],
  [{ kind: 'post', format: 'question', body: 'x' }, false],
  [{ kind: 'post', format: 'question', body: 'x', accepted_comment_id: 'c' }, true],
  [{ status: 'removed', body: b(500) }, false],
  [{ status: 'hidden', body: b(500) }, false],
  [{ body: b(500), authorBanned: true }, false],
  [{ kind: 'post', format: 'announcement', authorBanned: true }, false],
  [{ kind: 'post', format: 'announcement', slug: 'drop-dead-cdn-pr-38', body: b(300) }, false],
  [{ kind: 'post', format: 'announcement', slug: 'shipped-pr-475', body: b(127) }, false],
  [{ kind: 'post', format: 'announcement', slug: 'shipped-pr-475', visibleReplies: 2 }, true],
  [{ kind: 'post', format: 'text', slug: 'tithi-2026-12-28-tip', body: b(300) }, false],
  [{ kind: 'post', format: 'poll', slug: 'tithi-2026-12-29-talk', body: b(300), visibleReplies: 2 }, true],
  [{ kind: 'post', format: 'announcement', slug: 'pr-review-tips' }, true],
])('%j -> %s', (o, want) => expect(computeIndexable({ ...base, ...o })).toBe(want));
