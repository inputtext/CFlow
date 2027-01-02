import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'

// These pages have independent global styles and scroll handlers.
// A full-page navigation keeps each experience in its own document.
const params = new URLSearchParams(location.search)
const view = params.get('view')
if (location.pathname === '/auth' || params.has('language')) {
  import('./workspace.jsx')
} else {
  const Page = lazy(view === 'tour' ? () => import('./tour.js')
    : view === 'motion' ? () => import('./motion.jsx')
    : () => import('./components/BlackLanding.jsx'))
  createRoot(document.getElementById('root')).render(
    <Suspense fallback={<p role="status">Loading C·FLOW…</p>}><Page /></Suspense>
  )
}
