import { useEffect, useRef } from 'react'

const introDuration = 3900

const easeInOut = (value) => {
  const progress = Math.max(0, Math.min(1, value))
  return progress * progress * (3 - 2 * progress)
}

export default function ConstellationCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    const hero = canvas?.parentElement
    if (!canvas || !context || !hero) return undefined

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const compactLayout = window.matchMedia('(max-width: 760px)')
    const pointer = { x: 0, y: 0, active: false }
    let particles = []
    let width = 0
    let height = 0
    let frameId = 0
    let visible = true
    let introStartedAt = 0
    let introComplete = reducedMotion.matches
    let lastFrame = 0

    const resize = () => {
      const bounds = hero.getBoundingClientRect()
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
      width = bounds.width
      height = bounds.height
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

      const titleBounds = hero.querySelector('.iqdam-hero__title')?.getBoundingClientRect()
      const centerX = titleBounds ? titleBounds.left - bounds.left + titleBounds.width / 2 : width / 2
      const centerY = titleBounds ? titleBounds.top - bounds.top + titleBounds.height / 2 : height / 2
      const radiusX = Math.min((titleBounds?.width || width * 0.6) * 0.58, width * 0.46)
      const radiusY = Math.min((titleBounds?.height || height * 0.2) * 1.05, height * 0.42)
      const count = compactLayout.matches ? 18 : Math.min(48, Math.round(width / 26))

      particles = Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2
        const radius = 0.88 + Math.random() * 0.24
        const homeX = Math.random() * width
        const homeY = Math.random() * height

        return {
          x: homeX,
          y: homeY,
          homeX,
          homeY,
          targetX: centerX + Math.cos(angle) * radiusX * radius,
          targetY: centerY + Math.sin(angle) * radiusY * radius,
          radius: Math.random() * 1.1 + 0.65,
          speedX: (Math.random() - 0.5) * 0.08,
          speedY: (Math.random() - 0.5) * 0.07,
          phase: Math.random() * Math.PI * 2,
        }
      })
      draw(0, false)
    }

    const draw = (time, animate) => {
      context.clearRect(0, 0, width, height)
      const delta = animate ? Math.min((time - lastFrame) / 16.67, 2) : 0
      lastFrame = time

      const elapsed = introStartedAt ? time - introStartedAt : 0
      const gather = animate
        ? easeInOut((elapsed - 700) / 1050) * (1 - easeInOut((elapsed - 2250) / 1400))
        : 0

      for (let i = 0; i < particles.length; i += 1) {
        const particle = particles[i]
        if (animate) {
          particle.homeX = (particle.homeX + particle.speedX * delta + width) % width
          particle.homeY = (particle.homeY + particle.speedY * delta + height) % height
        }
        particle.x = particle.homeX + (particle.targetX - particle.homeX) * gather
        particle.y = particle.homeY + (particle.targetY - particle.homeY) * gather

        const cursorDistance = pointer.active
          ? Math.hypot(particle.x - pointer.x, particle.y - pointer.y)
          : Infinity
        const highlighted = cursorDistance < 120
        const opacity = 0.24 + (highlighted ? 0.35 : 0) + gather * 0.2 +
          (animate ? (Math.sin(time * 0.0007 + particle.phase) + 1) * 0.07 : 0)

        for (let j = i + 1; j < particles.length; j += 1) {
          const neighbor = particles[j]
          const distance = Math.hypot(particle.x - neighbor.x, particle.y - neighbor.y)
          if (distance < 112) {
            context.beginPath()
            context.moveTo(particle.x, particle.y)
            context.lineTo(neighbor.x, neighbor.y)
            context.strokeStyle = `rgba(157, 190, 207, ${(1 - distance / 112) * (0.18 + gather * 0.15)})`
            context.lineWidth = 0.6
            context.stroke()
          }
        }

        if (highlighted) {
          context.beginPath()
          context.moveTo(particle.x, particle.y)
          context.lineTo(pointer.x, pointer.y)
          context.strokeStyle = `rgba(101, 213, 232, ${(1 - cursorDistance / 120) * 0.28})`
          context.lineWidth = 0.7
          context.stroke()
        }

        context.beginPath()
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        context.fillStyle = `rgba(220, 229, 228, ${opacity})`
        context.fill()
        if (highlighted) {
          context.beginPath()
          context.arc(particle.x, particle.y, particle.radius + 3, 0, Math.PI * 2)
          context.fillStyle = `rgba(101, 213, 232, ${(1 - cursorDistance / 120) * 0.12})`
          context.fill()
        }
      }
    }

    const drawStaticFrame = () => {
      if (frameId || !visible || document.hidden) return
      frameId = window.requestAnimationFrame((time) => {
        frameId = 0
        draw(time, false)
      })
    }

    const animate = (time) => {
      frameId = 0
      if (!visible || document.hidden) return

      if (!introStartedAt) introStartedAt = time
      draw(time, true)
      if (time - introStartedAt < introDuration && !reducedMotion.matches) {
        frameId = window.requestAnimationFrame(animate)
      } else {
        introComplete = true
        draw(time, false)
      }
    }

    const startAnimation = () => {
      if (frameId || introComplete || reducedMotion.matches || !visible || document.hidden) return
      frameId = window.requestAnimationFrame(animate)
    }

    const stopAnimation = () => {
      if (!frameId) return
      window.cancelAnimationFrame(frameId)
      frameId = 0
    }

    const handlePointerMove = (event) => {
      const bounds = hero.getBoundingClientRect()
      pointer.x = event.clientX - bounds.left
      pointer.y = event.clientY - bounds.top
      pointer.active = true
      if (introComplete) drawStaticFrame()
    }

    const clearPointer = () => {
      pointer.active = false
      if (introComplete) drawStaticFrame()
    }

    const handleVisibilityChange = () => {
      if (document.hidden) stopAnimation()
      else startAnimation()
    }

    const handleMotionPreferenceChange = () => {
      if (reducedMotion.matches) {
        stopAnimation()
        introComplete = true
        draw(performance.now(), false)
      } else {
        startAnimation()
      }
    }
    const addMotionChangeListener = () => {
      if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', handleMotionPreferenceChange)
      else reducedMotion.addListener(handleMotionPreferenceChange)
    }
    const removeMotionChangeListener = () => {
      if (reducedMotion.removeEventListener) reducedMotion.removeEventListener('change', handleMotionPreferenceChange)
      else reducedMotion.removeListener(handleMotionPreferenceChange)
    }

    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        if (visible) startAnimation()
        else stopAnimation()
      })
      : null

    resize()
    window.addEventListener('resize', resize, { passive: true })
    document.addEventListener('visibilitychange', handleVisibilityChange)
    addMotionChangeListener()
    observer?.observe(hero)
    if (!reducedMotion.matches && !compactLayout.matches) {
      hero.addEventListener('pointermove', handlePointerMove, { passive: true })
      hero.addEventListener('pointerleave', clearPointer)
    }
    startAnimation()

    return () => {
      stopAnimation()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      removeMotionChangeListener()
      hero.removeEventListener('pointermove', handlePointerMove)
      hero.removeEventListener('pointerleave', clearPointer)
      observer?.disconnect()
    }
  }, [])

  return <canvas className="iqdam-constellation" ref={canvasRef} aria-hidden="true" />
}
