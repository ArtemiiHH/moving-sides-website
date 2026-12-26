import type { CSSProperties } from 'react'

/** A "C" built from four ribbons. The same shapes are in public/logo.svg. */
const ribbons = [
  ['#7df4a0', 'M29.00 7.56A15.5 15.5 0 0 0 17.38 0.56L13.39 9.61A6.9 6.9 0 0 1 20.79 11.04Z'],
  ['#5cc8ee', 'M16.24 0.50A15.5 15.5 0 0 0 2.08 9.17L9.10 16.15A6.9 6.9 0 0 1 12.37 10.13Z'],
  ['#3d62e0', 'M1.62 10.23A15.5 15.5 0 0 0 4.64 26.55L13.67 22.49A6.9 6.9 0 0 1 9.22 17.29Z'],
  ['#5b35c7', 'M5.45 27.36A15.5 15.5 0 0 0 29.00 24.44L20.79 20.96A6.9 6.9 0 0 1 14.78 22.79Z'],
] as const

export function Logo() {
  return (
    <>
      <svg className="logo-mark" viewBox="0 0 32 32" aria-hidden="true">
        {ribbons.map(([color, d]) => (
          <path key={d} d={d} style={{ '--ribbon': color } as CSSProperties} />
        ))}
      </svg>
      ClearCurrent
    </>
  )
}
