import { useRef } from 'react'
import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'

const steps = [
  ['Connect your bank', 'Add your business details and the account you want to be paid into.'],
  ['Choose how to charge', 'Put checkout on your site, pair a card reader, or send a payment link.'],
  ['Watch the money arrive', 'Each payment shows on your dashboard as it clears, then moves to your bank.'],
] as const

function Step({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const [title, body] = steps[index]
  const start = index / steps.length
  const color = useTransform(progress, [start, start + 0.12], ['#8b8b86', '#151513'])
  return (
    <motion.li style={{ color }}>
      <span className="step-number">{index + 1}</span>
      <div>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
    </motion.li>
  )
}

export function HowItWorks() {
  const list = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: list, offset: ['start 75%', 'end 55%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26 })

  return (
    <section className="section" id="how-it-works">
      <h2>Three steps to your first payment.</h2>
      <div className="steps" ref={list}>
        <div className="steps-track">
          <motion.div className="steps-fill" style={{ scaleY: progress }} />
        </div>
        <ol>
          {steps.map((_, i) => (
            <Step key={i} index={i} progress={progress} />
          ))}
        </ol>
      </div>
    </section>
  )
}
