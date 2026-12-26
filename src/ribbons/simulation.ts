import { COUNT } from './shader'

const RAD = Math.PI / 180

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Final section, in screen heights: where the V starts at the sides, and where
 * the first ribbon that reaches the centre leaves the side. */
const V_TOP = -0.1
const JOIN = 0.47

/** +1: the ribbon points down into the page. -1: it points up. */
type Pose = 1 | -1

/** Both sides point up while the hero is in view. */
const HOME: Pose = -1

interface Ribbon {
  pose: Pose
  angle: number
  angleVelocity: number
  phase: number
  phaseVelocity: number
  shine: number
  length: number
  /** Height above the page: 0 is flat, 1 is raised towards the viewer. */
  lift: number
  liftVelocity: number
}

interface Side {
  pose: Pose
  /** Seconds since the pose last changed; drives the ripple through the fan. */
  sincePose: number
  offset: number
  /** Index of the ribbon under the cursor, or -1. */
  touched: number
  ribbons: Ribbon[]
}

export interface Frame {
  dt: number
  time: number
  width: number
  height: number
  scrollY: number
  maxScroll: number
  scrollVelocity: number
  /** 0 to 1, unfurls the ribbons on load. */
  intro: number
  pointer: { x: number; y: number; active: boolean }
  still: boolean
}

/**
 * Owns the motion of both fans. Each ribbon has its own springs for direction
 * and colour, and this class only decides what every spring is aiming at.
 */
export class RibbonSimulation {
  readonly shape = new Float32Array(COUNT * 2 * 4)
  readonly tone = new Float32Array(COUNT * 2 * 3)
  halfWidth = 0
  maxReach = 0
  span = 0
  /** 0 to 1, how far the two sides have closed in on each other. */
  meet = 0
  /** 1 while the header has no background of its own. */
  logo = 1
  pointerStrength = 0
  /** While true, the hero ribbons draw in towards the centre. */
  gathering = false

  private sides: Side[]
  private direction: Pose = 1
  private turnaround = 0
  private lastScroll: number | null = null
  private pulseAge = Infinity
  private gathered = 0
  private settled = false

  constructor() {
    this.sides = [0, 1].map(() => ({
      pose: HOME,
      sincePose: Infinity,
      offset: 0,
      touched: -1,
      ribbons: Array.from({ length: COUNT }, () => ({
        pose: HOME,
        angle: 0,
        angleVelocity: 0,
        phase: 0,
        phaseVelocity: 0,
        shine: 0,
        length: 0,
        lift: 0,
        liftVelocity: 0,
      })),
    }))
  }

  /** Sends a wave of colour through every ribbon. */
  pulse() {
    this.pulseAge = 0
  }

  private trackDirection(scrollY: number) {
    const delta = scrollY - (this.lastScroll ?? scrollY)
    this.lastScroll = scrollY
    // Ignore trackpad jitter: turn only after 30px of travel the other way.
    if (Math.sign(delta) === -this.direction) {
      this.turnaround += Math.abs(delta)
      if (this.turnaround > 30) {
        this.direction = -this.direction as Pose
        this.turnaround = 0
      }
    } else if (delta !== 0) {
      this.turnaround = 0
    }
  }

  /** Finds the visible ribbon under the cursor. `order` runs front to back. */
  private hitTest(
    order: { r: Ribbon; y: number; length: number; index: number }[],
    px: number,
    pointer: Frame['pointer'],
    touched: number,
  ) {
    if (!pointer.active) return -1
    const hit = order.find(({ r, y, length, index }) => {
      const cos = Math.cos(r.angle * RAD)
      const sin = Math.sin(r.angle * RAD)
      const along = px * cos + (pointer.y - y) * sin
      const across = cos * (pointer.y - y) - sin * px
      // Hold on to the current ribbon near its edges, so the idle sway can't make
      // a resting cursor flicker between two neighbours.
      const grip = index === touched ? 14 : -14
      return Math.abs(across) < this.halfWidth + grip && along < length * 0.95 + grip
    })
    return hit ? hit.index : -1
  }

  /**
   * The touched ribbon rises; springs between neighbours carry the movement
   * outwards, and a gentle wave keeps running while the cursor stays.
   */
  private ripple(side: Side, dt: number, time: number, still: boolean) {
    const { ribbons, touched } = side
    const before = ribbons.map((r) => r.lift)
    ribbons.forEach((r, i) => {
      if (still) {
        r.lift = r.liftVelocity = 0
        return
      }
      let target = 0
      if (touched >= 0) {
        const distance = Math.abs(i - touched)
        target = distance === 0 ? 1.25 : 0.3 * Math.exp(-(distance - 1) / 1.5)
        target += Math.sin(time * 4 - distance * 1.3) * 0.13 * Math.exp(-distance / 3)
      }
      const pull = (before[i - 1] ?? before[i]) + (before[i + 1] ?? before[i]) - 2 * before[i]
      r.liftVelocity += ((target - r.lift) * 80 + pull * 30 - r.liftVelocity * 10) * dt
      r.lift += r.liftVelocity * dt
    })
  }

  /**
   * Where a ribbon goes at the end of the page. The two sides frame a V. Upper
   * ribbons stop where they meet its edge, so their tips step down towards the
   * centre without touching. Only from `JOIN` down do ribbons reach the centre
   * line and join their mirror image.
   */
  private closing(y: number, W: number, H: number) {
    const run = W / 2 + 12
    const drop = (top: number) => 0.42 + 0.22 * clamp(JOIN - top, -0.6, 0.6)
    // Height of the ribbon's upper edge at the side of the screen, in screens.
    let top = y / H
    for (let i = 0; i < 3; i++) top = (y - this.halfWidth * Math.hypot(1, (drop(top) * H) / run)) / H
    const fall = drop(top)
    return {
      angle: Math.atan((fall * H) / run) / RAD,
      /** How far across to the centre line the tip gets; 1 or more is joined. */
      across: Math.max(0, (top - V_TOP) / (JOIN + 0.42 - V_TOP - fall)),
    }
  }

  step(f: Frame) {
    const { width: W, height: H, dt, time } = f
    this.trackDirection(f.scrollY)
    this.pulseAge += dt

    const narrow = 1 - smoothstep(480, 1100, W)
    // Wide in the hero, tucked to the edges beside content, wide again at the end.
    const leaving = smoothstep(0.02, 0.32, f.scrollY / H)
    const arriving = f.maxScroll > H ? smoothstep(f.maxScroll - H * 0.45, f.maxScroll, f.scrollY) : 0
    const tucked = 0.32 - 0.14 * narrow
    const tuck = leaving * (1 - arriving)
    const reach = 1 + (tucked - 1) * leaving * (1 - arriving * 0.85)
    const base = W * (0.36 - 0.05 * narrow)
    const slope = W * (0.1 + 0.04 * narrow)
    const longest = (base + slope * 1.4) * 1.12

    const margin = longest * 0.95
    const spacing = (H + margin * 2) / (COUNT - 1)
    this.halfWidth = spacing * 0.62
    this.meet = arriving
    this.logo = 1 - smoothstep(0.1, 0.3, f.scrollY / H)
    this.maxReach = Math.max(longest * reach + 80, arriving > 0 ? W / 2 + 1 : 0)
    // Shorter ribbons show fewer colours, so the bands keep a similar width.
    this.span = 0.8 / (W * (0.46 - 0.01 * narrow) * Math.sqrt(reach))
    // Ribbons run longer where the sides meet: stretch the colours to match.
    const stretch = W / 2 / Math.cos(this.closing(H * 0.55, W, H).angle * RAD) / (W * 0.46)
    this.span /= 1 + (stretch - 1) * arriving

    const pointerTarget = f.pointer.active && !f.still ? 1 : 0
    this.pointerStrength += (pointerTarget - this.pointerStrength) * (1 - Math.exp(-dt * 7))

    // Eased, not sprung: this moves a lot of colour, so it should glide.
    this.gathered += ((this.gathering && !f.still ? 1 : 0) - this.gathered) * (1 - Math.exp(-dt * 5))
    const gather = this.gathered * (1 - leaving) * (1 - narrow)

    const scrollPush = clamp(f.scrollVelocity / 2600, -1, 1)
    const atTop = f.scrollY < H * 0.1

    // Idle: a slow, slight rise and fall.
    const bob = f.still ? 0 : Math.sin(time * 0.9) * 7

    const joinHinge = JOIN * H + this.halfWidth * Math.hypot(1, (0.42 * H) / (W / 2 + 12))

    this.sides.forEach((side, sideIndex) => {
      // Stay pointing down at the end of the page, where the two sides join.
      const wanted = atTop || f.still ? HOME : arriving > 0.6 ? 1 : this.direction
      if (wanted !== side.pose) {
        side.pose = wanted
        side.sincePose = 0
      }
      side.sincePose += dt

      if (!f.still) {
        side.offset += scrollPush * 150 * dt
        // Settle so that one ribbon meets its mirror image exactly at the V's point.
        const off = joinHinge + margin - side.offset
        const nearest = off - Math.round(off / spacing) * spacing
        side.offset += nearest * (1 - Math.exp(-dt * 5 * arriving))
        while (side.offset >= spacing) {
          side.offset -= spacing
          side.ribbons.unshift(side.ribbons.pop()!)
          Object.assign(side.ribbons[0], side.ribbons[1])
        }
        while (side.offset < 0) {
          side.offset += spacing
          side.ribbons.push(side.ribbons.shift()!)
          Object.assign(side.ribbons[COUNT - 1], side.ribbons[COUNT - 2])
        }
      }

      if (f.still) side.offset = (joinHinge + margin) % spacing
      this.ripple(side, dt, time, f.still)

      const placed = side.ribbons.map((r, i) => {
        const hinge = -margin + side.offset + i * spacing
        const closing = this.closing(hinge, W, H)
        const y = hinge + bob

        // The turn ripples along the fan in the direction of travel.
        const rank = side.pose === 1 ? i : COUNT - 1 - i
        if (side.sincePose > rank * 0.028) r.pose = side.pose

        // Steep at one end of the edge, shallow at the other; mirrored when up.
        const run = (r.pose === 1 ? hinge + bob : H - hinge - bob) / H
        const fan = clamp(59 - 41 * run, 13, 76)
        const rest = r.pose * (fan + (closing.angle - fan) * arriving)
        let target = rest
        let length = base + slope * clamp(run, -0.6, 1.4)
        let phase = (f.scrollY / H) * 0.19
        let shine = Math.abs(scrollPush) * 0.6

        if (!f.still) {
          // A small delay along the fan makes the sway feel soft, not mechanical.
          // It fades out where the sides join, so the joined ribbons stay level.
          const apart = 1 - arriving
          target += Math.sin(time * 0.9 - i * 0.09 * apart) * (0.9 + 1.7 * apart) + scrollPush * 13
          target = clamp(target, -84, 84) * (1 - 0.3 * gather)
          length *= 1 + 0.4 * gather
          shine += gather * 0.25
          phase += Math.sin(time * 0.38 + i * 0.09) * 0.035 + r.lift * 0.2 + gather * 0.06
          shine += Math.max(0, r.lift) * 0.5

          const wave = Math.exp(-(((this.pulseAge * 26 - rank) / 3.2) ** 2))
          phase += wave * 0.4
          shine += wave
        }

        if (f.still || !this.settled) {
          r.pose = side.pose
          r.angle = target
          r.phase = phase
          r.shine = shine
          r.length = length
          r.angleVelocity = r.phaseVelocity = 0
        } else {
          r.angleVelocity += ((target - r.angle) * 62 - r.angleVelocity * 11.5) * dt
          r.angle += r.angleVelocity * dt
          r.phaseVelocity += ((phase - r.phase) * 55 - r.phaseVelocity * 13) * dt
          r.phase += r.phaseVelocity * dt
          r.shine += (shine - r.shine) * (1 - Math.exp(-dt * 6))
          r.length += (length - r.length) * (1 - Math.exp(-dt * 6))
        }

        // Pull in while passing through horizontal so a turn never covers the text.
        const flat = 0.62 + 0.38 * smoothstep(0, 17, Math.abs(r.angle))
        const unfurl = smoothstep(0, 1, f.intro * 1.7 - (rank / COUNT) * 0.7)
        // A ribbon disappears under its neighbour where the two lines cross, so
        // stop steep ones short of that point to keep every tip in view.
        const cos = Math.cos(r.angle * RAD)
        const crossing = (H / (41 * RAD)) * Math.max(cos, 0.2)
        length = Math.min(r.length, crossing * 0.84) * reach * flat * unfurl

        // Keep the middle of the screen clear, where the headline sits.
        const tipY = (y + Math.sin(r.angle * RAD) * length) / H
        const beside = smoothstep(0.02, 0.2, tipY) * (1 - smoothstep(0.62, 0.9, tipY))
        const resting = W * (0.285 - 0.125 * narrow) + (1 - beside) * W * 0.25
        // Gathered, the tips follow the outline of the hero copy: out for the
        // headline, further in beside the menu above it and the button below.
        const besideCopy = smoothstep(0.06, 0.2, tipY) * (1 - smoothstep(0.57, 0.7, tipY))
        const open = resting + (W * (0.37 - 0.08 * besideCopy) - resting) * gather
        const clear = open + (W * (0.142 - 0.05 * narrow) - open) * tuck
        length = Math.min(length, clear / Math.max(cos, 0.1))

        // End of the page: stop on the edge of the V, or run past the centre line,
        // where each side is cut off against its mirror image without a seam.
        if (arriving > 0) {
          const corner = this.halfWidth * Math.abs(Math.sin(r.angle * RAD))
          const joined = smoothstep(0.97, 1, closing.across)
          const tip = (W / 2 + 12) * Math.min(1, closing.across) - corner
          const closed = ((tip + corner * 2.4 * joined) / Math.max(cos, 0.1)) * (1 + 0.03 * joined) * unfurl
          // Reach out only once nearly in line, so a turn never sweeps the text.
          const aligned = 1 - smoothstep(5, 16, Math.abs(r.angle - closing.angle))
          length += (closed - length) * arriving * aligned
        }
        return { r, y, length: Math.max(1, length) }
      })

      // Stacking follows direction: pointing down, lower ribbons sit in front;
      // pointing up, higher ones do. Neighbours swap only when nearly parallel.
      let depth = 0
      const order = placed.map((item, i) => {
        if (i > 0) depth += Math.sin(((placed[i - 1].r.angle + item.r.angle) / 2) * RAD)
        return { ...item, depth, index: i }
      })
      order.sort((a, b) => b.depth - a.depth)

      side.touched = f.still ? -1 : this.hitTest(order, sideIndex === 0 ? f.pointer.x : W - f.pointer.x, f.pointer, side.touched)

      order.forEach(({ r, y, length }, i) => {
        const k = sideIndex * COUNT + i
        this.shape.set([y, Math.cos(r.angle * RAD), Math.sin(r.angle * RAD), length * (1 + r.lift * 0.07)], k * 4)
        this.tone.set([r.phase, Math.min(1, r.shine), r.lift], k * 3)
      })
    })
    // Joined ribbons are one chevron: touching either half lifts both.
    if (arriving > 0.9) {
      const touched = Math.max(this.sides[0].touched, this.sides[1].touched)
      const hinge = -margin + this.sides[0].offset + touched * spacing
      if (touched >= 0 && this.closing(hinge, W, H).across > 0.97) {
        this.sides.forEach((side) => (side.touched = touched))
      }
    }
    this.settled = true
  }
}
