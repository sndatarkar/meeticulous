'use strict';
// Messages that can mean two things. Tithi asks, with one button for each saved answer.
//   ask      whole messages, as people type them
//   options  [saved answer key, button text, what to type where there are no buttons (Help chat)]
module.exports = [
  { key: 'cancel_what', question: 'What would you like to cancel?', hi: 'Aap kya cancel karna chahte hain?',
    options: [['cancel_booking', 'A booking', 'cancel booking'], ['cancel_plan', 'My Pro plan', 'cancel my plan']],
    ask: ['cancel', 'cancellation', 'how do i cancel', 'how to cancel', 'i want to cancel', 'can i cancel', 'i need to cancel', 'cancel it', 'how can i cancel', 'cancel karna hai', 'cancel kaise kare', 'cancel kaise karu', 'cancelation', 'cancel please'] },
  { key: 'refund_what', question: 'Which refund do you mean?', hi: 'Kaunsa refund?',
    options: [['refund_rules', 'For a booking', 'booking refund'], ['plan_refund', 'For my Pro plan', 'plan refund']],
    ask: ['refund', 'refunds', 'can i get a refund', 'refund milega kya', 'how do i get a refund', 'refund chahiye kaise milega', 'do you give refunds', 'is it refundable', 'refund kaise milega', 'refnd', 'what about refunds'] },
  { key: 'pay_what', question: 'Do you want to pay, or get paid?', hi: 'Aapko pay karna hai, ya payment lena hai?',
    options: [['payment_methods', 'Pay for a booking', 'how to pay'], ['payouts', 'Get paid as a host', 'get paid']],
    ask: ['payment', 'payments', 'money', 'paisa', 'paise', 'how do payments work', 'payment details', 'payment kaise hota hai', 'about payment', 'payment info', 'how does payment work'] },
  { key: 'link_what', question: 'Which link do you need?', hi: 'Kaunsa link chahiye?',
    options: [['meeting_link', 'To join my session', 'meeting link'], ['username', 'My booking page link', 'booking link']],
    ask: ['link', 'my link', 'where is my link', 'where is the link', 'send link', 'link chahiye', 'link bhejo', 'give me the link', 'i need the link'] },
  { key: 'change_time_what', question: 'Is it a session you booked, or your own working hours?', hi: 'Jo session aapne book ki hai, ya aapke working hours?',
    options: [['reschedule', 'A session I booked', 'reschedule'], ['availability', 'My working hours', 'working hours']],
    ask: ['change time', 'change timing', 'change my time', 'how do i change the time', 'time change', 'timing change karna hai', 'time badalna hai', 'change slot'] },
];
