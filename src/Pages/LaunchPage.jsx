import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './LaunchPage.css'

const VALUES = ['COURAGE', 'KNOWLEDGE', 'VALUES', 'PURPOSE']
const PARTICLES = Array.from({ length: 42 }, (_, index) => ({
  left: `${(index * 37 + 11) % 100}%`,
  top: `${(index * 61 + 17) % 100}%`,
  '--particle-delay': `${(index % 12) * -0.8}s`,
  '--particle-duration': `${6 + (index % 8)}s`,
  '--particle-drift': `${((index % 7) - 3) * 9}px`,
}))

export default function LaunchPage() {
  const navigate = useNavigate()
  const [phase, setPhase] = useState('ready')
  const [sequenceStage, setSequenceStage] = useState(0)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [controlMessage, setControlMessage] = useState('')
  const timers = useRef([])

  const clearSequenceTimers = () => {
    timers.current.forEach(window.clearTimeout)
    timers.current = []
  }

  useEffect(() => () => clearSequenceTimers(), [])

  const playLaunchSound = () => {
    if (!soundEnabled) return

    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) {
      setControlMessage('Sound is unavailable in this browser.')
      return
    }

    try {
      const context = new AudioContext()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const now = context.currentTime

      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(82, now)
      oscillator.frequency.exponentialRampToValueAtTime(246, now + 2.2)
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.3)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(now)
      oscillator.stop(now + 2.9)
      oscillator.onended = () => context.close()
    } catch (error) {
      console.error('Unable to play the launch sound:', error)
      setControlMessage('Sound could not be played.')
    }
  }

  const beginLaunch = () => {
    if (phase !== 'ready') return

    setControlMessage('')
    setPhase('launching')
    setSequenceStage(0)
    playLaunchSound()

    ;[650, 1550, 2450, 3350, 4150].forEach((delay, index) => {
      timers.current.push(window.setTimeout(() => setSequenceStage(index + 1), delay))
    })
    timers.current.push(window.setTimeout(() => setPhase('live'), 5600))
  }

  const skipAnimation = () => {
    if (phase !== 'launching') return
    clearSequenceTimers()
    setPhase('live')
  }

  const restart = () => {
    clearSequenceTimers()
    setSequenceStage(0)
    setControlMessage('')
    setPhase('ready')
  }

  const toggleFullscreen = async () => {
    setControlMessage('')
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await document.documentElement.requestFullscreen()
      }
    } catch (error) {
      console.error('Unable to change fullscreen mode:', error)
      setControlMessage('Fullscreen is unavailable. Use your browser controls instead.')
    }
  }

  return (
    <main className={`launch-experience launch-experience--${phase}`}>
      <div className="launch-experience__backdrop" aria-hidden="true">
        <div className="launch-experience__glow launch-experience__glow--one" />
        <div className="launch-experience__glow launch-experience__glow--two" />
        <div className="launch-experience__horizon" />
        {PARTICLES.map((style, index) => (
          <span className="launch-particle" key={index} style={style} />
        ))}
      </div>

      <div className="launch-experience__controls" aria-label="Presentation controls">
        <button
          type="button"
          className="launch-control"
          onClick={() => setSoundEnabled((enabled) => !enabled)}
          aria-pressed={soundEnabled}
        >
          <span aria-hidden="true">{soundEnabled ? '◖))' : '◖×'}</span>
          Sound {soundEnabled ? 'on' : 'off'}
        </button>
        <button type="button" className="launch-control" onClick={toggleFullscreen}>
          <span aria-hidden="true">⛶</span>
          Fullscreen
        </button>
      </div>

      <div className="launch-experience__light-wash" aria-hidden="true" />

      {phase !== 'live' ? (
        <section className="launch-stage" aria-label="IQDAM inauguration">
          <div className="launch-stage__identity">
            <div className="launch-stage__logo-wrap">
              <span className="launch-stage__logo-aura" aria-hidden="true" />
              <img src="/iqdam-symbol.png" alt="IQDAM" className="launch-stage__logo" />
            </div>
            <p className="launch-stage__wordmark">IQDAM</p>
            <p className="launch-stage__edition">KIC TALENTS MEET · 2026</p>
          </div>

          <div className="launch-stage__message">
            <p className="launch-stage__intro">A NEW JOURNEY IS ABOUT TO BEGIN.</p>
            <p className={`launch-stage__tagline ${sequenceStage > 0 ? 'is-visible' : ''}`}>
              PROGRESS WITH PURPOSE
            </p>
            <div className="launch-stage__values" aria-live="polite">
              {VALUES.map((value, index) => (
                <span
                  className={sequenceStage > index + 1 ? 'is-visible' : ''}
                  key={value}
                  aria-hidden={sequenceStage <= index + 1}
                >
                  {value}
                </span>
              ))}
            </div>
          </div>

          <div className="launch-stage__action-area">
            <button
              type="button"
              className={`launch-action ${phase === 'launching' ? 'is-bursting' : ''}`}
              onClick={beginLaunch}
              disabled={phase !== 'ready'}
            >
              <span className="launch-action__label">LAUNCH IQDAM</span>
              <span className="launch-action__burst" aria-hidden="true" />
            </button>
            {phase === 'ready' ? (
              <p className="launch-stage__instruction">Click to begin the official inauguration.</p>
            ) : (
              <button type="button" className="launch-skip" onClick={skipAnimation}>
                Skip animation <span aria-hidden="true">↗</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="launch-live" aria-live="polite">
          <img src="/iqdam-symbol.png" alt="IQDAM" className="launch-live__logo" />
          <p className="launch-live__eyebrow">A NEW CHAPTER BEGINS</p>
          <h1>IQDAM IS NOW LIVE.</h1>
          <p className="launch-live__tagline">PROGRESS WITH PURPOSE</p>
          <div className="launch-live__actions">
            <button type="button" className="launch-live__enter" onClick={() => navigate('/')}>
              Enter Website <span aria-hidden="true">↗</span>
            </button>
            <button type="button" className="launch-live__replay" onClick={restart}>
              Replay inauguration
            </button>
          </div>
        </section>
      )}

      {controlMessage && (
        <p className="launch-experience__notice" role="status">{controlMessage}</p>
      )}

      <p className="launch-experience__signature">KARNATAKA ISLAMIC ACADEMY</p>
    </main>
  )
}
