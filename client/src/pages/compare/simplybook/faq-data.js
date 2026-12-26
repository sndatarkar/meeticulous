// The questions on /compare/simplybook-alternative. One array for the FAQ section and the
// page's JSON-LD, so the two cannot drift apart.

import { SB, commission, FREE, PREM, MONTHLY, YEARLY, SB_FREE, CAP, TRIAL } from './facts';
import { PRICES } from '../../../data/plans.js';
import { EXAMPLE_PAYOUTS } from '../../../lib/morPricing.js';

export const FAQ = [
  {
    q: 'Is SimplyBook.me free?',
    a: `Yes. SimplyBook.me's pricing page lists a free plan: ${SB_FREE}. Above that you can move to a paid plan, from ${SB.paidFrom}, or buy extra bookings (${SB.extraBookings}). It also offers a ${TRIAL} trial of paid features. Meeticulous's free ${FREE} plan has no booking cap and takes ${commission.free} commission per paid booking, payment charge and tax included.`,
  },
  {
    q: "What is SimplyBook.me's free plan limit?",
    a: `SimplyBook.me's free plan is limited to ${SB_FREE}. Once you reach ${CAP} bookings in a month, you can move to a paid plan, which starts at ${SB.paidFrom}, or buy extra bookings (${SB.extraBookings}). Meeticulous has no monthly booking cap on either plan: ${FREE} is free with ${commission.free} commission, and ${PREM} costs ${MONTHLY} a month with ${commission.premium} commission on appointments.`,
  },
  {
    q: 'How much does SimplyBook.me cost in India?',
    a: `SimplyBook.me publishes its prices in euros, from ${SB.paidFrom}. SMS and WhatsApp reminders are ${SB.sms.toLowerCase()}. Meeticulous bills in rupees with GST included: ${FREE} is ₹0 a month with ${commission.free} commission per paid booking, payment charge and tax included, and ${PREM} is ${MONTHLY} a month or ${YEARLY} a year with ${commission.premium} Meeticulous platform commission on appointments. Clients pay a ${PRICES.platformFee} Platform Fee (GST included, appointments of ${PRICES.feeFloor}+) on each paid booking.`,
  },
  {
    q: 'Does SimplyBook.me support UPI payments?',
    a: `SimplyBook.me's pricing page doesn't list UPI. It lists ${SB.payments}. Meeticulous takes UPI and cards through Razorpay at the moment of booking, on both plans, and settles the money to your Indian bank account after a one-time KYC, so you don't need a payment gateway account of your own.`,
  },
  {
    q: 'Does SimplyBook.me send WhatsApp reminders?',
    a: `Yes, as an add-on. SimplyBook.me's pricing page lists WhatsApp reminders as ${SB.whatsapp.toLowerCase()} and SMS reminders as ${SB.sms.toLowerCase()}. On Meeticulous, WhatsApp reminders are part of ${PREM}. On the free ${FREE} plan you get WhatsApp reminders for your first 14 days of bookings, then reminders go by email.`,
  },
  {
    q: "What's the cheapest SimplyBook.me alternative in India?",
    a: `Meeticulous's ${FREE} plan costs ₹0 a month, with no booking cap and ${commission.free} commission per paid booking, payment charge and tax included. If you take a lot of paid bookings, ${PREM} at ${MONTHLY} a month with ${commission.premium} Meeticulous platform commission on appointments can cost less than the ${commission.free} would. Either way, clients pay a ${PRICES.platformFee} Platform Fee (GST included, appointments of ${PRICES.feeFloor}+) on each paid booking.`,
  },
  {
    q: 'Do I need my own payment gateway account with Meeticulous?',
    a: `No. Meeticulous collects UPI and card payments through Razorpay and settles them to your Indian bank account after a one-time KYC. The gateway charge of ${PRICES.gatewayFull} is passed through at cost, and TDS ${PRICES.tds} (plus ${PRICES.tcs} TCS if GST-registered) is deducted on payout. On a ₹1,000 booking on ${PREM} you receive ${EXAMPLE_PAYOUTS.pro}.`,
  },
  {
    q: 'Can I move from SimplyBook.me to Meeticulous?',
    a: `Yes. Sign in with Google, add your services and availability, and share your new booking link with clients. Paid services need a price of ₹100 or more. Both plans include unlimited paid services and bookings, plus Google Calendar and Meet, so you can start on the free ${FREE} plan and move to ${PREM} later.`,
  },
];
