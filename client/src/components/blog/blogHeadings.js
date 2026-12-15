// The post's section headings, in order: one source for the on-page ids and the
// "On this page" list. An FAQ block carries its own heading (see Block in BlogPost),
// unless the post already wrote one right above it.
export const headingsOf = (body) => {
  const used = new Set();
  return (Array.isArray(body) ? body : []).flatMap((b, index) => {
    const faqTitle = Array.isArray(b?.faq) ? b.faqTitle || (body[index - 1]?.h2 ? null : 'Common questions') : null;
    const text = b?.h2 || faqTitle;
    if (!text) return [];
    const slug = String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `section-${index + 1}`;
    let id = slug;
    for (let n = 2; used.has(id); n++) id = `${slug}-${n}`;
    used.add(id);
    // The list numbers its own rows, so "1. Pick a niche" must not read "1. 1. Pick…".
    return [{ index, id, label: String(text).replace(/^\d+[.)]\s*/, '') }];
  });
};
