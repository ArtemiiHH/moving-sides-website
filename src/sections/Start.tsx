import { useState, type FormEvent } from 'react'
import { sendPulse } from '../ribbons/pulse'
import { Arrow } from '../Arrow'
import { GlowButton } from '../GlowButton'

export function Start() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'invalid' | 'done'>('idle')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setState('invalid')
      return
    }
    // TODO: send `email` to your signup endpoint here.
    setState('done')
    sendPulse()
  }

  return (
    <section className="start" id="start">
      <div className="start-copy">
        <h2>
          Take your <em>next</em> payment here.
        </h2>
        {state === 'done' ? (
          <p className="start-done" role="status">
            Got it. We'll use {email.trim()} to set up your account.
          </p>
        ) : (
          <form onSubmit={submit} noValidate>
            <label className="visually-hidden" htmlFor="email">
              Work email
            </label>
            <div className="start-field">
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@business.com"
                value={email}
                aria-invalid={state === 'invalid'}
                aria-describedby={state === 'invalid' ? 'email-error' : undefined}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setState('idle')
                }}
              />
              <GlowButton>
                Get started <Arrow />
              </GlowButton>
            </div>
            {state === 'invalid' && (
              <p className="start-error" id="email-error" role="alert">
                Enter a full email address, like you@business.com.
              </p>
            )}
          </form>
        )}
        <footer>© {new Date().getFullYear()} ClearCurrent</footer>
      </div>
    </section>
  )
}
