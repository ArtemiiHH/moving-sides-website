import { useEffect } from 'react'
import { motion, useSpring, useTransform } from 'framer-motion'
import { dollars } from './money'

/** A dollar amount that rolls to its new value. */
export function Counter({ value, cents = true }: { value: number; cents?: boolean }) {
  const spring = useSpring(value, { stiffness: 170, damping: 28 })
  const text = useTransform(spring, (v) => dollars(v, cents))
  useEffect(() => spring.set(value), [spring, value])
  return <motion.span>{text}</motion.span>
}
