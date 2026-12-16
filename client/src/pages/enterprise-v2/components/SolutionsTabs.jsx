import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CalendarDays,
  Users,
  MessageSquare,
  CreditCard,
  Puzzle,
  ShieldCheck,
  Check,
  Clock,
} from 'lucide-react'
import { DEFAULT_THEME_COLOR } from '../../../utils/themeUtils';

const tabs = [
  {
    id: 'scheduling',
    label: 'Scheduling',
    icon: CalendarDays,
    color: DEFAULT_THEME_COLOR,
    softColor: '#FFF4ED',
  },
  {
    id: 'teams',
    label: 'Teams',
    icon: Users,
    color: '#F984E5',
softColor: '#FDE7F8',
  },
  
  {
    id: 'payments',
    label: 'Payments',
    icon: CreditCard,
    color: '#16A34A',
    softColor: '#ECFDF5',
  },
  {
    id: 'integrations',
    label: 'Integrations',
    icon: Puzzle,
    color: '#171717',
    softColor: '#F5F5F5',
  },
  {
    id: 'security',
    label: 'Security',
    icon: ShieldCheck,
    color: DEFAULT_THEME_COLOR,
    softColor: '#eff6ff',
  },
  {
    id: 'experience',
    label: 'Customer Experience',
    icon: MessageSquare,
    color: '#EC4899',
    softColor: '#FDF2F8',
  },
]

// A feature is a string, or { text, planned: true } when it has no working
// backend yet. Drop the flag only in the PR that ships it.
const tabContent = {
  scheduling: {
    title: 'Scheduling',
    description:
      'Set your working hours, buffers, and time off from one place.',
    features: [
      'Weekly working hours and time zones',
      'Buffer rules between appointments',
      'Holidays and time off',
      { text: 'Multiple calendars for departments, locations, and resources', planned: true },
      { text: 'Round-robin assignment and staff load balancing', planned: true },
      { text: 'Equipment and room booking', planned: true },
      { text: 'Recurring appointments and shift planning', planned: true },
    ],
  },

  teams: {
    title: 'Teams',
    description:
      'Team features are planned. Today, each account runs one calendar.',
    features: [
      { text: 'Unlimited staff across all locations', planned: true },
      { text: 'Custom permissions for every role', planned: true },
      { text: 'Manager and department approval chains', planned: true },
      { text: 'Attendance tracking and reports', planned: true },
      { text: 'Role delegation and team hierarchy', planned: true },
      { text: 'Branch-level staff controls', planned: true },
    ],
  },


  payments: {
    title: 'Payments',
    description:
      'Collect payment online when a customer books, and bill memberships on repeat.',
    features: [
      'Razorpay integration',
      'Full payment at booking',
      'Memberships with recurring billing',
      'GST invoice for the Meeticulous platform fee',
      { text: 'GST invoices for your own services', planned: true },
      { text: 'Offline payment recording', planned: true },
      { text: 'Deposits and split payments', planned: true },
      { text: 'Stripe and Cashfree support', planned: true },
    ],
  },

  integrations: {
    title: 'Integrations',
    description:
      'Connect Meeticulous with the tools your organization already uses.',
    features: [
      'Google Calendar synchronization',
      'Google Meet links',
      { text: 'Microsoft Outlook integration', planned: true },
      { text: 'Zoom links', planned: true },
      { text: 'WhatsApp Business API', planned: true },
      { text: 'REST API and webhook access', planned: true },
      { text: 'ERP and CRM connectors', planned: true },
    ],
  },

  security: {
    title: 'Security',
    description:
      'How we protect sensitive data today, and the access controls we plan to add.',
    features: [
      'Encrypted ID, bank, and calendar access details',
      'Client list export as CSV',
      { text: 'Single Sign-On', planned: true },
      { text: 'Audit logs', planned: true },
      { text: 'Role-based access permissions', planned: true },
      { text: 'Automated backups', planned: true },
      { text: 'Full data export and compliance controls', planned: true },
    ],
  },
  
  experience: {
    title: 'Customer Experience',
    description:
      'Deliver a consistent booking experience across every customer touchpoint.',
    features: [
      'Your theme colour, cover image, and page link',
      'Email confirmations and reminders',
      'Customer portal for bookings',
      { text: 'White-label booking pages', planned: true },
      { text: 'Custom domain', planned: true },
      { text: 'Multi-language booking experience', planned: true },
      { text: 'WhatsApp and SMS reminders', planned: true },
    ],
  },
}

export function SolutionsTabs() {
  const [activeTab, setActiveTab] = useState('scheduling')
  const content = tabContent[activeTab]
  const activeItem = tabs.find((tab) => tab.id === activeTab)
const ActiveIcon = activeItem.icon

  return (
    <section
  className="solutionsTabs"
  id="capabilities"
  style={
    {
      '--tab-color': activeItem.color,
      '--tab-soft-color': activeItem.softColor,
    }
  }
>
      <div className="solutionsTabs__container">
        <motion.div
          className="solutionsTabs__header"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
        >

          <h2 className="solutionsTabs__title">
            What works today, and what’s planned.
          </h2>
        </motion.div>

        <div
          className="solutionsTabs__navigation"
          role="tablist"
          aria-label="Enterprise capabilities"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id

            return (
              <button
  key={tab.id}
  type="button"
  role="tab"
  aria-selected={isActive}
  aria-controls={`panel-${tab.id}`}
  className={`solutionsTab ${
    isActive ? 'solutionsTab--active' : ''
  }`}
  style={
    {
      '--item-color': tab.color,
      '--item-soft-color': tab.softColor,
    }
  }
  onClick={() => setActiveTab(tab.id)}
>
                <Icon size={18} strokeWidth={1.8} />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            id={`panel-${activeTab}`}
            role="tabpanel"
            className="solutionsTabs__panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            <div className="solutionsTabs__panelIntro">
              <div className="solutionsTabs__panelIcon">
  <ActiveIcon size={27} strokeWidth={1.7} />
</div>

              <span className="solutionsTabs__moduleLabel">
                Enterprise module
              </span>

              <h3>{content.title}</h3>
              <p>{content.description}</p>
            </div>

            <div className="solutionsTabs__features">
              {content.features.map((feature, index) => {
                const { text, planned } = feature.text ? feature : { text: feature }
                const Icon = planned ? Clock : Check

                return (
                <motion.div
                  key={text}
                  className="solutionsFeature"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <span className="solutionsFeature__check">
                    <Icon size={14} strokeWidth={2.4} />
                  </span>

                  <span>{text}</span>

                  {planned && (
                    <span className="mt-badge mt-badge--s mt-badge--brand">
                      Planned
                    </span>
                  )}
                </motion.div>
                )
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}