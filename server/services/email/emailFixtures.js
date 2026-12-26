/**
 * emailFixtures.js — sample values that fill every {{placeholder}} in config/emailTemplates.js.
 * Shared by the brand guard (tests/unit/emailBrand.test.js) and the offline gallery
 * (scripts/emailGallery.js). Honest sample values only: no ₹0, no dashes standing in for data.
 */
'use strict';

const settings = {
  from_name: 'Meeticulous', website_url: 'https://meeticulous.com', support_email: 'team@meeticulous.com',
};
const user = { name: 'Naman Acharya', email: 'naman@example.com', username: 'naman' };

const W = 'https://meeticulous.com';
const data = {
  otp: '131289', link: `${W}/verify/sample`,
  booking_date: 'Mon, 16 Feb 2026', booking_time: '10:15 AM', booking_tz: 'IST', booking_ref: '1A2B3C4D',
  service_name: 'Career Direction Consultation', vendor_name: 'Aastha Rao', user_name: 'Naman',
  guest_first_name: 'Naman', reviewer_first_name: 'Riya',
  plan_name: 'Pro', expiry_date: '1 Mar 2026', end_date: '1 Mar 2026', taste_ends_on: '1 Mar 2026', reminder_days: '14',
  commission_pct: 9, crm_limit: 50,
  badge_name: 'Top Pick', badge_description: 'Awarded for consistently great sessions.',
  milestone_value: '10', verification_status: 'approved', status_label: 'Reviewing',
  feedback_subject: 'Dark mode please', admin_response: 'It is on our roadmap for January.',
  login_time: '16 Feb 2026, 10:02 AM IST', ip_address: '103.21.58.4', device_name: 'Chrome on Windows', location: 'Nagpur, India',
  action_label: 'Join meeting', action_link: `${W}/join/sample`,
  manage_url: `${W}/manage-booking/sample`, calendar_url: 'https://calendar.google.com/calendar/render?action=TEMPLATE',
  dashboard_url: `${W}/dashboard`, profile_url: `${W}/aastha`, host_url: `${W}/aastha`, kyc_url: `${W}/dashboard/kyc`,
  renew_url: `${W}/dashboard/plan`, upgrade_url: `${W}/pricing`, review_url: `${W}/review/sample`,
  resume_url: `${W}/book/sample`, become_host_url: `${W}/login-as-vendor`, community_url: `${W}/community`,
  invoice_url: `${W}/invoice/sample.pdf`, invoice_block: '', slug: 'aastha',
  amount_charged: '₹1,199', earned_amount: '₹2,400', payout_amount: '₹2,184', reward_amount: '₹199',
  commission_total: '₹216', pro_saving: '₹157', commission_line: '₹216 of this booking went to commission, payment charge included. On Pro you would have kept about ₹157 more.',
  gift_headline: 'Aastha gifted you 3 months of Pro', gift_note: 'Thank you for helping out last month.',
  spots_left: '12', spots_line: '12 founding spots left', days_left: '3', ends_in: 'in 3 days',
  expected_date: '21 Oct 2026', holiday: 'Diwali', holiday_date: '20 Oct 2026', month_name: 'February',
  tenure: '1 year', bookings_count: '14', completed_count: '9', reminded_count: '5',
  actor_name: 'Riya', target_label: 'post', excerpt: 'Loved this breakdown of first-session pricing.',
  question_excerpt: 'How do you price a first session?', answer_excerpt: 'Start at your hourly rate and adjust.',
  asker_name: 'Kabir', review_note: 'Clear, warm and practical.',
  hot1_title: 'How I filled my Saturdays', hot1_author: 'Mohini', hot1_likes: '24', hot1_replies: '8',
  hot2_title: 'Pricing a 3-session pack', hot2_author: 'Kabir', hot2_likes: '17', hot2_replies: '5',
  hot3_title: 'No-show policy that works', hot3_author: 'Aastha', hot3_likes: '12', hot3_replies: '4',
  day_of_week: 'Mon', day_number: '16', month_label: 'Feb', duration: '45 min', venue: 'Google Meet', meeting_url: `${W}/join/sample`,
  previous_time: 'Sat, 14 Feb 2026 at 4:00 PM IST', ack_url: `${W}/confirm/sample`,
  upcoming_count: '3',
  agent_name: 'Tithi', reference: 'MT-1042', chat_url: `${W}/dashboard/chat?thread=sample`,
  preview: 'Hi Naman, your bank account is verified now. The payout will go out with the next run.',
  actor_initials: 'RI', thread_title: 'How do you price a first session?', alerts_url: `${W}/community/alerts`,
  hot1_url: `${W}/community/t/sample-1`, hot2_url: `${W}/community/t/sample-2`, hot3_url: `${W}/community/t/sample-3`,
  amount_due: '₹1,499', reason: 'The UPI request timed out before it was approved.',
  page_url: `${W}/aastha`, page_label: 'meeticulous.com/aastha',
  course_title: 'Practical Product Strategy', course_url: `${W}/aastha/courses/practical-product-strategy/enrolled`, amount_label: '₹999', shared_folder: '',
  host_name: 'Aastha Rao', host_initials: 'AR', tier_name: 'Inner Circle', member_name: 'Naman', member_line: 'You now have 18 members.',
  price_label: '₹599/month', member_since: 'Member since Sep 2026', renews_on: '12 Jan 2027', period_word: 'month',
  access_until: '15 Jan 2027', will_retry: '1', page_closed: '', action_url: `${W}/user/memberships`, join_url: `${W}/explore`,
  unsubscribe_token: 'sample-token',
};

module.exports = { settings, user, data };
