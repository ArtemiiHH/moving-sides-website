import { useEffect, useRef } from 'react'
import {
  animate,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useVelocity,
} from 'framer-motion'
import { COUNT, fragment, vertex } from './shader'
import { RibbonSimulation } from './simulation'
import { onGather, onPulse } from './pulse'

const MAX_DPR = 1.5
const STEP = 1 / 60

function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null

  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) {
      const logs = gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s))
      console.error('Ribbon shader failed:', logs, gl.getProgramInfoLog(program))
    }
    return null
  }
  gl.useProgram(program)

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'position')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  const at = (name: string) => gl.getUniformLocation(program, name)
  const u = {
    size: at('uSize'),
    dpr: at('uDpr'),
    time: at('uTime'),
    halfWidth: at('uHalfWidth'),
    maxReach: at('uMaxReach'),
    span: at('uSpan'),
    meet: at('uMeet'),
    logo: at('uLogo'),
    pointer: at('uPointer'),
    shape: at('uShape'),
    tone: at('uTone'),
  }

  return (sim: RibbonSimulation, width: number, height: number, time: number, x: number, y: number, quality: number) => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR) * quality
    const w = Math.round(width * dpr)
    const h = Math.round(height * dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    gl.uniform2f(u.size, width, height)
    gl.uniform1f(u.dpr, dpr)
    gl.uniform1f(u.time, time)
    gl.uniform1f(u.halfWidth, sim.halfWidth)
    gl.uniform1f(u.maxReach, sim.maxReach)
    gl.uniform1f(u.span, sim.span)
    gl.uniform1f(u.meet, sim.meet)
    gl.uniform1f(u.logo, sim.logo)
    gl.uniform3f(u.pointer, x, y, sim.pointerStrength)
    gl.uniform4fv(u.shape, sim.shape, 0, COUNT * 2 * 4)
    gl.uniform3fv(u.tone, sim.tone, 0, COUNT * 2 * 3)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

export function Ribbons() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const draw = useRef<ReturnType<typeof createRenderer>>(null)
  const sim = useRef<RibbonSimulation>(null)
  const pointer = useRef({ x: 0, y: 0, active: false })
  const lastStill = useRef('')
  const quality = useRef({ scale: 1, average: 16, frames: 0 })

  const still = useReducedMotion() ?? false
  const { scrollY } = useScroll()
  const smoothScroll = useSpring(scrollY, { stiffness: 140, damping: 28, mass: 0.6 })
  const velocity = useVelocity(smoothScroll)
  const intro = useMotionValue(0)

  useEffect(() => {
    const el = canvas.current!
    sim.current = new RibbonSimulation()
    const start = () => {
      draw.current = createRenderer(el)
      el.dataset.ready = String(!!draw.current)
      lastStill.current = ''
    }
    const lost = (e: Event) => {
      e.preventDefault()
      draw.current = null
    }
    start()

    const move = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY, active: true }
    }
    const leave = () => {
      pointer.current.active = false
    }
    const lift = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') leave()
    }
    el.addEventListener('webglcontextlost', lost)
    el.addEventListener('webglcontextrestored', start)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', move, { passive: true })
    window.addEventListener('pointerup', lift)
    window.addEventListener('pointercancel', leave)
    document.documentElement.addEventListener('pointerleave', leave)
    const offPulse = onPulse(() => sim.current?.pulse())
    const offGather = onGather((on) => {
      if (sim.current) sim.current.gathering = on
    })

    return () => {
      offPulse()
      offGather()
      el.removeEventListener('webglcontextlost', lost)
      el.removeEventListener('webglcontextrestored', start)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', move)
      window.removeEventListener('pointerup', lift)
      window.removeEventListener('pointercancel', leave)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])

  useEffect(() => {
    if (still) {
      intro.set(1)
      return
    }
    const controls = animate(intro, 1, { duration: 1.7, ease: [0.16, 1, 0.3, 1] })
    return () => controls.stop()
  }, [intro, still])

  useAnimationFrame((ms, delta) => {
    if (!draw.current || !sim.current) return
    const width = document.documentElement.clientWidth
    const height = canvas.current!.clientHeight
    const scroll = Math.max(0, still ? scrollY.get() : smoothScroll.get())

    if (still) {
      // Reduced motion: hold one frame and redraw only when the view changes.
      const key = `${width}x${height}@${Math.round(scroll)}`
      if (key === lastStill.current) return
      lastStill.current = key
    }

    const time = still ? 0 : (ms / 1000) % 3600

    // Drop resolution, not speed, when the GPU can't keep up.
    const q = quality.current
    if (!still && delta < 1000) {
      q.average += (delta - q.average) * 0.1
      if (++q.frames > 45 && q.average > 26 && q.scale > 0.5) {
        q.scale = Math.max(0.5, q.scale * 0.75)
        q.average = 16
        q.frames = 0
      }
    }

    // Fixed-size steps keep the springs stable and in real time at any frame rate.
    const elapsed = Math.min(delta / 1000, 0.25)
    const steps = Math.max(1, Math.round(elapsed / STEP))
    const frame = {
      dt: elapsed / steps,
      time,
      width,
      height,
      scrollY: scroll,
      maxScroll: document.documentElement.scrollHeight - window.innerHeight,
      scrollVelocity: still ? 0 : velocity.get(),
      intro: intro.get(),
      pointer: pointer.current,
      still,
    }
    for (let i = 0; i < steps; i++) sim.current.step(frame)
    draw.current(sim.current, width, height, time, pointer.current.x, pointer.current.y, q.scale)
  })

  return <canvas ref={canvas} className="ribbons" aria-hidden="true" />
}
