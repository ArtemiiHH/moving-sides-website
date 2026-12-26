import { MotionConfig } from 'framer-motion'
import { Ribbons } from './ribbons/Ribbons'
import { Header } from './sections/Header'
import { Hero } from './sections/Hero'
import { Payments } from './sections/Payments'
import { HowItWorks } from './sections/HowItWorks'
import { Pricing } from './sections/Pricing'
import { Start } from './sections/Start'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Ribbons />
      <Header />
      <main>
        <Hero />
        <Payments />
        <HowItWorks />
        <Pricing />
        <Start />
      </main>
    </MotionConfig>
  )
}
