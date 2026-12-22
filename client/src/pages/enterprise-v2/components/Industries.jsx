import { motion } from 'framer-motion'
import {
  HeartPulse,
  GraduationCap,
  Dumbbell,
  Building2,
  Landmark,
  BriefcaseBusiness,
  Hotel,
  Sparkles,
  Check,
} from 'lucide-react'
import { DEFAULT_THEME_COLOR } from '../../../utils/themeUtils';

const industries = [
  {
    icon: HeartPulse,
    title: 'Healthcare',
    desc: 'Patient appointments, follow-ups, and communication.',
    feature:
      'Automatic email reminders help reduce no-shows. Department calendars and approval flows are planned.',
    featured: true,
    color: '#E11D48',
    softColor: '#FFF1F2',
    shadowColor: 'rgba(225, 29, 72, 0.18)',
  },
  {
    icon: GraduationCap,
    title: 'Education',
    desc: 'Counselling, admissions, and faculty slots.',
    feature:
      'Students book open slots online. Round-robin assignment and department calendars are planned.',
    color: '#4F46E5',
    softColor: '#EEF2FF',
    shadowColor: 'rgba(79, 70, 229, 0.18)',
  },
  {
    icon: Dumbbell,
    title: 'Fitness',
    desc: 'Trainer availability and one-to-one sessions.',
    feature:
      'Weekly hours and time off keep trainer slots accurate. Equipment and branch booking are planned.',
    color: '#16A34A',
    softColor: '#ECFDF5',
    shadowColor: 'rgba(22, 163, 74, 0.18)',
  },
  {
    icon: Building2,
    title: 'Corporate',
    desc: 'Internal scheduling and HR interviews.',
    feature:
      'Google Calendar sync and Meet links set up each meeting. Role-based access and approvals are planned.',
    color: DEFAULT_THEME_COLOR,
    softColor: '#EFF6FF',
    shadowColor: 'rgba(37, 99, 235, 0.18)',
  },
  {
    icon: Landmark,
    title: 'Government',
    desc: 'Citizen appointments with a clear booking record.',
    feature:
      'Every appointment stays in your booking history. Audit logs and staff permissions are planned.',
    color: '#D97706',
    softColor: '#FFFBEB',
    shadowColor: 'rgba(217, 119, 6, 0.18)',
  },
  {
    icon: BriefcaseBusiness,
    title: 'Consulting',
    desc: 'Client sessions across time zones.',
    feature:
      'Advance payments and calendar sync handle scheduling and revenue together.',
    color: '#1DA1F2',
    softColor: '#FFF1F4',
    shadowColor: 'rgba(124, 58, 237, 0.18)',
  },
  {
    icon: Hotel,
    title: 'Hospitality',
    desc: 'Guest bookings with clear communication.',
    feature:
      'Automatic email updates keep guests informed. White-label pages and custom domains are planned.',
    color: '#36D8FF',
    softColor: '#ECFEFF',
    shadowColor: 'rgba(8, 145, 178, 0.18)',
  },
  {
    icon: Sparkles,
    title: 'Beauty',
    desc: 'Salon and spa bookings with services and buffer time.',
    feature:
      'Buffer rules and time off prevent overbooking. Shift planning and location calendars are planned.',
    color: '#DB2777',
    softColor: '#FDF2F8',
    shadowColor: 'rgba(219, 39, 119, 0.18)',
  },
]

export function Industries() {
  return (
    <section className="industriesSection" id="industries">
      <div className="industriesSection__container">
        <motion.div
          className="industriesSection__header"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
        >
          <h2 className="industriesSection__title">
            Built for how your industry runs.
          </h2>
        </motion.div>

        <div className="industriesGrid">
          {industries.map((industry, index) => {
            const Icon = industry.icon

            const industryStyles = {
              '--industry-color': industry.color,
              '--industry-soft': industry.softColor,
              '--industry-shadow': industry.shadowColor,
            }

            return (
              <motion.article
                key={industry.title}
                className={`industryCard ${
                  industry.featured ? 'industryCard--featured' : ''
                }`}
                style={industryStyles}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.45,
                  delay: index * 0.05,
                }}
                viewport={{ once: true, amount: 0.2 }}
              >
                <div className="industryCard__decoration" />

                <div className="industryCard__top">
                  <div className="industryCard__icon">
                    <Icon size={24} strokeWidth={1.7} />
                  </div>
                </div>

                <div className="industryCard__content">
                  <h3>{industry.title}</h3>

                  <p className="industryCard__description">
                    {industry.desc}
                  </p>

                  <div className="industryCard__divider" />

                  <div className="industryCard__feature">
                    <Check size={15} strokeWidth={2.2} />
                    <p>{industry.feature}</p>
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>
      </div>
    </section>
  )
}