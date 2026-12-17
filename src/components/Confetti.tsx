import { useEffect, useRef } from 'react'

interface ConfettiProps {
  active: boolean
  intensity?: 'low' | 'medium' | 'high' | 'mega' | 'jackpot' | 'ultra'
}

export function Confetti({ active, intensity = 'medium' }: ConfettiProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!active || !containerRef.current) return
    // Web Animations hören nicht auf die CSS-Regel für reduzierte Bewegung.
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    const container = containerRef.current
    const colors = ['#FFD700', '#FFA500', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DFE6E9']
    const shapes = ['circle', 'square', 'triangle']
    
    const particleCount = 
      intensity === 'low' ? 20 :
      intensity === 'medium' ? 40 :
      intensity === 'high' ? 60 :
      intensity === 'jackpot' ? 150 :
      intensity === 'ultra' ? 250 :
      100

    const particles: HTMLDivElement[] = []

    for (let i = 0; i < particleCount; i++) {
      const particle = document.createElement('div')
      const color = colors[Math.floor(Math.random() * colors.length)] ?? ''
      const shape = shapes[Math.floor(Math.random() * shapes.length)]
      const size = Math.random() * 10 + 5
      const startX = Math.random() * 100
      const endX = startX + (Math.random() - 0.5) * 50
      const rotation = Math.random() * 720 - 360
      const duration = Math.random() * 1 + 1.5

      particle.style.position = 'absolute'
      particle.style.width = `${size}px`
      particle.style.height = `${size}px`
      particle.style.backgroundColor = color
      particle.style.left = `${startX}%`
      particle.style.top = '0%'
      particle.style.pointerEvents = 'none'
      particle.style.zIndex = '50'
      
      if (shape === 'circle') {
        particle.style.borderRadius = '50%'
      } else if (shape === 'triangle') {
        particle.style.clipPath = 'polygon(50% 0%, 0% 100%, 100% 100%)'
      }

      particle.animate([
        {
          transform: 'translateY(0) translateX(0) rotate(0deg)',
          opacity: 1
        },
        {
          transform: `translateY(100vh) translateX(${endX - startX}vw) rotate(${rotation}deg)`,
          opacity: 0
        }
      ], {
        duration: duration * 1000,
        easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'
      })

      container.appendChild(particle)
      particles.push(particle)

      setTimeout(() => {
        particle.remove()
      }, duration * 1000)
    }

    return () => {
      particles.forEach(p => p.remove())
    }
  }, [active, intensity])

  if (!active) return null

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 pointer-events-none z-50"
      style={{ overflow: 'hidden' }}
    />
  )
}
