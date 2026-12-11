const { applyEdits, EDITS } = require('../../scripts/updateProCommissionContent');

describe('updateProCommissionContent.applyEdits', () => {
  const edits = [['Pro takes 4% on these sales.', 'Pro takes 6% on these sales, everything included.']];

  test('rewrites old text to new text', () => {
    const r = applyEdits('Starter takes 12% commission; Pro takes 4% on these sales.', edits);
    expect(r.status).toBe('change');
    expect(r.text).toBe('Starter takes 12% commission; Pro takes 6% on these sales, everything included.');
  });

  test('is idempotent: a second run reports already applied', () => {
    const once = applyEdits('Pro takes 4% on these sales.', edits).text;
    expect(applyEdits(once, edits)).toEqual({ status: 'applied', text: once });
  });

  test('refuses a row whose text changed', () => {
    const r = applyEdits('Pro takes 5% on these sales.', edits);
    expect(r.status).toBe('refuse');
    expect(r.text).toBe('Pro takes 5% on these sales.');
  });

  test('refuses an ambiguous (repeated) match', () => {
    expect(applyEdits('Pro takes 4% on these sales. Pro takes 4% on these sales.', edits).status).toBe('refuse');
  });

  test('every configured edit is idempotent and moves Pro off 4%', () => {
    for (const row of EDITS) {
      for (const [find, replace] of row.edits) {
        expect(replace.includes(find)).toBe(false);
        expect(replace).not.toMatch(/\b4%/);
      }
    }
  });
});
