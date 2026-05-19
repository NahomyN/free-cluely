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
import type { AppView } from "../App"

interface QueueProps {
  setView: React.Dispatch<React.SetStateAction<AppView>>
}

const Queue: React.FC<QueueProps> = ({ setView }) => {
  const [toastOpen, setToastOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<ToastMessage>({
    title: "",
    description: "",
    variant: "neutral",
  })

  const [patientLabel, setPatientLabel] = useState("")
  const [chiefComplaint, setChiefComplaint] = useState("")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)

  // Refs so the global-shortcut listener (registered once) reads fresh state.
  const patientLabelRef = useRef(patientLabel)
  const chiefComplaintRef = useRef(chiefComplaint)
  const screenshotCountRef = useRef(0)
  useEffect(() => {
    patientLabelRef.current = patientLabel
  }, [patientLabel])
  useEffect(() => {
    chiefComplaintRef.current = chiefComplaint
  }, [chiefComplaint])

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
  useEffect(() => {
    screenshotCountRef.current = screenshots.length
  }, [screenshots.length])

  const showToast = (
    title: string,
    description: string,
    variant: ToastVariant,
  ) => {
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

  // IPC subscriptions only. Window sizing is owned solely by App.tsx now —
  // no ResizeObserver here (three competing observers were the growth bug).
  useEffect(() => {
    const cleanupFunctions = [
      window.electronAPI.onScreenshotTaken(() => refetch()),
      window.electronAPI.onResetView(() => {
        refetch()
        setPatientLabel("")
        setChiefComplaint("")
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
      cleanupFunctions.forEach((cleanup) => cleanup())
    }
  }, [])

  const handleSubmit = () => setConfirmOpen(true)

  const handleConfirmedSubmit = async () => {
    setConfirmOpen(false)
    setView("solutions")
    await window.electronAPI.submitBatch({
      chiefComplaint: chiefComplaint.trim(),
      patientLabel: patientLabel.trim(),
    })
  }

  const hasShots = screenshots.length > 0
  const hasPatient = patientLabel.trim().length > 0
  const hasComplaint = chiefComplaint.trim().length > 0
  const canSubmit = hasShots && hasPatient && hasComplaint

  // The button itself tells you the next required step instead of just
  // sitting greyed-out with no explanation.
  const submitLabel = !hasShots
    ? "Capture a screenshot first"
    : !hasPatient
      ? "Add a patient"
      : !hasComplaint
        ? "Add a chief complaint"
        : "Submit batch"

  return (
    <div className="select-none">
      <QueueCommands
        screenshots={screenshots}
        onSettingsToggle={() => setIsSettingsOpen((v) => !v)}
      />

      <div className="px-3.5 pb-3.5 pt-3 flex flex-col gap-3">
        <Toast
          open={toastOpen}
          onOpenChange={setToastOpen}
          variant={toastMessage.variant}
          duration={3000}
        >
          <ToastTitle>{toastMessage.title}</ToastTitle>
          <ToastDescription>{toastMessage.description}</ToastDescription>
        </Toast>

        <div className="hud-panel p-3 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="hud-caption hud-caption-strong">Patient</label>
            <input
              type="text"
              value={patientLabel}
              onChange={(e) => setPatientLabel(e.target.value)}
              placeholder="Name or MRN"
              className="hud-input hud-input-solid"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="hud-caption hud-caption-strong">
              Chief complaint
            </label>
            <input
              type="text"
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="Reason for encounter / page text"
              className="hud-input hud-input-solid"
            />
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="hud-caption">
              {screenshots.length} shot{screenshots.length === 1 ? "" : "s"} in
              batch
            </span>
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="hud-btn hud-btn-primary"
              type="button"
            >
              {submitLabel}
              {canSubmit && (
                <span className="flex items-center gap-1 pl-1">
                  <span className="hud-key hud-key-on">Ctrl</span>
                  <span className="hud-key hud-key-on">↵</span>
                </span>
              )}
            </button>
          </div>
        </div>

        {hasShots && (
          <div className="flex flex-col gap-1.5">
            <span className="hud-caption">Batch</span>
            <ScreenshotQueue
              isLoading={false}
              screenshots={screenshots}
              onDeleteScreenshot={handleDeleteScreenshot}
            />
          </div>
        )}

        <SubmitConfirmModal
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          patientLabel={patientLabel.trim()}
          chiefComplaint={chiefComplaint.trim()}
          screenshotCount={screenshots.length}
          onConfirm={handleConfirmedSubmit}
        />

        {isSettingsOpen && (
          <SettingsPanel onClose={() => setIsSettingsOpen(false)} />
        )}
      </div>
    </div>
  )
}

export default Queue
