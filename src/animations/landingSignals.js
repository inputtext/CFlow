import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import EngineSignal from './EngineSignal.jsx'

function MicroSignal({ label }) {
  return createElement(
    'div',
    { className: 'landing-micro-lottie', 'aria-hidden': 'true', title: label },
    createElement(EngineSignal, { compact: true })
  )
}

(() => {
  let mounted = false

  const mount = () => {
    if (mounted) return
    const landing = document.querySelector('.landing')
    if (!landing) return
    mounted = true

    const capabilityCard = landing.querySelector('.capability-system__card:first-child')
    if (capabilityCard && !capabilityCard.querySelector('.landing-micro-lottie-host')) {
      const host = document.createElement('span')
      host.className = 'landing-micro-lottie-host'
      capabilityCard.appendChild(host)
      createRoot(host).render(createElement(MicroSignal, { label: 'Program state animation' }))
    }

    const previewSignal = landing.querySelector('.preview-window__signal')
    if (previewSignal && !previewSignal.querySelector('.landing-micro-lottie-host')) {
      const host = document.createElement('span')
      host.className = 'landing-micro-lottie-host'
      previewSignal.insertBefore(host, previewSignal.firstChild)
      createRoot(host).render(createElement(MicroSignal, { label: 'Execution state animation' }))
    }
  }

  const waitForLanding = () => {
    if (document.querySelector('.landing')) mount()
    else requestAnimationFrame(waitForLanding)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', waitForLanding, { once: true })
  else waitForLanding()
})()
