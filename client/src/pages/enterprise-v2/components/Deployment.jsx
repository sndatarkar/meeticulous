import { motion } from 'framer-motion'

// `planned` = we cannot deploy this way yet. Drop the flag only once we can.
const deploymentOptions = [
  {
    title: 'Cloud',
    desc: 'Managed multi-tenant cloud. Fastest to launch, maintained and scaled by us.',
  },
  {
    title: 'Dedicated Instance', planned: true,
    desc: 'Planned: an isolated instance for your organization only.',
  },
  {
    title: 'Private Cloud', planned: true,
    desc: 'Planned: deployment inside your own cloud account.',
  },
  {
    title: 'On-premise', planned: true,
    desc: 'Planned: run within your own infrastructure.',
  },
]

export function Deployment() {
  return (
    <section className="deploymentSection" id="deployment">
      <div className="deploymentSection__container">
        <motion.div
          className="deploymentSection__header"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
        >
          <h2 className="deploymentSection__title">
            Managed cloud today, more options planned.
          </h2>
        </motion.div>

        <div className="deploymentGrid">
          {deploymentOptions.map((option, index) => (
            <motion.article
              key={option.title}
              className="deploymentCard"
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.42,
                delay: index * 0.06,
              }}
              viewport={{ once: true, amount: 0.2 }}
            >

              <div className="deploymentCard__heading">
                <h3>{option.title}</h3>

                {option.planned && (
                  <span className="mt-badge mt-badge--s mt-badge--brand">
                    Planned
                  </span>
                )}
              </div>

              <p>{option.desc}</p>

            </motion.article>
          ))}
        </div>
      </div>
    </section>
  )
}