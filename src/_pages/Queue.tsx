import React, { useState, useEffect, useRef } from "react"
import { useQuery } from "react-query"
import ScreenshotQueue from "../components/Queue/ScreenshotQueue"
import {
  Toast,
  ToastTitle,
  ToastDescription,
  ToastVariant,
  ToastMessage,
} from "../components/ui/toast"
import QueueCommands from "../components/Queue/QueueCommands"
import { SubmitConfirmModal } from "../components/SubmitConfirmModal"
import { SettingsPanel } from "../components/SettingsPanel"

interface QueueProps {
  setView: React.Dispatch<React.SetStateAction<"queue" | "solutions" | "debug">>
}

const Queue: React.FC<QueueProps> = ({ setView }) => {
  const [toastOpen, setToastOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<ToastMessage>({
    title: "",
    description: "",
    variant: "neutral",
  })

  const [isTooltipVisible, setIsTooltipVisible] = useState(false)
  const [tooltipHeight, setTooltipHeight] = useState(0)
  const contentRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)

  const [patientLabel, setPatientLabel] = useState("")
  const [chiefComplaint, setChiefComplaint] = useState("")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)

  // Refs so the global-shortcut listener (registered once) reads fresh state.
  const patientLabelRef = useRef(patientLabel)
  const chiefComplaintRef = useRef(chiefComplaint)
  const screenshotCountRef = useRef(0)
  useEffect(() => { patientLabelRef.current = patientLabel }, [patientLabel])
  useEffect(() => { chiefComplaintRef.current = chiefComplaint }, [chiefComplaint])



  const queryResult = useQuery<Array<{ path: string; preview: string }>, Error>(
    ["screenshots"],
    async () => {
      try {
        return await window.electronAPI.getScreenshots()
      } catch (error) {
        console.error("Error loading screenshots:", error)
        showToast("Error", "Failed to load screenshots", "error")
        return []
      }
    },
    {
      staleTime: Infinity,
      cacheTime: Infinity,
      refetchOnWindowFocus: true,
      refetchOnMount: true,
    },
  )
  const screenshots = queryResult.data ?? []
  const refetch = queryResult.refetch
  useEffect(() => { screenshotCountRef.current = screenshots.length }, [screenshots.length])

  const showToast = (title: string, description: string, variant: ToastVariant) => {
    setToastMessage({ title, description, variant })
    setToastOpen(true)
  }

  const handleDeleteScreenshot = async (index: number) => {
    const target = screenshots[index]
    try {
      const response = await window.electronAPI.deleteScreenshot(target.path)
      if (response.success) {
        refetch()
      } else {
        showToast("Error", "Failed to delete screenshot", "error")
      }
    } catch (error) {
      console.error("Error deleting screenshot:", error)
    }
  }

  useEffect(() => {
    const updateDimensions = () => {
      if (contentRef.current) {
        let contentHeight = contentRef.current.scrollHeight
        const contentWidth = contentRef.current.scrollWidth
        if (isTooltipVisible) contentHeight += tooltipHeight
        window.electronAPI.updateContentDimensions({
          width: contentWidth,
          height: contentHeight,
        })
      }
    }

    const resizeObserver = new ResizeObserver(updateDimensions)
    if (contentRef.current) resizeObserver.observe(contentRef.current)
    updateDimensions()

    const cleanupFunctions = [
      window.electronAPI.onScreenshotTaken(() => refetch()),
      window.electronAPI.onResetView(() => {
        refetch()
        setPatientLabel("")
        setChiefComplaint("")
      }),
      window.electronAPI.onSolutionError((error: string) => {
        showToast("Submission Failed", error || "Unknown error", "error")
      }),
      window.electronAPI.onProcessingNoScreenshots(() => {
        showToast("No Screenshots", "Add screenshots before submitting.", "neutral")
      }),
      window.electronAPI.onSubmitShortcut(() => {
        if (
          screenshotCountRef.current > 0 &&
          patientLabelRef.current.trim() &&
          chiefComplaintRef.current.trim()
        ) {
          setConfirmOpen(true)
        } else {
          showToast(
            "Cannot submit",
            "Add screenshots, patient, and chief complaint first.",
            "neutral",
          )
        }
      }),
    ]

    return () => {
      resizeObserver.disconnect()
      cleanupFunctions.forEach((cleanup) => cleanup())
    }
  }, [isTooltipVisible, tooltipHeight])

  const handleTooltipVisibilityChange = (visible: boolean, height: number) => {
    setIsTooltipVisible(visible)
    setTooltipHeight(height)
  }

  const handleSubmit = () => setConfirmOpen(true)

  const handleConfirmedSubmit = async () => {
    setConfirmOpen(false)
    setView("solutions")
    await window.electronAPI.submitBatch({
      chiefComplaint: chiefComplaint.trim(),
      patientLabel: patientLabel.trim(),
    })
  }

  return (
    <div
      ref={barRef}
      style={{ position: "relative", width: "100%", pointerEvents: "auto" }}
      className="select-none"
    >
      <div className="bg-transparent w-full">
        <div ref={contentRef} className="px-2 py-1">
          <Toast
            open={toastOpen}
            onOpenChange={setToastOpen}
            variant={toastMessage.variant}
            duration={3000}
          >
            <ToastTitle>{toastMessage.title}</ToastTitle>
            <ToastDescription>{toastMessage.description}</ToastDescription>
          </Toast>

          <div className="w-fit">
            <QueueCommands
              screenshots={screenshots}
              onTooltipVisibilityChange={handleTooltipVisibilityChange}
              onChatToggle={() => {}}
              onSettingsToggle={() => setIsSettingsOpen((v) => !v)}
            />
          </div>

          <div className="mt-3 flex flex-col gap-2 p-3 rounded-lg bg-black/40 backdrop-blur-md border border-white/10">
            <input
              type="text"
              value={patientLabel}
              onChange={(e) => setPatientLabel(e.target.value)}
              placeholder="Patient name or MRN"
              className="bg-white/5 text-white px-3 py-2 rounded text-sm outline-none focus:bg-white/10"
            />
            <input
              type="text"
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="Chief complaint or page text"
              className="bg-white/5 text-white px-3 py-2 rounded text-sm outline-none focus:bg-white/10"
            />
            <div className="flex items-center justify-between text-xs text-white/60">
              <span>{screenshots.length} screenshot{screenshots.length === 1 ? "" : "s"} in batch</span>
              <button
                onClick={handleSubmit}
                disabled={
                  screenshots.length === 0 ||
                  !patientLabel.trim() ||
                  !chiefComplaint.trim()
                }
                className="px-4 py-1.5 bg-blue-600 rounded hover:bg-blue-700 disabled:bg-zinc-700 disabled:cursor-not-allowed text-white text-sm"
              >
                Submit batch
              </button>
            </div>
          </div>

          {screenshots.length > 0 && (
            <div className="mt-3">
              <ScreenshotQueue
                isLoading={false}
                screenshots={screenshots}
                onDeleteScreenshot={handleDeleteScreenshot}
              />
            </div>
          )}

          {isSettingsOpen && (
            <div className="mt-3">
              <SettingsPanel onClose={() => setIsSettingsOpen(false)} />
            </div>
          )}
        </div>
      </div>

      <SubmitConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        patientLabel={patientLabel.trim()}
        chiefComplaint={chiefComplaint.trim()}
        screenshotCount={screenshots.length}
        onConfirm={handleConfirmedSubmit}
      />
    </div>
  )
}

export default Queue
