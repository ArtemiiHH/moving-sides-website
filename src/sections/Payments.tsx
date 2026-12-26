import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Counter } from '../Counter'
import { dollars } from '../money'
import { sendPulse } from '../ribbons/pulse'

const channels = [
  { name: 'Online checkout', detail: 'On your site or in your app', color: '#3fd9a4', sales: [['Linen apron', 48], ['Gift card', 75], ['Two mugs', 36.5]] },
  { name: 'Card reader', detail: 'At the counter or on the road', color: '#4fb4ee', sales: [['Flat white', 4.8], ['Lunch for two', 41.2], ['Table 9', 86.4]] },
  { name: 'Payment link', detail: 'Sent by text, email or chat', color: '#3d62e0', sales: [['Workshop seat', 120], ['Cake deposit', 60], ['Bike repair', 95]] },
  { name: 'Invoice', detail: 'With a due date and reminders', color: '#5b1fb8', sales: [['Studio hire', 340], ['Catering order', 615], ['Website update', 480]] },
] as const

interface Payment {
  id: number
  item: string
  amount: number
  channel: number
  paid: boolean
}

const opening: Payment[] = [
  { id: 3, item: 'Catering order', amount: 615, channel: 3, paid: true },
  { id: 2, item: 'Flat white', amount: 4.8, channel: 1, paid: true },
  { id: 1, item: 'Gift card', amount: 75, channel: 0, paid: true },
  { id: 0, item: 'Cake deposit', amount: 60, channel: 2, paid: true },
]

export function Payments() {
  const [selected, setSelected] = useState(0)
  const [payments, setPayments] = useState(opening)
  const [total, setTotal] = useState(() => opening.reduce((sum, p) => sum + p.amount, 0))
  const nextId = useRef(opening.length)
  const timers = useRef<number[]>([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const channel = channels[selected]

  const take = () => {
    const id = nextId.current++
    const [item, amount] = channel.sales[id % channel.sales.length]
    setPayments((list) => [{ id, item, amount, channel: selected, paid: false }, ...list].slice(0, 5))
    timers.current.push(
      window.setTimeout(() => {
        setPayments((list) => list.map((p) => (p.id === id ? { ...p, paid: true } : p)))
        setTotal((t) => t + amount)
        sendPulse()
      }, 900),
    )
  }

  return (
    <section className="section" id="payments">
      <h2>However they pay, you see it here.</h2>
      <p className="lede">Pick a way to charge and take a sample payment. It lands in the same list as all the others.</p>

      <div className="till">
        <div className="till-controls">
          <fieldset>
            <legend className="visually-hidden">Way to charge</legend>
            {channels.map((c, i) => (
              <label key={c.name} className="channel">
                <input type="radio" name="channel" checked={i === selected} onChange={() => setSelected(i)} />
                {i === selected && (
                  <motion.span
                    layoutId="channel"
                    className="channel-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  />
                )}
                <span className="channel-dot" style={{ background: c.color }} />
                <span>
                  <strong>{c.name}</strong>
                  <small>{c.detail}</small>
                </span>
              </label>
            ))}
          </fieldset>
          <button className="button" onClick={take}>
            Take a sample payment
          </button>
        </div>

        <div className="ledger">
          <div className="ledger-head">
            <span>Today, sample data</span>
            <strong>
              <Counter value={total} />
            </strong>
          </div>
          <ul aria-live="polite">
            <AnimatePresence initial={false} mode="popLayout">
              {payments.map((p) => (
                <motion.li
                  key={p.id}
                  layout
                  initial={{ opacity: 0, y: -28 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                >
                  <span className="channel-dot" style={{ background: channels[p.channel].color }} />
                  <span className="ledger-item">
                    <strong>{p.item}</strong>
                    <small>{channels[p.channel].name}</small>
                  </span>
                  <span className="ledger-amount">
                    <strong>{dollars(p.amount)}</strong>
                    <small>{p.paid ? 'Paid' : 'Processing'}</small>
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      </div>
    </section>
  )
}
