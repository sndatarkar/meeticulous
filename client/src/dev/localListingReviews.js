const highlights = {
  'demo-resume-portfolio-review': 'We rewrote my project descriptions to show impact instead of listing tools.',
  'code-review': 'Aastha spotted a race condition and showed me how to write a regression test.',
  'mock-interview': 'The follow-up questions felt realistic. I now know where my answers need more detail.',
  'demo-system-design-session': 'We sketched a URL shortener and compared two ways to handle traffic spikes.',
  'ui-component-kit': 'The form components saved me hours on my dashboard prototype.',
  'dsa-tracker': 'The revision schedule helped me revisit problems I had been skipping. I used to start a fresh problem every evening and forget the older ones. Now I can see which patterns still need practice.',
  'switching-to-backend': 'The roadmap helped me pick a first API project for my portfolio.',
  'resume-template-ats': 'My resume finally fits on one page and the headings are easy to scan.',
  'system-design-notes': 'The caching examples made a useful refresher before my interview.',
  'build-your-first-website': 'I started with a blank page and finished with a responsive portfolio.',
  'crack-backend-interview': 'The API design exercises helped me explain my decisions out loud.',
  'system-design-from-scratch': 'The lessons on queues and retries finally made sense when I built the example.',
};

const comments = {
  service: [
    'Aastha tailored the session to my experience and gave me specific next steps. We spent the last few minutes turning my notes into a checklist for the week.',
    'I brought a list of questions and we worked through every one.',
    'Helpful feedback. I would have liked another ten minutes for practice.',
    'I put two of the suggestions into practice the very next day.',
  ],
  product: [
    'Easy to use from day one.',
    'The layout is clean and I found what I needed right away.',
    'Useful overall. A short walkthrough for beginners would help.',
    'I keep coming back to this during my weekly prep.',
  ],
  course: [
    'I could finish a lesson after work and practice before moving on. Having short lessons meant I could keep going even on busy days.',
    'The examples build on each other, so I never felt lost.',
    'I enjoyed the lessons but would love more practice questions at the end.',
    'Aastha explains the tricky parts clearly. I have already revisited two lessons.',
  ],
};

export function hasLocalReviews(username) {
  return import.meta.env.DEV && username === 'aastha-nikhare' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);
}

export function localProfileReviews(username, services, products, courses) {
  if (!hasLocalReviews(username)) return [];
  return Object.entries({ Service: services, Product: products, Course: courses }).flatMap(([kind, items]) =>
    items.flatMap(item => localListingReviews(username, item.slug, kind.toLowerCase()).map(review => ({
      ...review, kind, listing: item.title || item.name,
    })))
  );
}

export function localListingReviews(username, slug, kind, reviews = []) {
  if (!hasLocalReviews(username)) return reviews;

  const career = [
    ['Nikita Rao', 5, 'Aastha answered all my questions and helped me choose between two job offers.'],
    ['Rahul Kapoor', 5, 'Very helpful feedback on my resume and career transition plan.'],
    ['Miku Kumar', 5, 'I left with practical next steps for my career switch and a shortlist of roles to explore.'],
    ['Ananya Shah', 4, 'The portfolio feedback was useful. I would have liked a little more time for interview questions.'],
    ['Dev Patel', 5, 'We mapped out what to learn over the next month and which projects to highlight.'],
  ];
  const messages = slug === 'career-guidance-session-30-min'
    ? career.map(row => row[2])
    : [highlights[slug] || 'Clear, practical and well worth my time.', ...comments[kind]];
  const previewOrder = [
    'ui-component-kit', 'demo-resume-portfolio-review', 'build-your-first-website',
    'career-guidance-session-30-min', 'dsa-tracker', 'mock-interview', 'crack-backend-interview',
    'switching-to-backend', 'code-review', 'system-design-from-scratch', 'resume-template-ats',
    'demo-system-design-session', 'system-design-notes',
  ];
  const offset = Math.max(0, previewOrder.indexOf(slug));
  const guests = ['Anita Beckman', 'Vikram Desai', 'Nisha Rao', 'Nikita Rao', 'Priya Shah',
    'Rahul Kapoor', 'Sahil Roy', 'Neha Jain', 'Arjun Dev', 'Tara Singh', 'Shruti Joshi', 'Miku Kumar', 'Isha Das'];
  const samples = career.map(([name, rating], i) => ({
    id: 'sample-' + slug + '-' + i, profiles: { name: slug === 'career-guidance-session-30-min' ? name : guests[(offset + i * 3) % guests.length] }, rating, comment: messages[i], sample: true,
    created_at: new Date(Date.now() - offset * 3600000 - (1 + i * 2) * 86400000).toISOString(),
  }));
  // Keep every rating filter testable on the local profile.
  const lowerRatings = {
    'code-review': 1, 'mock-interview': 2, 'demo-system-design-session': 3,
    'ui-component-kit': 1, 'dsa-tracker': 2, 'system-design-notes': 3,
    'build-your-first-website': 1, 'crack-backend-interview': 2, 'system-design-from-scratch': 3,
  };
  const low = lowerRatings[slug];
  if (low) {
    samples[4].rating = low;
    samples[4].comment = ['I needed more beginner guidance.', 'I was hoping for more worked examples.', 'A useful starting point, though I wanted more detail.'][low - 1];
  }
  return [...samples, ...(reviews || [])];
}
