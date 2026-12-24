'use strict';
// Refund and account-deletion messages: a question about the RULE is answered from the help
// articles, the person's own case goes to a human. Default is the human, so a sentence this
// file has never seen fails safe. Most sentences are real ones from Nov-Dec 2026 chats.
const { needsPerson, isDemand, mustReachPerson } = require('../../../services/bot/sensitive');

describe('needsPerson — rule questions are answered', () => {
  test.each([
    'will i get the refund if i cancel the booking',
    'If the host cancels, do I get a refund, a credit, or a reschedule?',
    'if the host cancels do the guest get a refund or a credit or a reschedule',
    'Course ka refund milega kya?',
    'will i get refund for the course',
    'what is your refund policy?',
    'How do payments and refunds work?',
    'Payments & refunds',
    'how long does a refund take',
    'can i get a refund',
    'How do I delete my account, and what happens to my past bookings?',
    'how to delete my host account',
    'can i delete my account myself?',
    'I want to know how refunds work',
  ])('%s', (q) => { expect(needsPerson(q)).toBe(false); });
});

describe('needsPerson — a real case reaches a human', () => {
  test.each([
    // their money
    'I need a refund on my subscription i bought one month back',
    'I want a refund', 'refund me', 'can you refund me?', 'please refund my booking',
    'reschedule my booking and refund me',
    'where is my refund', "my refund hasn't arrived", 'refund not received yet',
    'refund nahi aaya abhi tak', "I didn't get the refund", 'mera refund kab aayega',
    'I paid yesterday and the host never came, will I get a refund?',
    'i cancelled my booking, when will the refund come',
    // their account
    'delete my account', 'delete my account of host', 'delete my host account',
    'I want to delete my account', 'can you close my account', 'please close my account now',
    // disputes and break-ins, even when asked as a question
    'I was charged twice', 'what do I do if I was double charged?', 'chargeback on my card',
    'how do I report fraud', 'my account was hacked', 'what if someone has stolen my account',
    'I am locked out',
    // a curly apostrophe must not hide the case
    'my refund hasn’t arrived',
  ])('%s', (q) => { expect(needsPerson(q)).toBe(true); });
});

test('other topics are not touched', () => {
  for (const q of ['how do payouts work?', 'how do I log in', 'what is a course?', '', null]) {
    expect(needsPerson(q)).toBe(false);
  }
});

describe('isDemand — skip the account tools and go straight to a person', () => {
  test.each(['I need a refund on my subscription i bought one month back', 'refund me', 'delete my account'])(
    'yes: %s', (q) => { expect(isDemand(q)).toBe(true); },
  );
  // The signed-in chat has a refund-status tool and a secure cancel link for these.
  test.each(['where is my refund', 'did my refund go through?', 'just cancel it and refund my money'])(
    'no: %s', (q) => { expect(isDemand(q)).toBe(false); },
  );
});

// The free-talking Tithi decides most handovers herself. This is the net under her, so it must
// catch a person's own trouble and leave their work questions alone.
describe('mustReachPerson — a person takes it even if she forgot', () => {
  test.each([
    'I was charged twice', 'i paid 2 times for the same booking pls help', 'my account was hacked',
    'someone made an unauthorised payment from my card', 'refund me', 'delete my account', 'I am locked out of my account',
  ])('yes: %s', (q) => { expect(mustReachPerson(q)).toBe(true); });
  test.each([
    'write a message to a client who wants a refund', 'what if my account gets hacked',
    'clients dispute my fee, what do I say', 'how do I report fraud', 'if the host cancels do i get a refund',
    'how do I stop my page being hacked', 'tell me a joke', '',
  ])('no: %s', (q) => { expect(mustReachPerson(q)).toBe(false); });
});
