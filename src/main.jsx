import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'

// These pages have independent global styles and scroll handlers.
// A full-page navigation keeps each experience in its own document.
const view = new URLSearchParams(location.search).get('view')
if (view === 'tour' || view === 'motion') {
  const Page = lazy(view === 'tour' ? () => import('./tour.js') : () => import('./motion.jsx'))
  createRoot(document.getElementById('root')).render(
    <Suspense fallback={<p role="status">Loading C·FLOW…</p>}><Page /></Suspense>
  )
} else {
  import('./workspace.jsx')
}
