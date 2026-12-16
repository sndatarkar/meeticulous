import cover from './web-foundations.svg';

export const sampleCourse = {
  id: 'local-web-foundations', slug: 'web-foundations',
  title: 'Build Your First Website',
  description: 'Turn a blank browser tab into a responsive portfolio with HTML, CSS and JavaScript.',
  thumbnail_url: cover,
  price: 499, compare_price: 999, delivery_mode: 'watch',
  profiles: { name: 'Studio Demo', profession: 'Web development instructor', bio: 'A sample teaching profile for hands-on web projects. This learning path features public tutorials by Programming with Mosh and freeCodeCamp.' },
  lesson_count: 3,
  course_lessons: [
    { id: 'html', sort_order: 0, title: 'HTML essentials with Programming with Mosh', video_url: 'https://www.youtube.com/watch?v=qz0aGYrrlhU', is_preview: true },
    { id: 'css', sort_order: 1, title: 'CSS from the ground up with freeCodeCamp', video_url: 'https://www.youtube.com/watch?v=OXGznpKZ_sA', is_preview: true },
    { id: 'js', sort_order: 2, title: 'JavaScript basics with Programming with Mosh', video_url: 'https://www.youtube.com/watch?v=W6NZfCO5SIk', is_preview: true },
  ],
  public_details: {
    language: 'English', lesson_minutes: [60, 665, 48],
    overview: '<p>Build a one-page portfolio as you follow three public tutorials. Start with your name, a short introduction and a link to a project you are proud of.</p><p><strong>Your final challenge</strong></p><p>Style the project as a card, test it on a narrow screen and add a button that switches between light and dark colours.</p>',
    outcomes: ['Structure a page with semantic HTML', 'Create responsive layouts using CSS', 'Handle button clicks with JavaScript'],
    included_items: ['Three video tutorials', 'A portfolio project brief', 'A mobile layout exercise'],
    audience: ['First-time developers', 'Designers learning to code'],
    prerequisites: ['A laptop with a modern browser', 'A text editor such as VS Code'],
    important_note: 'This is a local demonstration. All three videos are free to preview on YouTube. The prices are examples and checkout is disabled.',
    faqs: [
      { question: 'Do I need coding experience?', answer: 'No. Begin with the HTML lesson and write your first page alongside the instructor.' },
      { question: 'How should I pace the CSS lesson?', answer: 'Use the chapter markers to split it into short sessions. Try each layout technique on your portfolio before moving on.' },
      { question: 'How do I check my finished project?', answer: 'Open your page on a phone and a laptop. Check that the project link works, the text fits and the theme button responds.' },
    ],
  },
};
