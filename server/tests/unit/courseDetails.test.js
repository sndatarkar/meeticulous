const parse = require('../../utils/courseDetails');
test('legacy edits leave course details alone and clearing is explicit', () => {
  expect(parse(undefined)).toEqual({});
  expect(parse(null)).toEqual({ value: null });
});
test('only public fields survive', () => {
  expect(parse({ video_url: 'hidden', outcomes: [' Demo '], lesson_minutes: [5, null],
    faqs: [{question:'Q', answer:'A', access_url:'hidden'}] }, [{}, {}]).value)
    .toEqual({ outcomes:['Demo'], lesson_minutes:[5, null], faqs:[{question:'Q', answer:'A'}] });
});
test.each([{faqs:[{question:'Q'}]}, {lesson_minutes:[0]}, {lesson_minutes:[1, 2]}, {language:42}, {included_items:['  ']}])('rejects malformed fields %j', raw => {
  expect(parse(raw, [{}]).error).toBeTruthy();
});
