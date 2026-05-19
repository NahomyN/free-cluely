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
    const cleanupQueueCleared = window.electronAPI.onScreenshotQueueCleared(() => {
      clearScreenshotCache()
    })

    return () => {
      cleanupResetView()
      cleanupQueueCleared()
    }
  }, [])

  useEffect(() => {
    if (!containerRef.current) return

    const updateHeight = () => {
      if (!containerRef.current) return
      window.electronAPI?.updateContentDimensions({
        width: containerRef.current.scrollWidth,
        height: containerRef.current.scrollHeight
      })
    }

    const resizeObserver = new ResizeObserver(updateHeight)
    resizeObserver.observe(containerRef.current)
    updateHeight()

    const mutationObserver = new MutationObserver(updateHeight)
    mutationObserver.observe(containerRef.current, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    })

    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    }
  }, [view])

  return (
    <div ref={containerRef} className="min-h-0">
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
  )
}

export default App
