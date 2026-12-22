import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus } from 'lucide-react'

// Exported so the page's JSON-LD (seo.js → faqJsonLd) stays in sync with the
// questions actually rendered here — one source of truth for the FAQ copy.
export const faqs = [
  {
    q: 'What is an enterprise appointment booking app?',
    a: 'An enterprise appointment booking app is scheduling software built for organizations with multiple teams, locations, and workflows. Meeticulous Enterprise covers online booking, payments, reminders, and calendar sync today. Multi-team and multi-location features are planned.',
  },
  {
    q: 'Can we use our own domain?',
    a: 'Not yet. Custom domains and white-label booking pages are planned. Today you get your own page link on meeticulous.com with your theme colour and cover image.',
  },
  {
    q: 'Can we use our own WhatsApp Business API?',
    a: 'Not yet. Connecting your own WhatsApp Business API sender is planned. Confirmations, reminders, and updates go out by email today.',
  },
  {
    q: 'Can we use our own Razorpay account?',
    a: 'Not yet. Customers pay through the Meeticulous Razorpay checkout and we pay out to your bank account. Connecting your own Razorpay, Stripe, or Cashfree account is planned.',
  },
  {
    q: 'Can staff have different permissions?',
    a: 'Not yet. Staff accounts with role-based permissions are planned. Today each account has one login and one calendar.',
  },
  {
    q: 'Can every location have separate calendars?',
    a: 'Not within one account yet. Separate calendars for each location and department are planned. Today each account runs one calendar.',
  },
  {
    q: 'Can you build custom integrations?',
    a: 'Yes, as scoped custom work. Tell us which systems you use and we will scope it with you. Ready-made ERP and CRM connectors, a REST API, and webhooks are planned, not available today.',
  },
  {
    q: 'Do you offer SLAs?',
    a: 'Service-level terms can be agreed in your enterprise contract, along with priority support and a dedicated account manager.',
  },
  {
    q: 'Can we self-host?',
    a: 'Not yet. Meeticulous runs on our managed cloud today. Dedicated instance, private cloud, and on-premise deployments are planned.',
  },
  {
    q: 'Do you provide API documentation?',
    a: 'Not yet. A public REST API and webhooks are planned, and documentation will be published with them.',
  },
  {
    q: 'Can we integrate our ERP?',
    a: 'There is no ready-made ERP connector today; it is planned. We can scope an ERP integration with you as custom work.',
  },
  {
    q: 'Does it support multiple languages?',
    a: 'Not yet. Booking pages and emails are in English today. Support for multiple languages is planned.',
  },
  {
    q: 'Can we set approval workflows?',
    a: 'Not yet. Approval by managers or department heads is planned. Today a booking is confirmed as soon as it is paid, or straight away if it is free.',
  },
  {
    q: 'Do you support GST invoicing?',
    a: 'Partly. We issue GST invoices for the Meeticulous platform fee and your subscription. GST invoices for your own services are planned.',
  },
  {
    q: 'Can we book resources and equipment?',
    a: 'Not yet. Booking for rooms, devices, and shared equipment is planned.',
  },
  {
    q: 'How are reminders sent?',
    a: 'Reminders are automated over email to reduce no-shows. WhatsApp and SMS reminders are planned.',
  },
  {
    q: 'Is our data secure?',
    a: 'ID details, bank details, and calendar access tokens are stored encrypted, and you can export your client list as CSV. Audit logs and staff permissions are planned.',
  },
  {
    q: 'How do we get started?',
    a: 'Request an enterprise consultation and our team maps your workflow, then proposes a scoped implementation plan.',
  },
]

export function FAQ() {
  const [openIndex, setOpenIndex] = useState(0)

  const leftFaqs = faqs.slice(0, 9)
  const rightFaqs = faqs.slice(9)

  const toggleFAQ = (index) => {
    setOpenIndex((current) => (current === index ? null : index))
  }

  const renderFaqItem = (faq, actualIndex, animationIndex) => {
    const isOpen = openIndex === actualIndex
    const buttonId = `faq-button-${actualIndex}`
    const panelId = `faq-panel-${actualIndex}`

    return (
      <motion.article
        key={faq.q}
        className={`faqItem ${isOpen ? 'faqItem--open' : ''}`}
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.35,
          delay: animationIndex * 0.04,
        }}
        viewport={{ once: true, amount: 0.15 }}
      >
        <button
          type="button"
          id={buttonId}
          className="faqItem__button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => toggleFAQ(actualIndex)}
        >
          <span className="faqItem__number">
            {String(actualIndex + 1).padStart(2, '0')}
          </span>

          <span className="faqItem__question">{faq.q}</span>

          <span className="faqItem__toggle" aria-hidden="true">
            <Plus size={17} strokeWidth={2} />
          </span>
        </button>

        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className="faqItem__panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{
                height: { duration: 0.3 },
                opacity: { duration: 0.2 },
              }}
            >
              <div className="faqItem__answer">
                <p>{faq.a}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.article>
    )
  }

  return (
    <section className="faqSection" id="faq">
      <div className="faqSection__container">
        <motion.div
          className="faqSection__header"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
        >
          <span className="faqSection__eyebrow">
            Frequently asked questions
          </span>

          <h2 className="faqSection__title">
            Common questions, clearly answered.
          </h2>

          <p className="faqSection__subtitle">
            Everything you need to know about implementation, integrations,
            security, migration, and enterprise support.
          </p>
        </motion.div>

        <div className="faqAccordion">
          <div className="faqAccordion__column">
            {leftFaqs.map((faq, index) =>
              renderFaqItem(faq, index, index),
            )}
          </div>

          <div className="faqAccordion__column">
            {rightFaqs.map((faq, index) =>
              renderFaqItem(faq, index + 9, index),
            )}
          </div>
        </div>
      </div>
    </section>
  )
}