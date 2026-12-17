// Questions under each Explore results page (plain view only, never a search). Facts
// follow docs/help/: booking-a-service, reschedule-or-cancel, buying-digital-products.
import { PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR } from './plans';

const verified = { q: 'Are hosts on Meeticulous verified?', a: 'Hosts verify their identity before they can receive payouts. Reviews come from people who booked, so you can read what past guests said before you choose.' };
const cancel = { q: 'What if I need to cancel?', a: 'Cancel from the manage booking link in your confirmation email. Under the standard policy, a paid booking is refunded 100% of the service price if you cancel 24 hours or more before, 50% between 6 and 24 hours, and nothing under 6 hours. If the host cancels, you get a full refund.', to: '/help/docs/reschedule-or-cancel', link: 'Read the cancellation guide' };

export const EXPLORE_FAQS = {
  services: {
    title: 'How booking a service works',
    faqs: [
      { q: 'How do I book a service?', a: 'Open a service, pick a date and time, and enter your details. We send a 6-digit code by WhatsApp and email to confirm it is you. Pay if the service has a price, and your booking is confirmed. You do not need to create an account first.', to: '/help/docs/booking-a-service', link: 'See every step' },
      { q: 'How much does it cost?', a: `Each host sets their own price, and you see it before you pay. On appointments of ₹${PLATFORM_FEE_FLOOR_INR} or more, a Platform Fee of ₹${PLATFORM_FEE_INR} (GST included) is added at checkout. Free services have no payment step.` },
      { q: 'Can I book someone near me?', a: 'Yes. Choose a city, then set the filter to In person. Choose Online to meet on a video call from anywhere.' },
      cancel,
    ],
  },
  hosts: {
    title: 'How to choose a host',
    faqs: [
      { q: 'Who can I book on Meeticulous?', a: 'People who sell their time and knowledge: mentors, consultants, coaches, tutors, engineers, designers and more. Filter by profession and city to narrow the list, then open a page to see what each person offers.' },
      verified,
      { q: 'How do I pick the right person?', a: 'Read what they do, check the price and length of each service, and look at their reviews. If you are unsure, start with one short session before you book more.' },
      { q: 'What can a host offer?', a: `A host page can list 1:1 services, courses, digital products and a membership. A Platform Fee of ₹${PLATFORM_FEE_INR} applies only to appointments of ₹${PLATFORM_FEE_FLOOR_INR} or more. Courses, products and memberships have none.` },
      cancel,
    ],
  },
  courses: {
    title: 'How courses work',
    faqs: [
      { q: 'Who teaches these courses?', a: 'Each course is made by a host on Meeticulous who works in that field. Open the host’s page from the course to see their other work and their reviews.' },
      { q: 'How do I get access after I enrol?', a: 'Enter your details, confirm the code we send you, and pay if the course has a price. Access opens straight after. The course page says whether you watch the lessons on Meeticulous or join through a link from the host.' },
      { q: 'How much do courses cost?', a: 'The host sets the price, and some courses are free. There is no Platform Fee on courses: you pay the total shown on the course page.' },
      { q: 'Can I talk to the teacher?', a: 'Many hosts also take 1:1 bookings. Open their page and pick a service if you want to ask about your own case.' },
    ],
  },
  products: {
    title: 'How downloads work',
    faqs: [
      { q: 'What can I download here?', a: 'PDFs, templates, eBooks, prompt packs and other resources made by hosts. Use the type filter to see one kind at a time.' },
      { q: 'How do I get the file?', a: 'Enter your details and confirm the code we send you. Free products are ready after that, and paid ones after payment. The link appears at checkout, and we email you a copy.', to: '/help/docs/buying-digital-products', link: 'Read the download guide' },
      { q: 'How long does the download link last?', a: 'A link works for 24 hours and up to 3 downloads, so save the file once you have it. If it runs out, ask for a new one on the product’s checkout page with the email you used.' },
      { q: 'Is there any extra fee?', a: 'No. You pay the price listed on the product page, with no Platform Fee.' },
    ],
  },
};
