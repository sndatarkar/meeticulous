// Copy-ready messages and policies on /templates. `id` is the section anchor: other
// pages link to /templates#<id> (pageGuides.js, blog posts), so do not rename one.
// Square brackets mark what the reader fills in.
export const TEMPLATE_SECTIONS = [
  {
    id: 'confirmations',
    short: 'Confirmations',
    title: 'What should an appointment confirmation message say?',
    answer: 'An appointment confirmation message should state the service, the date and time, the place or meeting link, the amount paid, and how to reschedule. Send it as soon as the booking is made, so the client never has to ask whether it went through.',
    items: [
      { title: 'Online session, paid in full', text: 'Hi [Name], your booking is confirmed.\n\nService: [Service] ([duration])\nDate: [Day, Date]\nTime: [Time] IST\nJoin: [meeting link]\nPaid: ₹[amount] via UPI\n\nNeed to change it? Reschedule free up to 24 hours before: [link]' },
      { title: 'In-person visit with an advance', text: 'Hi [Name], your appointment is confirmed.\n\n[Service] with [Your name]\n[Day, Date] at [Time] IST\n[Address], [Landmark]\nMap: [link]\n\nAdvance received: ₹[advance] of ₹[total]. Balance ₹[balance] at the visit.\nTo reschedule, reply here at least 24 hours before.' },
      { title: 'Slot held until the advance is paid', text: 'Hi [Name], I have pencilled you in for [Service] on [Day, Date] at [Time] IST.\n\nTo confirm the slot, please pay the ₹[advance] advance here: [payment link]. It is adjusted in your final bill.\nIf it is not received by [time] today, the slot opens up for others.' },
      { title: 'SMS, short enough for one message', text: 'Confirmed: [Service] with [Business] on [Date] at [Time] IST. Paid Rs [amount]. Change: [short link]' },
      { title: 'Hinglish', text: 'Namaste [Name] ji, aapki booking confirm ho gayi hai.\n[Service]\n[Date], [Time] IST\n[Address / link]\n₹[amount] UPI se mil gaye, thank you.\nTime badalna ho toh 24 ghante pehle yahan reply karein.' },
    ],
  },
  {
    id: 'reminders',
    short: 'Reminders',
    title: 'When should you send an appointment reminder?',
    answer: 'Send one reminder 24 hours before the appointment and a second one about an hour before. The first gives the client time to reschedule. The second carries the address or the meeting link, when they need it.',
    items: [
      { title: '24 hours before, in person', text: 'Hi [Name], a reminder that your [Service] with [Your name] is tomorrow, [Day, Date], at [Time] IST.\n[Address / map link]\nReply YES to confirm, or reschedule here: [link]' },
      { title: '1 hour before, online', text: 'Hi [Name], see you in about an hour for your [Service] at [Time].\nJoin here: [meeting link]\nRunning late? Just reply here.' },
      { title: 'Clinic visit, the evening before', text: 'Namaste [Name], your appointment with Dr. [Name] is tomorrow, [Day, Date], at [Time].\nPlease bring old prescriptions and reports.\nCannot come? Reply here so we can give the slot to someone else.' },
      { title: 'Consultation with documents to bring', text: 'Hi [Name], a reminder of our [topic] consultation tomorrow, [Day, Date], at [Time].\nPlease keep [document 1] and [document 2] ready so we can finish on time.\nLink: [meeting link]' },
      { title: 'Hinglish', text: 'Hi [Name] ji, kal [Time] pe aapka [Service] appointment hai.\nConfirm karne ke liye YES reply karein, ya time badalna ho toh is link pe jaayein: [link]' },
    ],
  },
  {
    id: 'reschedule',
    short: 'Reschedule or cancel',
    title: 'How do you cancel or reschedule an appointment politely?',
    answer: 'Say what is changing, apologise once, and offer two new times or a booking link in the same message. Then say what happens to the payment. A client who can see the next step rarely needs to call.',
    items: [
      { title: 'You need to move it', text: 'Hi [Name], I am sorry, I have to move your session on [Day, Date] at [Time] IST.\nCould we do [option 1] or [option 2]? Your payment stays valid for the new slot.' },
      { title: 'You cancel on the same day', text: 'Hi [Name], something urgent has come up and I cannot take your [Time] appointment today. I am sorry for the short notice.\nPick any free slot here: [booking link]. If you would rather cancel, I will refund the full amount.' },
      { title: 'The client cancelled in time', text: 'Hi [Name], thanks for letting me know. Your session on [Day, Date] at [Time] IST is cancelled.\nWhenever you are ready, you can book again here: [link]' },
      { title: 'The client missed it', text: 'Hi [Name], we missed you at [Time] today. I hope everything is okay.\nIf you would still like to meet, you can rebook here: [link]. As per the booking terms, the fee for a missed session applies.' },
    ],
  },
  {
    id: 'cancellation-policy',
    short: 'Cancellation policy',
    title: 'What should a cancellation policy include?',
    answer: 'A cancellation policy needs four things: how late a client can cancel for free, what you keep after that, what happens on a no-show, and what happens if you cancel. Show it before the client pays, not after they miss the slot. These templates are for fees you collect yourself. Bookings paid on Meeticulous follow one refund policy for every host: full refund 24 hours or more before, half from 6 to 24 hours, and none under 6 hours.',
    items: [
      { title: 'Any service business', text: 'Cancellation and rescheduling policy\n• Free cancellation or rescheduling up to [24] hours before your appointment.\n• Cancellations within [24] hours: [50]% of the fee is kept.\n• No-show without notice: the fee is not refunded.\n• If we cancel, you choose a new slot or a full refund.' },
      { title: 'Coach, therapist or counsellor', text: 'Session policy\n• Sessions are ₹[amount] for [50] minutes, paid at booking.\n• Reschedule or cancel free up to [48] hours before.\n• Within [48] hours, [50]% of the fee is kept.\n• For a no-show, the full fee is kept.' },
      { title: 'Salon, spa or makeup artist', text: 'Booking and deposit policy\n• Services over ₹[amount] need a deposit of ₹[deposit] at booking.\n• Reschedule free up to [24] hours before.\n• If you cancel within [24] hours or do not come, the deposit is kept.' },
      { title: 'One line for your bio or booking page', text: 'Free to reschedule up to 24 hours before. Late cancellations: 50% kept. No-shows: no refund.' },
    ],
  },
  {
    id: 'payment-reminders',
    short: 'Payment reminders',
    title: 'How do you ask a client for payment politely?',
    answer: 'State the amount, what it is for, the due date and one way to pay, in two or three short lines. Start friendly before the due date, ask for a payment date when it is a week late, and put the final notice in writing.',
    items: [
      { title: '3 days before the due date', text: 'Hi [Name], a quick heads-up that the payment of ₹[amount] for [service / invoice no.] is due on [date].\nPay by UPI to [your UPI ID] or here: [payment link]\nThank you!' },
      { title: 'On the due date', text: 'Hi [Name], just a reminder that ₹[amount] for [service / invoice no.] is due today.\nPay here: [payment link]\nPlease send a quick message once it is done. Thanks!' },
      { title: '7 days overdue', text: 'Hi [Name], the payment of ₹[amount] for [invoice no.] is now 7 days overdue.\nCould you share the date you will pay it?\nPay here: [payment link]\nIf something is holding it up, tell me and we will sort it out.' },
      { title: 'Final notice, by email', text: 'Subject: Overdue: invoice [no.], payment needed by [date]\n\nHi [Name],\n\nInvoice [no.] for ₹[amount] is now [number] days overdue. I sent reminders on [dates].\nAs per our agreed terms, [late fee / pause on new work] applies if it is not paid by [date].\n\nPay here: [payment link]\n\nRegards,\n[Your name]' },
      { title: 'Monthly tuition fee', text: 'Hello [Parent name], [Student name]\'s fee of ₹[amount] for [month] is due by [date].\nYou can pay by UPI here: [payment link]\nThank you, [Your name]' },
    ],
  },
  {
    id: 'away-messages',
    short: 'Away messages',
    title: 'What should a WhatsApp Business away message say?',
    answer: 'An away message should say that you got the message, when you will reply, and how to book without waiting. Keep it to two or three lines and always include your booking link.',
    items: [
      { title: 'After hours', text: 'Hi! Thanks for your message. We are closed right now. Our hours are Mon to Sat, 10 AM to 7 PM.\nWe will reply first thing tomorrow. To book a slot now: [booking link]' },
      { title: 'Busy with a client', text: 'Hi! I am with a client right now and will reply within 2 hours.\nIf you would like to book, pick a time here: [booking link]' },
      { title: 'Festival or holiday', text: 'We are closed from [date] to [date] for [festival] and will be back on [date].\nBookings for after the break are open now: [booking link]' },
      { title: 'Clinic, after hours', text: 'Namaste! The clinic is closed now. Timings: Mon to Sat, [hours].\nFor a medical emergency, please go to the nearest hospital or call 112.\nTo book an appointment: [booking link]' },
    ],
  },
  {
    id: 'intake-questions',
    short: 'Intake questions',
    title: 'What should you ask before a first session?',
    answer: 'Ask only what changes how you prepare: the goal, the background, anything you must know for safety, and what a good result looks like. Five questions are usually enough.',
    items: [
      { title: 'Coach or consultant', text: '1. What would you like to get out of this session?\n2. What have you already tried?\n3. What is the biggest thing in your way right now?\n4. Is there a deadline or a decision coming up?\n5. Anything I should read before we meet? Add links here.' },
      { title: 'Fitness or yoga', text: '1. What is your main goal?\n2. How active are you in a normal week?\n3. Any injury, pain or medical condition? Please check with your doctor first.\n4. Which days and times suit you?\n5. What equipment do you have at home?' },
      { title: 'Message to send with the form', text: 'Hi [Name], thank you for booking your session on [Day, Date] at [Time] IST.\nTo help me prepare, please fill in this short form: [form link]\nYour answers are used only for your sessions.' },
    ],
  },
  {
    id: 'meeting-invitations',
    short: 'Meeting invitations',
    title: 'How do you write a meeting invitation?',
    answer: 'Put the topic, date, time and link in the first lines, then say what you need from the person. Ask for a one-word reply, so confirming takes a second.',
    items: [
      { title: 'Client meeting, by email', text: 'Subject: Meeting request: [topic], [Day, Date]\n\nDear [Name],\n\nI would like to set up a [30]-minute meeting to discuss [topic].\n\nDate: [Day, Date]\nTime: [Time] IST\nPlace: [meeting link / address]\n\nPlease reply "yes" to confirm, or pick another time here: [booking link]\n\nRegards,\n[Your name]' },
      { title: 'WhatsApp', text: 'Hi [Name], setting up a quick meeting on [topic].\n[Day, Date], [Time] IST\n[meeting link / address]\nDoes this work for you?' },
      { title: 'Send a booking link instead', text: 'Hi [Name], happy to meet. Here are my open slots for the next two weeks: [booking link]\nPick whatever suits you and you will get a confirmation straight away.' },
    ],
  },
];

export const TEMPLATE_FAQS = [
  { q: 'Are these templates free to use?', a: 'Yes. Copy any message, change the words in square brackets and send it. You do not need an account.' },
  { q: 'Should I send appointment messages on WhatsApp, SMS or email?', a: 'Use the channel your client already replies on. WhatsApp suits quick confirmations and reminders, SMS works without internet, and email is better for invoices and final notices because it leaves a clear record.' },
  { q: 'How do I save these in WhatsApp Business?', a: 'Open the WhatsApp Business app, go to the business tools, and save the text as a quick reply. You can then insert it in any chat with a short keyword.' },
  { q: 'Can these messages be sent automatically?', a: 'Partly. When a client books on Meeticulous, it sends its own confirmation and reminders for you. Clients pay the full price at booking, so there is less to follow up. To take only an advance, list a service priced at the advance and collect the rest later. Messages about payments you collect yourself stay with you.' },
];
