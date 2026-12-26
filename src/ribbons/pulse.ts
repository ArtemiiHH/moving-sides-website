const bus = new EventTarget()

/** Send a wave of colour through the ribbons, e.g. when a payment lands. */
export const sendPulse = () => bus.dispatchEvent(new Event('pulse'))

export const onPulse = (fn: () => void) => {
  bus.addEventListener('pulse', fn)
  return () => bus.removeEventListener('pulse', fn)
}

/** Draw the ribbons in towards the centre, e.g. while the main button is hovered. */
export const gather = (on: boolean) => bus.dispatchEvent(new CustomEvent('gather', { detail: on }))

export const onGather = (fn: (on: boolean) => void) => {
  const listener = (e: Event) => fn((e as CustomEvent<boolean>).detail)
  bus.addEventListener('gather', listener)
  return () => bus.removeEventListener('gather', listener)
}
