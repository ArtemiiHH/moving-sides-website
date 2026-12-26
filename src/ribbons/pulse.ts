const bus = new EventTarget()

/** Send a wave of colour through the ribbons, e.g. when a payment lands. */
export const sendPulse = () => bus.dispatchEvent(new Event('pulse'))

export const onPulse = (fn: () => void) => {
  bus.addEventListener('pulse', fn)
  return () => bus.removeEventListener('pulse', fn)
}
