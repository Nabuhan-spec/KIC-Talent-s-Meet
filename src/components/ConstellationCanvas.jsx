import { useEffect, useRef } from 'react'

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
    let lastFrame = 0

    const resize = () => {
      const bounds = hero.getBoundingClientRect()
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
      width = bounds.width
      height = bounds.height
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

      const count = compactLayout.matches ? 24 : Math.min(58, Math.round(width / 22))
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.25 + 0.65,
        speedX: (Math.random() - 0.5) * 0.16,
        speedY: (Math.random() - 0.5) * 0.14,
        phase: Math.random() * Math.PI * 2,
      }))
      draw(0, false)
    }

    const draw = (time, animate) => {
      context.clearRect(0, 0, width, height)
      const delta = animate ? Math.min((time - lastFrame) / 16.67, 2) : 0
      lastFrame = time

      for (let i = 0; i < particles.length; i += 1) {
        const particle = particles[i]
        if (animate) {
          particle.x = (particle.x + particle.speedX * delta + width) % width
          particle.y = (particle.y + particle.speedY * delta + height) % height
        }

        const cursorDistance = pointer.active
          ? Math.hypot(particle.x - pointer.x, particle.y - pointer.y)
          : Infinity
        const highlighted = cursorDistance < 120
        const opacity = 0.28 + (highlighted ? 0.35 : 0) +
          (animate ? (Math.sin(time * 0.0007 + particle.phase) + 1) * 0.1 : 0)

        for (let j = i + 1; j < particles.length; j += 1) {
          const neighbor = particles[j]
          const distance = Math.hypot(particle.x - neighbor.x, particle.y - neighbor.y)
          if (distance < 112) {
            context.beginPath()
            context.moveTo(particle.x, particle.y)
            context.lineTo(neighbor.x, neighbor.y)
            context.strokeStyle = `rgba(157, 190, 207, ${(1 - distance / 112) * 0.2})`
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

    const animate = (time) => {
      if (!visible || document.hidden) {
        frameId = 0
        return
      }
      draw(time, true)
      frameId = window.requestAnimationFrame(animate)
    }

    const startAnimation = () => {
      if (frameId || reducedMotion.matches || !visible || document.hidden) return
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
    }

    const clearPointer = () => {
      pointer.active = false
    }

    const handleVisibilityChange = () => {
      if (document.hidden) stopAnimation()
      else startAnimation()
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
      hero.removeEventListener('pointermove', handlePointerMove)
      hero.removeEventListener('pointerleave', clearPointer)
      observer?.disconnect()
    }
  }, [])

  return <canvas className="iqdam-constellation" ref={canvasRef} aria-hidden="true" />
}
