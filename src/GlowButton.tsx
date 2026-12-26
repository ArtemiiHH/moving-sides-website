import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { BorderBeam } from 'border-beam'
import { animate, useMotionValue } from 'framer-motion'

/** Seconds for one lap at rest, and how many times faster it runs on hover. */
const LAP = 9
const HOVER_SPEED = 4
/** Line thickness in whole pixels; fractions render unevenly. */
const THICKNESS = 3
/** Share of the outline the line covers, tail to head. */
const LENGTH = 0.55
/** Tail to head, in the colours of the ribbons. */
const COLORS = ['#c9c2ee00', '#c9c2ee', '#8b7cde', '#5b35c7', '#3d62e0', '#4b96eb', '#5cc8ee', '#68eadb', '#7df4a000']

/** Clockwise angle from the centre (0 = up) after walking `t` laps around a pill. */
function angleAt(t: number, w: number, h: number) {
  const r = h / 2
  const flat = w - h
  const arc = Math.PI * r
  const lap = Math.floor(t)
  let s = (t - lap) * (2 * flat + 2 * arc)
  let x: number
  let y: number
  if (s < flat / 2) [x, y] = [s, -r]
  else if ((s -= flat / 2) < arc) [x, y] = [flat / 2 + r * Math.sin(s / r), -r * Math.cos(s / r)]
  else if ((s -= arc) < flat) [x, y] = [flat / 2 - s, r]
  else if ((s -= flat) < arc) [x, y] = [-flat / 2 - r * Math.sin(s / r), r * Math.cos(s / r)]
  else [x, y] = [-flat / 2 + s - arc, -r]
  const angle = (Math.atan2(x, -y) * 180) / Math.PI
  return lap * 360 + (angle + 360) % 360
}

/**
 * border-beam spins a cone of colour at a constant angle, which on a wide pill
 * crawls along the flats and races round the ends. These keyframes place every
 * colour stop by distance along the outline, so speed and length stay even.
 */
function beamCss(w: number, h: number) {
  const steps = 72
  const stops = COLORS.map((_, i) => (i / (COLORS.length - 1)) * LENGTH)
  const frames = Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps
    const tail = angleAt(t, w, h)
    const offsets = stops
      .slice(1)
      .map((stop, i) => `--glow-${i + 1}-{id}:${(angleAt(t + stop, w, h) - tail).toFixed(2)}deg`)
    return `${((k / steps) * 100).toFixed(3)}%{--beam-angle-{id}:${tail.toFixed(2)}deg;${offsets.join(';')}}`
  })
  const properties = stops
    .slice(1)
    .map((_, i) => `@property --glow-${i + 1}-{id}{syntax:"<angle>";initial-value:0deg;inherits:true}`)
  const gradient = `conic-gradient(from var(--beam-angle-{id}),${COLORS.map((c, i) =>
    i ? `${c} var(--glow-${i}-{id})` : `${c} 0deg`,
  ).join(',')},transparent 0)`
  // The line shows only on the edge. Behind the opaque button sit two glows in the
  // same moving colours: a tight one, and a wide halo that brightens on hover.
  const ring = `
    background:${gradient};
    -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
    -webkit-mask-composite:xor;
    mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
    mask-composite:exclude;
    clip-path:none;`

  return `
    ${properties.join('\n')}
    @keyframes beam-spin-{id}{${frames.join('')}}
    [data-beam="{id}"]{overflow:visible;isolation:isolate}
    [data-beam="{id}"][data-active]::after{${ring}
      inset:0;padding:${THICKNESS}px;border-radius:${h / 2}px;opacity:var(--beam-opacity-{id})}
    [data-beam="{id}"][data-active]::before{
      background:${gradient};-webkit-mask:none;mask:none;clip-path:none;box-shadow:none;
      inset:-5px;border-radius:${h / 2 + 5}px;z-index:-1;filter:blur(20px) saturate(1.3);
      opacity:calc(var(--beam-opacity-{id}) * var(--halo, .6));transition:opacity .5s}
    [data-beam="{id}"][data-active] [data-beam-bloom]{
      background:${gradient};-webkit-mask:none;mask:none;clip-path:none;
      inset:-2px;padding:0;border-radius:${h / 2 + 2}px;z-index:-1;filter:blur(8px) saturate(1.3);
      opacity:calc(var(--beam-opacity-{id}) * .9)}
    @media (prefers-reduced-motion:reduce){[data-beam="{id}"][data-active]{animation-play-state:paused,running}}`
}

interface Props {
  href?: string
  /** Called with true while hovered or focused by keyboard, then false. */
  onActive?: (active: boolean) => void
  children: ReactNode
}

/**
 * Black pill with a line of ribbon colours running around its edge. A link when
 * given `href`, otherwise the submit button of the form it sits in.
 */
export function GlowButton({ href, onActive, children }: Props) {
  const beam = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLElement>(null)
  const [size, setSize] = useState({ w: 214, h: 50 })
  const [fast, setFast] = useState(false)
  const speed = useMotionValue(1)

  useLayoutEffect(() => {
    const el = pill.current!
    const measure = () => {
      const [w, h] = [el.offsetWidth, el.offsetHeight]
      setSize((old) => (old.w === w && old.h === h ? old : { w, h }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Change the speed of the running animation instead of its duration, which
  // would make the line jump to a new position.
  useEffect(() => {
    const controls = animate(speed, fast ? HOVER_SPEED : 1, {
      duration: fast ? 0.35 : 0.9,
      ease: 'easeOut',
      onUpdate: (rate) => {
        for (const animation of beam.current?.getAnimations() ?? []) {
          if ((animation as CSSAnimation).animationName?.startsWith('beam-spin')) animation.playbackRate = rate
        }
      },
    })
    return () => controls.stop()
  }, [fast, speed])

  useEffect(() => {
    if (!fast) return
    onActive?.(true)
    return () => onActive?.(false)
  }, [fast, onActive])

  const css = useMemo(() => beamCss(size.w, size.h), [size])
  const handlers = {
    className: 'button',
    onPointerEnter: (e: PointerEvent) => e.pointerType === 'mouse' && setFast(true),
    onPointerLeave: () => setFast(false),
    onFocus: (e: FocusEvent<HTMLElement>) => e.currentTarget.matches(':focus-visible') && setFast(true),
    onBlur: () => setFast(false),
  }

  return (
    <BorderBeam ref={beam} className="glow" size="sm" staticColors duration={LAP} borderRadius={size.h / 2} css={css}>
      {href ? (
        <a ref={pill as Ref<HTMLAnchorElement>} href={href} {...handlers}>
          {children}
        </a>
      ) : (
        <button ref={pill as Ref<HTMLButtonElement>} type="submit" {...handlers}>
          {children}
        </button>
      )}
    </BorderBeam>
  )
}
