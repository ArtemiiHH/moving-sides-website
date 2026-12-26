import { motion, type Variants } from 'framer-motion'
import { Arrow } from '../Arrow'
import { GlowButton } from '../GlowButton'
import { gather } from '../ribbons/pulse'

const group: Variants = { show: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } } }
const rise: Variants = {
  hide: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: [0.16, 1, 0.3, 1] } },
}

export function Hero() {
  return (
    <section className="hero" id="top">
      <motion.div className="hero-copy" variants={group} initial="hide" animate="show">
        <h1>
          <motion.span variants={rise}>Get paid.</motion.span>{' '}
          <motion.span variants={rise}>
            Keep <em>growing.</em>
          </motion.span>
        </h1>
        <motion.p className="hero-lede" variants={rise}>
          Accept payments online and in person. <br />
          Track every transaction from one dashboard.
        </motion.p>
        <motion.div variants={rise}>
          <GlowButton href="#payments" onActive={gather}>
            Explore payments <Arrow />
          </GlowButton>
        </motion.div>
      </motion.div>
    </section>
  )
}
