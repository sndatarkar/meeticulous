/**
 * server/services/email/community/templates.js
 *
 * Authentic Meeticulous Community & Membership Email Library (CM-01..CM-12).
 * Uses exact product components from meeticulous.com/community and
 * designs/member-pass-cards/ (Scalloped Seals, .mt-card--feed, .mt-actionrow,
 * .mt-comment--accepted, .mt-topic--1..8 pills, and Stamp Club VIP Passes).
 */
'use strict';

const {
  CommunityHeroBand,
  CommunityComposerPreview,
  CommunityDarkCtaBand,
  CommunityFeedCard,
  CommunityReplyThread,
  CommunityAcceptedAnswer,
  CommunityTopicPills,
  MemberPassCard,
  CommunityDigestGrid,
  CommunityAction,
  renderCommunityLayout,
} = require('./components');
const {
  EmailHero,
  EmailIllustration,
  EmailFeatureSteps,
  EmailMetricRow,
  EmailNotice,
  EmailParagraph,
} = require('../p0/components');
const { renderMascotSvg } = require('../p0/mascots');
const { tokens } = require('../p0/tokens');
const { interpolate } = require('../p0/templates');

const W = tokens.legal.websiteUrl;

const COMMUNITY_TEMPLATES = [
  // ── CM-01: New Reply ─────────────────────────────────────────────────────
  {
    id: 'CM-01',
    priority: 'Community',
    name: 'New reply to your post',
    eventKey: 'COMMUNITY_REPLY',
    system: 'community',
    inspiration: 'Live CommentList.jsx nested reply + LinkedIn/Instagram instant notification',
    recipientType: 'member',
    backendSupport: 'supported',
    backendNotes: 'Emitted via server/services/community/notify.js (onComment -> COMMUNITY_REPLY, coalesced 1/hr per thread).',
    subjectBank: {
      primary: '{{actor_name}} replied to your {{target_label}}',
      alternatives: [
        '{{actor_name}} jumped in on "{{thread_title}}"',
        'New reply in {{space_name}} from {{actor_name}}',
      ],
      preheader: '"{{excerpt}}"',
      emotionalTone: 'Immediate, alive, zero fluff',
      rationale: 'Reads like a real social alert — real name first, exact reply right in the preheader.',
    },
    timing: {
      triggerEvent: 'New comment posted on member\'s thread or reply',
      sendingDelay: 'Immediate (coalesced max 1/hr per thread)',
      suppressionConditions: 'Suppress if email_replies === false, actor === recipient, or unsubscribed',
      duplicatePrevention: 'dedupeKey: community_reply:<user_id>:<item_id>:<YYYYMMDDHH>',
    },
    placeholders: ['first_name', 'actor_name', 'actor_initials', 'actor_handle', 'target_label', 'space_name', 'thread_title', 'excerpt', 'community_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      actor_name: 'Sakshi Deshmukh',
      actor_initials: 'SD',
      actor_handle: 'sakshi',
      target_label: 'post',
      space_name: 'Host Corner',
      thread_title: 'How do you price a 3-session pack without discounting too much?',
      excerpt: 'I keep single sessions at ₹1,500 and price the 3-pack at ₹4,000. Guests love the clean round number and rarely ask for extra discounts.',
      community_url: `${W}/community/p/pricing-3-session-bundle#c-104`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `${d.actor_name} jumped in on your ${d.target_label}.`,
          subtext: '',
          variant: 'transactional',
        }) +
        CommunityReplyThread({
          parentTitle: d.thread_title,
          spaceName: d.space_name,
          replyAuthor: d.actor_name,
          replyInitials: d.actor_initials,
          replyHandle: d.actor_handle,
          replyRole: 'host',
          replyTime: '2m ago',
          replyBody: d.excerpt,
          likes: '6',
          replies: '3',
          url: d.community_url,
        }) +
        CommunityAction({
          label: 'Reply in thread',
          url: d.community_url,
          secondaryLabel: 'All alerts',
          secondaryUrl: `${W}/community/alerts`,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: 'New reply',
        rightIcon: 'message-circle',
        bodyHtml,
        reason: 'You received this because someone replied to your post in Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `${d.actor_name} replied on "${d.thread_title}":\n\n"${d.excerpt}"\n\nReply: ${d.community_url}`;
    },
  },

  // ── CM-02: Mentioned You (@handle) ───────────────────────────────────────
  {
    id: 'CM-02',
    priority: 'Community',
    name: 'Someone mentioned you',
    eventKey: 'COMMUNITY_MENTION',
    system: 'community',
    inspiration: 'Live @mention highlight inside CommentList.jsx reply thread',
    recipientType: 'member',
    backendSupport: 'supported',
    backendNotes: 'Emitted via server/services/community/notify.js (onMentions -> COMMUNITY_MENTION).',
    subjectBank: {
      primary: '{{actor_name}} mentioned @{{handle}} in {{space_name}}',
      alternatives: [
        '{{actor_name}} pulled you into a thread',
        'You were tagged in "{{thread_title}}"',
      ],
      preheader: '"{{excerpt}}"',
      emotionalTone: 'Direct, personal, high-signal',
      rationale: 'Showing the exact @handle and quote makes it immediately worth opening.',
    },
    timing: {
      triggerEvent: 'Member @username mentioned in a post or comment',
      sendingDelay: 'Immediate (deduped against COMMUNITY_REPLY on same comment)',
      suppressionConditions: 'Suppress if email_replies === false or self-mention',
      duplicatePrevention: 'dedupeKey: community_mention:<user_id>:<item_id>:<comment_id>',
    },
    placeholders: ['first_name', 'handle', 'actor_name', 'actor_initials', 'actor_handle', 'space_name', 'thread_title', 'excerpt', 'community_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      handle: 'aastha',
      actor_name: 'Shubham Datarkar',
      actor_initials: 'SD',
      actor_handle: 'sndatarkar',
      space_name: 'Host Corner',
      thread_title: 'Best 24-hour cancellation wording that feels warm, not strict?',
      excerpt: 'Tagging @aastha here — your cancellation note on your booking page is the clearest one I have seen on Meeticulous.',
      community_url: `${W}/community/t/cancellation-wording#c-208`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `${d.actor_name} pulled you into a thread.`,
          subtext: '',
          variant: 'transactional',
        }) +
        CommunityReplyThread({
          parentTitle: d.thread_title,
          spaceName: d.space_name,
          replyAuthor: d.actor_name,
          replyInitials: d.actor_initials,
          replyHandle: d.actor_handle,
          replyRole: 'staff',
          replyTime: 'Just now',
          replyBody: d.excerpt,
          highlightHandle: `@${d.handle}`,
          likes: '9',
          replies: '4',
          url: d.community_url,
        }) +
        CommunityAction({
          label: 'Jump to mention',
          url: d.community_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Gang',
        rightPill: 'Mention',
        rightIcon: 'message-circle',
        bodyHtml,
        reason: `You received this because @${d.handle} was mentioned in Meeticulous Community.`,
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `${d.actor_name} mentioned @${d.handle} in ${d.space_name}:\n\n"${d.excerpt}"\n\nOpen: ${d.community_url}`;
    },
  },

  // ── CM-03: Accepted Answer (Exact 3px green .mt-comment--accepted!) ──────
  {
    id: 'CM-03',
    priority: 'Community',
    name: 'Your answer was marked accepted',
    eventKey: 'COMMUNITY_ANSWER_ACCEPTED',
    system: 'community',
    inspiration: 'Exact .mt-comment--accepted 3px green card from CommunityItem.jsx',
    recipientType: 'member',
    backendSupport: 'supported',
    backendNotes: 'Template COMMUNITY_ANSWER_ACCEPTED exists in server/config/emailTemplates.js.',
    subjectBank: {
      primary: '{{asker_name}} pinned your answer to the top',
      alternatives: [
        'Accepted answer in {{space_name}}',
        'Your advice just helped {{asker_name}}',
      ],
      preheader: 'Your reply on "{{thread_title}}" is now the accepted answer.',
      emotionalTone: 'Proud, grounded, real social recognition',
      rationale: 'Mirrors the actual green accepted-answer box from the thread view.',
    },
    timing: {
      triggerEvent: 'Thread author marks member\'s reply as accepted answer',
      sendingDelay: 'Immediate',
      suppressionConditions: 'Suppress if self-accepted or opted out',
      duplicatePrevention: 'dedupeKey: community_accepted:<comment_id>',
    },
    placeholders: ['first_name', 'asker_name', 'space_name', 'thread_title', 'excerpt', 'community_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      asker_name: 'Mohini Verma',
      space_name: 'Help & Q&A',
      thread_title: 'Should I connect Google Calendar before publishing my first service?',
      excerpt: 'Always connect Google Calendar first — even if you only have 2 personal events a week, it saves you from awkward reschedules.',
      community_url: `${W}/community/t/google-calendar-first`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `${d.asker_name} pinned your answer to the top.`,
          subtext: `Future hosts searching "${d.space_name}" will see your reply first.`,
          variant: 'transactional',
        }) +
        CommunityAcceptedAnswer({
          threadTitle: d.thread_title,
          spaceName: d.space_name,
          authorName: `${d.first_name} Rao`,
          authorInitials: 'AR',
          authorHandle: 'aastha',
          excerpt: d.excerpt,
        }) +
        CommunityAction({
          label: 'View accepted answer',
          url: d.community_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Room',
        rightPill: 'Accepted',
        rightIcon: 'badge-check',
        rightTone: 'success',
        bodyHtml,
        reason: 'You received this because your answer was marked accepted in Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `${d.asker_name} marked your answer as accepted on "${d.thread_title}".\n\nView: ${d.community_url}`;
    },
  },

  // ── CM-04: Welcome to the Circle (Day 0 — Real CommunityFeed.jsx voice + Topic Pills!) ─
  {
    id: 'CM-04',
    priority: 'Community',
    name: 'Welcome to Meeticulous Community',
    eventKey: 'COMMUNITY_WELCOME',
    system: 'community',
    inspiration: 'Real CommunityFeed.jsx hero + official .mt-topic--1..8 pills + Pinned post card',
    recipientType: 'member',
    backendSupport: 'supported',
    backendNotes: 'Emitted inline via server/services/community/onboardingSequence.js (COMMUNITY_WELCOME).',
    subjectBank: {
      primary: 'You are in the Circle, {{first_name}}. Say hi.',
      alternatives: [
        'Ask, share, learn. Find your people.',
        'Pull up a chair in Meeticulous Community',
      ],
      preheader: 'Hosts and guests talking about sessions, pricing, and the craft.',
      emotionalTone: 'Warm, club-like, unmistakably Meeticulous',
      rationale: 'Uses Meeticulous Community\'s actual rotating wordmark ("Circle") and real feed tagline.',
    },
    timing: {
      triggerEvent: 'First community terms acceptance (acceptTerms)',
      sendingDelay: 'Immediate (Day 0)',
      suppressionConditions: 'Gated by community_email_onboarding flag',
      duplicatePrevention: 'dedupeKey: COMMUNITY_WELCOME:<user_id>',
    },
    placeholders: ['first_name', 'community_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      community_url: `${W}/community`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        CommunityHeroBand({
          eyebrow: 'Welcome to the Circle',
          headline: 'Ask, share, learn.',
          accentLine: `Find your people, ${d.first_name}.`,
          subtext:
            'Real Indian hosts and guests trading honest notes on pricing, bookings, and building a calm practice — zero LinkedIn fluff.',
          ctaLabel: 'Introduce yourself',
          ctaUrl: `${W}/community/t/introduce-yourself`,
          mascotSvg: renderMascotSvg('ankur-pal-celebrate', 'Ankur and Pal welcoming you to Meeticulous Community'),
        }) +
        CommunityComposerPreview({
          initials: d.first_name.slice(0, 2).toUpperCase(),
          newPostUrl: `${W}/community/new`,
          top: 20,
        }) +
        EmailFeatureSteps({
          title: 'How to get the most out of Community in 60 seconds',
          steps: [
            {
              number: '1',
              state: 'current',
              title: 'Say hi & drop your booking link',
              description: 'Tell the room what you host in two lines — every Friday we pick pages for kind, sharp conversion teardowns.',
            },
            {
              number: '2',
              state: 'todo',
              title: 'Ask the question you were Googling',
              description: 'Pricing a 3-session pack? Writing a warm 24h cancellation note? Someone here solved it last week.',
            },
            {
              number: '3',
              state: 'todo',
              title: 'Bookmark playbooks & collect green checkmarks',
              description: 'Save threads for later — and when your reply solves a host\'s problem, it gets pinned in green at the top.',
            },
          ],
          top: 22,
        }) +
        CommunityTopicPills({
          topics: [
            { label: 'pricing', count: '42', url: `${W}/community/tag/pricing` },
            { label: 'no-shows', count: '19', url: `${W}/community/tag/no-shows` },
            { label: 'getting-started', count: '31', url: `${W}/community/tag/getting-started` },
            { label: 'payouts', count: '14', url: `${W}/community/tag/payouts` },
            { label: 'reviews', count: '23', url: `${W}/community/tag/reviews` },
            { label: 'growth', count: '27', url: `${W}/community/tag/growth` },
          ],
          top: 14,
        }) +
        CommunityFeedCard({
          pinnedLabel: 'Pinned in General · Start here',
          spaceName: 'General',
          authorName: 'Shubham Datarkar',
          authorInitials: 'SD',
          authorHandle: 'sndatarkar',
          authorRole: 'staff',
          timeAgo: 'Pinned',
          title: 'New here? Tell us what you host in two lines.',
          body: 'Drop your meeticulous.com link and who you help. Fellow hosts and our team reply to every single intro.',
          likes: '38',
          replies: '19',
          url: `${W}/community/t/introduce-yourself`,
          top: 16,
        }) +
        CommunityDarkCtaBand({
          headline: 'Your first post takes 20 seconds.',
          subtext: 'Pop in, pick a topic pill, or say hi on the pinned thread.',
          ctaLabel: 'Jump into the Circle',
          ctaUrl: d.community_url,
          top: 22,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: 'Welcome',
        rightIcon: 'users',
        bodyHtml,
        reason: 'You received this because you joined Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `Ask, share, learn. Find your people, ${d.first_name}.\n\nOpen the feed: ${d.community_url}`;
    },
  },

  // ── CM-05: How Community Works (Day 2) ───────────────────────────────────
  {
    id: 'CM-05',
    priority: 'Community',
    name: 'How Meeticulous Community works',
    eventKey: 'COMMUNITY_ONBOARD_HOW',
    system: 'community',
    inspiration: 'Real Community Spaces (Updates, Help, Ideas, Host Corner) + 3-step guide',
    recipientType: 'member',
    backendSupport: 'supported',
    backendNotes: 'Emitted via server/services/community/onboardingSequence.js (Day 2 -> COMMUNITY_ONBOARD_HOW).',
    subjectBank: {
      primary: 'Ask, teardown, or lurk — all welcome here',
      alternatives: [
        'Quick map of Meeticulous Community spaces',
        'Where hosts trade real pricing & booking notes',
      ],
      preheader: 'Four spaces, zero noise. Pick the room that fits your week.',
      emotionalTone: 'Relaxed, human, practical',
      rationale: 'Maps directly to the real spaces in ItemCard.jsx (Updates, Help, Ideas, Host Corner).',
    },
    timing: {
      triggerEvent: 'Day 2 after joining community (48h–72h)',
      sendingDelay: '48 hours after COMMUNITY_WELCOME',
      suppressionConditions: 'Suppress if email_replies === false or unsubscribed',
      duplicatePrevention: 'dedupeKey: COMMUNITY_ONBOARD_HOW:<user_id>',
    },
    placeholders: ['first_name', 'community_url', 'new_post_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      community_url: `${W}/community`,
      new_post_url: `${W}/community/new`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        CommunityHeroBand({
          eyebrow: 'How Community works',
          headline: 'Four rooms. Zero noise.',
          accentLine: 'Real hosts helping hosts.',
          subtext:
            `Skip the 17-tab Googling, ${d.first_name}. Here is your 30-second visual map of how Meeticulous Community actually works.`,
          ctaLabel: 'Open the feed',
          ctaUrl: d.community_url,
          mascotSvg: renderMascotSvg('pal-ankur-team', 'Pal and Ankur showing how Meeticulous Community works'),
        }) +
        CommunityComposerPreview({
          initials: d.first_name.slice(0, 2).toUpperCase(),
          newPostUrl: d.new_post_url,
          top: 20,
        }) +
        CommunityAcceptedAnswer({
          threadTitle: 'How do you handle last-minute reschedules without losing the client?',
          spaceName: 'Help & Q&A',
          authorName: 'Sakshi Deshmukh',
          authorInitials: 'SD',
          authorHandle: 'sakshi',
          excerpt: 'Allow one free reschedule up to 12 hours before the call — guests respect the boundary and repeat bookings actually went up.',
          top: 18,
        }) +
        CommunityDigestGrid({
          items: [
            { tag: 'Host Corner', title: 'Pricing, offers & no-shows', meta: 'Hosts start threads here. Everyone can read.', url: `${W}/community/s/host-corner`, ctaLabel: 'Open room' },
            { tag: 'Help & Q&A', title: 'Stuck on a setup step?', meta: 'Best answers get pinned in green at the top.', url: `${W}/community/s/help`, ctaLabel: 'Ask a question' },
            { tag: 'Ideas', title: 'Shape what we build next', meta: 'Tell Shubham & the team what is missing.', url: `${W}/community/s/ideas`, ctaLabel: 'Share idea' },
            { tag: 'Updates', title: 'Quiet product drops', meta: 'Fresh releases straight from the Meeticulous team.', url: `${W}/community/s/updates`, ctaLabel: 'Read updates' },
          ],
          top: 18,
        }) +
        CommunityDarkCtaBand({
          headline: 'Got one question on your mind today?',
          subtext: 'Ask it in two lines — someone in the room solved the exact same thing last week.',
          ctaLabel: 'Start your first thread',
          ctaUrl: d.new_post_url,
          top: 18,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Table',
        rightPill: 'Visual tour',
        rightIcon: 'users',
        bodyHtml,
        reason: 'You received this Day 2 guide because you joined Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `Four rooms in Meeticulous Community: Host Corner, Help & Q&A, Ideas, Updates.\n\nStart a thread: ${d.new_post_url}`;
    },
  },

  // ── CM-06: Hot Threads This Week (Real ItemCard.jsx feed cards + Pinterest hook!) ─
  {
    id: 'CM-06',
    priority: 'Community',
    name: 'Hot threads this week',
    eventKey: 'COMMUNITY_ONBOARD_HOT',
    system: 'community',
    inspiration: 'Pinterest punchy subject + real ItemCard.jsx feed cards with .mt-actionrow',
    recipientType: 'member',
    backendSupport: 'supported',
    backendNotes: 'Emitted via server/services/community/onboardingSequence.js (Day 5 -> COMMUNITY_ONBOARD_HOT).',
    subjectBank: {
      primary: 'Pure gold from the Circle this week',
      alternatives: [
        'Three threads hosts actually bookmarked this week',
        'Saturday slots, 3-pack pricing & no-show notes',
      ],
      preheader: 'Worth two minutes of your chai break.',
      emotionalTone: 'Curated, crisp, high-taste',
      rationale: 'Combines Pinterest\'s punchy subject with real Meeticulous feed cards (not generic link lists).',
    },
    timing: {
      triggerEvent: 'Day 5 onboarding sweep OR weekly digest',
      sendingDelay: 'Day 5 (120h–144h)',
      suppressionConditions: 'Suppress if < 2 active threads or unsubscribed',
      duplicatePrevention: 'dedupeKey: COMMUNITY_ONBOARD_HOT:<user_id>',
    },
    placeholders: ['first_name', 'community_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      community_url: `${W}/community`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `Three threads hosts actually bookmarked this week.`,
          subtext: `Hand-picked from the feed for your chai break, ${d.first_name}.`,
          variant: 'lifecycle',
        }) +
        CommunityFeedCard({
          spaceName: 'Host Corner',
          authorName: 'Sakshi Deshmukh',
          authorInitials: 'SD',
          authorHandle: 'sakshi',
          authorRole: 'host',
          timeAgo: '2d ago',
          title: 'How I filled my Saturday slots without running a single ad',
          body: 'Pinned my booking link to my WhatsApp Business greeting and started sharing one 3-line client takeaway every Thursday evening.',
          likes: '24',
          replies: '8',
          url: `${W}/community/p/filled-my-saturdays`,
          ctaLabel: 'Read thread',
        }) +
        CommunityFeedCard({
          spaceName: 'Pricing & Offers',
          authorName: 'Kabir Mehta',
          authorInitials: 'KM',
          authorHandle: 'kabir',
          authorRole: 'host',
          timeAgo: '3d ago',
          title: 'Pricing a 3-session pack so guests actually pick it',
          body: 'A 10% bundle discount barely moved the needle; adding a 15-minute async voice review between sessions doubled uptake.',
          likes: '17',
          replies: '5',
          url: `${W}/community/p/pricing-3-session-pack`,
          ctaLabel: 'Read thread',
        }) +
        CommunityTopicPills({
          topics: [
            { label: 'pricing', url: `${W}/community/tag/pricing` },
            { label: 'no-shows', url: `${W}/community/tag/no-shows` },
            { label: 'upi-checkout', url: `${W}/community/tag/payouts` },
          ],
        }) +
        CommunityAction({
          label: 'Browse full feed',
          url: d.community_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: 'This week',
        rightIcon: 'gift',
        bodyHtml,
        reason: 'You received this weekly highlight because you are in Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `Three threads hosts bookmarked this week:\n1. How I filled my Saturday slots (Sakshi)\n2. Pricing a 3-session pack (Kabir)\n\nBrowse feed: ${d.community_url}`;
    },
  },

  // ── CM-07: Ready for Your First Post (Day 9) ─────────────────────────────
  {
    id: 'CM-07',
    priority: 'Community',
    name: 'Ready for your first post?',
    eventKey: 'COMMUNITY_ONBOARD_FIRSTPOST',
    system: 'community',
    inspiration: 'CommunityFeed.jsx EmptyState ("It\'s quiet in here. Say hello first.") + Server Room Duo',
    recipientType: 'member',
    backendSupport: 'supported',
    backendNotes: 'Emitted via server/services/community/onboardingSequence.js (Day 9, ONLY if post_count + comment_count === 0).',
    subjectBank: {
      primary: 'Your first post can be two sentences, {{first_name}}',
      alternatives: [
        'Two easy openers if you feel like saying hi',
        'Got one pricing or booking question for the room?',
      ],
      preheader: 'Share a win, ask a question, or tell people what you teach.',
      emotionalTone: 'Warm, zero-pressure, encouraging',
      rationale: 'Echoes the real EmptyState copy from CommunityFeed.jsx and removes blank-page friction.',
    },
    timing: {
      triggerEvent: 'Day 9 after joining with 0 posts and 0 comments',
      sendingDelay: 'Day 9 (216h–240h)',
      suppressionConditions: 'CRITICAL: Suppressed automatically if post_count + comment_count > 0',
      duplicatePrevention: 'dedupeKey: COMMUNITY_ONBOARD_FIRSTPOST:<user_id>',
    },
    placeholders: ['first_name', 'new_post_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      new_post_url: `${W}/community/new`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `Say hello in two lines, ${d.first_name}.`,
          subtext: 'Still lurking? Totally fine. Whenever you feel like jumping in, steal one of these:',
          variant: 'lifecycle',
        }) +
        EmailIllustration({
          preset: 'pal-ankur-team',
          alt: 'Pal and Ankur waving from Meeticulous Community',
          eyebrow: 'Friendly room, real hosts',
          caption: 'Share a win, ask a question, or drop your booking link for kind feedback.',
        }) +
        CommunityDigestGrid({
          items: [
            { tag: 'Introduce', title: '"I host [session] for [who]..."', meta: 'Drop your link so people know what you do.', url: d.new_post_url, ctaLabel: 'Write intro' },
            { tag: 'Ask a question', title: '"How would you price this?"', meta: 'Real INR pricing advice from active hosts.', url: `${W}/community/new?kind=question`, ctaLabel: 'Ask room' },
          ],
        }) +
        CommunityAction({
          label: 'Write your first post',
          url: d.new_post_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Crew',
        rightPill: 'Say hi',
        rightIcon: 'message-circle',
        bodyHtml,
        reason: 'You received this because you joined Meeticulous Community and have not posted yet.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `Say hello in two lines, ${d.first_name}.\n\nWrite your first post: ${d.new_post_url}`;
    },
  },

  // ── CM-08: Day 14 Wind-down ──────────────────────────────────────────────
  {
    id: 'CM-08',
    priority: 'Community',
    name: 'Prefer fewer Community emails?',
    eventKey: 'COMMUNITY_ONBOARD_WINDDOWN',
    system: 'community',
    inspiration: 'Respectful Day 14 silence note — zero guilt, one-click control',
    recipientType: 'member',
    backendSupport: 'supported',
    backendNotes: 'Emitted via server/services/community/onboardingSequence.js (Day 14, ONLY if 0 activity).',
    subjectBank: {
      primary: 'We will keep your inbox quiet from here, {{first_name}}',
      alternatives: [
        'The Room is here whenever you want a second opinion',
        'Last onboarding note from Meeticulous Community',
      ],
      preheader: 'No more nudges. Pop in anytime or adjust alert settings in one tap.',
      emotionalTone: 'Calm, respectful, trustworthy',
      rationale: 'Ends onboarding gracefully so the brand earns long-term inbox trust.',
    },
    timing: {
      triggerEvent: 'Day 14 with 0 posts and 0 comments',
      sendingDelay: 'Day 14 (336h–360h)',
      suppressionConditions: 'CRITICAL: Suppressed if member engaged; ends onboarding sequence',
      duplicatePrevention: 'dedupeKey: COMMUNITY_ONBOARD_WINDDOWN:<user_id>',
    },
    placeholders: ['first_name', 'community_url', 'alerts_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      community_url: `${W}/community`,
      alerts_url: `${W}/community/alerts`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `We will keep things quiet from here, ${d.first_name}.`,
          subtext:
            'This is our last onboarding note. The feed is always open whenever you want honest feedback on a booking page, pricing tier, or tricky client situation.',
          variant: 'lifecycle',
        }) +
        CommunityAction({
          label: 'Open Community',
          url: d.community_url,
          secondaryLabel: 'Alert settings',
          secondaryUrl: d.alerts_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Room',
        rightPill: 'Quiet mode',
        rightIcon: 'clock',
        bodyHtml,
        reason: 'This is the final onboarding email from Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `We will keep things quiet from here, ${d.first_name}.\n\nOpen Community: ${d.community_url}`;
    },
  },

  // ── CM-09: New Members-Only Post (Exact Locked/Unlocked ItemCard + Member Pass!) ─
  {
    id: 'CM-09',
    priority: 'Community',
    name: 'New members-only post',
    eventKey: 'MEMBERSHIP_NEW_POST',
    system: 'community',
    inspiration: 'ItemCard.jsx Members-Only card + LinkedIn Creator Edition drop',
    recipientType: 'member',
    backendSupport: 'partial',
    backendNotes: 'Emitted in server/services/community/membershipNotify.js (MEMBERSHIP_NEW_POST); email template ready to seed.',
    subjectBank: {
      primary: '{{host_name}} just dropped a new {{tier_name}} post',
      alternatives: [
        'New for {{tier_name}}: {{post_title}}',
        '{{host_name}} via Meeticulous: {{post_title}}',
      ],
      preheader: '{{excerpt}}',
      emotionalTone: 'Editorial, exclusive, high-craft',
      rationale: 'Matches the real Members-Only card on /:username/membership with lock chip + author seal.',
    },
    timing: {
      triggerEvent: 'Host publishes a members-only post for an entitled tier',
      sendingDelay: 'Immediate (fan-out capped per post)',
      suppressionConditions: 'Send ONLY to entitled active tier members; honor unsubscribe',
      duplicatePrevention: 'dedupeKey: membership_new_post:<post_id>:<member_id>',
    },
    placeholders: ['first_name', 'host_name', 'host_initials', 'host_handle', 'tier_name', 'post_title', 'excerpt', 'post_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Naman',
      host_name: 'Aastha Rao',
      host_initials: 'AR',
      host_handle: 'aastha',
      tier_name: 'Inner Circle',
      post_title: 'My Q1 career transition worksheet + 4 salary negotiation scripts',
      excerpt: 'Every January, clients ask how to frame a role switch without taking a lateral pay cut. Here is the exact 2-page script pack I use in 1:1 sessions.',
      post_url: `${W}/community/p/q1-career-worksheet`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `${d.host_name} just posted for ${d.tier_name}.`,
          subtext: `Unlocked with your active pass — read it fresh before the thread fills up.`,
          variant: 'lifecycle',
        }) +
        CommunityFeedCard({
          spaceName: `${d.host_name}'s Circle`,
          lockedTier: `${d.tier_name} members`,
          authorName: d.host_name,
          authorInitials: d.host_initials,
          authorHandle: d.host_handle,
          authorRole: 'host',
          timeAgo: 'Just now',
          title: d.post_title,
          body: d.excerpt,
          likes: '11',
          replies: '4',
          url: d.post_url,
          ctaLabel: 'Read full post',
        }) +
        CommunityAction({
          label: 'Read members-only post',
          url: d.post_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: d.tier_name,
        rightIcon: 'gift',
        bodyHtml,
        reason: `You received this because you hold ${d.host_name}'s ${d.tier_name} pass on Meeticulous.`,
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `${d.host_name} posted for ${d.tier_name}: ${d.post_title}\n\n${d.excerpt}\n\nRead: ${d.post_url}`;
    },
  },

  // ── CM-10: New Member Joined Your Tier (Tactile Stamp Club Member Pass!) ─
  {
    id: 'CM-10',
    priority: 'Community',
    name: 'New member joined your tier',
    eventKey: 'MEMBERSHIP_NEW_MEMBER',
    system: 'community',
    inspiration: 'Exact Stamp Club VIP Member Pass from designs/member-pass-cards/index.html',
    recipientType: 'host',
    backendSupport: 'partial',
    backendNotes: 'Emitted in server/services/community/membershipNotify.js (MEMBERSHIP_NEW_MEMBER).',
    subjectBank: {
      primary: '{{member_name}} just picked up your {{tier_name}} pass',
      alternatives: [
        'New {{tier_name}} member (#{{total_members}})',
        'Your Circle just grew by one, {{first_name}}',
      ],
      preheader: '{{member_name}} joined {{tier_name}} ({{price_label}}). Say hello inside.',
      emotionalTone: 'Rewarding, tactile, proud',
      rationale: 'Displays the actual Stamp Club VIP pass design so membership growth feels tangible and celebratory.',
    },
    timing: {
      triggerEvent: 'Guest subscribes to a host\'s free or paid membership tier',
      sendingDelay: 'Immediate',
      suppressionConditions: 'Suppress if payment failed or refunded',
      duplicatePrevention: 'dedupeKey: membership_new_member:<subscription_id>',
    },
    placeholders: ['first_name', 'host_name', 'host_initials', 'member_name', 'tier_name', 'price_label', 'total_members', 'memberships_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Shubham',
      host_name: 'Shubham Datarkar',
      host_initials: 'SD',
      member_name: 'Naman Acharya',
      tier_name: 'Inner Circle',
      price_label: '₹599/mo',
      total_members: '18',
      memberships_url: `${W}/dashboard/memberships`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `${d.member_name} picked up your ${d.tier_name} pass.`,
          subtext: `You now have ${d.total_members} active members in your circle. Here is the pass they just unlocked:`,
          variant: 'lifecycle',
        }) +
        MemberPassCard({
          tierName: d.tier_name,
          hostName: d.host_name,
          hostInitials: d.host_initials,
          memberSince: `Joined by ${d.member_name} · #${d.total_members}`,
          priceLabel: d.price_label,
          perksLine: 'Members-only posts · Priority slots · Direct Q&A',
          statusLabel: 'NEW MEMBER',
          renewalLine: 'ACTIVE MONTHLY PASS',
          filledStamps: 1,
          totalStamps: 6,
        }) +
        CommunityAction({
          label: 'View your members',
          url: d.memberships_url,
          secondaryLabel: 'Post for members',
          secondaryUrl: `${W}/community/new`,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: 'New member',
        rightIcon: 'users',
        rightTone: 'success',
        bodyHtml,
        reason: 'You received this because someone joined your Meeticulous membership tier.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `${d.member_name} just joined your ${d.tier_name} tier (${d.price_label}). Total active members: ${d.total_members}.\n\nView members: ${d.memberships_url}`;
    },
  },

  // ── CM-11: Membership Pass Renewed (Stamp Club Pass in Guest Wallet!) ────
  {
    id: 'CM-11',
    priority: 'Community',
    name: 'Membership pass renewed',
    eventKey: 'MEMBERSHIP_RENEWED',
    system: 'community',
    inspiration: 'Guest Wallet Stamp Club Pass from designs/member-pass-cards/guest-wallet.html',
    recipientType: 'member',
    backendSupport: 'partial',
    backendNotes: 'Emitted in server/services/community/membershipNotify.js (MEMBERSHIP_RENEWED & MEMBERSHIP_PAYMENT_FAILED).',
    subjectBank: {
      primary: 'Your {{tier_name}} pass with {{host_name}} is stamped for another month',
      alternatives: [
        'Membership renewed: {{tier_name}} ({{price_label}})',
        'Your {{host_name}} pass renewed cleanly',
      ],
      preheader: '{{price_label}} charged cleanly. Next renewal on {{next_date}}.',
      emotionalTone: 'Warm, tactile, clear receipt',
      rationale: 'Shows the guest\'s actual wallet pass with updated stamps and exact renewal date.',
    },
    timing: {
      triggerEvent: 'Monthly membership renewal succeeds via Razorpay',
      sendingDelay: 'Immediate on Razorpay webhook',
      suppressionConditions: 'Mandatory billing confirmation — never suppressed by marketing opt-out',
      duplicatePrevention: 'dedupeKey: membership_billing:<subscription_id>:<cycle>',
    },
    placeholders: ['first_name', 'host_name', 'host_initials', 'tier_name', 'price_label', 'next_date', 'manage_url'],
    sampleData: {
      first_name: 'Naman',
      host_name: 'Sakshi Deshmukh',
      host_initials: 'SD',
      tier_name: 'Inner Circle',
      price_label: '₹599/mo',
      next_date: '12 JAN 2027',
      manage_url: `${W}/user/memberships`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `Another stamp on your ${d.tier_name} pass, ${d.first_name}.`,
          subtext: `Your membership with ${d.host_name} renewed cleanly. All members-only threads and perks stay unlocked.`,
          variant: 'transactional',
        }) +
        MemberPassCard({
          tierName: d.tier_name,
          hostName: d.host_name,
          hostInitials: d.host_initials,
          memberSince: 'Member since Sep 2026',
          priceLabel: d.price_label,
          perksLine: 'Members-only posts · Priority slots · Archive access',
          statusLabel: 'ACTIVE',
          renewalLine: `RENEWS ${d.next_date}`,
          filledStamps: 4,
          totalStamps: 6,
        }) +
        CommunityAction({
          label: 'Open my memberships',
          url: d.manage_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: 'Renewed',
        rightIcon: 'badge-check',
        rightTone: 'success',
        bodyHtml,
        reason: 'You received this billing confirmation for your Meeticulous membership pass.',
        isModeration: true,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `Your ${d.tier_name} pass with ${d.host_name} renewed (${d.price_label}). Next renewal: ${d.next_date}.\n\nManage: ${d.manage_url}`;
    },
  },

  // ── CM-12: Community Moderation Notice ───────────────────────────────────
  {
    id: 'CM-12',
    priority: 'Community',
    name: 'Community moderation notice',
    eventKey: 'COMMUNITY_CONTENT_REMOVED',
    system: 'community',
    inspiration: 'Calm, human guidelines notice matching CommunityGuidelines.jsx',
    recipientType: 'member',
    backendSupport: 'supported',
    backendNotes: 'Emitted via server/services/community/notify.js (COMMUNITY_CONTENT_REMOVED — mandatory notice).',
    subjectBank: {
      primary: 'A quick note about your {{target_label}} in {{space_name}}',
      alternatives: [
        'Your {{target_label}} was removed under Community Guidelines',
        'Update on your recent Community {{target_label}}',
      ],
      preheader: 'We removed a recent {{target_label}} that did not fit our guidelines. Details inside.',
      emotionalTone: 'Calm, fair, human, transparent',
      rationale: 'Clear reason + human appeal path without robotic legalistic lecturing.',
    },
    timing: {
      triggerEvent: 'Moderator removes a post or comment',
      sendingDelay: 'Immediate',
      suppressionConditions: 'Mandatory moderation notice — bypasses marketing opt-out',
      duplicatePrevention: 'dedupeKey: community_removed:<content_id>',
    },
    placeholders: ['first_name', 'target_label', 'space_name', 'reason_summary', 'guidelines_url'],
    sampleData: {
      first_name: 'Naman',
      target_label: 'comment',
      space_name: 'Host Corner',
      reason_summary: 'Promotional link posted without context in a pricing feedback thread.',
      guidelines_url: `${W}/community/guidelines`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `We removed your ${d.target_label} in ${d.space_name}.`,
          subtext: `Hi ${d.first_name}, to keep the room useful for hosts and guests, our team removed a recent ${d.target_label} that crossed our guidelines.`,
          variant: 'transactional',
        }) +
        EmailNotice({
          title: 'Why it was removed',
          body: d.reason_summary,
          tone: 'warning',
        }) +
        EmailParagraph(
          'Your account stays in good standing. If you think we got this wrong, reply directly to this email and a human on our team will review it.',
          { muted: true, size: 13, top: 16 }
        ) +
        CommunityAction({
          label: 'Read Community Guidelines',
          url: d.guidelines_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: 'Guidelines',
        rightIcon: 'shield-check',
        rightTone: 'warning',
        bodyHtml,
        reason: 'This is a mandatory moderation notice regarding your Meeticulous Community account.',
        isModeration: true,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `We removed your ${d.target_label} in ${d.space_name}.\nReason: ${d.reason_summary}\n\nGuidelines: ${d.guidelines_url}`;
    },
  },

  // ── CM-13: Weekly Post Reach & Impressions (LinkedIn pattern!) ───────────
  {
    id: 'CM-13',
    priority: 'Community',
    name: 'Your weekly post reach',
    eventKey: 'COMMUNITY_WEEKLY_REACH',
    system: 'community',
    inspiration: 'LinkedIn "Shubham, your posts got 27 impressions last week" + Mini Landing Page',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: weekly cron aggregating community post views, likes, and bookmarks for active contributors.',
    subjectBank: {
      primary: '{{first_name}}, your Community posts reached {{views_count}} hosts last week',
      alternatives: [
        'People actually saved your post this week',
        'Your week in the Circle: {{views_count}} views, {{saves_count}} bookmarks',
      ],
      preheader: '"{{top_post_title}}" led the feed with {{likes_count}} likes and {{saves_count}} saves.',
      emotionalTone: 'Rewarding, data-honest, energetic',
      rationale: 'Mirrors LinkedIn\'s highest-opening creator email by showing real reach numbers in the subject.',
    },
    timing: {
      triggerEvent: 'Weekly contributor recap (Monday 09:00 IST) when views > 0',
      sendingDelay: 'Weekly',
      suppressionConditions: 'CRITICAL: Suppress if views === 0 (never send empty reach stats) or unsubscribed',
      duplicatePrevention: 'dedupeKey: community_reach:<user_id>:<iso_week>',
    },
    placeholders: ['first_name', 'views_count', 'likes_count', 'saves_count', 'top_post_title', 'top_post_body', 'top_post_url', 'new_post_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      views_count: '184',
      likes_count: '19',
      saves_count: '11',
      top_post_title: 'How I price a 3-session pack without awkward discount requests',
      top_post_body: 'I keep single sessions at ₹1,500 and price the 3-pack at ₹4,000. Adding a 15-minute async review between calls doubled uptake.',
      top_post_url: `${W}/community/p/pricing-3-session-pack`,
      new_post_url: `${W}/community/new`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        CommunityHeroBand({
          eyebrow: 'Your weekly reach',
          headline: `${d.views_count} hosts read your posts`,
          accentLine: `this week, ${d.first_name}.`,
          subtext: 'Real hosts are reading, liking, and bookmarking what you shared in the Circle.',
          ctaLabel: 'See your top post',
          ctaUrl: d.top_post_url,
          mascotSvg: renderMascotSvg('tara-starry', 'Tara celebrating your weekly post reach'),
        }) +
        EmailMetricRow({
          items: [
            { label: 'Post views', value: d.views_count, sub: 'Last 7 days' },
            { label: 'Likes', value: d.likes_count, sub: 'From fellow hosts' },
            { label: 'Bookmarks', value: d.saves_count, sub: 'Saved for later' },
          ],
          top: 18,
        }) +
        CommunityFeedCard({
          pinnedLabel: 'Your top post this week',
          spaceName: 'Host Corner',
          authorName: `${d.first_name} Rao`,
          authorInitials: 'AR',
          authorHandle: 'aastha',
          authorRole: 'host',
          timeAgo: '4d ago',
          title: d.top_post_title,
          body: d.top_post_body,
          likes: d.likes_count,
          replies: '6',
          url: d.top_post_url,
          top: 16,
        }) +
        CommunityDarkCtaBand({
          headline: 'Got another quick takeaway from this week?',
          subtext: 'Short 3-line notes consistently get the most saves in Host Corner.',
          ctaLabel: 'Share a quick post',
          ctaUrl: d.new_post_url,
          top: 20,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: 'Weekly reach',
        rightIcon: 'gift',
        bodyHtml,
        reason: 'You received this weekly reach recap because you posted in Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `${d.first_name}, your Community posts reached ${d.views_count} hosts (${d.likes_count} likes, ${d.saves_count} saves).\n\nTop post: ${d.top_post_url}`;
    },
  },

  // ── CM-14: People Are Noticing Your Page (LinkedIn pattern!) ─────────────
  {
    id: 'CM-14',
    priority: 'Community',
    name: 'People are noticing your page',
    eventKey: 'HOST_PAGE_VIEWS_SPIKE',
    system: 'community',
    inspiration: 'LinkedIn "People are noticing your page" + booking conversion nudge',
    recipientType: 'host',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: trigger when a host\'s public booking page visits jump >= 25% week-over-week.',
    subjectBank: {
      primary: 'People are noticing meeticulous.com/{{slug}}',
      alternatives: [
        '{{page_views}} people checked out your page this week',
        'Your booking page is getting attention, {{first_name}}',
      ],
      preheader: '{{page_views}} visits this week ({{growth_pct}}). Make sure your open slots are ready.',
      emotionalTone: 'Upbeat, momentum-driven, crisp',
      rationale: 'Directly inspired by LinkedIn\'s "People are noticing your page" curiosity hook.',
    },
    timing: {
      triggerEvent: 'Host public page views cross threshold or jump week-over-week',
      sendingDelay: 'Weekly check (Wednesday 10:00 IST)',
      suppressionConditions: 'Suppress if page_views < 10 or host unsubscribed',
      duplicatePrevention: 'dedupeKey: page_noticing:<vendor_id>:<iso_week>',
    },
    placeholders: ['first_name', 'slug', 'page_views', 'growth_pct', 'service_clicks', 'open_slots', 'profile_url', 'availability_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      slug: 'aastha',
      page_views: '34',
      growth_pct: '+62% vs last week',
      service_clicks: '12',
      open_slots: '4',
      profile_url: `${W}/aastha`,
      availability_url: `${W}/dashboard/availability`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        CommunityHeroBand({
          eyebrow: 'Momentum alert',
          headline: `People are noticing your page, ${d.first_name}.`,
          accentLine: `${d.page_views} visits this week.`,
          subtext: `Traffic to meeticulous.com/${d.slug} is up (${d.growth_pct}). Keep a few fresh slots open so curious visitors can book right away.`,
          ctaLabel: 'Check open slots',
          ctaUrl: d.availability_url,
          mascotSvg: renderMascotSvg('ankur-pal-celebrate', 'Ankur and Pal cheering your rising page visits'),
        }) +
        EmailMetricRow({
          items: [
            { label: 'Page visits', value: d.page_views, sub: d.growth_pct },
            { label: 'Service clicks', value: d.service_clicks, sub: 'Checked your slots' },
            { label: 'Open slots left', value: d.open_slots, sub: 'This week' },
          ],
          top: 18,
        }) +
        EmailFeatureSteps({
          title: 'Two quick ways to turn visits into bookings',
          steps: [
            { number: '1', state: 'current', title: 'Open 2–3 fresh slots for next week', description: 'Visitors bounce when they see a fully greyed-out calendar.' },
            { number: '2', state: 'todo', title: 'Drop a quick win in Host Corner', description: 'Every Community post links straight back to your booking page.' },
          ],
          top: 20,
        }) +
        CommunityAction({
          label: 'Preview your page',
          url: d.profile_url,
          secondaryLabel: 'Update availability',
          secondaryUrl: d.availability_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: 'Trending',
        rightIcon: 'badge-check',
        rightTone: 'success',
        bodyHtml,
        reason: 'You received this because visits to your Meeticulous booking page increased this week.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `People are noticing meeticulous.com/${d.slug} — ${d.page_views} visits this week (${d.growth_pct}).\n\nCheck open slots: ${d.availability_url}`;
    },
  },

  // ── CM-15: Likes & Bookmarks Milestone (Instagram social-proof pattern!) ─
  {
    id: 'CM-15',
    priority: 'Community',
    name: 'People are bookmarking your post',
    eventKey: 'COMMUNITY_POST_SAVED_MILESTONE',
    system: 'community',
    inspiration: 'Instagram "[Name] and 11 others saved your post" social-proof card',
    recipientType: 'member',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: fires when a member\'s post crosses 10 likes or 5 bookmarks.',
    subjectBank: {
      primary: '{{actor_name}} and {{others_count}} others bookmarked your post',
      alternatives: [
        'Your post in {{space_name}} is getting saved',
        'Hosts are bookmarking "{{thread_title}}"',
      ],
      preheader: '{{likes_count}} likes and {{saves_count}} bookmarks so far — jump back into the thread.',
      emotionalTone: 'Warm, gratifying, social',
      rationale: 'Named social proof ("[Name] and 11 others") is one of Instagram\'s highest-CTR triggers.',
    },
    timing: {
      triggerEvent: 'Member\'s post hits 5 bookmarks or 10 likes',
      sendingDelay: 'Coalesced (max 1 milestone email per post)',
      suppressionConditions: 'Suppress if post deleted or member opted out',
      duplicatePrevention: 'dedupeKey: community_saved_milestone:<item_id>',
    },
    placeholders: ['first_name', 'actor_name', 'others_count', 'space_name', 'thread_title', 'excerpt', 'likes_count', 'saves_count', 'replies_count', 'community_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      actor_name: 'Sakshi Deshmukh',
      others_count: '11',
      space_name: 'Host Corner',
      thread_title: 'My 3-line WhatsApp reminder script that cut no-shows to zero',
      excerpt: 'Send it 18 hours before with the exact time, timezone, and one-tap reschedule link. Zero awkwardness, zero ghosting.',
      likes_count: '24',
      saves_count: '12',
      replies_count: '7',
      community_url: `${W}/community/p/whatsapp-reminder-script`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `${d.actor_name} and ${d.others_count} others saved your post.`,
          subtext: `Hosts in ${d.space_name} are bookmarking your playbook to reuse later.`,
          variant: 'lifecycle',
        }) +
        CommunityFeedCard({
          pinnedLabel: `${d.saves_count} bookmarks · Trending in ${d.space_name}`,
          spaceName: d.space_name,
          authorName: `${d.first_name} Rao`,
          authorInitials: 'AR',
          authorHandle: 'aastha',
          authorRole: 'host',
          timeAgo: 'Yesterday',
          title: d.thread_title,
          body: d.excerpt,
          likes: d.likes_count,
          replies: d.replies_count,
          url: d.community_url,
          top: 18,
        }) +
        CommunityAction({
          label: 'See the conversation',
          url: d.community_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Gang',
        rightPill: `${d.saves_count} saved`,
        rightIcon: 'badge-check',
        rightTone: 'success',
        bodyHtml,
        reason: 'You received this because fellow members bookmarked your post in Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `${d.actor_name} and ${d.others_count} others bookmarked "${d.thread_title}".\n\nSee conversation: ${d.community_url}`;
    },
  },

  // ── CM-16: Added as Co-Author / Collaborator (LinkedIn invite + AuthorChip!) ─
  {
    id: 'CM-16',
    priority: 'Community',
    name: 'You were added as a co-author',
    eventKey: 'COMMUNITY_COLLABORATOR_TAGGED',
    system: 'community',
    inspiration: 'LinkedIn invitation + AuthorChip.jsx collaborators ("Shubham with Aastha")',
    recipientType: 'member',
    backendSupport: 'future_integration',
    backendNotes: 'Collaborators render in AuthorChip.jsx; email notification on collaborator tag is a future backend hook.',
    subjectBank: {
      primary: '{{actor_name}} added you as a co-author on a post',
      alternatives: [
        'You are co-authored on "{{thread_title}}"',
        '{{actor_name}} tagged you as a collaborator in {{space_name}}',
      ],
      preheader: 'Your name and booking link now appear alongside {{actor_name}} on this thread.',
      emotionalTone: 'Collaborative, crisp, high-trust',
      rationale: 'Matches LinkedIn\'s invitation urgency and highlights the real collaborator feature in AuthorChip.jsx.',
    },
    timing: {
      triggerEvent: 'Host adds another member as collaborator on a Community post',
      sendingDelay: 'Immediate',
      suppressionConditions: 'Suppress if self-tagged or unsubscribed',
      duplicatePrevention: 'dedupeKey: community_collab:<item_id>:<user_id>',
    },
    placeholders: ['first_name', 'actor_name', 'actor_initials', 'actor_handle', 'space_name', 'thread_title', 'excerpt', 'community_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      actor_name: 'Shubham Datarkar',
      actor_initials: 'SD',
      actor_handle: 'sndatarkar',
      space_name: 'Host Corner',
      thread_title: '2026 Playbook: How Indian coaches structure paid intro calls',
      excerpt: 'Put together real numbers from 40+ hosts across Mumbai, Bengaluru, and Nagpur with @aastha — here is what actually converts.',
      community_url: `${W}/community/p/paid-intro-calls-playbook`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `${d.actor_name} added you as a co-author.`,
          subtext: `Your name and profile seal now show right next to ${d.actor_name} on this post in ${d.space_name}.`,
          variant: 'lifecycle',
        }) +
        CommunityFeedCard({
          spaceName: d.space_name,
          authorName: `${d.actor_name} with ${d.first_name}`,
          authorInitials: d.actor_initials,
          authorHandle: d.actor_handle,
          authorRole: 'staff',
          timeAgo: 'Just now',
          title: d.thread_title,
          body: d.excerpt,
          likes: '14',
          replies: '5',
          url: d.community_url,
          top: 18,
        }) +
        CommunityAction({
          label: 'View collaborated post',
          url: d.community_url,
          secondaryLabel: 'Join the replies',
          secondaryUrl: `${d.community_url}#reply`,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Crew',
        rightPill: 'Co-author',
        rightIcon: 'users',
        bodyHtml,
        reason: 'You received this because you were tagged as a co-author in Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `${d.actor_name} added you as a co-author on "${d.thread_title}".\n\nView post: ${d.community_url}`;
    },
  },

  // ── CM-17: New Unread Message / Chat (LinkedIn "Rahul just messaged you") ─
  {
    id: 'CM-17',
    priority: 'Community',
    name: 'New unread message',
    eventKey: 'DIRECT_MESSAGE_RECEIVED',
    system: 'community',
    inspiration: 'LinkedIn "Rahul just messaged you" direct message alert',
    recipientType: 'both',
    backendSupport: 'future_integration',
    backendNotes: 'Host/guest chat exists in dashboard; unread-message email digest trigger is a future integration.',
    subjectBank: {
      primary: '{{sender_name}} just messaged you on Meeticulous',
      alternatives: [
        'You have 1 unread message from {{sender_name}}',
        'New message about {{context_label}}',
      ],
      preheader: '"{{message_excerpt}}"',
      emotionalTone: 'Immediate, clean, zero clutter',
      rationale: 'Exact LinkedIn direct-message pattern — sender name + snippet makes replying instant.',
    },
    timing: {
      triggerEvent: 'New chat message unread for > 5 minutes',
      sendingDelay: '5-minute debounce (suppress if read in app first)',
      suppressionConditions: 'CRITICAL: Suppress if recipient already read the message in-app',
      duplicatePrevention: 'dedupeKey: dm_unread:<thread_id>:<YYYYMMDDHH>',
    },
    placeholders: ['first_name', 'sender_name', 'sender_initials', 'sender_handle', 'context_label', 'message_excerpt', 'chat_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      sender_name: 'Naman Acharya',
      sender_initials: 'NA',
      sender_handle: 'naman',
      context_label: 'Career Direction Consultation',
      message_excerpt: 'Hi Aastha! Should I share my updated portfolio PDF before Thursday\'s session or walk through it live on Google Meet?',
      chat_url: `${W}/dashboard/chat`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        EmailHero({
          headline: `${d.sender_name} sent you a message.`,
          subtext: '',
          variant: 'transactional',
        }) +
        CommunityReplyThread({
          parentTitle: d.context_label,
          spaceName: 'Direct message',
          replyAuthor: d.sender_name,
          replyInitials: d.sender_initials,
          replyHandle: d.sender_handle,
          replyRole: 'guest',
          replyTime: '5m ago',
          replyBody: d.message_excerpt,
          url: d.chat_url,
        }) +
        CommunityAction({
          label: 'Reply in chat',
          url: d.chat_url,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Room',
        rightPill: 'New message',
        rightIcon: 'message-circle',
        bodyHtml,
        reason: 'You received this because you have an unread message on Meeticulous.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `${d.sender_name} sent you a message about ${d.context_label}:\n\n"${d.message_excerpt}"\n\nReply: ${d.chat_url}`;
    },
  },

  // ── CM-18: While You Were Away — Personalized Picks (Pinterest pattern!) ─
  {
    id: 'CM-18',
    priority: 'Community',
    name: 'While you were away (picked for you)',
    eventKey: 'COMMUNITY_PERSONALIZED_PICKS',
    system: 'community',
    inspiration: 'Pinterest "This found you" / "Pure gold" mini landing page digest',
    recipientType: 'member',
    backendSupport: 'future_integration',
    backendNotes: 'Future integration: personalized topic-matched digest for members inactive in Community for 10+ days.',
    subjectBank: {
      primary: 'This found you, {{first_name}}',
      alternatives: [
        'A quiet yes — 3 threads picked for your topics',
        'While you were busy hosting: 3 threads worth opening',
      ],
      preheader: 'Fresh posts in #pricing, #no-shows, and #growth while you were away.',
      emotionalTone: 'Curated, playful, Pinterest-level curiosity',
      rationale: 'Directly borrows Pinterest\'s ultra-short curiosity subject line ("This found you") from your own inbox.',
    },
    timing: {
      triggerEvent: 'Member has not visited Community for 10 days AND new posts exist in their topics',
      sendingDelay: 'Day 10 of inactivity',
      suppressionConditions: 'Suppress if member visited within 10 days, has 0 matching posts, or unsubscribed',
      duplicatePrevention: 'dedupeKey: community_picks:<user_id>:<iso_week>',
    },
    placeholders: ['first_name', 'community_url', 'unsubscribe_url'],
    sampleData: {
      first_name: 'Aastha',
      community_url: `${W}/community`,
      unsubscribe_url: `${W}/unsubscribe?u=sample-token`,
    },
    renderHtml(data, opts = {}) {
      const d = { ...this.sampleData, ...data };
      const subject = interpolate(this.subjectBank.primary, d);
      const preheader = interpolate(this.subjectBank.preheader, d);
      const bodyHtml =
        CommunityHeroBand({
          eyebrow: 'Picked for your topics',
          headline: 'This found you.',
          accentLine: 'Three gems while you were away.',
          subtext: `You have been busy hosting, ${d.first_name} — we saved the sharpest threads from the spaces you follow.`,
          ctaLabel: 'Open your feed',
          ctaUrl: d.community_url,
          mascotSvg: renderMascotSvg('squad-wave', 'Meeticulous mascots bringing your personalized Community picks'),
        }) +
        CommunityTopicPills({
          topics: [
            { label: 'pricing', count: '6 new', url: `${W}/community/tag/pricing` },
            { label: 'no-shows', count: '3 new', url: `${W}/community/tag/no-shows` },
            { label: 'growth', count: '5 new', url: `${W}/community/tag/growth` },
          ],
          top: 16,
        }) +
        CommunityFeedCard({
          spaceName: 'Host Corner',
          authorName: 'Sakshi Deshmukh',
          authorInitials: 'SD',
          authorHandle: 'sakshi',
          authorRole: 'host',
          timeAgo: '2d ago',
          title: 'Raising session rates in January without losing repeat clients',
          body: 'I gave past clients a 14-day window to lock one last session at the old rate — booked out my entire first week of January.',
          likes: '31',
          replies: '12',
          url: `${W}/community/p/raising-session-rates`,
          top: 14,
        }) +
        CommunityDigestGrid({
          items: [
            { tag: '#no-shows', title: 'Best 12-hour reschedule policy', meta: '18 likes · 7 replies', url: `${W}/community/p/reschedule-policy`, ctaLabel: 'Read' },
            { tag: '#growth', title: 'Turning LinkedIn DMs into bookings', meta: '22 likes · 9 replies', url: `${W}/community/p/linkedin-dms`, ctaLabel: 'Read' },
          ],
          top: 14,
        }) +
        CommunityDarkCtaBand({
          headline: 'Catch up in two minutes.',
          subtext: 'Jump into the threads or bookmark what you want for later.',
          ctaLabel: 'Explore the Circle',
          ctaUrl: d.community_url,
          top: 16,
        });

      return renderCommunityLayout({
        subject,
        preheader,
        wordmarkTag: 'Circle',
        rightPill: 'For you',
        rightIcon: 'gift',
        bodyHtml,
        reason: 'You received these picks based on the topics you follow in Meeticulous Community.',
        unsubscribeUrl: d.unsubscribe_url,
        assetBase: opts.assetBase,
      });
    },
    renderText(data) {
      const d = { ...this.sampleData, ...data };
      return `This found you, ${d.first_name} — 3 threads picked while you were away.\n\nExplore: ${d.community_url}`;
    },
  },
];

module.exports = { COMMUNITY_TEMPLATES };
