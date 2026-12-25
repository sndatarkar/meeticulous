// pageGuides.js: guides shown above the footer on product, tool, profession and
// glossary pages (PageGuides). Gives every guide crawlable links from the pages that
// carry the most intent. Titles are copied here so these pages do not import the full
// blogPosts bundle. An entry is a live blog post ({ slug }) or another page ({ to }).
// data/__tests__/internalLinks.test.js fails if a slug here has been retired.
export const PAGE_GUIDES = {
  '/features/payments': [
    { to: '/features/cancellations-and-refunds', title: 'Cancellations and refunds: who gets what back' },
    { slug: 'paid-appointment-booking-apps-india', title: 'Paid Appointment Booking Apps in India: 11 Compared in ₹ (December 2026)' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
    { to: '/compare/calendly-alternative', title: 'Calendly and Meeticulous compared' },
  ],
  '/features/notifications': [
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#confirmations', title: 'Appointment confirmation messages to copy' },
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#away-messages', title: 'Away messages that still take bookings' },
  ],
  '/features/booking-pages': [
    { slug: 'get-started-with-meeticulous', title: 'Get Started with Meeticulous: A Beginner\'s Setup Guide' },
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
  ],
  '/features/online-scheduling': [
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
    { to: '/features/availability', title: 'Set buffers, limits and working hours' },
    { to: '/templates#reschedule', title: 'Reschedule and cancellation messages to copy' },
    { to: '/compare', title: 'Booking tools compared for India' },
  ],
  '/features/availability': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
    { to: '/templates#reschedule', title: 'Reschedule and cancellation messages to copy' },
  ],
  '/features/google-calendar': [
    { to: '/glossary/double-booking', title: 'What double booking is, and how to prevent it' },
    { to: '/templates#meeting-invitations', title: 'Meeting invitation templates' },
    { to: '/features/online-scheduling', title: 'Let clients pick a time that suits them' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
  ],
  '/features/client-management': [
    { slug: 'how-to-ask-clients-for-feedback', title: 'How to Get Feedback From Clients: Templates + Timing' },
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
    { to: '/templates#confirmations', title: 'Appointment confirmation messages to copy' },
    { slug: 'get-started-with-meeticulous', title: 'Get Started with Meeticulous: A Beginner\'s Setup Guide' },
  ],
  '/features/digital-products': [
    { slug: 'how-to-sell-digital-products-online', title: 'How to Sell Digital Products Online in India (2026)' },
    { slug: 'how-to-create-digital-products', title: 'How to Create Digital Products: A 5-Step Guide' },
    { slug: 'how-to-market-digital-products', title: 'Digital Product Marketing for Small Audiences in India' },
    { slug: 'how-to-get-coaching-clients', title: 'How to Get Coaching Clients in India (Coaches, Consultants)' },
    { slug: 'digital-products', title: 'Digital Products: Meaning, Types and Examples (India)' },
  ],
  '/features/reviews': [
    { slug: 'how-to-ask-customers-for-reviews', title: 'How to Ask Customers for Reviews (Without Sounding Needy)' },
    { slug: 'how-to-ask-clients-for-feedback', title: 'How to Get Feedback From Clients: Templates + Timing' },
    { slug: 'how-to-thank-customers-for-feedback', title: 'How to Thank Customers for Feedback: 24 Templates' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
    { slug: 'get-started-with-meeticulous', title: 'Get Started with Meeticulous: A Beginner\'s Setup Guide' },
    { to: '/templates#confirmations', title: 'Appointment confirmation messages to copy' },
  ],
  '/features/analytics': [
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
  ],
  '/tools/no-show-cost-calculator': [
    { slug: 'paid-appointment-booking-apps-india', title: 'Paid Appointment Booking Apps in India: 11 Compared in ₹ (December 2026)' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
  ],
  '/tools/gst-calculator': [
    { slug: 'how-to-get-international-clients', title: 'How to Get International Clients from India (and Get Paid)' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
  ],
  '/earnings-calculator': [
    { slug: 'how-to-get-clients', title: 'How to Get Clients: 7 Channels Ranked for Solo Pros in India' },
    { to: '/compare/topmate-alternative', title: 'Topmate and Meeticulous compared' },
    { to: '/compare/calendly-alternative', title: 'Calendly and Meeticulous compared' },
  ],
  '/for/tutors': [
    { slug: 'digital-product-ideas-india', title: 'Digital Product Ideas for Indian Coaches and Tutors' },
    { slug: 'how-to-ask-customers-for-reviews', title: 'How to Ask Customers for Reviews (Without Sounding Needy)' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
  ],
  '/for/fitness': [
    { slug: 'how-to-become-freelance-personal-trainer', title: 'How to Become a Freelance Personal Trainer' },
    { slug: 'how-to-start-online-yoga-classes', title: 'How to Start Yoga Classes Online in India: Batches & UPI' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
  ],
  '/for/life-coaches': [
    { slug: 'how-to-get-coaching-clients', title: 'How to Get Coaching Clients in India (Coaches, Consultants)' },
    { slug: 'how-to-ask-clients-for-feedback', title: 'How to Get Feedback From Clients: Templates + Timing' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { slug: 'get-started-with-meeticulous', title: 'Get Started with Meeticulous: A Beginner\'s Setup Guide' },
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
  ],
  '/for/business-consultant': [
    { slug: 'paid-appointment-booking-apps-india', title: 'Paid Appointment Booking Apps in India: 11 Compared in ₹ (December 2026)' },
    { slug: 'how-to-get-clients-as-a-consultant', title: 'How to Get Clients as a Consultant in India: 12 Ways' },
    { slug: 'content-marketing-for-financial-advisors', title: 'Content Marketing for Financial Advisors: A 2026 Guide' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { slug: 'get-started-with-meeticulous', title: 'Get Started with Meeticulous: A Beginner\'s Setup Guide' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
  ],
  '/for/therapists': [
    { slug: 'paid-appointment-booking-apps-india', title: 'Paid Appointment Booking Apps in India: 11 Compared in ₹ (December 2026)' },
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
  ],
  '/for/yoga-instructors': [
    { slug: 'how-to-start-online-yoga-classes', title: 'How to Start Yoga Classes Online in India: Batches & UPI' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
  ],
  '/for/doctors': [
    { slug: 'paid-appointment-booking-apps-india', title: 'Paid Appointment Booking Apps in India: 11 Compared in ₹ (December 2026)' },
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/dentists': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/physiotherapists': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/dermatologists': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/pediatricians': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/gynecologists': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/ent-specialists': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/ophthalmologists': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/veterinarians': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/nutritionists': [
    { slug: 'how-to-get-clients', title: 'How to Get Clients: 7 Channels Ranked for Solo Pros in India' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
  ],
  '/for/salon': [
    { slug: 'how-to-ask-customers-for-reviews', title: 'How to Ask Customers for Reviews (Without Sounding Needy)' },
    { slug: 'how-to-thank-customers-for-feedback', title: 'How to Thank Customers for Feedback: 24 Templates' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
  ],
  '/for/spa': [
    { slug: 'how-to-thank-customers-for-feedback', title: 'How to Thank Customers for Feedback: 24 Templates' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
  ],
  '/for/photographers': [
    { slug: 'how-to-get-clients-as-a-freelancer', title: 'How to Get Clients for Freelancing in India (2026)' },
    { slug: 'how-to-ask-customers-for-reviews', title: 'How to Ask Customers for Reviews (Without Sounding Needy)' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
  ],
  '/for/freelancers': [
    { slug: 'how-to-get-clients-as-a-freelancer', title: 'How to Get Clients for Freelancing in India (2026)' },
    { slug: 'how-to-get-clients-for-web-development', title: 'How to Get Clients for Web Development in India' },
    { slug: 'how-to-get-international-clients', title: 'How to Get International Clients from India (and Get Paid)' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
  ],
  '/for/sports-turf': [
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
    { to: '/templates#away-messages', title: 'Away messages that still take bookings' },
  ],
  '/for/astrologers': [
    { slug: 'how-to-get-clients', title: 'How to Get Clients: 7 Channels Ranked for Solo Pros in India' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
    { slug: 'get-started-with-meeticulous', title: 'Get Started with Meeticulous: A Beginner\'s Setup Guide' },
  ],
  '/for/lawyers': [
    { slug: 'seo-marketing-for-law-firms', title: 'SEO Marketing for Law Firms: 2026 Growth Playbook' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
  ],
  '/for/chartered-accountants': [
    { slug: 'how-to-get-clients-for-ca-firm', title: 'How to Get Clients for a CA Firm (Within ICAI Rules)' },
    { slug: 'content-marketing-for-financial-advisors', title: 'Content Marketing for Financial Advisors: A 2026 Guide' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
  ],
  '/for/architects': [
    { slug: 'digital-marketing-for-architects', title: 'Digital Marketing for Architects: A Portfolio-First Playbook' },
    { slug: 'how-to-get-interior-design-clients', title: 'How to Get Interior Design Clients in India' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
  ],
  '/for/events': [
    { slug: 'how-to-ask-customers-for-reviews', title: 'How to Ask Customers for Reviews (Without Sounding Needy)' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
  ],
  '/for/agencies': [
    { slug: 'how-to-get-clients-for-digital-marketing', title: 'How to Get Clients for Digital Marketing (Agency Guide)' },
    { slug: 'how-to-get-clients-for-web-development', title: 'How to Get Clients for Web Development in India' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
  ],
  '/for/driving-schools': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
  ],
  '/for/conference-halls': [
    { to: '/glossary/double-booking', title: 'What double booking is, and how to prevent it' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/photo-studios': [
    { slug: 'how-to-ask-customers-for-reviews', title: 'How to Ask Customers for Reviews (Without Sounding Needy)' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/for/coaches': [
    { slug: 'paid-appointment-booking-apps-india', title: 'Paid Appointment Booking Apps in India: 11 Compared in ₹ (December 2026)' },
    { slug: 'how-to-get-coaching-clients', title: 'How to Get Coaching Clients in India (Coaches, Consultants)' },
    { slug: 'how-to-create-digital-products', title: 'How to Create Digital Products: A 5-Step Guide' },
    { to: '/earnings-calculator', title: 'Earnings calculator: what your hours could bring in' },
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
  ],
  '/for/content-creators': [
    { slug: 'how-to-market-digital-products', title: 'Digital Product Marketing for Small Audiences in India' },
    { slug: 'digital-product-ideas-india', title: 'Digital Product Ideas for Indian Coaches and Tutors' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
    { slug: 'how-to-sell-digital-products-online', title: 'How to Sell Digital Products Online in India (2026)' },
    { to: '/compare/topmate-alternative', title: 'Topmate and Meeticulous compared' },
  ],
  '/for/educators': [
    { slug: 'digital-product-ideas-india', title: 'Digital Product Ideas for Indian Coaches and Tutors' },
    { slug: 'how-to-create-digital-products', title: 'How to Create Digital Products: A 5-Step Guide' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
  ],
  '/for/musicians': [
    { slug: 'digital-product-ideas-india', title: 'Digital Product Ideas for Indian Coaches and Tutors' },
    { slug: 'how-to-ask-customers-for-reviews', title: 'How to Ask Customers for Reviews (Without Sounding Needy)' },
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
  ],
  '/for/language-teachers': [
    { slug: 'digital-product-ideas-india', title: 'Digital Product Ideas for Indian Coaches and Tutors' },
    { slug: 'how-to-get-international-clients', title: 'How to Get International Clients from India (and Get Paid)' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
  ],
  '/for/coworking-spaces': [
    { to: '/glossary/double-booking', title: 'What double booking is, and how to prevent it' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/glossary/buffer-time': [
    { to: '/features/availability', title: 'Set buffers, limits and working hours' },
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
  ],
  '/glossary/no-show': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
  ],
  '/glossary/advance-payment': [
    { to: '/features/payments', title: 'Take payment before the appointment' },
  ],
  '/glossary/cancellation-policy': [
    { to: '/templates#cancellation-policy', title: 'Cancellation and no-show policy templates' },
    { to: '/templates#reschedule', title: 'Reschedule and cancellation messages to copy' },
  ],
  '/glossary/reschedule': [
    { to: '/templates#reschedule', title: 'Reschedule and cancellation messages to copy' },
  ],
  '/glossary/reminder': [
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
  ],
  '/glossary/whatsapp-reminder': [
    { to: '/templates#reminders', title: 'Appointment reminder messages to copy' },
    { to: '/features/notifications', title: 'WhatsApp and email reminders, sent for you' },
  ],
  '/glossary/upi': [
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/compare/calendly-alternative', title: 'Calendly and Meeticulous compared' },
    { to: '/compare/cal-com-alternative', title: 'Cal.com and Meeticulous compared' },
  ],
  '/glossary/gst-invoice': [
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/templates#payment-reminders', title: 'Payment reminder messages, polite to firm' },
  ],
  '/glossary/payment-gateway': [
    { to: '/features/payments', title: 'Take payment before the appointment' },
    { to: '/compare/calendly-alternative', title: 'Calendly and Meeticulous compared' },
    { to: '/compare/cal-com-alternative', title: 'Cal.com and Meeticulous compared' },
  ],
  '/glossary/payout': [
    { to: '/features/payments', title: 'Take payment before the appointment' },
  ],
  '/glossary/commission': [
    { to: '/compare/topmate-alternative', title: 'Topmate and Meeticulous compared' },
    { to: '/compare', title: 'Booking tools compared for India' },
  ],
  '/glossary/platform-fee': [
    { to: '/compare/topmate-alternative', title: 'Topmate and Meeticulous compared' },
    { to: '/compare/calendly-alternative', title: 'Calendly and Meeticulous compared' },
  ],
  '/glossary/intake-form': [
    { to: '/templates#intake-questions', title: 'Client intake questions by profession' },
  ],
  '/glossary/booking-page': [
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
  ],
  '/glossary/booking-link': [
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
  ],
  '/glossary/double-booking': [
    { to: '/features/google-calendar', title: 'Block busy times with Google Calendar' },
  ],
  '/glossary/availability': [
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
  ],
  '/glossary/meeting-link': [
    { to: '/templates#meeting-invitations', title: 'Meeting invitation templates' },
  ],
  '/glossary/placeholder-meeting': [
    { to: '/templates#meeting-invitations', title: 'Meeting invitation templates' },
    { to: '/features/online-scheduling', title: 'Let clients pick a time that suits them' },
  ],
  '/glossary/recurring-meeting': [
    { to: '/templates#meeting-invitations', title: 'Meeting invitation templates' },
    { to: '/features/online-scheduling', title: 'Let clients pick a time that suits them' },
  ],
  '/glossary/preferred-time': [
    { to: '/features/online-scheduling', title: 'Let clients pick a time that suits them' },
    { to: '/templates#meeting-invitations', title: 'Meeting invitation templates' },
  ],
  '/glossary/digital-product': [
    { slug: 'digital-products', title: 'Digital Products: Meaning, Types and Examples (India)' },
    { slug: 'digital-product-ideas-india', title: 'Digital Product Ideas for Indian Coaches and Tutors' },
    { slug: 'how-to-sell-digital-products-online', title: 'How to Sell Digital Products Online in India (2026)' },
  ],
  '/glossary/google-calendar-sync': [
    { to: '/glossary/double-booking', title: 'What double booking is, and how to prevent it' },
  ],
  '/glossary/lead-time': [
    { to: '/tools/no-show-cost-calculator', title: 'No-show cost calculator: what missed bookings cost you' },
  ],
  '/glossary/soft-booking': [
    { to: '/features/payments', title: 'Take payment before the appointment' },
  ],
  '/glossary/direct-booking': [
    { to: '/features/booking-pages', title: 'One booking page for your bio, Google and WhatsApp' },
    { to: '/features/payments', title: 'Take payment before the appointment' },
  ],
  '/glossary/availability-24-7': [
    { to: '/templates#away-messages', title: 'Away messages that still take bookings' },
  ],
};
