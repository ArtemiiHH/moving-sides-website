import { useState } from 'react'
import { motion } from 'framer-motion'
import { Counter } from '../Counter'
import { dollars } from '../money'

// Placeholder rates: replace with real pricing before launch.
const rates = {
  online: { label: 'Online', percent: 2.9, fixed: 0.3 },
  person: { label: 'In person', percent: 2.6, fixed: 0.1 },
} as const
type Kind = keyof typeof rates

export function Pricing() {
  const [kind, setKind] = useState<Kind>('online')
  const [volume, setVolume] = useState(12000)
  const [sale, setSale] = useState(40)

  const rate = rates[kind]
  const fee = (volume * rate.percent) / 100 + (volume / sale) * rate.fixed
  const kept = volume - fee

  return (
    <section className="section" id="pricing">
      <h2>One rate. No monthly fee.</h2>
      <p className="lede">You pay when you get paid. Set your numbers to see what reaches your bank.</p>

      <div className="pricing">
        <div className="pricing-inputs">
          <fieldset className="switch">
            <legend className="visually-hidden">Type of sale</legend>
            {(Object.keys(rates) as Kind[]).map((k) => (
              <label key={k}>
                <input type="radio" name="kind" checked={k === kind} onChange={() => setKind(k)} />
                {k === kind && (
                  <motion.span
                    layoutId="switch"
                    className="switch-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  />
                )}
                <span>{rates[k].label}</span>
              </label>
            ))}
          </fieldset>
          <p className="rate">
            {rate.percent}% <span>+ {Math.round(rate.fixed * 100)}¢ per sale</span>
          </p>
          <label className="slider">
            <span>
              Monthly sales <output>{dollars(volume, false)}</output>
            </span>
            <input type="range" min={1000} max={100000} step={1000} value={volume} onChange={(e) => setVolume(+e.target.value)} />
          </label>
          <label className="slider">
            <span>
              Average sale <output>{dollars(sale, false)}</output>
            </span>
            <input type="range" min={5} max={500} step={5} value={sale} onChange={(e) => setSale(+e.target.value)} />
          </label>
        </div>

        <div className="pricing-result">
          <p>You keep</p>
          <p className="kept">
            <Counter value={kept} cents={false} />
          </p>
          <div className="split" aria-hidden="true">
            <motion.div
              initial={false}
              animate={{ width: `${(kept / volume) * 100}%` }}
              transition={{ type: 'spring', stiffness: 170, damping: 28 }}
            />
          </div>
          <p>
            Our fee: <Counter value={fee} cents={false} /> a month
          </p>
        </div>
      </div>
    </section>
  )
}
