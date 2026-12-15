/**
 * server/services/email/p0/templatesP1.js
 *
 * Complete P1 Email Inventory (P1-01 through P1-14):
 * Engagement, Activation, Collaboration, Guest Post-Appointment & Feature Discovery.
 * Every template uses System A (Brand / Lifecycle) with Poppins-only typography,
 * WCAG 2.2 AA verified tokens, plain-text fallback, subject-line bank, and
 * full event/suppression logic.
 */
'use strict';

const {
  EmailEyebrow,
  EmailHero,
  EmailIllustration,
  EmailAction,
  EmailFeatureSteps,
  EmailMetricRow,
  EmailNotice,
  EmailParagraph,
  EmailHelp,
} = require('./components');
const { renderLifecycleLayout } = require('./layouts');
const { tokens } = require('./tokens');
const { interpolate } = require('./templates');

const W = tokens.legal.websiteUrl;

const P1_TEMPLATES = [
  // ═══════════════════════════════════════════════════════════════════════════
  // A. HOST ENGAGEMENT
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P1-01',
    priority: 'P1',
    name: 'Your first appointment milestone',
    eventKey: 'MILESTONE_FIRST_BOOKING',
    system: 'lifecycle',
    category: 'host',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via MILESTONE_FIRST_BOOKING in server/config/emailTemplates.js and bookingConfirmation.js.',
    subjectBank: {
      primary: 'First session done. That was smooth.',
      alternatives: [
        'One down. Your Meeticulous page is officially earning its keep.',
        'Milestone unlocked: your first completed session.',
      ],
      preheader: 'You wrapped your first booking with {{guest_name}}. Here is one quick way to turn it into booking #2.',
      emotionalTone: 'Warm, celebratory, lightly playful',
      rationale: 'Short, deadpan-warm acknowledgement of a real moment without overdoing the confetti.',
    },
    timing: {
      triggerEvent: 'Host completes their first appointment (status === completed)',
      recipientType: 'Host',
      eligibility: 'completed_bookings_count === 1 AND host subscribed to lifecycle mail',
      sendingDelay: '1 hour after session marked complete',
      timezoneRules: '09:00–21:00 host local timezone (default IST)',
      suppressionConditions: 'Suppress if booking was cancelled/no-show or host unsubscribed',
      duplicatePrevention: 'Idempotency key: p1_first_milestone:<vendor_id>',
      sequencePosition: 'P1 Host Engagement — Milestone 1',
      expectedAction: 'Request a review or share booking link again',
    },
    placeholders: ['first_name', 'guest_name', 'service_name', 'profile_url', 'dashboard_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      guest_name: 'Naman Acharya',
      service_name: 'Career Direction Consultation',
      profile_url: `${W}/aastha`,
      dashboard_url: `${W}/dashboard`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Host milestone', sequence: '01 completed' }) +
        EmailHero({
          headline: `Your first session is in the books, ${d.first_name}.`,
          subtext: `You just wrapped "${d.service_name}" with ${d.guest_name} — no calendar tennis, no chasing payment screenshots. That is how it should feel every time.`,
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'ankur-pal-celebrate',
          alt: 'Ankur and Pal cheering your first completed session',
          eyebrow: 'Momentum beats perfection',
          caption:
            'Hosts who share their booking link right after a great first session typically land booking #2 within the same week.',
        }) +
        EmailAction({
          label: 'Share your booking page',
          url: d.profile_url,
          secondaryLabel: 'Open dashboard',
          secondaryUrl: d.dashboard_url,
        }) +
        EmailHelp({
          text: 'How did your first session go? Reply and tell us — we read every note and fix rough edges fast.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you completed your first appointment on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Your first session is in the books, ${d.first_name}.`,
        '',
        `You just wrapped "${d.service_name}" with ${d.guest_name}.`,
        `Share your booking page: ${d.profile_url}`,
        `Open dashboard: ${d.dashboard_url}`,
        '',
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-02',
    priority: 'P1',
    name: 'Your next appointment is easier',
    eventKey: 'HOST_REPEAT_SCHEDULING_TIP',
    system: 'lifecycle',
    category: 'host',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: trigger 48h after a host completes their first or second booking without adding buffer times or follow-up slots.',
    subjectBank: {
      primary: 'Your next booking takes half the effort.',
      alternatives: [
        'One small tweak so your calendar stays calm.',
        'Ready for booking #2 without the rush?',
      ],
      preheader: 'Add buffer time between sessions and keep your link pinned where guests ask for slots.',
      emotionalTone: 'Practical, calm, encouraging',
      rationale: 'Focuses on making the next session effortless rather than pushing vanity metrics.',
    },
    timing: {
      triggerEvent: 'Host completed >= 1 appointment',
      recipientType: 'Host',
      eligibility: 'completed_bookings_count >= 1 AND 48h elapsed since P1-01',
      sendingDelay: '48 hours after first completed session',
      timezoneRules: '09:00–19:00 host local timezone',
      suppressionConditions: 'Suppress if host already has >= 5 upcoming bookings or unsubscribed',
      duplicatePrevention: 'Idempotency key: p1_next_easier:<vendor_id>',
      sequencePosition: 'P1 Host Engagement — Activation Step 2',
      expectedAction: 'Configure buffer times and Google Calendar sync',
    },
    placeholders: ['first_name', 'availability_url', 'profile_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      availability_url: `${W}/dashboard/availability`,
      profile_url: `${W}/aastha`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Scheduling craft', sequence: 'Host tip' }) +
        EmailHero({
          headline: `Make booking #2 even smoother, ${d.first_name}.`,
          subtext:
            'Now that your first session is done, two small settings stop back-to-back fatigue before your calendar fills up.',
          variant: 'lifecycle',
        }) +
        EmailFeatureSteps({
          title: 'Two 60-second upgrades',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Add a 15-minute buffer between sessions',
              description: 'Give yourself breathing room for notes, chai, and starting the next call on time.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Keep Google Calendar connected',
              description: 'Busy blocks on your personal calendar stay off-limits automatically — zero double bookings.',
            },
          ],
        }) +
        EmailAction({
          label: 'Fine-tune your availability',
          url: d.availability_url,
          secondaryLabel: 'Copy booking link',
          secondaryUrl: d.profile_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Host tips',
        contextIcon: 'calendar-plus',
        bodyHtml,
        reason: 'You received this because you recently completed a session as a Meeticulous host.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Make booking #2 even smoother, ${d.first_name}.`,
        '',
        '1. Add a 15-minute buffer between sessions for notes and chai.',
        '2. Keep Google Calendar connected so personal busy blocks stay off-limits.',
        '',
        `Fine-tune your availability: ${d.availability_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-03',
    priority: 'P1',
    name: 'Get more from your booking page',
    eventKey: 'HOST_BOOKING_PAGE_FEATURES',
    system: 'lifecycle',
    category: 'host',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: fire for published hosts who have not yet configured multiple services, custom intake questions, or UPI/Razorpay KYC.',
    subjectBank: {
      primary: 'Three things your booking page can already do.',
      alternatives: [
        'Your link is live. Here is what else it handles for you.',
        'Get more out of meeticulous.com/{{slug}}',
      ],
      preheader: 'Paid sessions over UPI, intake questions before the call, and verified reviews — all built in.',
      emotionalTone: 'Helpful, clear, zero fluff',
      rationale: 'Grounds the reader in concrete built-in capabilities they already own.',
    },
    timing: {
      triggerEvent: 'Host published booking page >= 5 days ago with < 2 services or unused page features',
      recipientType: 'Host',
      eligibility: 'Published host AND missing at least one of: second service, KYC setup, or custom profile bio',
      sendingDelay: '5 days after booking page publish',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'Suppress if host already uses all listed features or unsubscribed',
      duplicatePrevention: 'Idempotency key: p1_page_features:<vendor_id>',
      sequencePosition: 'P1 Host Engagement — Product Adoption',
      expectedAction: 'Customize services or complete KYC in dashboard',
    },
    placeholders: ['first_name', 'slug', 'services_url', 'kyc_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      slug: 'aastha',
      services_url: `${W}/dashboard/services`,
      kyc_url: `${W}/dashboard/kyc`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Product note', sequence: 'Booking page' }) +
        EmailHero({
          headline: `Your page at meeticulous.com/${d.slug} can do more heavy lifting.`,
          subtext:
            'Right now it takes bookings. With two minutes of setup, it also handles payments, client context, and social proof on autopilot.',
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'pal-happy',
          alt: 'Pal smiling with your booking page tools',
          eyebrow: 'Already included on your account',
          caption: 'No extra plugins or third-party payment links needed.',
        }) +
        EmailFeatureSteps({
          title: 'Worth turning on next',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Offer both a quick intro call and a paid deep-dive',
              description: 'Multiple services let guests pick the right format without messaging you first.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Accept UPI and card payments via Razorpay',
              description: 'Complete KYC once so payouts settle cleanly to your bank with GST-ready records.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'Display verified guest reviews',
              description: 'Every completed session can collect a real review right on your booking page.',
            },
          ],
        }) +
        EmailAction({
          label: 'Upgrade your booking page',
          url: d.services_url,
          secondaryLabel: 'Complete payout KYC',
          secondaryUrl: d.kyc_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this product tip because you publish a host page on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Your page at meeticulous.com/${d.slug} can do more heavy lifting.`,
        '',
        '1. Offer both a quick intro call and a paid deep-dive.',
        '2. Accept UPI and card payments via Razorpay (complete KYC once).',
        '3. Collect verified guest reviews after completed sessions.',
        '',
        `Manage services: ${d.services_url}`,
        `Complete KYC: ${d.kyc_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-04',
    priority: 'P1',
    name: 'Your weekly appointment summary',
    eventKey: 'WEEKLY_HOST_RECAP',
    system: 'lifecycle',
    category: 'host',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/weeklyHostRecap.js (currently sends via utils/sendEmail.js; ready to migrate to this template).',
    subjectBank: {
      primary: 'Your week ahead: {{upcoming_count}} upcoming, {{completed_count}} completed',
      alternatives: [
        'Weekly snapshot: your Meeticulous calendar at a glance',
        'Here is how your week shaped up, {{first_name}}',
      ],
      preheader: '{{upcoming_count}} sessions coming up this week. Review your schedule in one tap.',
      emotionalTone: 'Crisp, calm, executive-summary',
      rationale: 'Leads with real numbers in the subject so the host immediately sees value without opening an empty digest.',
    },
    timing: {
      triggerEvent: 'Weekly recap cron (Monday 08:00 IST)',
      recipientType: 'Active Host',
      eligibility: 'Host has at least 1 upcoming OR 1 completed booking in the reporting window (never send empty stats)',
      sendingDelay: 'Scheduled weekly (Monday morning)',
      timezoneRules: '08:00 in host timezone (default IST)',
      suppressionConditions: 'CRITICAL: Suppress if upcoming === 0 AND completed === 0 AND cancellations === 0, or if host unsubscribed',
      duplicatePrevention: 'Idempotency key: weekly_recap:<vendor_id>:<iso_week>',
      sequencePosition: 'P1 Host Engagement — Recurring Weekly Digest',
      expectedAction: 'Review upcoming week in host dashboard',
    },
    placeholders: [
      'first_name', 'week_range', 'upcoming_count', 'completed_count',
      'cancelled_count', 'next_session_summary', 'dashboard_url', 'unsubscribe_url',
    ],
    sampleData: {
      first_name: 'Aastha',
      week_range: 'Mon 14 Dec – Sun 20 Dec',
      upcoming_count: '6',
      completed_count: '4',
      cancelled_count: '1',
      next_session_summary: 'Next up: Career Direction Consultation with Naman Acharya — Thu, 18 Dec at 11:00 AM IST.',
      dashboard_url: `${W}/dashboard/bookings`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Weekly summary', sequence: d.week_range }) +
        EmailHero({
          headline: `Your calendar snapshot, ${d.first_name}.`,
          subtext: 'Here is what wrapped up last week and what is lined up on your schedule next.',
          variant: 'lifecycle',
        }) +
        EmailMetricRow({
          items: [
            { label: 'Upcoming', value: d.upcoming_count, sub: 'Confirmed this week' },
            { label: 'Completed', value: d.completed_count, sub: 'Wrapped last week' },
            { label: 'Cancelled', value: d.cancelled_count, sub: 'Slots reopened' },
          ],
        }) +
        EmailNotice({
          title: 'Coming up next',
          body: d.next_session_summary,
          tone: 'neutral',
        }) +
        EmailAction({
          label: 'Open your schedule',
          url: d.dashboard_url,
        }) +
        EmailHelp({
          text: 'Need to block off a few hours this week? Update your availability anytime from your dashboard.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Weekly recap',
        contextIcon: 'calendar-plus',
        bodyHtml,
        reason: 'You received this weekly summary because you have active bookings on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Your calendar snapshot (${d.week_range}), ${d.first_name}`,
        '',
        `Upcoming: ${d.upcoming_count}`,
        `Completed: ${d.completed_count}`,
        `Cancelled: ${d.cancelled_count}`,
        '',
        d.next_session_summary,
        `Open your schedule: ${d.dashboard_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-05',
    priority: 'P1',
    name: 'Your booking page needs a little attention',
    eventKey: 'HOST_DORMANT_30D',
    system: 'lifecycle',
    category: 'host',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/dormancyNudges.js (HOST_DORMANT_30D).',
    subjectBank: {
      primary: 'Your calendar has been unusually quiet.',
      alternatives: [
        'Quick check-in on meeticulous.com/{{slug}}',
        'One quick refresh to get bookings moving again',
      ],
      preheader: 'No bookings in the last 30 days. Here is one specific thing to check on your page.',
      emotionalTone: 'Observant, warm, zero guilt',
      rationale: 'Light, human observation ("unusually quiet") invites action without sounding needy.',
    },
    timing: {
      triggerEvent: 'Previously active host has 0 new bookings for 30 days',
      recipientType: 'Host',
      eligibility: 'Published host with >= 1 historical booking AND 0 bookings in past 30 days AND actionable suggestion exists',
      sendingDelay: '30 days after last booking activity',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'Suppress if host paused account, has upcoming bookings, or unsubscribed',
      duplicatePrevention: 'Idempotency key: host_dormant_30d:<vendor_id>:<yyyy_mm>',
      sequencePosition: 'P1 Host Engagement — Gentle Re-activation',
      expectedAction: 'Refresh availability or share booking link',
    },
    placeholders: ['first_name', 'slug', 'suggested_action', 'availability_url', 'profile_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      slug: 'aastha',
      suggested_action: 'Check your open hours for next week — some hosts accidentally leave date overrides closed after a holiday.',
      availability_url: `${W}/dashboard/availability`,
      profile_url: `${W}/aastha`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Quick check-in', sequence: 'Booking page' }) +
        EmailHero({
          headline: `Things have been quiet on your page, ${d.first_name}.`,
          subtext: `No new bookings have landed on meeticulous.com/${d.slug} in the last 30 days. If you are taking a break, enjoy it — if not, one quick check usually gets things moving.`,
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'pal-curious',
          alt: 'Pal checking in on your quiet booking page',
          eyebrow: 'Quick calendar check',
          caption: 'Opening a few fresh slots takes under 30 seconds.',
        }) +
        EmailNotice({
          title: 'Recommended check',
          body: d.suggested_action,
          tone: 'warning',
        }) +
        EmailAction({
          label: 'Check your availability',
          url: d.availability_url,
          secondaryLabel: 'Preview your page',
          secondaryUrl: d.profile_url,
        }) +
        EmailHelp({
          text: 'Want a fresh pair of eyes on your booking page copy or pricing? Just hit reply.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Check-in',
        contextIcon: 'clock',
        bodyHtml,
        reason: 'You received this because your Meeticulous host page has had no bookings for 30 days.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Things have been quiet on your page, ${d.first_name}.`,
        '',
        `Recommended check: ${d.suggested_action}`,
        `Check your availability: ${d.availability_url}`,
        `Preview your page: ${d.profile_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // B. COLLABORATION AND TEAM ADOPTION
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P1-06',
    priority: 'P1',
    name: 'Bring your team into Meeticulous',
    eventKey: 'TEAM_INVITE_ADOPTION',
    system: 'lifecycle',
    category: 'collaboration',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration requirement: multi-seat team workspace & collaborator invite endpoints do not exist in server/controllers yet. Do not trigger until team functionality ships.',
    subjectBank: {
      primary: 'Scheduling does not have to be a solo sport.',
      alternatives: [
        'Bring your team onto one Meeticulous calendar',
        'Share bookings without sharing passwords',
      ],
      preheader: 'Invite teammates or co-hosts so bookings route cleanly without manual forwarding.',
      emotionalTone: 'Conversational, clear, practical',
      rationale: 'Directly addresses the pain of solo calendar bottlenecks and password sharing.',
    },
    timing: {
      triggerEvent: 'Eligible workspace/host has >= 10 bookings and 0 invited collaborators',
      recipientType: 'Eligible Host / Workspace Admin',
      eligibility: 'Account has team collaboration feature enabled AND collaborators_count === 0',
      sendingDelay: '7 days after crossing eligibility threshold',
      timezoneRules: '10:00–18:00 workspace local timezone',
      suppressionConditions: 'CRITICAL: Do NOT send to accounts without team functionality enabled or that already invited a teammate',
      duplicatePrevention: 'Idempotency key: p1_team_adopt:<workspace_id>',
      sequencePosition: 'P1 Collaboration — Adoption Nudge',
      expectedAction: 'Invite first collaborator',
    },
    placeholders: ['first_name', 'team_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      team_url: `${W}/dashboard/team`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Team workflows', sequence: 'Collaboration' }) +
        EmailHero({
          headline: `Bring your team into the loop, ${d.first_name}.`,
          subtext:
            'If someone else helps run your sessions, manages clients, or takes overflow calls, stop forwarding calendar invites by hand.',
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'pal-ankur-team',
          alt: 'Pal and Ankur ready for team scheduling',
          eyebrow: 'Shared availability, zero confusion',
          caption: 'Add teammates so every guest lands on the right person and everyone sees the same schedule.',
        }) +
        EmailAction({
          label: 'Invite your team',
          url: d.team_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because team collaboration is available on your Meeticulous workspace.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Bring your team into the loop, ${d.first_name}.`,
        '',
        'Add teammates so bookings route cleanly without manual forwarding.',
        `Invite your team: ${d.team_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-07',
    priority: 'P1',
    name: 'Your team is ready to collaborate',
    eventKey: 'TEAM_COLLABORATION_ACTIVE',
    system: 'lifecycle',
    category: 'collaboration',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration requirement: fires when first collaborator accepts a workspace invite (requires team invite backend).',
    subjectBank: {
      primary: '{{teammate_name}} joined your Meeticulous workspace.',
      alternatives: [
        'Your team is live on Meeticulous',
        'Ready to schedule together with {{teammate_name}}',
      ],
      preheader: 'Your first collaborator is in. Here are two quick steps to route bookings smoothly.',
      emotionalTone: 'Upbeat, operational, crisp',
      rationale: 'Names the actual teammate who joined so the email feels immediate and concrete.',
    },
    timing: {
      triggerEvent: 'First team invitation accepted',
      recipientType: 'Workspace Admin / Host',
      eligibility: 'Team collaboration enabled AND teammate invite accepted',
      sendingDelay: 'Immediate on invite acceptance',
      timezoneRules: 'Event-triggered',
      suppressionConditions: 'CRITICAL: Never send to accounts without active team functionality',
      duplicatePrevention: 'Idempotency key: p1_team_ready:<workspace_id>:<teammate_id>',
      sequencePosition: 'P1 Collaboration — Activation Confirmation',
      expectedAction: 'Assign services and verify shared availability',
    },
    placeholders: ['first_name', 'teammate_name', 'team_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      teammate_name: 'Riya Sharma',
      team_url: `${W}/dashboard/team`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Team ready', sequence: 'Collaboration' }) +
        EmailHero({
          headline: `${d.teammate_name} is in. Your team is ready.`,
          subtext: `Hi ${d.first_name}, your shared workspace is active. Set up who handles which services so bookings land in the right calendar from day one.`,
          variant: 'lifecycle',
        }) +
        EmailFeatureSteps({
          title: 'Quick next steps',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Assign services to teammates',
              description: 'Choose which sessions each collaborator can host.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Confirm calendar sync for everyone',
              description: 'Each teammate connects their Google Calendar to prevent overlaps.',
            },
          ],
        }) +
        EmailAction({
          label: 'Configure team schedule',
          url: d.team_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Team active',
        contextIcon: 'users',
        bodyHtml,
        reason: 'You received this because a teammate accepted an invite to your Meeticulous workspace.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `${d.teammate_name} is in. Your team is ready.`,
        '',
        '1. Assign services to teammates.',
        '2. Confirm calendar sync for everyone.',
        `Configure team schedule: ${d.team_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // C. GUEST ENGAGEMENT
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P1-08',
    priority: 'P1',
    name: 'Thanks for meeting with us',
    eventKey: 'BOOKING_COMPLETED_CUSTOMER',
    system: 'lifecycle',
    category: 'guest',
    recipientType: 'guest',
    backendSupport: 'supported',
    backendNotes: 'Supported via BOOKING_COMPLETED_CUSTOMER in server/config/emailTemplates.js.',
    subjectBank: {
      primary: 'Thanks for meeting with {{host_name}}.',
      alternatives: [
        'Hope your {{service_name}} session went well',
        'Session wrapped with {{host_name}}',
      ],
      preheader: 'Your session details and quick link to book again whenever you need.',
      emotionalTone: 'Thoughtful, warm, brief',
      rationale: 'Simple human gratitude that closes the loop on the session cleanly.',
    },
    timing: {
      triggerEvent: 'Appointment marked completed',
      recipientType: 'Guest',
      eligibility: 'Booking status === completed',
      sendingDelay: '30 minutes after completion',
      timezoneRules: 'Event-triggered (respect 08:00–22:00 if delayed)',
      suppressionConditions: 'Suppress if booking was cancelled or marked no-show',
      duplicatePrevention: 'Idempotency key: guest_completed:<booking_id>',
      sequencePosition: 'P1 Guest Engagement — Post-Appointment 1',
      expectedAction: 'Bookmark host page or leave feedback',
    },
    placeholders: ['first_name', 'host_name', 'service_name', 'booking_date', 'profile_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Naman',
      host_name: 'Aastha Rao',
      service_name: 'Career Direction Consultation',
      booking_date: 'Thu, 18 Dec 2026',
      profile_url: `${W}/aastha`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Session complete' }) +
        EmailHero({
          headline: `Hope your session went great, ${d.first_name}.`,
          subtext: `Thanks for booking "${d.service_name}" with ${d.host_name} on ${d.booking_date}. Whenever you are ready for a follow-up, their live calendar is always one click away.`,
          variant: 'lifecycle',
        }) +
        EmailAction({
          label: `Visit ${d.host_name}'s page`,
          url: d.profile_url,
        }) +
        EmailHelp({
          text: 'Something feel off with your booking or receipt? Reply directly to this email and we will take a look.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Thank you',
        contextIcon: 'message-circle',
        bodyHtml,
        reason: 'You received this because you completed an appointment booked through Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Hope your session went great, ${d.first_name}.`,
        '',
        `Thanks for booking "${d.service_name}" with ${d.host_name} on ${d.booking_date}.`,
        `Visit ${d.host_name}'s page: ${d.profile_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-09',
    priority: 'P1',
    name: 'Ready to book another appointment?',
    eventKey: 'REBOOK_NUDGE_CUSTOMER',
    system: 'lifecycle',
    category: 'guest',
    recipientType: 'guest',
    backendSupport: 'supported',
    backendNotes: 'Supported via REBOOK_NUDGE_CUSTOMER in server/config/emailTemplates.js.',
    subjectBank: {
      primary: 'Ready for round two with {{host_name}}?',
      alternatives: [
        'Need a follow-up for {{service_name}}?',
        'Your next slot with {{host_name}} is two taps away',
      ],
      preheader: 'Pick a fresh slot on {{host_name}}\'s live calendar — no back-and-forth required.',
      emotionalTone: 'Friendly, light, helpful',
      rationale: 'Conversational ("round two") feels natural for repeat consultations, coaching, or salon/clinic visits.',
    },
    timing: {
      triggerEvent: 'Eligible completed appointment reaches repeat-booking window (e.g. 14–21 days later)',
      recipientType: 'Guest',
      eligibility: 'Previous booking completed AND guest has no upcoming booking with this host AND subscribed to lifecycle mail',
      sendingDelay: '14 days after completed session',
      timezoneRules: '10:00–19:00 guest local timezone',
      suppressionConditions: 'Suppress if guest already rebooked this host, host paused page, or guest unsubscribed',
      duplicatePrevention: 'Idempotency key: rebook_nudge:<booking_id>',
      sequencePosition: 'P1 Guest Engagement — Repeat Booking',
      expectedAction: 'Book follow-up slot on host profile',
    },
    placeholders: ['first_name', 'host_name', 'service_name', 'profile_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Naman',
      host_name: 'Aastha Rao',
      service_name: 'Career Direction Consultation',
      profile_url: `${W}/aastha`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Follow-up' }) +
        EmailHero({
          headline: `Time for a check-in with ${d.host_name}?`,
          subtext: `It has been a couple of weeks since your "${d.service_name}" session. If you are ready for a follow-up, open slots are waiting — zero WhatsApp coordination needed.`,
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'pal-happy',
          alt: 'Pal ready for your next booking',
          eyebrow: 'Same simple booking flow',
          caption: 'Pick a slot in your timezone and lock it in under a minute.',
        }) +
        EmailAction({
          label: 'Book another session',
          url: d.profile_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you previously booked with this host on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Time for a check-in with ${d.host_name}?`,
        '',
        `Ready for a follow-up after "${d.service_name}"?`,
        `Book another session: ${d.profile_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-10',
    priority: 'P1',
    name: 'Your appointment feedback matters',
    eventKey: 'GUEST_REVIEW_NUDGE',
    system: 'lifecycle',
    category: 'guest',
    recipientType: 'guest',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/reviewNudges.js (GUEST_REVIEW_NUDGE) and client/src/pages/ReviewPage.jsx.',
    subjectBank: {
      primary: 'How was your session with {{host_name}}?',
      alternatives: [
        'Got 30 seconds to review {{host_name}}?',
        'Quick note on your {{service_name}} session',
      ],
      preheader: 'One honest line helps {{host_name}} and future guests know what to expect.',
      emotionalTone: 'Genuine, low-friction, respectful of time',
      rationale: 'Direct question performs well for review collection without sounding like a corporate NPS survey.',
    },
    timing: {
      triggerEvent: 'Completed booking has no submitted review after 24 hours',
      recipientType: 'Guest',
      eligibility: 'Booking completed AND review_submitted === false AND subscribed to lifecycle mail',
      sendingDelay: '24 hours after completion',
      timezoneRules: '10:00–20:00 guest local timezone',
      suppressionConditions: 'Suppress if guest already submitted a review, booking was cancelled/refunded, or guest unsubscribed',
      duplicatePrevention: 'Idempotency key: guest_review_nudge:<booking_id>',
      sequencePosition: 'P1 Guest Engagement — Feedback',
      expectedAction: 'Submit a review on /review/:bookingId',
    },
    placeholders: ['first_name', 'host_name', 'service_name', 'review_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Naman',
      host_name: 'Aastha Rao',
      service_name: 'Career Direction Consultation',
      review_url: `${W}/review/mt-8492a`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Quick feedback' }) +
        EmailHero({
          headline: `How did "${d.service_name}" go, ${d.first_name}?`,
          subtext: `Independent hosts rely on honest feedback from real sessions. Drop a 30-second review for ${d.host_name} — good, great, or what could be sharper.`,
          variant: 'lifecycle',
        }) +
        EmailAction({
          label: 'Leave a quick review',
          url: d.review_url,
          hint: 'Takes under 30 seconds. No essay required.',
        }) +
        EmailHelp({
          text: 'Had an issue you want to share privately with our team instead? Just reply to this email.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Feedback',
        contextIcon: 'message-circle',
        bodyHtml,
        reason: 'You received this because you completed a session on Meeticulous and have not left a review yet.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `How did "${d.service_name}" go, ${d.first_name}?`,
        '',
        `Share a quick 30-second review for ${d.host_name}: ${d.review_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // D. EDUCATION AND FEATURE DISCOVERY
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P1-11',
    priority: 'P1',
    name: 'One feature you might have missed',
    eventKey: 'HOST_FEATURE_SPOTLIGHT',
    system: 'lifecycle',
    category: 'education',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: feature-discovery drip checking unused capabilities (e.g., WhatsApp reminders via AiSensy or Google Calendar sync).',
    subjectBank: {
      primary: 'One quiet feature that cuts no-shows in half.',
      alternatives: [
        'Did you know Meeticulous sends WhatsApp reminders too?',
        'One thing you might have missed in your dashboard',
      ],
      preheader: 'Email + WhatsApp reminders run automatically so guests actually show up on time.',
      emotionalTone: 'Curious, useful, one-idea-per-email',
      rationale: 'Focuses on a single high-impact feature (WhatsApp + email reminders) rather than a laundry list.',
    },
    timing: {
      triggerEvent: 'Host active >= 10 days and has not explored spotlighted feature',
      recipientType: 'Host',
      eligibility: 'Published host AND feature not yet used AND no P0 onboarding email in last 48h',
      sendingDelay: '10 days after publish',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'CRITICAL: Do not promote a feature the host already uses; honor unsubscribe',
      duplicatePrevention: 'Idempotency key: p1_feature_spotlight:<vendor_id>:<feature_key>',
      sequencePosition: 'P1 Education — Feature Discovery 1',
      expectedAction: 'Open dashboard notification/reminder settings',
    },
    placeholders: ['first_name', 'feature_name', 'dashboard_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      feature_name: 'Automatic WhatsApp & email reminders',
      dashboard_url: `${W}/dashboard`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Feature spotlight', sequence: '01' }) +
        EmailHero({
          headline: `No-shows hate this one setting, ${d.first_name}.`,
          subtext: `In India, people check WhatsApp faster than email. ${d.feature_name} nudge your guests before every session with their exact time and join link — so you spend zero time sending "are we still on?" texts.`,
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'tara-starry',
          alt: 'Tara cheering with automatic reminder insights',
          eyebrow: 'Fewer ghosted slots',
          caption: 'Reminders fire automatically and cancel themselves the second a booking is rescheduled or cancelled.',
        }) +
        EmailAction({
          label: 'Review your booking settings',
          url: d.dashboard_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this product education note as a Meeticulous host.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `No-shows hate this one setting, ${d.first_name}.`,
        '',
        `${d.feature_name} nudge your guests before every session with their exact time and join link.`,
        `Review settings: ${d.dashboard_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-12',
    priority: 'P1',
    name: 'A smarter way to manage your schedule',
    eventKey: 'HOST_SCHEDULE_WORKFLOW_GUIDE',
    system: 'lifecycle',
    category: 'education',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: educational workflow email for hosts with >= 3 bookings who have not configured date overrides or daily booking limits.',
    subjectBank: {
      primary: 'Protect your deep-work hours without closing your page.',
      alternatives: [
        'A calmer way to run your weekly calendar',
        'How top hosts keep their afternoons free',
      ],
      preheader: 'Use date overrides and focused booking windows so your calendar works around your energy.',
      emotionalTone: 'Calm, tactical, Jira-like teaching clarity',
      rationale: 'Speaks to a real daily pain (fragmented calendars) with an immediately actionable workflow.',
    },
    timing: {
      triggerEvent: 'Host has >= 3 bookings and has not used date overrides',
      recipientType: 'Host',
      eligibility: 'Active host AND subscribed to product tips',
      sendingDelay: '14 days after publish (at least 4 days after P1-11)',
      timezoneRules: '10:00–17:00 host local timezone',
      suppressionConditions: 'Suppress if host already uses date overrides or unsubscribed',
      duplicatePrevention: 'Idempotency key: p1_schedule_workflow:<vendor_id>',
      sequencePosition: 'P1 Education — Workflow 2',
      expectedAction: 'Configure weekly windows & date overrides',
    },
    placeholders: ['first_name', 'availability_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      availability_url: `${W}/dashboard/availability`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Workflow guide', sequence: 'Schedule' }) +
        EmailHero({
          headline: `Stop letting 30-minute calls chop up your whole day.`,
          subtext: `Hi ${d.first_name}, the fastest way to keep your calendar calm is batching bookings into specific windows instead of leaving 9 AM to 7 PM wide open.`,
          variant: 'lifecycle',
        }) +
        EmailFeatureSteps({
          title: 'A simple 3-part schedule setup',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Batch calls into two daily blocks',
              description: 'Keep mornings for deep work and open 2 PM – 5 PM for client sessions.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Use Date Overrides for travel and festivals',
              description: 'Block Diwali, long weekends, or travel days once without changing your weekly routine.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'Set minimum notice time',
              description: 'Stop surprise bookings 15 minutes before you were about to eat lunch.',
            },
          ],
        }) +
        EmailAction({
          label: 'Tune your schedule',
          url: d.availability_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Workflow',
        contextIcon: 'calendar-plus',
        bodyHtml,
        reason: 'You received this scheduling guide because you host appointments on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'Stop letting 30-minute calls chop up your whole day.',
        '',
        '1. Batch calls into two daily blocks.',
        '2. Use Date Overrides for travel and festivals.',
        '3. Set minimum notice time to avoid surprise last-minute bookings.',
        '',
        `Tune your schedule: ${d.availability_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-13',
    priority: 'P1',
    name: 'Make your booking experience smoother',
    eventKey: 'HOST_SMOOTH_BOOKING_GUIDE',
    system: 'lifecycle',
    category: 'education',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: practical booking-conversion tips grounded in existing profile/service fields (clear descriptions, duration, cancellation policy).',
    subjectBank: {
      primary: 'Three tiny edits that make guests book faster.',
      alternatives: [
        'Make your booking page effortless to say yes to',
        'A 2-minute polish for meeticulous.com/{{slug}}',
      ],
      preheader: 'Clear session titles, honest durations, and a real photo remove 90% of hesitation.',
      emotionalTone: 'Helpful, crisp, craft-focused',
      rationale: 'Promises fast, concrete wins ("Three tiny edits") that hosts can apply in two minutes.',
    },
    timing: {
      triggerEvent: 'Host has page views but low booking conversion after 21 days',
      recipientType: 'Host',
      eligibility: 'Published host >= 21 days AND subscribed to lifecycle tips',
      sendingDelay: '21 days after publish',
      timezoneRules: '10:00–18:00 host local timezone',
      suppressionConditions: 'Suppress if host unsubscribed or account paused',
      duplicatePrevention: 'Idempotency key: p1_smooth_booking:<vendor_id>',
      sequencePosition: 'P1 Education — Conversion Polish',
      expectedAction: 'Refine service description and host bio',
    },
    placeholders: ['first_name', 'slug', 'services_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      slug: 'aastha',
      services_url: `${W}/dashboard/services`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Page craft', sequence: 'Conversion' }) +
        EmailHero({
          headline: `Remove the guesswork from your booking page, ${d.first_name}.`,
          subtext:
            'Guests hesitate when they are not sure what happens on the call. Three small details turn browsers into confirmed bookings.',
          variant: 'lifecycle',
        }) +
        EmailFeatureSteps({
          title: 'The 2-minute checklist',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Spell out the outcome in your service title',
              description: '"45-min Portfolio Review" converts far better than "1:1 Consultation".',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Say what guests should bring',
              description: 'Two lines in the description ("Bring your resume or 2 questions") make guests feel prepared.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'Keep a warm, clear profile photo',
              description: 'People book people. A friendly photo builds instant trust before they pick a slot.',
            },
          ],
        }) +
        EmailAction({
          label: 'Polish your services',
          url: d.services_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this page-polish tip because you host services on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Remove the guesswork from your booking page, ${d.first_name}.`,
        '',
        '1. Spell out the outcome in your service title.',
        '2. Say what guests should bring.',
        '3. Keep a warm, clear profile photo.',
        '',
        `Polish your services: ${d.services_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P1-14',
    priority: 'P1',
    name: 'Your Meeticulous progress',
    eventKey: 'MILESTONE_10_BOOKINGS',
    system: 'lifecycle',
    category: 'education',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via MILESTONE_10_BOOKINGS / HOST_FIRST_REPEAT in server/config/emailTemplates.js. Only render metrics backed by actual DB rows.',
    subjectBank: {
      primary: '{{milestone_headline}} — look at that progress.',
      alternatives: [
        'You just crossed {{completed_count}} completed sessions',
        'A quick pause to appreciate your momentum, {{first_name}}',
      ],
      preheader: '{{completed_count}} completed bookings and {{repeat_guests_count}} repeat guests so far.',
      emotionalTone: 'Proud, grounded, data-honest',
      rationale: 'Celebrates real verified activity rather than arbitrary badges.',
    },
    timing: {
      triggerEvent: 'Host hits a verified adoption milestone (5, 10, 50 completed bookings, or first repeat guest)',
      recipientType: 'Host',
      eligibility: 'Verified DB count matches milestone threshold AND host subscribed to lifecycle mail',
      sendingDelay: 'Immediate on milestone completion (during 09:00–21:00 local)',
      timezoneRules: '09:00–21:00 host local timezone',
      suppressionConditions: 'CRITICAL: Only display milestones supported by real data; suppress if unsubscribed',
      duplicatePrevention: 'Idempotency key: p1_progress:<vendor_id>:<milestone_key>',
      sequencePosition: 'P1 Education — Progress Milestone',
      expectedAction: 'View insights and share milestone/booking link',
    },
    placeholders: [
      'first_name', 'milestone_headline', 'completed_count', 'repeat_guests_count',
      'hours_saved', 'insights_url', 'unsubscribe_url',
    ],
    sampleData: {
      first_name: 'Aastha',
      milestone_headline: '10 sessions completed',
      completed_count: '10',
      repeat_guests_count: '3',
      hours_saved: '~3 hrs',
      insights_url: `${W}/dashboard/insights`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Your progress', sequence: d.milestone_headline }) +
        EmailHero({
          headline: `${d.milestone_headline}, ${d.first_name}.`,
          subtext:
            'No spreadsheets, no "which UPI ID should I send to?" DMs — just real sessions booked, confirmed, and completed.',
          variant: 'lifecycle',
        }) +
        EmailMetricRow({
          items: [
            { label: 'Completed sessions', value: d.completed_count, sub: 'Verified bookings' },
            { label: 'Repeat guests', value: d.repeat_guests_count, sub: 'Came back for more' },
            { label: 'Admin time saved', value: d.hours_saved, sub: 'Estimated coordination' },
          ],
        }) +
        EmailParagraph(
          'Every repeat guest is proof that your sessions deliver real value. Keep your link handy wherever new clients find you.',
          { top: 16 }
        ) +
        EmailAction({
          label: 'View your insights',
          url: d.insights_url,
        }) +
        EmailHelp();

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this milestone update because of your verified booking activity on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `${d.milestone_headline}, ${d.first_name}.`,
        '',
        `Completed sessions: ${d.completed_count}`,
        `Repeat guests: ${d.repeat_guests_count}`,
        `Estimated admin time saved: ${d.hours_saved}`,
        '',
        `View your insights: ${d.insights_url}`,
        `Unsubscribe: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },
];

module.exports = { P1_TEMPLATES };
