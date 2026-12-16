import { motion } from 'framer-motion'
import {
  Users,
  MapPin,
  GitBranch,
  Headphones,
  Server,
  Workflow,
  Shield,
  Rocket,
} from 'lucide-react'

// `planned` = no working backend yet. Drop the flag only in the PR that ships it.
const features = [
  {
    icon: Users,
    title: 'Unlimited Staff', planned: true,
    description:
      'Staff accounts with their own permissions are planned.',
  },
  {
    icon: MapPin,
    title: 'Multiple Locations', planned: true,
    description:
      'Managing several branches from one account is planned.',
  },
  {
    icon: GitBranch,
    title: 'Custom Integrations',
    description:
      'Google Calendar, Google Meet, and Razorpay work today. An open API and webhooks are planned.',
  },
  {
    icon: Headphones,
    title: 'Priority Support',
    description:
      'Get dedicated support from specialists who understand your organization.',
  },
  {
    icon: Server,
    title: 'Dedicated Infrastructure', planned: true,
    description:
      'Running on your own isolated infrastructure is planned.',
  },
  {
    icon: Workflow,
    title: 'Custom Workflows',
    description:
      'We can build booking flows around your process as scoped custom work.',
  },
  {
    icon: Shield,
    title: 'Role-based Access', planned: true,
    description:
      'Staff roles and permissions are planned.',
  },
  {
    icon: Rocket,
    title: 'Implementation Support',
    description:
      'Get help with migration, setup, onboarding, and launch.',
  },
]

export function FeatureHighlights() {
  return (
    <section className="enterpriseFeatures" id="features">
      <div className="enterpriseFeatures__container">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          viewport={{ once: true, amount: 0.3 }}
          className="enterpriseFeatures__header"
        >
          <h2 className="enterpriseFeatures__title">
            What you get, and what’s next.
          </h2>

          <p className="enterpriseFeatures__subtitle">
            Anything marked Planned is not available yet. Custom
            integrations and workflows are scoped with you.
          </p>
        </motion.div>

        <div className="enterpriseFeatures__grid">
          {features.map((feature, index) => {
            const Icon = feature.icon

            return (
              <motion.article
                key={feature.title}
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.45,
                  delay: index * 0.05,
                }}
                viewport={{ once: true, amount: 0.2 }}
                className="enterpriseFeatureCard"
              >
                <div className="enterpriseFeatureCard__content">
  <div className="enterpriseFeatureCard__icon">
    <Icon size={24} strokeWidth={1.7} />
  </div>

  <h3 className="enterpriseFeatureCard__title">
    {feature.title}
  </h3>

  {feature.planned && (
    <span className="mt-badge mt-badge--s mt-badge--brand">
      Planned
    </span>
  )}
</div>

              </motion.article>
            )
          })}
        </div>
      </div>
    </section>
  )
}