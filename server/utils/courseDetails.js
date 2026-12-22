const textLimits = { overview: 20000, language: 80, important_note: 2000 };
const lists = ['outcomes', 'included_items', 'audience', 'prerequisites'];

// Only allow public display fields. Never copy a lesson object or access link.
function parseCourseDetails(raw, lessons) {
  if (raw === undefined) return {};
  if (raw === null) return { value: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { error: 'Invalid course details.' };
  const value = {};
  for (const [key, max] of Object.entries(textLimits)) {
    const text = raw[key] ?? '';
    if (typeof text !== 'string' || text.length > max) return { error: 'Check the length of your course details.' };
    if (text.trim()) value[key] = text.trim();
  }
  for (const key of lists) {
    const items = raw[key] ?? [];
    if (!Array.isArray(items) || items.length > 50 || items.some(s => typeof s !== 'string' || !s.trim() || s.length > 300))
      return { error: 'Use up to 50 items per list, each up to 300 characters.' };
    if (items.length) value[key] = items.map(s => s.trim());
  }
  const faqs = raw.faqs ?? [];
  if (!Array.isArray(faqs) || faqs.length > 15 || faqs.some(f =>
    typeof f?.question !== 'string' || !f.question.trim() || f.question.length > 240 ||
    typeof f?.answer !== 'string' || !f.answer.trim() || f.answer.length > 2000))
    return { error: 'Complete each FAQ question and answer (up to 15 FAQs).' };
  if (faqs.length) value.faqs = faqs.map(f => ({ question: f.question.trim(), answer: f.answer.trim() }));
  const minutes = raw.lesson_minutes ?? [];
  if (!Array.isArray(minutes) || (minutes.length && minutes.length !== lessons?.length) ||
      minutes.some(n => n !== null && (!Number.isInteger(n) || n < 1 || n > 1440)))
    return { error: 'Lesson durations must be whole minutes between 1 and 1440.' };
  if (minutes.some(Boolean)) value.lesson_minutes = minutes;
  return { value: Object.keys(value).length ? value : null };
}

module.exports = parseCourseDetails;
