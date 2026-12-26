import { useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { Arrow } from '../Arrow'
import { Logo } from '../Logo'

const links = [
  ['Payments', '#payments'],
  ['How it works', '#how-it-works'],
  ['Pricing', '#pricing'],
] as const

export function Header() {
  const { scrollY } = useScroll()
  const [docked, setDocked] = useState(false)
  const [open, setOpen] = useState(false)

  useMotionValueEvent(scrollY, 'change', (y) => setDocked(y > window.innerHeight * 0.25))

  return (
    <header
      className="header"
      data-docked={docked || open}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      <div className="header-bar">
        <a className="logo" href="#top">
          <Logo />
        </a>
        <nav className="nav" aria-label="Main">
          {links.map(([label, href]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <button
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen(!open)}
          >
            {open ? 'Close' : 'Menu'}
          </button>
          <a className="button button-small" href="#start">
            Get started <Arrow up />
          </a>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-menu"
            className="mobile-menu"
            aria-label="Mobile"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            {links.map(([label, href]) => (
              <a key={href} href={href} onClick={() => setOpen(false)}>
                {label}
              </a>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
