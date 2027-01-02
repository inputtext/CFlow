import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export default function EngineSignal({ compact = false }) {
  const host = useRef(null)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.to('.signal-point', {
        strokeDashoffset: -99,
        ease: 'none',
        ...(compact ? { duration: 2, repeat: -1, yoyo: true } :
          { scrollTrigger: { trigger: host.current, start: 'top 85%', end: 'bottom 20%', scrub: true } }),
      })
    }, host)
    return () => ctx.revert()
  }, [compact])

  const wire = 'M24 50 H38 Q50 50 50 38 V32 Q50 20 62 20 H80 V80 H62 Q50 80 50 68 V62 Q50 50 38 50 H24'
  return (
    <svg ref={host} viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" stroke="#171717" strokeWidth="2" fill="none">
      <path d={wire} />
      <circle cx="24" cy="50" r="10" fill="#b9d7ff" />
      <rect x="70" y="10" width="20" height="20" rx="5" fill="#ffe3a3" />
      <rect x="70" y="70" width="20" height="20" rx="5" fill="#c9f4df" />
      <path className="signal-point" d={wire} pathLength="100" strokeWidth="6" strokeLinecap="round" strokeDasharray="1 100" />
    </svg>
  )
}
