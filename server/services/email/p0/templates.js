/**
 * server/services/email/p0/templates.js
 *
 * Complete P0 Email Inventory (P0-01 through P0-15) for Meeticulous.
 * Each entry contains:
 * - Metadata (id, eventKey, system: 'lifecycle' | 'transactional', category, recipientType, backendSupport)
 * - Subject-Line Bank (primary subject, 2 alternatives, preheader, emotionalTone, subjectRationale)
 * - Timing, Triggers & Sequence Logic (trigger, eligibility, delay, timezone, suppression, dedupe, sequence, expectedAction)
 * - Dynamic placeholders & realistic sample data (including host/guest variants where applicable)
 * - renderHtml(data, opts) -> full responsive, inline-styled, dark-mode-safe HTML email
 * - renderText(data, opts) -> clean plain-text fallback
 */
'use strict';

const {
  EmailEyebrow,
  EmailHero,
  EmailIllustration,
  EmailAction,
  EmailStatus,
  EmailBookingCard,
  EmailFeatureSteps,
  EmailOTP,
  EmailRescheduleDiff,
  EmailPaymentSummary,
  EmailNotice,
  EmailParagraph,
  EmailFallbackLink,
  EmailHelp,
} = require('./components');
const { renderLifecycleLayout, renderTransactionalLayout } = require('./layouts');
const { tokens } = require('./tokens');

const interpolate = (str, data = {}) =>
  String(str || '').replace(/\{\{(\w+)\}\}/g, (_, k) =>
    data[k] != null && data[k] !== '' ? String(data[k]) : `{{${k}}}`
  );

const W = tokens.legal.websiteUrl;

const P0_TEMPLATES = [
  // ═══════════════════════════════════════════════════════════════════════════
  // A. ACCOUNT AND AUTHENTICATION
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P0-01',
    name: 'Welcome to Meeticulous',
    eventKey: 'GUEST_WELCOME',
    system: 'lifecycle',
    category: 'account',
    recipientType: 'user',
    backendSupport: 'supported',
    backendNotes: 'Emitted on signup in server/controllers/authController.js (GUEST_WELCOME).',
    subjectBank: {
      primary: 'Welcome. Let us get your time sorted.',
      alternatives: [
        'Your first Meet starts here.',
        'A little less scheduling chaos starts today.',
      ],
      preheader: 'One link, zero 17-message calendar ping-pong. Here is where to begin.',
      emotionalTone: 'Warm, confident, lightly witty',
      rationale: 'Short, human, and immediately frames the core benefit ("get your time sorted") with subtle Desi warmth and zero startup hype.',
    },
    timing: {
      triggerEvent: 'New user account created (guest or general signup)',
      recipientType: 'New user',
      eligibility: 'First-time account creation with a valid, non-placeholder email address',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Event-triggered; send immediately regardless of local hour',
      suppressionConditions: 'Suppress if user already received VENDOR_WELCOME in the same signup flow',
      duplicatePrevention: 'Idempotency key: welcome:<user_id> (send once per account)',
      sequencePosition: 'Account Onboarding — Message 1 of 1 (P0)',
      expectedAction: 'Open Meeticulous and explore bookings or dashboard',
    },
    placeholders: ['first_name', 'dashboard_url', 'explore_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Naman',
      dashboard_url: `${W}/user`,
      explore_url: `${W}/explore`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Getting started', sequence: 'Step 01' }) +
        EmailHero({
          headline: `Welcome in, ${d.first_name}. Meeting plans? Sorted.`,
          subtext:
            'Nobody needs another 17-message "are you free Tuesday?" thread. Meeticulous keeps your bookings, reminders, and meeting links in one calm place.',
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'ankur-wave',
          alt: 'Ankur, the Meeticulous onboarding mascot waving hello',
          eyebrow: 'Less back-and-forth. More booked.',
          caption:
            'Pick a time, confirm in seconds, and let us handle the reminders so your calendar stops springing surprises on you.',
        }) +
        EmailAction({
          label: 'Get started',
          url: d.dashboard_url,
          secondaryLabel: 'Browse hosts',
          secondaryUrl: d.explore_url,
        }) +
        EmailFeatureSteps({
          title: 'What you can do right away',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Book without the back-and-forth',
              description: 'See live open slots in your timezone and lock a time in under a minute.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Reschedule without the awkward texts',
              description: 'Plans change. Move or manage any booking straight from your confirmation link.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'Get nudged before it starts',
              description: 'Timely reminders with your exact join link so you are never scrambling at 9:59 AM.',
            },
          ],
        }) +
        EmailHelp({
          text: 'Need a hand finding something? Just reply to this email — an actual human on our team reads it.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you created a Meeticulous account.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Welcome in, ${d.first_name}. Meeting plans? Sorted.`,
        '',
        'Nobody needs another 17-message "are you free Tuesday?" thread. Meeticulous keeps your bookings, reminders, and meeting links in one calm place.',
        '',
        `Get started: ${d.dashboard_url}`,
        `Browse hosts: ${d.explore_url}`,
        '',
        'What you can do right away:',
        '1. Book without the back-and-forth — see live open slots in your timezone.',
        '2. Reschedule without the awkward texts — manage any booking from your confirmation link.',
        '3. Get nudged before it starts — timely reminders with your join link.',
        '',
        `Questions? Just reply or write to ${tokens.legal.supportEmail}.`,
        `-- ${tokens.legal.brandName} (${tokens.legal.company})`,
      ].join('\n');
    },
  },

  {
    id: 'P0-02',
    name: 'Verify your email',
    eventKey: 'AUTH_EMAIL_VERIFICATION',
    system: 'transactional',
    category: 'account',
    recipientType: 'user',
    backendSupport: 'template_only',
    backendNotes: 'Template AUTH_EMAIL_VERIFICATION exists in server/config/emailTemplates.js, but zero backend callers emit it yet. Future backend hookup required if email-link verification is enabled.',
    subjectBank: {
      primary: 'Verify your Meeticulous email address',
      alternatives: [
        'Confirm your email to finish setting up Meeticulous',
        'One quick click to verify your email',
      ],
      preheader: 'Confirm your email address so we know where to send your bookings and receipts.',
      emotionalTone: 'Clear, calm, trustworthy',
      rationale: 'Direct action verb + brand name ensures immediate recognition in the inbox without sounding promotional.',
    },
    timing: {
      triggerEvent: 'Email verification requested on signup or email change',
      recipientType: 'New or updating user',
      eligibility: 'Unverified email address on account',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Event-triggered; send immediately',
      suppressionConditions: 'Suppress if email is already marked verified',
      duplicatePrevention: 'Rate-limit resends to 1 per 60 seconds per email',
      sequencePosition: 'Transactional Auth — Standalone',
      expectedAction: 'Click Verify email button within 24 hours',
    },
    placeholders: ['first_name', 'verify_url', 'expires_in'],
    sampleData: {
      first_name: 'Naman',
      verify_url: `${W}/verify-email?token=mt_ver_9f8a7b6c5d4e`,
      expires_in: '24 hours',
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `Confirm your email, ${d.first_name}`,
          subtext:
            'Tap the button below to verify your email address. Once confirmed, we will send your booking confirmations, reminders, and receipts here.',
          variant: 'transactional',
        }) +
        EmailAction({
          label: 'Verify email',
          url: d.verify_url,
          hint: `This verification link expires in ${d.expires_in}.`,
        }) +
        EmailFallbackLink({
          label: 'Button not opening? Copy and paste this verification link into your browser:',
          url: d.verify_url,
        }) +
        EmailNotice({
          title: 'Did not sign up for Meeticulous?',
          body: 'You can safely ignore this email. Your address will not be verified unless someone clicks the link above.',
          tone: 'neutral',
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'verification',
        statusLabel: 'Verification required',
        bodyHtml,
        reason: 'You received this transactional email because email verification was requested for your Meeticulous account.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Confirm your email, ${d.first_name}`,
        '',
        'Open the link below to verify your Meeticulous email address:',
        d.verify_url,
        '',
        `This link expires in ${d.expires_in}.`,
        'If you did not request this, you can safely ignore this email.',
        '',
        `Need help? Contact ${tokens.legal.supportEmail}`,
      ].join('\n');
    },
  },

  {
    id: 'P0-03',
    name: 'Login OTP / Verification code',
    eventKey: 'BOOKING_OTP',
    system: 'transactional',
    category: 'account',
    recipientType: 'user',
    backendSupport: 'supported',
    backendNotes: 'Emitted immediately via server/utils/notify.js (BOOKING_OTP, immediate: true).',
    subjectBank: {
      primary: 'Your Meeticulous verification code: {{otp}}',
      alternatives: [
        'Your Meeticulous verification code',
        'Your sign-in code is inside',
      ],
      preheader: 'Use {{otp}} to verify your sign-in. Expires in {{expires_in}}.',
      emotionalTone: 'Direct, secure, zero fluff',
      rationale: 'Putting the code in the subject lets mobile OS auto-fill and notification previews display it immediately without even opening the email.',
    },
    timing: {
      triggerEvent: 'User requests email OTP for login or booking verification',
      recipientType: 'Guest or Host requesting OTP',
      eligibility: 'Active OTP challenge generated by auth/booking flow',
      sendingDelay: 'Immediate (bypasses queue; synchronous priority send)',
      timezoneRules: 'Event-triggered; send immediately',
      suppressionConditions: 'Never suppressed by marketing unsubscribes',
      duplicatePrevention: 'Rate-limited by otpStore cooldown; new OTP invalidates previous code',
      sequencePosition: 'Transactional Auth — Standalone',
      expectedAction: 'Enter 6-digit OTP into Meeticulous within 10 minutes',
    },
    placeholders: ['otp', 'expires_in', 'request_context'],
    sampleData: {
      otp: '482916',
      expires_in: '10 minutes',
      request_context: 'Chrome on Windows · Bengaluru, India',
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: 'Your verification code',
          subtext:
            'Enter the 6-digit code below to continue on Meeticulous. Do not share this code with anyone.',
          variant: 'transactional',
        }) +
        EmailOTP({
          code: d.otp,
          expiresIn: d.expires_in,
          label: 'One-time verification code',
        }) +
        EmailNotice({
          title: 'Security check',
          body: `Requested from ${d.request_context}. Meeticulous will never ask you for this code over a phone call, WhatsApp, or email. If you did not request this code, you can ignore this message — your account stays safe.`,
          tone: 'neutral',
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'verification',
        statusLabel: 'Verification required',
        bodyHtml,
        reason: 'This is a mandatory security email sent because a verification code was requested for your account.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'Your Meeticulous verification code',
        '',
        `Code: ${d.otp}`,
        `Expires in: ${d.expires_in}`,
        '',
        `Requested from: ${d.request_context}`,
        'Do not share this code with anyone. Meeticulous will never ask for it over phone, WhatsApp, or email.',
        'If you did not request this code, you can safely ignore this email.',
      ].join('\n');
    },
  },

  {
    id: 'P0-04',
    name: 'Password reset',
    eventKey: 'PASSWORD_RESET',
    system: 'transactional',
    category: 'account',
    recipientType: 'user',
    backendSupport: 'supported',
    backendNotes: 'Emitted in server/controllers/authController.js:1840 (PASSWORD_RESET). Currently sends a 10-minute OTP code; reset URL fallback is included for link-based recovery compatibility.',
    subjectBank: {
      primary: 'Reset your Meeticulous password',
      alternatives: [
        'Your Meeticulous password reset code',
        'Password reset requested for your account',
      ],
      preheader: 'Use code {{otp}} or the link inside to reset your password. Expires in {{expires_in}}.',
      emotionalTone: 'Calm, clear, security-first',
      rationale: 'Clear and predictable subject builds instant trust and helps users find the email fast when locked out.',
    },
    timing: {
      triggerEvent: 'User submits forgot-password request',
      recipientType: 'Account holder',
      eligibility: 'Account exists with password-based auth enabled',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Event-triggered; send immediately',
      suppressionConditions: 'Never suppressed by marketing unsubscribes',
      duplicatePrevention: 'Rate-limited per account; issuing a new token invalidates prior tokens',
      sequencePosition: 'Transactional Auth — Standalone',
      expectedAction: 'Enter reset code or click Reset password within 10 minutes',
    },
    placeholders: ['first_name', 'otp', 'reset_url', 'expires_in'],
    sampleData: {
      first_name: 'Naman',
      otp: '739204',
      reset_url: `${W}/reset-password?token=mt_rst_6a5b4c3d2e1f`,
      expires_in: '10 minutes',
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: 'Reset your password',
          subtext: `Hi ${d.first_name}, we received a request to reset your Meeticulous password. Use the code below or tap the button to set a new one.`,
          variant: 'transactional',
        }) +
        EmailOTP({
          code: d.otp,
          expiresIn: d.expires_in,
          label: 'Password reset code',
        }) +
        EmailAction({
          label: 'Reset password',
          url: d.reset_url,
          hint: `This code and link both expire in ${d.expires_in}.`,
        }) +
        EmailFallbackLink({
          label: 'Button not working? Paste this link into your browser:',
          url: d.reset_url,
        }) +
        EmailNotice({
          title: 'Did not ask for a password reset?',
          body: 'Your password has not been changed. You can ignore this email safely — or reply to us if you think someone is trying to access your account.',
          tone: 'neutral',
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'security',
        statusLabel: 'Security notice',
        bodyHtml,
        reason: 'You received this security email because a password reset was requested for your account.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'Reset your Meeticulous password',
        '',
        `Hi ${d.first_name}, use this code to reset your password: ${d.otp}`,
        `Or open this link: ${d.reset_url}`,
        `Expires in: ${d.expires_in}`,
        '',
        'If you did not request a password reset, your password remains unchanged and no action is needed.',
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // B. HOST EMAILS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P0-05',
    name: 'Host onboarding',
    eventKey: 'VENDOR_WELCOME',
    system: 'lifecycle',
    category: 'host',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Emitted on host signup in server/controllers/authController.js (lines 419, 712 — VENDOR_WELCOME).',
    subjectBank: {
      primary: 'Your booking page is three steps away.',
      alternatives: [
        'Welcome, host. Let us get your calendar working for you.',
        'Less chasing DMs. More confirmed bookings.',
      ],
      preheader: 'Add one service, set your hours, and share your link. Takes about 4 minutes.',
      emotionalTone: 'Encouraging, practical, grounded',
      rationale: 'Concrete ("three steps away") lowers activation friction and makes setup feel fast and finishable.',
    },
    timing: {
      triggerEvent: 'New host account created via Google/LinkedIn host onboarding',
      recipientType: 'Host',
      eligibility: 'New host profile created',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Event-triggered; send immediately',
      suppressionConditions: 'Suppress if host has already published a live booking page before send',
      duplicatePrevention: 'Idempotency key: host_welcome:<vendor_id>',
      sequencePosition: 'Host Onboarding — Step 1 of 3',
      expectedAction: 'Complete setup (add first service + availability)',
    },
    placeholders: ['first_name', 'setup_url', 'slug'],
    sampleData: {
      first_name: 'Aastha',
      setup_url: `${W}/dashboard`,
      slug: 'aastha',
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Host onboarding', sequence: 'Step 01 of 03' }) +
        EmailHero({
          headline: `Welcome aboard, ${d.first_name}. Let us get your page live.`,
          subtext:
            'Your calendar called. It wants fewer "what time works for you?" DMs and more confirmed sessions that actually pay on time.',
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'ankur-wave',
          alt: 'Ankur, the Meeticulous growth mascot waving hello',
          eyebrow: 'Four minutes to your first link',
          caption:
            'Once your page is live, guests pick an open slot, pay via UPI or card, and get their calendar invite automatically.',
        }) +
        EmailFeatureSteps({
          title: 'Three quick steps to go live',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Add your first service',
              description: 'Name your session, set the duration, and pick your price (or keep it free).',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Set your weekly hours',
              description: 'Tell us when you are actually free — connect Google Calendar so we never double-book you.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'Share your booking link',
              description: `Drop meeticulous.com/${d.slug} in your bio, WhatsApp, or email signature.`,
            },
          ],
        }) +
        EmailAction({
          label: 'Complete setup',
          url: d.setup_url,
        }) +
        EmailHelp({
          text: 'Want a quick hand pricing your first service or connecting your calendar? Hit reply — we love helping new hosts go live.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you started setting up a host account on Meeticulous.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Welcome aboard, ${d.first_name}. Let us get your page live.`,
        '',
        'Your calendar called. It wants fewer "what time works for you?" DMs and more confirmed sessions.',
        '',
        'Three quick steps to go live:',
        '1. Add your first service (name, duration, price).',
        '2. Set your weekly hours and connect Google Calendar.',
        `3. Share your booking link (meeticulous.com/${d.slug}).`,
        '',
        `Complete setup: ${d.setup_url}`,
        '',
        `Need help? Reply to this email or write to ${tokens.legal.supportEmail}.`,
      ].join('\n');
    },
  },

  {
    id: 'P0-06',
    name: 'Booking page ready',
    eventKey: 'HOST_BOOKING_PAGE_READY',
    system: 'lifecycle',
    category: 'host',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Missing backend trigger: server/controllers/vendorOnboardingController.js (advanceToLive / markComplete) currently emits no email when a host publishes their booking page.',
    subjectBank: {
      primary: 'You are live. Your booking page is ready.',
      alternatives: [
        'Your link is live: meeticulous.com/{{slug}}',
        'Officially bookable. Go share your link.',
      ],
      preheader: 'meeticulous.com/{{slug}} is open for bookings. Put it where clients already find you.',
      emotionalTone: 'Celebratory, crisp, action-oriented',
      rationale: 'Marks the milestone cleanly without over-the-top hype, and immediately prompts the single highest-leverage action: sharing the link.',
    },
    timing: {
      triggerEvent: 'Host publishes booking page (onboarding completed / first active service live)',
      recipientType: 'Host',
      eligibility: 'Host has at least 1 active service and public profile slug enabled',
      sendingDelay: 'Immediate on publish (0 minutes)',
      timezoneRules: 'Event-triggered; send immediately',
      suppressionConditions: 'Suppress all P0-07 incomplete setup reminders once this fires',
      duplicatePrevention: 'Idempotency key: page_ready:<vendor_id> (send once on first publish)',
      sequencePosition: 'Host Onboarding — Step 2 of 3 (Activation Milestone)',
      expectedAction: 'Preview and share booking page URL',
    },
    placeholders: ['first_name', 'slug', 'profile_url', 'service_name', 'dashboard_url'],
    sampleData: {
      first_name: 'Aastha',
      slug: 'aastha',
      profile_url: `${W}/aastha`,
      service_name: 'Career Direction Consultation',
      dashboard_url: `${W}/dashboard`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'You are live', sequence: 'Milestone' }) +
        EmailHero({
          headline: `Officially bookable, ${d.first_name}.`,
          subtext: `Your booking page is live with "${d.service_name}" ready for guests. One less thing to coordinate — just send your link and let people book themselves.`,
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'ankur-pal-celebrate',
          alt: 'Ankur and Pal cheering for your live booking page',
          eyebrow: 'Your live booking link',
          caption: `meeticulous.com/${d.slug} — open for bookings, payments, and automatic reminders.`,
        }) +
        EmailAction({
          label: 'View your booking page',
          url: d.profile_url,
          secondaryLabel: 'Open host dashboard',
          secondaryUrl: d.dashboard_url,
        }) +
        EmailFeatureSteps({
          title: 'Three places your link works hardest',
          steps: [
            {
              number: '1',
              state: 'todo',
              title: 'WhatsApp Business greeting or status',
              description: 'Turn "are you free this week?" messages into instant self-serve bookings.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Instagram bio and LinkedIn featured section',
              description: 'Let curious visitors book while they are already looking at your work.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'Your email signature',
              description: 'A quiet "Book a session with me" link saves hours every month.',
            },
          ],
        }) +
        EmailHelp({
          text: 'Want us to take a quick look at your page and share tips? Reply with your link and we will check it out.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'ee',
        bodyHtml,
        reason: 'You received this because you published your Meeticulous booking page.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Officially bookable, ${d.first_name}.`,
        '',
        `Your booking page is live with "${d.service_name}" ready for guests.`,
        `Your link: ${d.profile_url}`,
        `Host dashboard: ${d.dashboard_url}`,
        '',
        'Three places your link works hardest:',
        '1. WhatsApp Business greeting or status',
        '2. Instagram bio and LinkedIn featured section',
        '3. Your email signature',
        '',
        `Questions? Reply or write to ${tokens.legal.supportEmail}.`,
      ].join('\n');
    },
  },

  {
    id: 'P0-07',
    name: 'Incomplete setup reminder',
    eventKey: 'PROFILE_COMPLETION_REMINDER',
    system: 'lifecycle',
    category: 'host',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/profileCompletion.js (PROFILE_COMPLETION_REMINDER) and activationNudges.js (HOST_ADD_SERVICE_NUDGE). Note: activation_nudges feature flag defaults OFF.',
    subjectBank: {
      primary: 'One small step left before you can take bookings.',
      alternatives: [
        'Your booking page is almost ready.',
        'Your calendar is waiting for you.',
      ],
      preheader: 'Finish "{{unfinished_step}}" and your Meeticulous link goes live.',
      emotionalTone: 'Helpful, lightly nudging, zero guilt',
      rationale: 'Specific and low-pressure ("One small step left") avoids guilt-tripping while signaling how close the host is to finishing.',
    },
    timing: {
      triggerEvent: 'Host started onboarding but did not complete setup within 24 hours',
      recipientType: 'Host',
      eligibility: 'Host account created >= 24h ago AND missing at least one required setup step (service, availability, or profile)',
      sendingDelay: '24 hours after signup (first reminder)',
      timezoneRules: 'Send between 09:00 and 20:00 in host local timezone (default IST)',
      suppressionConditions: 'CRITICAL: Suppress immediately if setup is completed, booking page is published, or host unsubscribed from lifecycle emails',
      duplicatePrevention: 'Idempotency key: incomplete_setup:<vendor_id>:<step_key> (max 1 reminder per stalled step)',
      sequencePosition: 'Host Onboarding — Recovery Nudge',
      expectedAction: 'Complete the specific unfinished setup step',
    },
    placeholders: ['first_name', 'unfinished_step', 'unfinished_step_detail', 'resume_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      unfinished_step: 'Set your weekly availability',
      unfinished_step_detail: 'Pick the days and hours guests can book you — you can change them anytime.',
      resume_url: `${W}/dashboard/availability`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailEyebrow({ label: 'Your next step', sequence: 'Almost live' }) +
        EmailHero({
          headline: `You are almost there, ${d.first_name}.`,
          subtext: `Your Meeticulous page is paused on one step: ${d.unfinished_step}. Knock that out in two minutes and you are ready to take bookings.`,
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'pal-curious',
          alt: 'Pal peeking in to check on your setup',
          eyebrow: 'One step left',
          caption: 'Finish your hours once and your calendar runs on autopilot.',
        }) +
        EmailFeatureSteps({
          title: 'Your setup progress',
          steps: [
            {
              number: '1',
              state: 'done',
              title: 'Claimed your Meeticulous link',
              description: 'Your personal URL is reserved and waiting.',
            },
            {
              number: '2',
              state: 'done',
              title: 'Created your first service',
              description: 'Session title, duration, and pricing are saved.',
            },
            {
              number: '3',
              state: 'current',
              title: d.unfinished_step,
              description: d.unfinished_step_detail,
            },
          ],
        }) +
        EmailAction({
          label: 'Continue setup',
          url: d.resume_url,
          hint: 'Picks up right where you left off.',
        }) +
        EmailHelp({
          text: 'Hit a snag or not sure how to structure your slots? Reply to this email and we will help you set it up.',
        });

      return renderLifecycleLayout({
        subject,
        preheader,
        lifecycleStyle: 'wordmark',
        contextTag: 'Setup reminder',
        contextIcon: 'clock',
        bodyHtml,
        reason: 'You received this reminder because your Meeticulous host setup is not finished yet.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `You are almost there, ${d.first_name}.`,
        '',
        `Your Meeticulous page is paused on one step: ${d.unfinished_step}.`,
        d.unfinished_step_detail,
        '',
        `Continue setup: ${d.resume_url}`,
        '',
        `Stuck? Reply to this email or write to ${tokens.legal.supportEmail}.`,
        `Unsubscribe from setup reminders: ${d.unsubscribe_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P0-08',
    name: 'First booking notification',
    eventKey: 'BOOKING_CONFIRMED_VENDOR',
    system: 'transactional',
    category: 'host',
    recipientType: 'host',
    backendSupport: 'supported',
    backendNotes: 'Supported via server/services/bookingConfirmation.js (BOOKING_CONFIRMED_VENDOR + MILESTONE_FIRST_BOOKING) and bookingController.js:868.',
    subjectBank: {
      primary: 'Your first booking is in: {{service_name}} with {{guest_name}}',
      alternatives: [
        'It happened. {{guest_name}} just booked {{service_name}}.',
        'New booking confirmed: {{booking_date}} at {{booking_time}}',
      ],
      preheader: '{{guest_name}} booked {{service_name}} for {{booking_date}} at {{booking_time}} {{booking_tz}}.',
      emotionalTone: 'Warmly celebratory yet operationally crisp',
      rationale: 'Leads with the milestone ("Your first booking is in") and immediately gives the host the service and guest name right in the inbox.',
    },
    timing: {
      triggerEvent: 'First confirmed booking created for a host (free or after Razorpay payment verified)',
      recipientType: 'Host',
      eligibility: 'Host booking_count === 1 and booking status === confirmed',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Display date/time in host timezone with explicit timezone abbreviation (e.g. IST)',
      suppressionConditions: 'Do not send while payment is still pending or failed',
      duplicatePrevention: 'Idempotency key: vendor_booking_confirmed:<booking_id>',
      sequencePosition: 'Transactional Booking Alert (Host First-Booking Variant)',
      expectedAction: 'Review appointment details and add to calendar',
    },
    placeholders: [
      'host_first_name', 'guest_name', 'service_name', 'booking_date', 'booking_time',
      'booking_tz', 'duration', 'location', 'meeting_url', 'booking_ref', 'amount_paid',
      'dashboard_url', 'calendar_url', 'day_of_week', 'day_number', 'month_label',
    ],
    sampleData: {
      host_first_name: 'Aastha',
      guest_name: 'Naman Acharya',
      service_name: 'Career Direction Consultation',
      booking_date: 'Thu, 18 Dec 2026',
      booking_time: '11:00 AM',
      booking_tz: 'IST',
      duration: '45 min',
      location: 'Google Meet',
      meeting_url: 'https://meet.google.com/mtc-demo-482',
      booking_ref: 'MT-8492A',
      amount_paid: '₹1,499',
      dashboard_url: `${W}/dashboard/bookings`,
      calendar_url: 'https://calendar.google.com/calendar/render?action=TEMPLATE',
      day_of_week: 'Thu',
      day_number: '18',
      month_label: 'Dec',
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `Your first booking is in, ${d.host_first_name}.`,
          subtext: `${d.guest_name} just booked ${d.service_name} (${d.amount_paid}). Everything is confirmed and locked on your schedule.`,
          variant: 'transactional',
        }) +
        EmailBookingCard({
          dayOfWeek: d.day_of_week,
          dayNumber: d.day_number,
          monthLabel: d.month_label,
          serviceName: d.service_name,
          counterpartRole: 'Guest',
          counterpartName: d.guest_name,
          dateLabel: d.booking_date,
          timeLabel: d.booking_time,
          timezone: d.booking_tz,
          duration: d.duration,
          location: d.location,
          meetingUrl: d.meeting_url,
          bookingRef: d.booking_ref,
          status: 'confirmed',
        }) +
        EmailAction({
          label: 'View appointment',
          url: d.dashboard_url,
          secondaryLabel: 'Add to Google Calendar',
          secondaryUrl: d.calendar_url,
        }) +
        EmailNotice({
          title: 'What happens next',
          body: 'We will send both you and your guest a reminder before the session starts. Need to adjust the time? You can reschedule from your dashboard.',
          tone: 'neutral',
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'confirmed',
        statusLabel: 'First booking',
        bodyHtml,
        reason: 'You received this transactional alert because a guest booked an appointment on your Meeticulous page.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Your first booking is in, ${d.host_first_name}.`,
        '',
        `${d.guest_name} booked ${d.service_name} (${d.amount_paid}).`,
        `Date: ${d.booking_date}`,
        `Time: ${d.booking_time} ${d.booking_tz} (${d.duration})`,
        `Location: ${d.location} (${d.meeting_url})`,
        `Reference: #${d.booking_ref}`,
        '',
        `View appointment: ${d.dashboard_url}`,
        `Add to Google Calendar: ${d.calendar_url}`,
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // C. GUEST EMAILS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P0-09',
    name: 'Appointment booking confirmation',
    eventKey: 'BOOKING_CONFIRMED_CUSTOMER',
    system: 'transactional',
    category: 'guest',
    recipientType: 'guest',
    backendSupport: 'supported',
    backendNotes: 'Emitted via server/controllers/bookingController.js:859 (free) and server/services/bookingConfirmation.js:160 (paid).',
    subjectBank: {
      primary: 'You are booked for {{booking_date}}: {{service_name}}',
      alternatives: [
        'Your appointment with {{host_name}} is confirmed.',
        'It is happening. Your Meet is booked.',
      ],
      preheader: '{{service_name}} with {{host_name}} on {{booking_date}} at {{booking_time}} {{booking_tz}}.',
      emotionalTone: 'Reassuring, crisp, zero ambiguity',
      rationale: 'Includes the date and service name directly in the subject so the guest can search and verify their calendar at a glance.',
    },
    timing: {
      triggerEvent: 'Booking confirmed (immediately for free bookings; after Razorpay payment signature verified for paid bookings)',
      recipientType: 'Guest',
      eligibility: 'Booking status === confirmed',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Render date/time in guest timezone with explicit timezone label',
      suppressionConditions: 'Never send if payment is pending or failed; never suppressed by marketing opt-outs',
      duplicatePrevention: 'Idempotency key: guest_booking_confirmed:<booking_id>',
      sequencePosition: 'Transactional Booking Lifecycle — Confirmation',
      expectedAction: 'Add to calendar or view/manage booking',
    },
    placeholders: [
      'guest_first_name', 'host_name', 'service_name', 'booking_date', 'booking_time',
      'booking_tz', 'duration', 'location', 'meeting_url', 'booking_ref',
      'manage_url', 'calendar_url', 'day_of_week', 'day_number', 'month_label',
    ],
    sampleData: {
      guest_first_name: 'Naman',
      host_name: 'Aastha Rao',
      service_name: 'Career Direction Consultation',
      booking_date: 'Thu, 18 Dec 2026',
      booking_time: '11:00 AM',
      booking_tz: 'IST',
      duration: '45 min',
      location: 'Google Meet',
      meeting_url: 'https://meet.google.com/mtc-demo-482',
      booking_ref: 'MT-8492A',
      manage_url: `${W}/manage-booking/mt-8492a`,
      calendar_url: 'https://calendar.google.com/calendar/render?action=TEMPLATE',
      day_of_week: 'Thu',
      day_number: '18',
      month_label: 'Dec',
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `You are all set, ${d.guest_first_name}.`,
          subtext: `${d.host_name} is expecting you for ${d.service_name}. Add it to your calendar now so the time does not slip.`,
          variant: 'transactional',
        }) +
        EmailBookingCard({
          dayOfWeek: d.day_of_week,
          dayNumber: d.day_number,
          monthLabel: d.month_label,
          serviceName: d.service_name,
          counterpartRole: 'Host',
          counterpartName: d.host_name,
          dateLabel: d.booking_date,
          timeLabel: d.booking_time,
          timezone: d.booking_tz,
          duration: d.duration,
          location: d.location,
          meetingUrl: d.meeting_url,
          bookingRef: d.booking_ref,
          status: 'confirmed',
        }) +
        EmailAction({
          label: 'View or manage booking',
          url: d.manage_url,
          secondaryLabel: 'Add to Google Calendar',
          secondaryUrl: d.calendar_url,
        }) +
        EmailNotice({
          title: 'Plans change?',
          body: 'You can reschedule or cancel anytime from the "View or manage booking" link above — no login required. Cancel at least 24 hours ahead for a full refund.',
          tone: 'neutral',
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'confirmed',
        statusLabel: 'Confirmed',
        bodyHtml,
        reason: 'You received this confirmation because you booked an appointment on Meeticulous.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `You are all set, ${d.guest_first_name}. Your appointment is confirmed.`,
        '',
        `Service: ${d.service_name}`,
        `Host: ${d.host_name}`,
        `Date: ${d.booking_date}`,
        `Time: ${d.booking_time} ${d.booking_tz} (${d.duration})`,
        `Location: ${d.location} (${d.meeting_url})`,
        `Reference: #${d.booking_ref}`,
        '',
        `View or manage booking: ${d.manage_url}`,
        `Add to Google Calendar: ${d.calendar_url}`,
        '',
        'Need to reschedule or cancel? Use the manage booking link above (no login required).',
      ].join('\n');
    },
  },

  {
    id: 'P0-10',
    name: 'Appointment reminder',
    eventKey: 'BOOKING_REMINDER_CUSTOMER',
    system: 'transactional',
    category: 'guest',
    recipientType: 'guest',
    backendSupport: 'supported',
    backendNotes: 'Emitted via 5-minute cron processReminders in server/controllers/bookingController.js:2034.',
    subjectBank: {
      primary: 'Reminder: {{service_name}} is coming up ({{starts_in}})',
      alternatives: [
        'A little heads-up about your Meet with {{host_name}}.',
        'Upcoming plan: {{service_name}} at {{booking_time}}',
      ],
      preheader: '{{booking_date}} at {{booking_time}} {{booking_tz}} with {{host_name}}. Join link inside.',
      emotionalTone: 'Helpful, punctual, calm',
      rationale: 'Pairs the service name with the exact countdown ("in 1 hour" / "tomorrow") so the guest immediately knows how soon it starts.',
    },
    timing: {
      triggerEvent: 'Scheduled reminder window reached before booking start_time',
      recipientType: 'Guest (and companion host reminder)',
      eligibility: 'Booking status === confirmed AND reminder not yet sent for this window',
      sendingDelay: 'Per configured schedule (e.g. 24h before and/or 1h before start)',
      timezoneRules: 'Calculated in UTC; formatted in guest timezone with explicit TZ label',
      suppressionConditions: 'CRITICAL: Suppress immediately if booking is cancelled, completed, or rescheduled (reschedule resets reminder schedule to new start_time)',
      duplicatePrevention: 'DB flag reminder_sent_at / idempotency key reminder:<booking_id>:<window>',
      sequencePosition: 'Transactional Booking Lifecycle — Pre-Session Reminder',
      expectedAction: 'Join meeting or manage appointment',
    },
    placeholders: [
      'guest_first_name', 'host_name', 'service_name', 'starts_in', 'booking_date',
      'booking_time', 'booking_tz', 'duration', 'location', 'meeting_url',
      'booking_ref', 'manage_url', 'day_of_week', 'day_number', 'month_label',
    ],
    sampleData: {
      guest_first_name: 'Naman',
      host_name: 'Aastha Rao',
      service_name: 'Career Direction Consultation',
      starts_in: 'in 1 hour',
      booking_date: 'Thu, 18 Dec 2026',
      booking_time: '11:00 AM',
      booking_tz: 'IST',
      duration: '45 min',
      location: 'Google Meet',
      meeting_url: 'https://meet.google.com/mtc-demo-482',
      booking_ref: 'MT-8492A',
      manage_url: `${W}/manage-booking/mt-8492a`,
      day_of_week: 'Thu',
      day_number: '18',
      month_label: 'Dec',
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `See you soon, ${d.guest_first_name}.`,
          subtext: `Quick heads-up — your session with ${d.host_name} starts ${d.starts_in}. Grab a glass of water and join a couple of minutes early.`,
          variant: 'transactional',
        }) +
        EmailStatus({
          status: 'reminder',
          label: `Starts ${d.starts_in} — ${d.booking_time} ${d.booking_tz}`,
          note: `Everything is confirmed with ${d.host_name}. Your join link is below.`,
        }) +
        EmailBookingCard({
          dayOfWeek: d.day_of_week,
          dayNumber: d.day_number,
          monthLabel: d.month_label,
          serviceName: d.service_name,
          counterpartRole: 'Host',
          counterpartName: d.host_name,
          dateLabel: d.booking_date,
          timeLabel: d.booking_time,
          timezone: d.booking_tz,
          duration: d.duration,
          location: d.location,
          meetingUrl: d.meeting_url,
          bookingRef: d.booking_ref,
          status: 'confirmed',
        }) +
        EmailAction({
          label: 'Join meeting',
          url: d.meeting_url,
          secondaryLabel: 'Manage appointment',
          secondaryUrl: d.manage_url,
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'reminder',
        statusLabel: 'Upcoming',
        bodyHtml,
        reason: 'You received this reminder because you have an upcoming confirmed appointment on Meeticulous.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `See you soon, ${d.guest_first_name}.`,
        '',
        `Your session "${d.service_name}" with ${d.host_name} starts ${d.starts_in}.`,
        `Date: ${d.booking_date}`,
        `Time: ${d.booking_time} ${d.booking_tz} (${d.duration})`,
        `Join link: ${d.meeting_url}`,
        `Reference: #${d.booking_ref}`,
        '',
        `Manage appointment: ${d.manage_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P0-11',
    name: 'Appointment rescheduled',
    eventKey: 'BOOKING_RESCHEDULED_CUSTOMER',
    system: 'transactional',
    category: 'guest',
    recipientType: 'both',
    backendSupport: 'supported',
    backendNotes: 'Emitted for both guest and host in server/controllers/bookingController.js (lines 1842, 1854, 1956 — BOOKING_RESCHEDULED_CUSTOMER & BOOKING_RESCHEDULED_VENDOR).',
    subjectBank: {
      primary: 'Rescheduled: {{service_name}} moved to {{booking_date}} at {{booking_time}}',
      alternatives: [
        'New time for your Meet: {{booking_date}} at {{booking_time}}',
        'Schedule updated: {{service_name}}',
      ],
      preheader: 'Moved from {{previous_time}} to {{new_time}}. Your updated details are inside.',
      emotionalTone: 'Clear, structured, unmistakable',
      rationale: 'Puts the new date and time right in the subject so neither host nor guest accidentally shows up for the old slot.',
    },
    timing: {
      triggerEvent: 'Booking time changed by host or guest',
      recipientType: 'Both Guest and Host (separate role-aware emails)',
      eligibility: 'Booking rescheduled successfully to a new valid slot',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Both previous and new times formatted in recipient timezone with explicit TZ label',
      suppressionConditions: 'CRITICAL: Cancel any queued reminders for the previous time; do not send outdated details',
      duplicatePrevention: 'Idempotency key: rescheduled:<booking_id>:<reschedule_version>',
      sequencePosition: 'Transactional Booking Lifecycle — Schedule Update',
      expectedAction: 'Review updated time and update calendar',
    },
    placeholders: [
      'recipient_name', 'recipient_role', 'counterpart_role', 'counterpart_name',
      'service_name', 'previous_time', 'new_time', 'booking_date', 'booking_time',
      'booking_tz', 'duration', 'location', 'meeting_url', 'booking_ref',
      'manage_url', 'calendar_url', 'day_of_week', 'day_number', 'month_label',
    ],
    sampleData: {
      recipient_name: 'Naman',
      recipient_role: 'guest',
      counterpart_role: 'Host',
      counterpart_name: 'Aastha Rao',
      service_name: 'Career Direction Consultation',
      previous_time: 'Thu, 18 Dec 2026 · 11:00 AM IST',
      new_time: 'Fri, 19 Dec 2026 · 4:30 PM IST',
      booking_date: 'Fri, 19 Dec 2026',
      booking_time: '4:30 PM',
      booking_tz: 'IST',
      duration: '45 min',
      location: 'Google Meet',
      meeting_url: 'https://meet.google.com/mtc-demo-482',
      booking_ref: 'MT-8492A',
      manage_url: `${W}/manage-booking/mt-8492a`,
      calendar_url: 'https://calendar.google.com/calendar/render?action=TEMPLATE',
      day_of_week: 'Fri',
      day_number: '19',
      month_label: 'Dec',
    },
    variants: {
      guest: {
        label: 'Guest view',
        overrides: {
          recipient_name: 'Naman',
          recipient_role: 'guest',
          counterpart_role: 'Host',
          counterpart_name: 'Aastha Rao',
          manage_url: `${W}/manage-booking/mt-8492a`,
        },
      },
      host: {
        label: 'Host view',
        overrides: {
          recipient_name: 'Aastha',
          recipient_role: 'host',
          counterpart_role: 'Guest',
          counterpart_name: 'Naman Acharya',
          manage_url: `${W}/dashboard/bookings`,
        },
      },
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const isHost = d.recipient_role === 'host';
      const bodyHtml =
        EmailHero({
          headline: 'Your appointment time has changed.',
          subtext: isHost
            ? `Hi ${d.recipient_name}, your session with ${d.counterpart_name} has been moved to a new slot. The old time has been released on your calendar.`
            : `Hi ${d.recipient_name}, your session with ${d.counterpart_name} has been moved to a new slot. Please update your calendar with the new time below.`,
          variant: 'transactional',
        }) +
        EmailRescheduleDiff({
          previousTime: d.previous_time,
          newTime: d.new_time,
        }) +
        EmailBookingCard({
          dayOfWeek: d.day_of_week,
          dayNumber: d.day_number,
          monthLabel: d.month_label,
          serviceName: d.service_name,
          counterpartRole: d.counterpart_role,
          counterpartName: d.counterpart_name,
          dateLabel: d.booking_date,
          timeLabel: d.booking_time,
          timezone: d.booking_tz,
          duration: d.duration,
          location: d.location,
          meetingUrl: d.meeting_url,
          bookingRef: d.booking_ref,
          status: 'rescheduled',
        }) +
        EmailAction({
          label: isHost ? 'View in dashboard' : 'View updated booking',
          url: d.manage_url,
          secondaryLabel: 'Update Google Calendar',
          secondaryUrl: d.calendar_url,
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'rescheduled',
        statusLabel: 'Rescheduled',
        bodyHtml,
        reason: 'You received this update because an appointment on your Meeticulous schedule was rescheduled.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'Your appointment time has changed.',
        '',
        `Service: ${d.service_name} with ${d.counterpart_name}`,
        `Previous time (no longer active): ${d.previous_time}`,
        `New confirmed time: ${d.new_time}`,
        `Location: ${d.location} (${d.meeting_url})`,
        `Reference: #${d.booking_ref}`,
        '',
        `View updated booking: ${d.manage_url}`,
        `Update Google Calendar: ${d.calendar_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P0-12',
    name: 'Appointment cancelled',
    eventKey: 'BOOKING_CANCELLED_CUSTOMER',
    system: 'transactional',
    category: 'guest',
    recipientType: 'both',
    backendSupport: 'supported',
    backendNotes: 'Emitted for both guest and host in server/controllers/bookingController.js (lines 1065, 1074 — BOOKING_CANCELLED_CUSTOMER & BOOKING_CANCELLED_VENDOR).',
    subjectBank: {
      primary: 'Cancelled: {{service_name}} on {{booking_date}}',
      alternatives: [
        'Your appointment with {{counterpart_name}} is cancelled',
        'Booking cancelled (#{{booking_ref}})',
      ],
      preheader: 'This slot is no longer active. Details and refund/rebooking info inside.',
      emotionalTone: 'Direct, empathetic, zero ambiguity',
      rationale: 'Starting with "Cancelled:" ensures nobody ever wonders if the appointment is still active.',
    },
    timing: {
      triggerEvent: 'Booking cancelled by guest, host, or system',
      recipientType: 'Both Guest and Host (separate role-aware emails)',
      eligibility: 'Booking transitions to cancelled state',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Format original slot time in recipient timezone with explicit TZ label',
      suppressionConditions: 'CRITICAL: Immediately suppress all pending reminders for this booking',
      duplicatePrevention: 'Idempotency key: cancelled:<booking_id>:<recipient_role>',
      sequencePosition: 'Transactional Booking Lifecycle — Terminal Cancellation',
      expectedAction: 'Acknowledge cancellation; rebook another slot (guest) or review open slot (host)',
    },
    placeholders: [
      'recipient_name', 'recipient_role', 'counterpart_role', 'counterpart_name',
      'service_name', 'booking_date', 'booking_time', 'booking_tz', 'duration',
      'booking_ref', 'cancellation_note', 'action_url', 'day_of_week', 'day_number', 'month_label',
    ],
    sampleData: {
      recipient_name: 'Naman',
      recipient_role: 'guest',
      counterpart_role: 'Host',
      counterpart_name: 'Aastha Rao',
      service_name: 'Career Direction Consultation',
      booking_date: 'Thu, 18 Dec 2026',
      booking_time: '11:00 AM',
      booking_tz: 'IST',
      duration: '45 min',
      booking_ref: 'MT-8492A',
      cancellation_note:
        'If you paid for this booking, your eligible refund has been initiated automatically and typically lands in 5–7 business days.',
      action_url: `${W}/aastha`,
      day_of_week: 'Thu',
      day_number: '18',
      month_label: 'Dec',
    },
    variants: {
      guest: {
        label: 'Guest view',
        overrides: {
          recipient_name: 'Naman',
          recipient_role: 'guest',
          counterpart_role: 'Host',
          counterpart_name: 'Aastha Rao',
          cancellation_note:
            'If you paid for this booking, your eligible refund has been initiated automatically and typically lands in 5–7 business days.',
          action_url: `${W}/aastha`,
        },
      },
      host: {
        label: 'Host view',
        overrides: {
          recipient_name: 'Aastha',
          recipient_role: 'host',
          counterpart_role: 'Guest',
          counterpart_name: 'Naman Acharya',
          cancellation_note:
            'This time slot is now open again on your booking page so another guest can reserve it.',
          action_url: `${W}/dashboard/bookings`,
        },
      },
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const isHost = d.recipient_role === 'host';
      const bodyHtml =
        EmailHero({
          headline: 'This appointment has been cancelled.',
          subtext: isHost
            ? `Hi ${d.recipient_name}, the booking below with ${d.counterpart_name} is no longer active. You do not need to join this session.`
            : `Hi ${d.recipient_name}, your appointment below with ${d.counterpart_name} is no longer active. You do not need to show up for this slot.`,
          variant: 'transactional',
        }) +
        EmailBookingCard({
          dayOfWeek: d.day_of_week,
          dayNumber: d.day_number,
          monthLabel: d.month_label,
          serviceName: d.service_name,
          counterpartRole: d.counterpart_role,
          counterpartName: d.counterpart_name,
          dateLabel: d.booking_date,
          timeLabel: d.booking_time,
          timezone: d.booking_tz,
          duration: d.duration,
          bookingRef: d.booking_ref,
          status: 'cancelled',
        }) +
        EmailNotice({
          title: isHost ? 'Your calendar is updated' : 'Refund & next steps',
          body: d.cancellation_note,
          tone: 'neutral',
        }) +
        EmailAction({
          label: isHost ? 'Open host dashboard' : 'Find another slot',
          url: d.action_url,
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'cancelled',
        statusLabel: 'Cancelled',
        bodyHtml,
        reason: 'You received this notice because an appointment on your Meeticulous account was cancelled.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      const isHost = d.recipient_role === 'host';
      return [
        'This appointment has been cancelled (no longer active).',
        '',
        `Service: ${d.service_name}`,
        `${d.counterpart_role}: ${d.counterpart_name}`,
        `Original date: ${d.booking_date} at ${d.booking_time} ${d.booking_tz}`,
        `Reference: #${d.booking_ref}`,
        '',
        d.cancellation_note,
        '',
        `${isHost ? 'Open host dashboard' : 'Find another slot'}: ${d.action_url}`,
      ].join('\n');
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // D. PAYMENT AND OPERATIONAL EMAILS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'P0-13',
    name: 'Payment confirmation',
    eventKey: 'PAYMENT_CONFIRMED',
    system: 'transactional',
    category: 'payment',
    recipientType: 'guest',
    backendSupport: 'partial',
    backendNotes: 'Subscriptions emit SUBSCRIPTION_PURCHASED (paymentController.js:628). Paid bookings currently attach an invoice link inside BOOKING_CONFIRMED_CUSTOMER; standalone booking payment receipt event is a future integration.',
    subjectBank: {
      primary: 'Payment received ({{amount}}) — you are all set.',
      alternatives: [
        'Receipt for {{service_name}} (#{{booking_ref}})',
        'Payment confirmed: {{amount}} for {{service_name}}',
      ],
      preheader: '{{amount}} paid via {{payment_method}} for {{service_name}}. Receipt details inside.',
      emotionalTone: 'Clear, reassuring, audit-ready',
      rationale: 'Includes the exact amount and "Payment received" upfront so users immediately trust the transaction succeeded and can file the receipt.',
    },
    timing: {
      triggerEvent: 'Razorpay payment captured and server-side signature verified',
      recipientType: 'Payer (Guest or Host for subscription)',
      eligibility: 'Payment status === captured / verified (NEVER pending or failed)',
      sendingDelay: 'Immediate (0 minutes)',
      timezoneRules: 'Timestamp shown in IST / user local timezone',
      suppressionConditions: 'CRITICAL: Never send if payment is pending, authorized-only, or failed',
      duplicatePrevention: 'Idempotency key: payment_receipt:<razorpay_payment_id>',
      sequencePosition: 'Transactional Payments — Receipt',
      expectedAction: 'Keep for records or download GST/tax invoice',
    },
    placeholders: [
      'first_name', 'amount', 'currency', 'service_name', 'host_name',
      'booking_ref', 'payment_id', 'payment_method', 'paid_at', 'receipt_url', 'manage_url',
    ],
    sampleData: {
      first_name: 'Naman',
      amount: '₹1,499',
      currency: 'INR',
      service_name: 'Career Direction Consultation',
      host_name: 'Aastha Rao',
      booking_ref: 'MT-8492A',
      payment_id: 'pay_P9xK2mN4qR8vL1',
      payment_method: 'UPI (Google Pay)',
      paid_at: '12 Dec 2026, 10:18 AM IST',
      receipt_url: `${W}/invoice/mt-8492a.pdf`,
      manage_url: `${W}/manage-booking/mt-8492a`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `Payment received, ${d.first_name}.`,
          subtext: `We have received your payment of ${d.amount} for ${d.service_name} with ${d.host_name}. Keep this email as your receipt.`,
          variant: 'transactional',
        }) +
        EmailPaymentSummary({
          amount: d.amount,
          currency: d.currency,
          status: 'paid',
          statusLabel: 'Paid',
          rows: [
            ['Service', d.service_name],
            ['Host', d.host_name],
            ['Booking reference', `#${d.booking_ref}`],
            ['Payment ID', d.payment_id],
            ['Method', d.payment_method],
            ['Paid on', d.paid_at],
          ],
        }) +
        EmailAction({
          label: 'Download receipt',
          url: d.receipt_url,
          secondaryLabel: 'View booking',
          secondaryUrl: d.manage_url,
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'paid',
        statusLabel: 'Payment received',
        bodyHtml,
        reason: 'You received this payment receipt because a payment was completed on Meeticulous.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Payment received, ${d.first_name}.`,
        '',
        `Amount: ${d.amount} (${d.currency}) — Status: Paid`,
        `Service: ${d.service_name} with ${d.host_name}`,
        `Booking reference: #${d.booking_ref}`,
        `Payment ID: ${d.payment_id}`,
        `Method: ${d.payment_method}`,
        `Paid on: ${d.paid_at}`,
        '',
        `Download receipt: ${d.receipt_url}`,
        `View booking: ${d.manage_url}`,
      ].join('\n');
    },
  },

  {
    id: 'P0-14',
    name: 'Payment failed / Action required',
    eventKey: 'PAYMENT_FAILED',
    system: 'transactional',
    category: 'payment',
    recipientType: 'guest',
    backendSupport: 'future_integration',
    backendNotes: 'Missing backend trigger for bookings: paymentController.js payment.failed webhook currently logs + captures PostHog only (no guest email). Subscriptions emit SUBSCRIPTION_HALTED.',
    subjectBank: {
      primary: 'Your payment of {{amount}} did not go through',
      alternatives: [
        'Action required: complete your payment for {{service_name}}',
        'Let us get that payment sorted so your slot stays yours.',
      ],
      preheader: 'Your booking is not confirmed yet. Retry payment to lock your slot.',
      emotionalTone: 'Calm, honest, reassuring, clear',
      rationale: 'Unmistakably communicates that payment failed (never falsely implies confirmation) without causing panic.',
    },
    timing: {
      triggerEvent: 'Razorpay payment.failed webhook received for a booking or subscription checkout',
      recipientType: 'Payer (Guest or Host)',
      eligibility: 'Payment failed AND booking/subscription is not yet paid by a subsequent retry',
      sendingDelay: 'Immediate (or 2-minute debounce to suppress if user succeeds immediately on retry)',
      timezoneRules: 'Event-triggered; send immediately',
      suppressionConditions: 'CRITICAL: Suppress if a subsequent payment attempt succeeded for the same booking_id',
      duplicatePrevention: 'Idempotency key: payment_failed:<razorpay_order_id>',
      sequencePosition: 'Transactional Payments — Recovery Action Required',
      expectedAction: 'Retry payment using UPI, card, or netbanking',
    },
    placeholders: [
      'first_name', 'amount', 'currency', 'service_name', 'host_name',
      'booking_date', 'booking_time', 'booking_tz', 'failure_reason',
      'booking_ref', 'retry_url',
    ],
    sampleData: {
      first_name: 'Naman',
      amount: '₹1,499',
      currency: 'INR',
      service_name: 'Career Direction Consultation',
      host_name: 'Aastha Rao',
      booking_date: 'Thu, 18 Dec 2026',
      booking_time: '11:00 AM',
      booking_tz: 'IST',
      failure_reason: 'UPI collect request timed out before approval',
      booking_ref: 'MT-8492A',
      retry_url: `${W}/book/retry/mt-8492a`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: 'Your payment did not go through.',
          subtext: `Hi ${d.first_name}, your slot for ${d.service_name} with ${d.host_name} is not confirmed yet because the payment failed.`,
          variant: 'transactional',
        }) +
        EmailPaymentSummary({
          amount: d.amount,
          currency: d.currency,
          status: 'failed',
          statusLabel: 'Failed',
          rows: [
            ['Service', d.service_name],
            ['Requested slot', `${d.booking_date} · ${d.booking_time} ${d.booking_tz}`],
            ['Reason', d.failure_reason],
            ['Reference', `#${d.booking_ref}`],
          ],
        }) +
        EmailAction({
          label: 'Retry payment',
          url: d.retry_url,
          hint: 'You can pay using UPI, credit/debit card, or netbanking.',
        }) +
        EmailNotice({
          title: 'Was money deducted from your account?',
          body: 'Occasionally a bank or UPI app debits an amount on a failed transaction. If that happened, it is automatically reversed to your source account within 5–7 business days. Reply to this email with your reference if you need us to check.',
          tone: 'error',
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'failed',
        statusLabel: 'Action required',
        bodyHtml,
        reason: 'You received this alert because a payment attempt on Meeticulous could not be completed.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        'Your payment did not go through (booking NOT confirmed yet).',
        '',
        `Amount: ${d.amount} (${d.currency}) — Status: Failed`,
        `Service: ${d.service_name} with ${d.host_name}`,
        `Requested slot: ${d.booking_date} at ${d.booking_time} ${d.booking_tz}`,
        `Reason: ${d.failure_reason}`,
        `Reference: #${d.booking_ref}`,
        '',
        `Retry payment: ${d.retry_url}`,
        '',
        'If your bank or UPI app debited the amount, it is automatically reversed within 5–7 business days.',
      ].join('\n');
    },
  },

  {
    id: 'P0-15',
    name: 'Critical appointment or delivery failure',
    eventKey: 'CRITICAL_APPOINTMENT_FAILURE',
    system: 'transactional',
    category: 'payment',
    recipientType: 'both',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration requirement: currently server/utils/adminAlert.js only notifies internal ops on exhausted email retries, calendar sync errors, or WhatsApp failures. No user-facing failure event is wired yet.',
    subjectBank: {
      primary: 'Action needed: issue with your booking #{{booking_ref}}',
      alternatives: [
        'Heads-up: we could not finish setting up your {{service_name}} link',
        'Important update regarding your {{booking_date}} appointment',
      ],
      preheader: '{{failure_summary}} Open your booking to review next steps.',
      emotionalTone: 'Transparent, calm, accountable',
      rationale: 'Flags the issue honestly with the booking reference so the user opens it promptly without alarming jargon.',
    },
    timing: {
      triggerEvent: 'Critical appointment fulfillment failure (e.g. Google Meet link creation failed, calendar sync rejected, or notification delivery exhausted)',
      recipientType: 'Affected Host or Guest',
      eligibility: 'Automated retries exhausted on a confirmed upcoming appointment',
      sendingDelay: 'Immediate upon retry exhaustion',
      timezoneRules: 'Event-triggered; send immediately',
      suppressionConditions: 'Suppress if booking was already cancelled or resolved by retry',
      duplicatePrevention: 'Idempotency key: critical_failure:<booking_id>:<failure_code>',
      sequencePosition: 'Transactional Operational Fallback — Standalone',
      expectedAction: 'Open booking details to add/confirm meeting link or contact support',
    },
    placeholders: [
      'recipient_name', 'service_name', 'counterpart_name', 'booking_date',
      'booking_time', 'booking_tz', 'duration', 'booking_ref',
      'failure_summary', 'next_step_instruction', 'manage_url',
      'day_of_week', 'day_number', 'month_label',
    ],
    sampleData: {
      recipient_name: 'Aastha',
      service_name: 'Career Direction Consultation',
      counterpart_name: 'Naman Acharya',
      booking_date: 'Thu, 18 Dec 2026',
      booking_time: '11:00 AM',
      booking_tz: 'IST',
      duration: '45 min',
      booking_ref: 'MT-8492A',
      failure_summary:
        'Google Calendar could not generate a Google Meet link automatically because your calendar connection expired.',
      next_step_instruction:
        'Your booking is still confirmed, and your guest has not been cancelled. Reconnect Google Calendar or paste a manual meeting link from your dashboard so your guest has the right link before 11:00 AM.',
      manage_url: `${W}/dashboard/bookings`,
      day_of_week: 'Thu',
      day_number: '18',
      month_label: 'Dec',
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: 'We hit a snag setting up your meeting link.',
          subtext: `Hi ${d.recipient_name}, your appointment #${d.booking_ref} is still booked, but one automated step needs your attention.`,
          variant: 'transactional',
        }) +
        EmailNotice({
          title: 'What happened',
          body: d.failure_summary,
          tone: 'error',
        }) +
        EmailParagraph(d.next_step_instruction, { top: 16 }) +
        EmailBookingCard({
          dayOfWeek: d.day_of_week,
          dayNumber: d.day_number,
          monthLabel: d.month_label,
          serviceName: d.service_name,
          counterpartRole: 'Guest',
          counterpartName: d.counterpart_name,
          dateLabel: d.booking_date,
          timeLabel: d.booking_time,
          timezone: d.booking_tz,
          duration: d.duration,
          bookingRef: d.booking_ref,
          status: 'pending',
        }) +
        EmailAction({
          label: 'Fix meeting link in dashboard',
          url: d.manage_url,
        }) +
        EmailHelp({
          text: 'Need us to step in and sort this out for you? Reply directly to this email with your booking reference.',
        });

      return renderTransactionalLayout({
        subject,
        preheader,
        status: 'critical',
        statusLabel: 'Action needed',
        bodyHtml,
        reason: 'You received this operational alert because a critical step for an active Meeticulous appointment could not complete automatically.',
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return [
        `Action needed: issue with your booking #${d.booking_ref}`,
        '',
        `What happened: ${d.failure_summary}`,
        '',
        `What to do: ${d.next_step_instruction}`,
        '',
        `Service: ${d.service_name} with ${d.counterpart_name}`,
        `Slot: ${d.booking_date} at ${d.booking_time} ${d.booking_tz} (${d.duration})`,
        '',
        `Fix in dashboard: ${d.manage_url}`,
        `Or reply to ${tokens.legal.supportEmail} with reference #${d.booking_ref}.`,
      ].join('\n');
    },
  },
];

module.exports = { P0_TEMPLATES, interpolate };
