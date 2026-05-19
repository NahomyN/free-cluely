import { ToastProvider } from "./components/ui/toast"
import Queue from "./_pages/Queue"
import { ToastViewport } from "@radix-ui/react-toast"
import { useEffect, useRef, useState } from "react"
import Solutions from "./_pages/Solutions"
import { QueryClient, QueryClientProvider } from "react-query"

export type AppView = "queue" | "solutions"

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      cacheTime: Infinity
    }
  }
})

const App: React.FC = () => {
  const [view, setView] = useState<AppView>("queue")
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const clearScreenshotCache = () => {
      queryClient.setQueryData(["screenshots"], [])
      queryClient.invalidateQueries(["screenshots"])
    }

    const cleanupResetView = window.electronAPI.onResetView(() => {
      clearScreenshotCache()
      setView("queue")
    })
    const cleanupQueueCleared = window.electronAPI.onScreenshotQueueCleared(
      () => {
        clearScreenshotCache()
      }
    )

    return () => {
      cleanupResetView()
      cleanupQueueCleared()
    }
  }, [])

  // The ONLY place that reports window size. Previously Queue, Solutions and
  // this component each ran their own observer (plus a MutationObserver that
  // fired on every CSS animation tick) all pushing different heights into the
  // same setter — they fought each other and, with unconstrained screenshots,
  // grew the window without bound. One rAF-debounced observer on the outer
  // wrapper, send only when the integer height actually changes.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let frame = 0
    let lastHeight = -1

    const measure = () => {
      frame = 0
      const next = Math.ceil(el.scrollHeight)
      if (next === lastHeight) return
      lastHeight = next
      window.electronAPI?.updateContentDimensions({
        width: el.scrollWidth,
        height: next
      })
    }

    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(measure)
    }

    const resizeObserver = new ResizeObserver(schedule)
    resizeObserver.observe(el)
    schedule()

    return () => {
      if (frame) cancelAnimationFrame(frame)
      resizeObserver.disconnect()
    }
  }, [])

  return (
    // Transparent gutter: gives the soft shadow + rounded corners room to
    // breathe inside the frameless window instead of being clipped.
    <div ref={containerRef} className="inline-block p-4 align-top">
      <div className="hud-shell w-[404px]">
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            {view === "queue" ? (
              <Queue setView={setView} />
            ) : (
              <Solutions setView={setView} />
            )}
            <ToastViewport />
          </ToastProvider>
        </QueryClientProvider>
      </div>
    </div>
  )
}

export default App
