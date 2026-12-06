import { AnimatePresence, motion } from 'framer-motion'
import { lazy, Suspense, useState, type ComponentType } from 'react'
import { AppStoreProvider, useStore } from '@/store/AppStore'
import { ToastProvider } from '@/components/ui/Toast'
import { Sidebar } from '@/components/navigation/Sidebar'
import { SettingsDialog } from '@/components/navigation/SettingsDialog'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'
import { Logo } from '@/components/navigation/Logo'
import { ImageCredits } from '@/components/food/ImageCredits'
import { useRoute, type RouteId } from '@/hooks/useRoute'

const PAGES: Record<RouteId, ComponentType> = {
  home: lazy(() => import('@/pages/Home')),
  bento: lazy(() => import('@/pages/BentoStudio')),
  breakfast: lazy(() => import('@/pages/Breakfast')),
  fridge: lazy(() => import('@/pages/Refrigerator')),
  grocery: lazy(() => import('@/pages/Grocery')),
  cook: lazy(() => import('@/pages/Cook')),
  planner: lazy(() => import('@/pages/Planner')),
  nutrition: lazy(() => import('@/pages/Nutrition')),
  archive: lazy(() => import('@/pages/Archive')),
}

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
      <div className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="h-2.5 w-2.5 rounded-full bg-tomato" animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.12 }} />
        ))}
      </div>
    </div>
  )
}

function Shell() {
  const { route } = useRoute()
  const { status, error } = useStore()
  const [settings, setSettings] = useState(false)
  const [credits, setCredits] = useState(false)
  const Page = PAGES[route]

  if (status === 'loading')
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          <Logo />
        </motion.div>
        <PageLoader />
      </div>
    )

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar active={route} onOpenSettings={() => setSettings(true)} />
      <main className="min-w-0 flex-1">
        {error && (
          <div className="border-b border-tomato/30 bg-tomato-soft px-6 py-2 text-sm text-tomato-deep" role="alert">
            {error}
          </div>
        )}
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-12 lg:py-10">
          <ErrorBoundary resetKey={route}>
            <Suspense fallback={<PageLoader />}>
              <AnimatePresence mode="wait">
                <motion.div key={route} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                  <Page />
                </motion.div>
              </AnimatePresence>
            </Suspense>
          </ErrorBoundary>
          <footer className="mt-16 flex flex-col gap-2 border-t border-beige pt-6 text-xs text-muted sm:flex-row sm:justify-between">
            <span>6AMBOX — your everyday food studio. Nutrition values are estimates based on USDA FoodData Central reference data; not medical advice.</span>
            <span className="flex items-center gap-3">
              <button type="button" onClick={() => setCredits(true)} className="underline decoration-dotted underline-offset-2 hover:text-tomato">Image credits</button>
              <span className="font-jp">毎朝、六時の台所から。</span>
            </span>
          </footer>
        </div>
      </main>
      <SettingsDialog open={settings} onClose={() => setSettings(false)} />
      <ImageCredits open={credits} onClose={() => setCredits(false)} />
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <AppStoreProvider>
        <Shell />
      </AppStoreProvider>
    </ToastProvider>
  )
}
