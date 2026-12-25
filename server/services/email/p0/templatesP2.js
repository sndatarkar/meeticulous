/**
 * server/services/email/p0/templatesP2.js
 *
 * Complete P2 Email Inventory (P2-01 through P2-22):
 * Products Remembering (Digital Products & Resources), Courses, Competitor
 * Switcher Campaigns, Commercial & Upgrade Lifecycle, and Long-Term Retention.
 *
 * - P2-16 & P2-17 use System B (Transactional) because they are billing /
 *   subscription status notifications.
 * - All other P2 campaigns use System A (Brand / Lifecycle) with unsubscribe
 *   links and strict suppression against active P0 onboarding journeys.
 */
'use strict';

const {
  EmailEyebrow,
  EmailHero,
  EmailIllustration,
  EmailAction,
  EmailFeatureSteps,
  EmailMetricRow,
  EmailPaymentSummary,
  EmailNotice,
  EmailParagraph,
  EmailHelp,
} = require('./components');
const { renderLifecycleLayout, renderTransactionalLayout } = require('./layouts');
const { tokens } = require('./tokens');
const { interpolate } = require('./templates');

const W = tokens.legal.websiteUrl;

const P2_TEMPLATES = [
  // ═══════════════════════════════════════════════════════════════════════════
  // A. PRODUCTS REMEMBERING (Grounded in Meeticulous Digital Products)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P2-01',
    priority: 'P2',
    name: 'Introducing Products Remembering',
    eventKey: 'P2_PRODUCTS_REMEMBERING_INTRO',
    system: 'lifecycle',
    category: 'products',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Digital products exist in server/controllers/productController.js and client/src/pages/ProductPurchase.jsx; dedicated "Products Remembering" lifecycle drip trigger is a future integration.',
    subjectBank: {
      primary: 'Great sessions deserve something guests can keep.',
      alternatives: [
        'Introducing Products Remembering on Meeticulous',
        'Turn your best session advice into reusable guides',
      ],
      preheader: 'Pair checklists, templates, and follow-up guides right alongside your booking page.',
      emotionalTone: 'Thoughtful, practical, product-led',
      rationale: 'Connects directly to the host experience: guests forget 80% of a call unless they have a crisp takeaway.',
    },
    timing: {
      triggerEvent: 'Active host completed >= 5 bookings and has 0 digital products published',
      recipientType: 'Host',
      eligibility: 'Published host, P0 onboarding complete, products_count === 0, subscribed to lifecycle mail',
      sendingDelay: '30 days after first completed booking',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'Suppress if host is still in P0 onboarding, already has a product live, or unsubscribed',
      duplicatePrevention: 'Idempotency key: p2_products_intro:<vendor_id>',
      sequencePosition: 'P2 Products Remembering — Message 1 of 4',
      expectedAction: 'Explore digital products in host dashboard',
    },
    placeholders: ['first_name', 'products_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      products_url: `${W}/dashboard/products`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Products remembering', sequence: '01 of 04' }) +
        EmailHero({
          headline: `Help clients remember what you taught, ${d.first_name}.`,
          subtext:
            'You probably explain the same frameworks, checklists, and next steps on half your calls. Now you can publish digital products right on your Meeticulous page so guests leave with something they can actually reuse.',
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'rupy-proud',
          alt: 'Rupy proud of your digital products and UPI payouts',
          eyebrow: 'Bookings + digital products, one link',
          caption: 'Upload a PDF checklist, Notion template, or worksheet once — Meeticulous handles UPI payment and instant delivery.',
        }) +
        EmailAction({
          label: 'Create your first resource',
          url: d.products_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you host active sessions on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Help clients remember what you taught, ${d.first_name}.`,
        '',
        'Publish checklists, templates, and follow-up guides right on your Meeticulous page.',
        `Create your first resource: ${d.products_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-02',
    priority: 'P2',
    name: 'A smarter way to remember',
    eventKey: 'P2_PRODUCTS_REMEMBERING_WORKFLOW',
    system: 'lifecycle',
    category: 'products',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: workflow education email 5 days after P2-01 for hosts who have not yet published a product.',
    subjectBank: {
      primary: 'Three resources hosts turn into products in 15 minutes.',
      alternatives: [
        'A smarter way to package your session notes',
        'You already wrote your first digital product',
      ],
      preheader: 'Session prep sheets, post-call checklists, and starter templates already sit in your Google Drive.',
      emotionalTone: 'Inspiring, grounded, low-effort',
      rationale: 'Removes the "I have to write a 100-page ebook" blocker by pointing to notes hosts already have.',
    },
    timing: {
      triggerEvent: '5 days after P2-01 with products_count === 0',
      recipientType: 'Host',
      eligibility: 'Received P2-01 AND still has 0 published products AND subscribed',
      sendingDelay: '5 days after P2-01',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'Suppress immediately once host publishes any digital product or unsubscribes',
      duplicatePrevention: 'Idempotency key: p2_products_workflow:<vendor_id>',
      sequencePosition: 'P2 Products Remembering — Message 2 of 4',
      expectedAction: 'Draft a checklist or guide in dashboard',
    },
    placeholders: ['first_name', 'products_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      products_url: `${W}/dashboard/products`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Products remembering', sequence: '02 of 04' }) +
        EmailHero({
          headline: `You do not need a 90-page ebook, ${d.first_name}.`,
          subtext:
            'The highest-performing digital products on Meeticulous are short, practical tools guests can open and use in five minutes.',
          variant: 'lifecycle',
        }) +
        EmailFeatureSteps({
          title: 'Three formats that work right away',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'A 1-page session prep sheet',
              description: 'Helps guests arrive prepared and remember the exact questions to bring.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'A post-call action checklist',
              description: 'Turns a 45-minute conversation into a repeatable 30-day plan.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'A ready-to-copy template',
              description: 'Spreadsheets, scripts, or review rubrics you already use with clients.',
            },
          ],
        }) +
        EmailAction({
          label: 'Upload a resource',
          url: d.products_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Products',
        contextIcon: 'credit-card',
        bodyHtml,
        reason: 'You received this workflow note as an active Meeticulous host.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `You do not need a 90-page ebook, ${d.first_name}.`,
        '',
        '1. A 1-page session prep sheet.',
        '2. A post-call action checklist.',
        '3. A ready-to-copy template.',
        '',
        `Upload a resource: ${d.products_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-03',
    priority: 'P2',
    name: 'Your Products Remembering journey',
    eventKey: 'P2_PRODUCTS_REMEMBERING_JOURNEY',
    system: 'lifecycle',
    category: 'products',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: fires after a host publishes their first digital product via productController.js.',
    subjectBank: {
      primary: 'Your resource "{{product_name}}" is live.',
      alternatives: [
        'Nice work — your first digital product is ready to share',
        'Now let your booking page sell while you sleep',
      ],
      preheader: 'Share "{{product_name}}" with past guests or mention it at the end of your next call.',
      emotionalTone: 'Warm, encouraging, tactical',
      rationale: 'Names the actual published product and suggests the easiest distribution channel.',
    },
    timing: {
      triggerEvent: 'Host publishes their first digital product',
      recipientType: 'Host',
      eligibility: 'products_count >= 1 AND subscribed to lifecycle mail',
      sendingDelay: '2 hours after product publish',
      timezoneRules: '09:00–20:00 host local timezone',
      suppressionConditions: 'Suppress if product was unpublished or host unsubscribed',
      duplicatePrevention: 'Idempotency key: p2_products_journey:<vendor_id>:<product_id>',
      sequencePosition: 'P2 Products Remembering — Message 3 of 4',
      expectedAction: 'Share product link with guests',
    },
    placeholders: ['first_name', 'product_name', 'product_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      product_name: 'Career Switch Prep Checklist',
      product_url: `${W}/aastha/products`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Products remembering', sequence: '03 of 04' }) +
        EmailHero({
          headline: `"${d.product_name}" is ready for guests, ${d.first_name}.`,
          subtext:
            'Whenever someone checks out your booking page, they can now grab your guide alongside booking a 1:1 — zero extra checkout links to maintain.',
          variant: 'lifecycle',
        }) +
        EmailAction({
          label: 'View your product page',
          url: d.product_url,
        }) +
        EmailParagraph(
          'Quick tip: mention your guide during the last 2 minutes of your next session. Guests love having a concrete takeaway right after a good call.',
          { muted: true, size: 14, top: 18 }
        ) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you published a digital product on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `"${d.product_name}" is ready for guests, ${d.first_name}.`,
        '',
        `View your product page: ${d.product_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-04',
    priority: 'P2',
    name: 'Time to put it to work',
    eventKey: 'P2_PRODUCTS_REMEMBERING_NUDGE',
    system: 'lifecycle',
    category: 'products',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: usage-based nudge when a published product has 0 downloads/sales after 14 days.',
    subjectBank: {
      primary: 'Time to put "{{product_name}}" in front of your audience.',
      alternatives: [
        'One quick way to get your first downloads',
        'Your guide is live — let people find it',
      ],
      preheader: 'Pin your product link in one post or WhatsApp broadcast to spark your first downloads.',
      emotionalTone: 'Encouraging, practical, zero pressure',
      rationale: 'Action-focused nudge tied to a specific published item.',
    },
    timing: {
      triggerEvent: 'Published digital product has 0 orders 14 days after publish',
      recipientType: 'Host',
      eligibility: 'Product active >= 14 days AND orders === 0 AND subscribed',
      sendingDelay: '14 days after product publish',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'Suppress if product already has >= 1 order or host unsubscribed',
      duplicatePrevention: 'Idempotency key: p2_products_nudge:<product_id>',
      sequencePosition: 'P2 Products Remembering — Message 4 of 4',
      expectedAction: 'Share product link',
    },
    placeholders: ['first_name', 'product_name', 'product_url', 'dashboard_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      product_name: 'Career Switch Prep Checklist',
      product_url: `${W}/aastha/products`,
      dashboard_url: `${W}/dashboard/products`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Products remembering', sequence: '04 of 04' }) +
        EmailHero({
          headline: `Give "${d.product_name}" a little spotlight, ${d.first_name}.`,
          subtext:
            'You already did the hard part by creating it. Share the direct link in one LinkedIn post, WhatsApp status, or newsletter blurb so people know it exists.',
          variant: 'lifecycle',
        }) +
        EmailAction({
          label: 'Open product link',
          url: d.product_url,
          secondaryLabel: 'Edit product details',
          secondaryUrl: d.dashboard_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Products',
        contextIcon: 'credit-card',
        bodyHtml,
        reason: 'You received this because you have a live digital product on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Give "${d.product_name}" a little spotlight, ${d.first_name}.`,
        '',
        `Product link: ${d.product_url}`,
        `Manage products: ${d.dashboard_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // B. COURSES (Grounded in server/controllers/courseController.js)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P2-05',
    priority: 'P2',
    name: 'Learn something new with Meeticulous',
    eventKey: 'P2_COURSES_INTRO',
    system: 'lifecycle',
    category: 'courses',
    recipientType: 'guest',
    backendSupport: 'future_integration',
    backendNotes: 'Courses exist in server/controllers/courseController.js and client/src/pages/CoursePage.jsx; automated course discovery campaign trigger is a future integration.',
    subjectBank: {
      primary: 'Go deeper than a single 30-minute call.',
      alternatives: [
        'Learn something new with Meeticulous Courses',
        'Structured courses from the hosts you already trust',
      ],
      preheader: 'Self-paced courses built by Meeticulous hosts — learn at your own speed.',
      emotionalTone: 'Curious, warm, inviting',
      rationale: 'Positions courses as the natural next step after 1:1 sessions.',
    },
    timing: {
      triggerEvent: 'Guest completed >= 1 booking and has not enrolled in any course',
      recipientType: 'Guest',
      eligibility: 'Completed booking >= 10 days ago AND active courses exist AND subscribed',
      sendingDelay: '10 days after completed session',
      timezoneRules: '10:00–19:00 guest local timezone',
      suppressionConditions: 'Suppress if guest already enrolled in a course or unsubscribed',
      duplicatePrevention: 'Idempotency key: p2_courses_intro:<user_id>',
      sequencePosition: 'P2 Courses — Discovery 1 of 4',
      expectedAction: 'Browse available courses',
    },
    placeholders: ['first_name', 'courses_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Naman',
      courses_url: `${W}/explore`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Meeticulous courses', sequence: 'Discover' }) +
        EmailHero({
          headline: `Learn at your own pace, ${d.first_name}.`,
          subtext:
            'Some topics need more than one calendar slot. Explore structured, self-paced courses created by independent experts on Meeticulous — built for real-world skills, not filler slides.',
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'tara-starry',
          alt: 'Tara excited about Meeticulous self-paced courses',
          eyebrow: 'Bite-sized lessons, real practitioners',
          caption: 'Watch when you have 15 spare minutes and revisit any lesson whenever you need a refresher.',
        }) +
        EmailAction({
          label: 'Explore courses',
          url: d.courses_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you have an account on Meeticulous and opted into product updates.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Learn at your own pace, ${d.first_name}.`,
        '',
        'Explore structured, self-paced courses created by independent hosts on Meeticulous.',
        `Explore courses: ${d.courses_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-06',
    priority: 'P2',
    name: 'Your learning journey starts here',
    eventKey: 'P2_COURSE_ENROLLMENT_WELCOME',
    system: 'lifecycle',
    category: 'courses',
    recipientType: 'guest',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: emit when a learner enrolls in a course via courseController.js.',
    subjectBank: {
      primary: 'You are in: "{{course_name}}" starts now.',
      alternatives: [
        'Welcome to "{{course_name}}" with {{instructor_name}}',
        'Lesson 1 of "{{course_name}}" is waiting',
      ],
      preheader: 'Jump into Lesson 1 whenever you are ready — your progress saves automatically.',
      emotionalTone: 'Welcoming, clear, motivating',
      rationale: 'Names the exact course and nudges immediate Lesson 1 start while intent is highest.',
    },
    timing: {
      triggerEvent: 'User enrolls in a Meeticulous course',
      recipientType: 'Learner / Guest',
      eligibility: 'Enrollment confirmed',
      sendingDelay: 'Immediate on enrollment',
      timezoneRules: 'Event-triggered',
      suppressionConditions: 'Suppress if enrollment refunded/cancelled',
      duplicatePrevention: 'Idempotency key: p2_course_welcome:<enrollment_id>',
      sequencePosition: 'P2 Courses — Enrollment Welcome 2 of 4',
      expectedAction: 'Start Lesson 1',
    },
    placeholders: ['first_name', 'course_name', 'instructor_name', 'lesson_count', 'course_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Naman',
      course_name: 'Practical Product Strategy for Indian Startups',
      instructor_name: 'Aastha Rao',
      lesson_count: '8 lessons',
      course_url: `${W}/course/product-strategy`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Enrolled', sequence: d.lesson_count }) +
        EmailHero({
          headline: `Your seat in "${d.course_name}" is ready, ${d.first_name}.`,
          subtext: `Welcome in. ${d.instructor_name} designed these ${d.lesson_count} so you can knock out Lesson 1 in one chai break and build steady momentum.`,
          variant: 'lifecycle',
        }) +
        EmailAction({
          label: 'Start Lesson 1',
          url: d.course_url,
          hint: 'Your progress is saved automatically across devices.',
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Courses',
        contextIcon: 'gift',
        bodyHtml,
        reason: 'You received this because you enrolled in a course on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Your seat in "${d.course_name}" is ready, ${d.first_name}.`,
        `Instructor: ${d.instructor_name} (${d.lesson_count})`,
        '',
        `Start Lesson 1: ${d.course_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-07',
    priority: 'P2',
    name: 'Continue where you left off',
    eventKey: 'P2_COURSE_CONTINUE_NUDGE',
    system: 'lifecycle',
    category: 'courses',
    recipientType: 'guest',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: requires lesson-progress tracking hook in courseController.js.',
    subjectBank: {
      primary: 'You are {{progress_pct}}% through "{{course_name}}".',
      alternatives: [
        'Pick up "{{course_name}}" right where you paused',
        'Next up: {{next_lesson_title}}',
      ],
      preheader: 'Next lesson: {{next_lesson_title}}. Pick up right where you left off.',
      emotionalTone: 'Encouraging, specific, zero guilt',
      rationale: 'Showing actual completion % and the exact next lesson title makes resuming effortless.',
    },
    timing: {
      triggerEvent: 'Learner started course (>0% and <100%) with no lesson activity for 7 days',
      recipientType: 'Learner / Guest',
      eligibility: 'progress_pct > 0 && progress_pct < 100 AND inactive 7 days AND subscribed',
      sendingDelay: '7 days since last lesson activity',
      timezoneRules: '10:00–19:00 learner local timezone',
      suppressionConditions: 'Suppress if course already completed or learner unsubscribed',
      duplicatePrevention: 'Idempotency key: p2_course_continue:<enrollment_id>:<lesson_index>',
      sequencePosition: 'P2 Courses — Progress Nudge 3 of 4',
      expectedAction: 'Resume next lesson',
    },
    placeholders: ['first_name', 'course_name', 'progress_pct', 'completed_lessons', 'total_lessons', 'next_lesson_title', 'course_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Naman',
      course_name: 'Practical Product Strategy for Indian Startups',
      progress_pct: '50',
      completed_lessons: '4 of 8',
      total_lessons: '8',
      next_lesson_title: 'Lesson 5: Pricing for UPI & Indian Buyers',
      course_url: `${W}/course/product-strategy`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Continue learning', sequence: `${d.progress_pct}% complete` }) +
        EmailHero({
          headline: `Halfway there, ${d.first_name}. Ready for the next lesson?`,
          subtext: `You left off right before "${d.next_lesson_title}" in "${d.course_name}". Jump back in whenever you have 10 quiet minutes.`,
          variant: 'lifecycle',
        }) +
        EmailMetricRow({
          items: [
            { label: 'Course progress', value: `${d.progress_pct}%`, sub: 'Saved automatically' },
            { label: 'Lessons done', value: d.completed_lessons, sub: 'Keep going' },
          ],
        }) +
        EmailAction({
          label: 'Resume course',
          url: d.course_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'In progress',
        contextIcon: 'clock',
        bodyHtml,
        reason: 'You received this reminder because you have an in-progress course on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `You are ${d.progress_pct}% through "${d.course_name}", ${d.first_name}.`,
        `Completed: ${d.completed_lessons}`,
        `Next up: ${d.next_lesson_title}`,
        '',
        `Resume course: ${d.course_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-08',
    priority: 'P2',
    name: 'Course completion and next steps',
    eventKey: 'P2_COURSE_COMPLETED',
    system: 'lifecycle',
    category: 'courses',
    recipientType: 'guest',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: emit when learner reaches 100% completion in courseController.js.',
    subjectBank: {
      primary: 'You finished "{{course_name}}". Well done.',
      alternatives: [
        'Course complete: "{{course_name}}"',
        '100% done — what is next after "{{course_name}}"?',
      ],
      preheader: 'All {{total_lessons}} lessons wrapped. Book a 1:1 with {{instructor_name}} or revisit anytime.',
      emotionalTone: 'Proud, warm, clear next step',
      rationale: 'Celebrates genuine completion and bridges naturally to a 1:1 session with the instructor.',
    },
    timing: {
      triggerEvent: 'Learner completes final lesson (100%)',
      recipientType: 'Learner / Guest',
      eligibility: 'progress_pct === 100',
      sendingDelay: 'Immediate on completion',
      timezoneRules: 'Event-triggered',
      suppressionConditions: 'Suppress duplicate sends if learner re-watches final lesson',
      duplicatePrevention: 'Idempotency key: p2_course_completed:<enrollment_id>',
      sequencePosition: 'P2 Courses — Completion 4 of 4',
      expectedAction: 'Book 1:1 follow-up with instructor or review course',
    },
    placeholders: ['first_name', 'course_name', 'instructor_name', 'total_lessons', 'instructor_url', 'course_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Naman',
      course_name: 'Practical Product Strategy for Indian Startups',
      instructor_name: 'Aastha Rao',
      total_lessons: '8',
      instructor_url: `${W}/aastha`,
      course_url: `${W}/course/product-strategy`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Course completed', sequence: '100%' }) +
        EmailHero({
          headline: `All ${d.total_lessons} lessons done, ${d.first_name}.`,
          subtext: `You finished "${d.course_name}" with ${d.instructor_name} — something most people who start online courses never pull off. You can revisit the material anytime, or book a 1:1 to apply it to your own work.`,
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'tara-starry',
          alt: 'Tara celebrating your course completion',
          eyebrow: 'Put it into practice',
          caption: `Have specific questions for ${d.instructor_name}? Book a live session straight from their Meeticulous page.`,
        }) +
        EmailAction({
          label: `Book a 1:1 with ${d.instructor_name}`,
          url: d.instructor_url,
          secondaryLabel: 'Revisit course',
          secondaryUrl: d.course_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you completed a course on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `All ${d.total_lessons} lessons done, ${d.first_name}.`,
        `You finished "${d.course_name}" with ${d.instructor_name}.`,
        '',
        `Book a 1:1 with ${d.instructor_name}: ${d.instructor_url}`,
        `Revisit course: ${d.course_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // C. COMPETITOR SWITCHER CAMPAIGNS (Calendly, Cal.com, TidyCal, SavvyCal)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P2-09',
    priority: 'P2',
    name: 'Ready for a different booking experience?',
    eventKey: 'P2_SWITCHER_AWARENESS',
    system: 'lifecycle',
    category: 'switcher',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: opt-in prospect/lead switcher sequence (maps to /compare/calendly-alternative positioning in client/src/pages/compare/).',
    subjectBank: {
      primary: 'Scheduling built for how India actually pays and meets.',
      alternatives: [
        'Ready for a calmer booking experience?',
        'One link for slots, UPI payments, and WhatsApp reminders',
      ],
      preheader: 'No stitched-together payment links or USD-only plans. See how Meeticulous compares.',
      emotionalTone: 'Confident, honest, respectful of competitors',
      rationale: 'Leads with Meeticulous\'s verified regional strength without trashing competitors.',
    },
    timing: {
      triggerEvent: 'Opt-in lead visits comparison page or requests switcher guide',
      recipientType: 'Prospective Host',
      eligibility: 'Explicit marketing consent AND not yet an active paying host',
      sendingDelay: 'Immediate on opt-in',
      timezoneRules: '10:00–18:00 lead local timezone',
      suppressionConditions: 'Suppress if lead already published a Meeticulous host page or unsubscribed',
      duplicatePrevention: 'Idempotency key: p2_switcher_01:<lead_id>',
      sequencePosition: 'P2 Competitor Switcher — Message 1 of 4',
      expectedAction: 'Compare Meeticulous and start free setup',
    },
    placeholders: ['first_name', 'compare_url', 'signup_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Kabir',
      compare_url: `${W}/compare`,
      signup_url: `${W}/become-a-host`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Why Meeticulous', sequence: '01 of 04' }) +
        EmailHero({
          headline: `Great calendar tools exist. Most were not built for UPI and WhatsApp.`,
          subtext: `Hi ${d.first_name}, tools like Calendly, Cal.com, TidyCal, and SavvyCal are solid for plain calendar links. If you sell paid sessions in India, though, you usually end up duct-taping Razorpay links, manual GST invoices, and WhatsApp reminders on top.`,
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'rupy-proud',
          alt: 'Rupy showcasing native UPI checkout and reminders',
          eyebrow: 'One calm system instead of four tabs',
          caption: 'Calendar slots, Razorpay/UPI checkout, and automated reminders — all under one link.',
        }) +
        EmailAction({
          label: 'See the full comparison',
          url: d.compare_url,
          secondaryLabel: 'Try Meeticulous free',
          secondaryUrl: d.signup_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you asked to compare Meeticulous with other scheduling tools.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'Great calendar tools exist. Most were not built for UPI and WhatsApp.',
        '',
        `Hi ${d.first_name}, Meeticulous combines calendar slots, Razorpay/UPI checkout, and automated reminders in one link.`,
        `See comparison: ${d.compare_url}`,
        `Try Meeticulous: ${d.signup_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-10',
    priority: 'P2',
    name: 'Your scheduling workflow deserves better',
    eventKey: 'P2_SWITCHER_WORKFLOW',
    system: 'lifecycle',
    category: 'switcher',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: switcher sequence step 2 (3 days after P2-09).',
    subjectBank: {
      primary: 'Stop chasing UPI screenshots before every call.',
      alternatives: [
        'Your scheduling workflow deserves fewer manual steps',
        'Reserve + pay + remind, without the patchwork',
      ],
      preheader: 'What changes when booking confirmation, Razorpay payment, and reminders live in one flow.',
      emotionalTone: 'Observant, practical, subtle Desi relatability',
      rationale: 'Calls out the universally relatable Indian solo-host headache ("send screenshot on WhatsApp").',
    },
    timing: {
      triggerEvent: '3 days after P2-09 for non-converted switcher leads',
      recipientType: 'Prospective Host',
      eligibility: 'Received P2-09 AND not yet signed up as host AND subscribed',
      sendingDelay: '3 days after P2-09',
      timezoneRules: '10:00–18:00 lead local timezone',
      suppressionConditions: 'Suppress immediately if lead creates a host account or unsubscribes',
      duplicatePrevention: 'Idempotency key: p2_switcher_02:<lead_id>',
      sequencePosition: 'P2 Competitor Switcher — Message 2 of 4',
      expectedAction: 'Explore how Meeticulous works',
    },
    placeholders: ['first_name', 'how_it_works_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Kabir',
      how_it_works_url: `${W}/how-it-works`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Workflow upgrade', sequence: '02 of 04' }) +
        EmailHero({
          headline: `Nobody enjoys saying "please share the payment screenshot."`,
          subtext: `Hi ${d.first_name}, with Meeticulous, a slot only locks once payment verifies server-side through Razorpay. Both you and your guest immediately get the confirmation, calendar invite, and meeting link.`,
          variant: 'lifecycle',
        }) +
        EmailFeatureSteps({
          title: 'What runs on autopilot',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Native UPI, cards, and netbanking',
              description: 'Guests pay in seconds inside the same booking screen.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Clear refund rules',
              description: 'Clear cancellation windows so you never argue over last-minute cancellations.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'WhatsApp + email reminders',
              description: 'Fewer no-shows without manually pinging every client the night before.',
            },
          ],
        }) +
        EmailAction({
          label: 'See how it works',
          url: d.how_it_works_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Workflow',
        contextIcon: 'credit-card',
        bodyHtml,
        reason: 'You received this as part of the Meeticulous comparison guide you requested.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'Nobody enjoys saying "please share the payment screenshot."',
        '',
        '1. Native UPI, cards, and netbanking via Razorpay.',
        '2. Clear refund rules.',
        '3. WhatsApp + email reminders.',
        '',
        `See how it works: ${d.how_it_works_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-11',
    priority: 'P2',
    name: 'See what switching to Meeticulous looks like',
    eventKey: 'P2_SWITCHER_MIGRATION',
    system: 'lifecycle',
    category: 'switcher',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: switcher sequence step 3 addressing migration friction honestly.',
    subjectBank: {
      primary: 'Switching takes about 5 minutes (honestly).',
      alternatives: [
        'See what moving from Calendly or Cal.com looks like',
        'No messy migration — start alongside your current link',
      ],
      preheader: 'Keep your existing bookings untouched. Connect Google Calendar, add one service, and test it live.',
      emotionalTone: 'Transparent, reassuring, practical',
      rationale: 'Directly neutralizes migration fear by explaining you do not have to rip out existing bookings.',
    },
    timing: {
      triggerEvent: '4 days after P2-10 for non-converted switcher leads',
      recipientType: 'Prospective Host',
      eligibility: 'Received P2-10 AND not yet a host AND subscribed',
      sendingDelay: '4 days after P2-10',
      timezoneRules: '10:00–18:00 lead local timezone',
      suppressionConditions: 'Suppress if lead creates a host account or unsubscribes',
      duplicatePrevention: 'Idempotency key: p2_switcher_03:<lead_id>',
      sequencePosition: 'P2 Competitor Switcher — Message 3 of 4',
      expectedAction: 'Start 5-minute parallel setup',
    },
    placeholders: ['first_name', 'signup_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Kabir',
      signup_url: `${W}/become-a-host`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Honest migration', sequence: '03 of 04' }) +
        EmailHero({
          headline: `You do not have to cancel a single existing booking to try us.`,
          subtext: `Hi ${d.first_name}, switching tools usually sounds painful. Because Meeticulous syncs two-way with Google Calendar, your existing Calendly, Cal.com, or TidyCal bookings automatically block out your slots here while you transition.`,
          variant: 'lifecycle',
        }) +
        EmailFeatureSteps({
          title: 'What the 5-minute switch actually looks like',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Sign in with Google & claim your link',
              description: 'Reserve meeticulous.com/yourname in 30 seconds.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Add your top 1 or 2 services',
              description: 'Copy over your session titles, durations, and INR pricing.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'Run both links side by side for a week',
              description: 'Swap your bio link only once you love how your first booking feels.',
            },
          ],
        }) +
        EmailAction({
          label: 'Claim your Meeticulous link',
          url: d.signup_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this as part of the Meeticulous switching guide.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'You do not have to cancel a single existing booking to try us.',
        '',
        '1. Sign in with Google and claim your link.',
        '2. Add your top 1 or 2 services.',
        '3. Run both links side by side using Google Calendar sync.',
        '',
        `Claim your link: ${d.signup_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-12',
    priority: 'P2',
    name: 'Make your next scheduling decision easier',
    eventKey: 'P2_SWITCHER_DECISION',
    system: 'lifecycle',
    category: 'switcher',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: final switcher sequence email with Starter vs Pro pricing transparency (/pricing).',
    subjectBank: {
      primary: 'Start on Starter. Upgrade only when it pays for itself.',
      alternatives: [
        'Simple INR pricing, no surprise USD bills',
        'Still weighing your scheduling options?',
      ],
      preheader: 'Transparent Starter & Pro plans in INR — plus a real human if you have questions.',
      emotionalTone: 'Straightforward, zero-pressure, trustworthy',
      rationale: 'Respects the reader\'s judgment and removes pricing ambiguity.',
    },
    timing: {
      triggerEvent: '5 days after P2-11 for non-converted switcher leads',
      recipientType: 'Prospective Host',
      eligibility: 'Received P2-11 AND not yet a host AND subscribed',
      sendingDelay: '5 days after P2-11',
      timezoneRules: '10:00–18:00 lead local timezone',
      suppressionConditions: 'Suppress if lead creates a host account or unsubscribes',
      duplicatePrevention: 'Idempotency key: p2_switcher_04:<lead_id>',
      sequencePosition: 'P2 Competitor Switcher — Message 4 of 4 (Final)',
      expectedAction: 'Review Starter vs Pro pricing or reply with questions',
    },
    placeholders: ['first_name', 'pricing_url', 'signup_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Kabir',
      pricing_url: `${W}/pricing`,
      signup_url: `${W}/become-a-host`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Simple pricing', sequence: '04 of 04' }) +
        EmailHero({
          headline: `No annual lock-in, no USD forex surprises.`,
          subtext: `Hi ${d.first_name}, you can start on our Starter plan, test real bookings with your own clients, and move to Pro only when your volume makes it an obvious win.`,
          variant: 'lifecycle',
        }) +
        EmailNotice({
          title: 'Honest fee note',
          body: 'On Starter, 9% of each appointment includes the payment charge, GST, TDS and TCS once your PAN is on file. On Pro, commission on appointments is 0%, and the payment charge and TDS/TCS come off your payout. Every payout statement shows the full breakdown.',
          tone: 'neutral',
        }) +
        EmailAction({
          label: 'Compare Starter & Pro',
          url: d.pricing_url,
          secondaryLabel: 'Create free host page',
          secondaryUrl: d.signup_url,
        }) +
        EmailHelp({
          text: 'Still comparing tools for your clinic, studio, or consulting practice? Hit reply and tell us your setup — we will give you a straight answer.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Pricing',
        contextIcon: 'credit-card',
        bodyHtml,
        reason: 'This is the final email in the Meeticulous comparison series.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'No annual lock-in, no USD forex surprises.',
        '',
        `Start on Starter and upgrade to Pro only when your volume makes it an obvious win.`,
        `Compare plans: ${d.pricing_url}`,
        `Create host page: ${d.signup_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // D. COMMERCIAL AND UPGRADE LIFECYCLE
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P2-13',
    priority: 'P2',
    name: 'Discover more with Meeticulous',
    eventKey: 'UPGRADE_COMMISSION_NUDGE',
    system: 'lifecycle',
    category: 'commercial',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/upgradeNudge.js (UPGRADE_COMMISSION_NUDGE). Honors canonical pricing rules (Starter & Pro).',
    subjectBank: {
      primary: 'Ready for what Pro unlocks on Meeticulous?',
      alternatives: [
        'Discover more with Meeticulous Pro',
        'When your calendar gets busy, Pro pays for itself',
      ],
      preheader: '0% platform commission on appointments, deeper insights, and priority tools for growing hosts.',
      emotionalTone: 'Calm, confident, zero hype',
      rationale: 'Frames Pro around real host growth rather than artificial urgency.',
    },
    timing: {
      triggerEvent: 'Starter host crosses recurring booking volume threshold',
      recipientType: 'Starter Host',
      eligibility: 'Plan === Starter AND monthly bookings >= threshold AND subscribed',
      sendingDelay: 'Evaluated monthly by upgradeNudge.js',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'CRITICAL: Never send to Pro hosts, gifted-Pro hosts, or unsubscribed users',
      duplicatePrevention: 'Idempotency key: p2_discover_pro:<vendor_id>:<yyyy_mm>',
      sequencePosition: 'P2 Commercial — Pro Discovery',
      expectedAction: 'Compare Starter vs Pro on /pricing',
    },
    placeholders: ['first_name', 'upgrade_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      upgrade_url: `${W}/pricing`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Meeticulous Pro' }) +
        EmailHero({
          headline: `Your calendar is picking up speed, ${d.first_name}.`,
          subtext:
            'Starter is built to get you live cleanly. Once bookings become a steady weekly rhythm, Pro takes 0% Meeticulous platform commission on appointments and adds deeper analytics.',
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'tara-starry',
          alt: 'Tara showcasing Meeticulous Pro insights',
          eyebrow: 'Built for busy hosts',
          caption: 'See which services earn best, track repeat guests, and grow without switching platforms.',
        }) +
        EmailNotice({
          title: 'Transparent fee note',
          body: "Starter's 9% includes the payment charge, GST, TDS and TCS once your PAN is on file. On Pro, the payment charge and TDS/TCS come off your payout. Every payout statement shows the full breakdown.",
          tone: 'neutral',
        }) +
        EmailAction({
          label: 'Explore Pro',
          url: d.upgrade_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you are on the Starter plan on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Your calendar is picking up speed, ${d.first_name}.`,
        '',
        'Explore what Meeticulous Pro unlocks for growing hosts.',
        `Explore Pro: ${d.upgrade_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-14',
    priority: 'P2',
    name: 'You are approaching your plan limit',
    eventKey: 'PLAN_LIMIT_APPROACHING',
    system: 'lifecycle',
    category: 'commercial',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Plan limits are enforced dynamically via subscription_plans.limits in server/middleware/planMiddleware.js; automated 80% warning email trigger is a future integration.',
    subjectBank: {
      primary: 'Heads-up: you have used {{used_count}} of {{limit_count}} {{limit_resource}} on Starter',
      alternatives: [
        'You are close to your Starter plan limit',
        'Quick heads-up on your {{limit_resource}} limit',
      ],
      preheader: 'Your current bookings stay safe. Upgrade to Pro anytime if you need more room.',
      emotionalTone: 'Transparent, helpful, zero scare tactics',
      rationale: 'Gives exact verified usage numbers so the host is never surprised by a hard limit.',
    },
    timing: {
      triggerEvent: 'Host reaches >= 80% of an active subscription_plans.limits quota',
      recipientType: 'Starter Host',
      eligibility: 'Active numeric limit exists on subscription_plans.limits AND usage >= 80%',
      sendingDelay: 'Immediate on crossing 80% threshold',
      timezoneRules: '09:00–20:00 host local timezone',
      suppressionConditions: 'CRITICAL: Trigger ONLY when an actual limit exists in subscription_plans.limits; never send to unlimited Pro accounts',
      duplicatePrevention: 'Idempotency key: plan_limit_80:<vendor_id>:<resource_key>:<yyyy_mm>',
      sequencePosition: 'P2 Commercial — Usage Threshold',
      expectedAction: 'Review plan limits or upgrade to Pro',
    },
    placeholders: ['first_name', 'used_count', 'limit_count', 'limit_resource', 'upgrade_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      used_count: '4',
      limit_count: '5',
      limit_resource: 'active services',
      upgrade_url: `${W}/dashboard/plan`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Plan usage' }) +
        EmailHero({
          headline: `You are close to your Starter limit, ${d.first_name}.`,
          subtext: `You are currently using ${d.used_count} of ${d.limit_count} ${d.limit_resource} included on your Starter plan. Nothing is turning off — this is just a friendly heads-up before you add your next one.`,
          variant: 'lifecycle',
        }) +
        EmailMetricRow({
          items: [
            { label: 'Used', value: d.used_count, sub: d.limit_resource },
            { label: 'Starter limit', value: d.limit_count, sub: 'Included on Starter' },
          ],
        }) +
        EmailAction({
          label: 'View plan options',
          url: d.upgrade_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Usage',
        contextIcon: 'clock',
        bodyHtml,
        reason: 'You received this notice because your account is approaching a Starter plan limit.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `You are close to your Starter limit, ${d.first_name}.`,
        `Usage: ${d.used_count} of ${d.limit_count} ${d.limit_resource}.`,
        `View plan options: ${d.upgrade_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-15',
    priority: 'P2',
    name: 'Your trial is ending',
    eventKey: 'PRO_TASTE_ENDING',
    system: 'lifecycle',
    category: 'commercial',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/proTasteNudges.js (PRO_TASTE_ENDING).',
    subjectBank: {
      primary: 'Your Pro preview wraps up in {{days_left}} days',
      alternatives: [
        'Heads-up: your Meeticulous Pro trial ends on {{end_date}}',
        'Keep Pro or stay on Starter — your call',
      ],
      preheader: 'Ends {{end_date}}. No automatic surprise charge — choose what fits your calendar.',
      emotionalTone: 'Honest, calm, zero manipulative urgency',
      rationale: 'Explicitly reassures the host about what happens on the end date without countdown-timer gimmicks.',
    },
    timing: {
      triggerEvent: 'Pro Taste / trial expires in 3 days',
      recipientType: 'Trial Host',
      eligibility: 'Active Pro Taste trial AND days_left === 3 AND not yet converted to paid Pro',
      sendingDelay: '3 days before trial end_date',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'CRITICAL: Suppress if host already upgraded to paid Pro or trial cancelled',
      duplicatePrevention: 'Idempotency key: pro_taste_ending:<vendor_id>',
      sequencePosition: 'P2 Commercial — Trial Ending',
      expectedAction: 'Upgrade to Pro or continue on Starter',
    },
    placeholders: ['first_name', 'days_left', 'end_date', 'upgrade_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      days_left: '3',
      end_date: '15 Dec 2026',
      upgrade_url: `${W}/dashboard/plan`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Pro preview', sequence: `${d.days_left} days left` }) +
        EmailHero({
          headline: `Your Pro preview ends on ${d.end_date}, ${d.first_name}.`,
          subtext:
            'No surprise charges and no panic — if you do nothing, your account simply returns to Starter and all your bookings stay intact. If Pro has been earning its keep, you can lock it in below.',
          variant: 'lifecycle',
        }) +
        EmailAction({
          label: 'Keep Meeticulous Pro',
          url: d.upgrade_url,
        }) +
        EmailHelp({
          text: 'Not sure whether Starter or Pro makes more sense for your current booking volume? Reply and we will run the math honestly with you.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Trial ending',
        contextIcon: 'clock',
        bodyHtml,
        reason: 'You received this because your Meeticulous Pro preview ends soon.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Your Pro preview ends on ${d.end_date}, ${d.first_name}.`,
        '',
        'If you do nothing, your account returns to Starter and all bookings stay intact.',
        `Keep Meeticulous Pro: ${d.upgrade_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-16',
    priority: 'P2',
    name: 'Your plan has been updated',
    eventKey: 'SUBSCRIPTION_PURCHASED',
    system: 'transactional',
    category: 'commercial',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/controllers/paymentController.js:628 and server/services/subscriptionService.js:123 (SUBSCRIPTION_PURCHASED / SUBSCRIPTION_RENEWED).',
    subjectBank: {
      primary: 'Your Meeticulous plan is now {{plan_name}}',
      alternatives: [
        'Plan updated: welcome to Meeticulous {{plan_name}}',
        'Subscription receipt: {{plan_name}} ({{amount}})',
      ],
      preheader: '{{plan_name}} is active on your account. Billing details and renewal date inside.',
      emotionalTone: 'Clear, official, audit-ready',
      rationale: 'Transactional billing confirmation must state the exact active plan immediately.',
    },
    timing: {
      triggerEvent: 'Subscription activated, upgraded, or renewed via Razorpay',
      recipientType: 'Host',
      eligibility: 'Subscription payment verified server-side',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Event-triggered; dates shown in IST',
      suppressionConditions: 'Never suppressed by marketing unsubscribes',
      duplicatePrevention: 'Idempotency key: sub_updated:<subscription_id>:<billing_cycle>',
      sequencePosition: 'P2 Commercial — Transactional Billing Confirmation',
      expectedAction: 'Keep receipt or open billing settings',
    },
    placeholders: ['first_name', 'plan_name', 'amount', 'currency', 'billing_cycle', 'next_renewal_date', 'payment_id', 'billing_url'],
    sampleData: {
      first_name: 'Aastha',
      plan_name: 'Pro',
      amount: '₹999',
      currency: 'INR',
      billing_cycle: 'Monthly',
      next_renewal_date: '12 Jan 2027',
      payment_id: 'sub_Q4mK8nP2vR7wX1',
      billing_url: `${W}/dashboard/plan`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `You are now on Meeticulous ${d.plan_name}, ${d.first_name}.`,
          subtext: 'Your plan update is active immediately. Keep this email for your billing records.',
          variant: 'transactional',
        }) +
        EmailPaymentSummary({
          amount: d.amount,
          currency: d.currency,
          status: 'paid',
          statusLabel: 'Active',
          rows: [
            ['Plan', `Meeticulous ${d.plan_name}`],
            ['Billing cycle', d.billing_cycle],
            ['Next renewal', d.next_renewal_date],
            ['Reference', d.payment_id],
          ],
        }) +
        EmailAction({
          label: 'Manage billing & invoices',
          url: d.billing_url,
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'paid',
        statusLabel: 'Plan updated',
        bodyHtml,
        reason: 'You received this mandatory billing confirmation because your Meeticulous plan changed.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `You are now on Meeticulous ${d.plan_name}, ${d.first_name}.`,
        '',
        `Amount: ${d.amount} (${d.currency}) — Status: Active`,
        `Billing cycle: ${d.billing_cycle}`,
        `Next renewal: ${d.next_renewal_date}`,
        `Reference: ${d.payment_id}`,
        '',
        `Manage billing: ${d.billing_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-17',
    priority: 'P2',
    name: 'Your subscription needs attention',
    eventKey: 'SUBSCRIPTION_HALTED',
    system: 'transactional',
    category: 'commercial',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/subscriptionService.js:564 (SUBSCRIPTION_HALTED).',
    subjectBank: {
      primary: 'Action needed: your Meeticulous {{plan_name}} renewal failed',
      alternatives: [
        'Your subscription payment needs attention',
        'Update your payment method to keep Meeticulous {{plan_name}}',
      ],
      preheader: 'Renewal of {{amount}} failed. Update your payment method before {{grace_end_date}}.',
      emotionalTone: 'Clear, calm, non-alarmist',
      rationale: 'States the exact issue and grace date clearly so the host can fix it without losing bookings.',
    },
    timing: {
      triggerEvent: 'Razorpay subscription charge fails / subscription halted',
      recipientType: 'Host',
      eligibility: 'Subscription enters past_due or halted state',
      sendingDelay: 'Immediate on Razorpay webhook',
      timezoneRules: 'Event-triggered',
      suppressionConditions: 'Never suppressed by marketing unsubscribes; suppress follow-up if payment succeeds',
      duplicatePrevention: 'Idempotency key: sub_halted:<subscription_id>:<cycle_date>',
      sequencePosition: 'P2 Commercial — Transactional Payment Issue',
      expectedAction: 'Update payment method or retry renewal',
    },
    placeholders: ['first_name', 'plan_name', 'amount', 'currency', 'failure_reason', 'grace_end_date', 'renew_url'],
    sampleData: {
      first_name: 'Aastha',
      plan_name: 'Pro',
      amount: '₹999',
      currency: 'INR',
      failure_reason: 'Auto-debit mandate declined by issuing bank',
      grace_end_date: '19 Dec 2026',
      renew_url: `${W}/dashboard/plan`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: 'Your subscription renewal did not go through.',
          subtext: `Hi ${d.first_name}, we could not renew your Meeticulous ${d.plan_name} plan. Your existing bookings stay completely unaffected — update your payment method by ${d.grace_end_date} to keep Pro active.`,
          variant: 'transactional',
        }) +
        EmailPaymentSummary({
          amount: d.amount,
          currency: d.currency,
          status: 'failed',
          statusLabel: 'Action required',
          rows: [
            ['Plan', `Meeticulous ${d.plan_name}`],
            ['Reason', d.failure_reason],
            ['Grace period ends', d.grace_end_date],
          ],
        }) +
        EmailAction({
          label: 'Update payment method',
          url: d.renew_url,
        }) +
        EmailNotice({
          title: 'What happens if you do not renew?',
          body: `After ${d.grace_end_date}, your account moves cleanly to Starter. None of your existing bookings or client data will be deleted.`,
          tone: 'warning',
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'failed',
        statusLabel: 'Action required',
        bodyHtml,
        reason: 'You received this mandatory billing notice because a subscription renewal failed on your Meeticulous account.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'Your subscription renewal did not go through.',
        '',
        `Plan: Meeticulous ${d.plan_name} (${d.amount} ${d.currency})`,
        `Reason: ${d.failure_reason}`,
        `Grace period ends: ${d.grace_end_date}`,
        '',
        `Update payment method: ${d.renew_url}`,
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // E. LONG-TERM RETENTION
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P2-18',
    priority: 'P2',
    name: 'It has been a while',
    eventKey: 'HOST_DORMANT_60D',
    system: 'lifecycle',
    category: 'retention',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/dormancyNudges.js (HOST_DORMANT_60D).',
    subjectBank: {
      primary: 'It has been a while, {{first_name}}.',
      alternatives: [
        'Your Meeticulous page is still saved and ready',
        'Whenever you are taking bookings again, we are here',
      ],
      preheader: 'Everything on meeticulous.com/{{slug}} is still right where you left it.',
      emotionalTone: 'Warm, respectful, zero guilt',
      rationale: 'Low-pressure check-in that respects breaks and seasonality.',
    },
    timing: {
      triggerEvent: 'Host inactive for 60 days',
      recipientType: 'Inactive Host',
      eligibility: 'No bookings or dashboard login for 60 days AND subscribed to lifecycle mail',
      sendingDelay: '60 days of inactivity',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'Suppress if host logged in, got a booking, paused account, or unsubscribed',
      duplicatePrevention: 'Idempotency key: host_dormant_60d:<vendor_id>:<yyyy_q>',
      sequencePosition: 'P2 Retention — 60-Day Win-back',
      expectedAction: 'Open dashboard or reply with feedback',
    },
    placeholders: ['first_name', 'slug', 'dashboard_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      slug: 'aastha',
      dashboard_url: `${W}/dashboard`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Checking in' }) +
        EmailHero({
          headline: `It has been a couple of months, ${d.first_name}.`,
          subtext: `Your page at meeticulous.com/${d.slug} is still saved and waiting whenever you are ready to open slots again. No rush — if you moved on or hit something annoying, we would genuinely love to hear why.`,
          variant: 'lifecycle',
        }) +
        EmailAction({
          label: 'Open your dashboard',
          url: d.dashboard_url,
        }) +
        EmailHelp({
          text: 'Taking a break, or did something in Meeticulous get in your way? Hit reply and tell us in one line.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Check-in',
        contextIcon: 'clock',
        bodyHtml,
        reason: 'You received this because you have a Meeticulous host account that has been inactive for 60 days.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `It has been a couple of months, ${d.first_name}.`,
        '',
        `Your page at meeticulous.com/${d.slug} is still saved and ready whenever you are.`,
        `Open dashboard: ${d.dashboard_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-19',
    priority: 'P2',
    name: 'Here is what you have accomplished',
    eventKey: 'ACCOUNT_ANNIVERSARY',
    system: 'lifecycle',
    category: 'retention',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/humanMoments.js (ACCOUNT_ANNIVERSARY). Always populate with verified DB counts.',
    subjectBank: {
      primary: 'Look what you built on Meeticulous, {{first_name}}.',
      alternatives: [
        '{{total_bookings}} sessions and counting — your Meeticulous recap',
        'A quick look back at your milestones',
      ],
      preheader: '{{total_bookings}} completed sessions across {{unique_guests}} guests. Thank you for trusting us.',
      emotionalTone: 'Appreciative, grounded, data-honest',
      rationale: 'Reinforces long-term value using the host\'s own real achievements.',
    },
    timing: {
      triggerEvent: 'Account anniversary or quarterly/annual milestone recap',
      recipientType: 'Active Host',
      eligibility: 'total_bookings >= 5 AND subscribed to lifecycle mail',
      sendingDelay: 'On account anniversary date',
      timezoneRules: '10:00 host local timezone',
      suppressionConditions: 'CRITICAL: Suppress if total_bookings === 0 (never send empty stats) or if unsubscribed',
      duplicatePrevention: 'Idempotency key: p2_accomplished:<vendor_id>:<yyyy>',
      sequencePosition: 'P2 Retention — Milestone Recap',
      expectedAction: 'View insights dashboard',
    },
    placeholders: ['first_name', 'tenure', 'total_bookings', 'unique_guests', 'avg_rating', 'insights_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      tenure: '1 year',
      total_bookings: '48',
      unique_guests: '31',
      avg_rating: '4.9 / 5',
      insights_url: `${W}/dashboard/insights`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: `${d.tenure} on Meeticulous`, sequence: 'Recap' }) +
        EmailHero({
          headline: `Look at what you accomplished, ${d.first_name}.`,
          subtext: `Over the last ${d.tenure}, you turned your calendar into real conversations — without chasing a single manual booking thread.`,
          variant: 'lifecycle',
        }) +
        EmailMetricRow({
          items: [
            { label: 'Sessions completed', value: d.total_bookings, sub: 'Verified bookings' },
            { label: 'Guests helped', value: d.unique_guests, sub: 'Unique clients' },
            { label: 'Guest rating', value: d.avg_rating, sub: 'Verified reviews' },
          ],
        }) +
        EmailAction({
          label: 'View your full insights',
          url: d.insights_url,
        }) +
        EmailHelp({
          text: 'Thank you for building your practice with Meeticulous. Reply anytime if there is a feature you want us to build next.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this milestone recap because you host sessions on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Look at what you accomplished over ${d.tenure}, ${d.first_name}.`,
        '',
        `Sessions completed: ${d.total_bookings}`,
        `Guests helped: ${d.unique_guests}`,
        `Guest rating: ${d.avg_rating}`,
        '',
        `View insights: ${d.insights_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-20',
    priority: 'P2',
    name: 'What is new at Meeticulous',
    eventKey: 'PRODUCT_RELEASE_NOTES',
    system: 'lifecycle',
    category: 'retention',
    recipientType: 'both',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: editorial release-note broadcast (maps to /changelog in client/src/pages/Changelog.jsx; send via Brevo marketing provider).',
    subjectBank: {
      primary: 'What we shipped this month at Meeticulous.',
      alternatives: [
        'Three quiet upgrades now live on your account',
        'Fresh from the Meeticulous changelog',
      ],
      preheader: 'Faster booking pages, sharper reminders, and cleaner payout statements — zero bloat.',
      emotionalTone: 'Linear-inspired restraint, builder-to-builder',
      rationale: 'Signals steady product craft without turning into a noisy newsletter.',
    },
    timing: {
      triggerEvent: 'Monthly/quarterly product release published',
      recipientType: 'Subscribed Hosts & Guests',
      eligibility: 'Active marketing/product-update opt-in AND not in first 7 days of P0 onboarding',
      sendingDelay: 'Manual editorial release',
      timezoneRules: '10:00–16:00 IST',
      suppressionConditions: 'CRITICAL: Honor unsubscribes; suppress users currently in P0 onboarding',
      duplicatePrevention: 'Campaign ID per release (e.g. changelog_2026_12)',
      sequencePosition: 'P2 Retention — Product Release Announcement',
      expectedAction: 'Read changelog or try new feature',
    },
    placeholders: ['first_name', 'release_month', 'changelog_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      release_month: 'December 2026',
      changelog_url: `${W}/changelog`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Changelog', sequence: d.release_month }) +
        EmailHero({
          headline: `Small upgrades, calmer weeks.`,
          subtext: `Hi ${d.first_name}, here are the three most useful things we shipped in ${d.release_month} — no filler, just stuff that saves you time.`,
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'squad-wave',
          alt: 'Ankur, Pal, Rupy, and Tara introducing what is new',
          eyebrow: 'Fresh from the Meeticulous team',
          caption: 'Built from real feedback from hosts and guests across India.',
        }) +
        EmailFeatureSteps({
          title: 'Now live on your account',
          steps: [
            {
              number: '1',
              state: 'done',
              title: 'Cleaner booking & reschedule emails',
              description: 'Unmistakable previous-vs-new time cards and sharper mobile readability.',
            },
            {
              number: '2',
              state: 'done',
              title: 'Self-serve guest manage links',
              description: 'Guests can reschedule or check meeting details straight from their confirmation email.',
            },
            {
              number: '3',
              state: 'done',
              title: 'Faster public booking pages',
              description: 'Lighter page loads on mobile networks so guests book without waiting.',
            },
          ],
        }) +
        EmailAction({
          label: 'Read full changelog',
          url: d.changelog_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Changelog',
        contextIcon: 'gift',
        bodyHtml,
        reason: 'You received this because you are subscribed to Meeticulous product updates.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `What we shipped in ${d.release_month} at Meeticulous`,
        '',
        '1. Cleaner booking & reschedule emails.',
        '2. Self-serve guest manage links.',
        '3. Faster public booking pages on mobile.',
        '',
        `Read full changelog: ${d.changelog_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-21',
    priority: 'P2',
    name: 'Make more of your Meeticulous experience',
    eventKey: 'P2_BEHAVIOUR_EXPANSION',
    system: 'lifecycle',
    category: 'retention',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: behavior-triggered ecosystem expansion email (suggests one unused pillar: digital products, courses, or community).',
    subjectBank: {
      primary: 'One link, more ways to share what you know.',
      alternatives: [
        'Make more of your Meeticulous page, {{first_name}}',
        'Beyond 1:1 slots: what else fits your page',
      ],
      preheader: 'You already run great 1:1s. Add a digital resource or course when you are ready.',
      emotionalTone: 'Warm, expansive, unhurried',
      rationale: 'Expands the host\'s mental model of Meeticulous based on their actual behavior.',
    },
    timing: {
      triggerEvent: 'Host active >= 60 days with >= 10 bookings and only using 1:1 services',
      recipientType: 'Established Host',
      eligibility: 'bookings >= 10 AND products === 0 AND courses === 0 AND subscribed',
      sendingDelay: '60 days after publish',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'CRITICAL: Do not suggest pillars the host already uses; honor unsubscribe',
      duplicatePrevention: 'Idempotency key: p2_expansion:<vendor_id>',
      sequencePosition: 'P2 Retention — Ecosystem Expansion',
      expectedAction: 'Explore products or courses in dashboard',
    },
    placeholders: ['first_name', 'dashboard_url', 'community_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      dashboard_url: `${W}/dashboard`,
      community_url: `${W}/community`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Grow your practice' }) +
        EmailHero({
          headline: `Your 1:1 calendar is only half the story, ${d.first_name}.`,
          subtext:
            'Whenever you want to help more people without adding more hours to your week, your same Meeticulous page can host digital guides, self-paced courses, and community discussions.',
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'squad-wave',
          alt: 'All four Meeticulous mascots cheering your growth',
          eyebrow: 'Same link, same payouts',
          caption: 'No extra websites to maintain — everything settles into the same Razorpay payout flow.',
        }) +
        EmailAction({
          label: 'Explore your dashboard',
          url: d.dashboard_url,
          secondaryLabel: 'Join host community',
          secondaryUrl: d.community_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you actively host sessions on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Your 1:1 calendar is only half the story, ${d.first_name}.`,
        '',
        'Your same Meeticulous page can host digital guides, self-paced courses, and community discussions.',
        `Explore dashboard: ${d.dashboard_url}`,
        `Join host community: ${d.community_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P2-22',
    priority: 'P2',
    name: 'We would love to have you back',
    eventKey: 'HOST_DORMANT_90D',
    system: 'lifecycle',
    category: 'retention',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/dormancyNudges.js (HOST_DORMANT_90D).',
    subjectBank: {
      primary: 'Whenever your calendar opens up again, we are here.',
      alternatives: [
        'We would love to have you back, {{first_name}}',
        'Your link meeticulous.com/{{slug}} is still yours',
      ],
      preheader: 'No hard feelings if you are taking a break. Reopen your slots in one click anytime.',
      emotionalTone: 'Respectful, warm, dignified goodbye/return door',
      rationale: 'Final win-back email keeps the door open gracefully and makes unsubscribing easy if they moved on.',
    },
    timing: {
      triggerEvent: 'Host inactive for 90 days',
      recipientType: 'Inactive Host',
      eligibility: 'No bookings or login for 90 days AND subscribed to lifecycle mail',
      sendingDelay: '90 days of inactivity (30 days after P2-18)',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'CRITICAL: Final win-back; stop dormancy emails after this unless host reactivates; honor unsubscribe',
      duplicatePrevention: 'Idempotency key: host_dormant_90d:<vendor_id>',
      sequencePosition: 'P2 Retention — Final 90-Day Win-back',
      expectedAction: 'Reopen booking page or opt out cleanly',
    },
    placeholders: ['first_name', 'slug', 'dashboard_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      slug: 'aastha',
      dashboard_url: `${W}/dashboard`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Door is always open' }) +
        EmailHero({
          headline: `We would love to see you back, ${d.first_name}.`,
          subtext: `It has been 90 days since your last session on Meeticulous, so this is our last nudge — we will not clutter your inbox. Your page at meeticulous.com/${d.slug} stays ready whenever you want to take bookings again.`,
          variant: 'lifecycle',
        }) +
        EmailAction({
          label: 'Reopen your dashboard',
          url: d.dashboard_url,
        }) +
        EmailHelp({
          text: 'If there is one thing that would bring you back, reply and tell us. Otherwise, you can unsubscribe below in one click.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Welcome back',
        contextIcon: 'gift',
        bodyHtml,
        reason: 'This is our final check-in for your inactive Meeticulous host account.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `We would love to see you back, ${d.first_name}.`,
        '',
        `This is our last nudge — your page at meeticulous.com/${d.slug} stays ready whenever you are.`,
        `Reopen dashboard: ${d.dashboard_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },
];

module.exports = { P2_TEMPLATES };
