// Solutions.tsx
//
// Submission status pane: listens to onSubmitProgress and renders the current
// stage. On 'done', shows an "Open in CasePanel" deep link.

import React, { useEffect, useState } from "react"
import { ArrowUpRight, Check, RotateCcw, AlertTriangle } from "lucide-react"
import type { SubmitProgress } from "../types/casepanel"
import type { AppView } from "../App"

interface SolutionsProps {
  setView: React.Dispatch<React.SetStateAction<AppView>>
}

interface UploadProgress {
  current: number
  total: number
}

const Solutions: React.FC<SolutionsProps> = ({ setView }) => {
  const [stage, setStage] =
    useState<SubmitProgress["stage"]>("creating-workspace")
  const [upload, setUpload] = useState<UploadProgress>({ current: 0, total: 0 })
  const [extractedChars, setExtractedChars] = useState(0)
  const [extractedFailed, setExtractedFailed] = useState(0)
  const [workspaceUrl, setWorkspaceUrl] = useState<string | null>(null)
  const [workspaceId, setWorkspaceId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // No ResizeObserver here — App.tsx is the single window-size authority.
  useEffect(() => {
    const off = window.electronAPI.onSubmitProgress(
      (event: SubmitProgress) => {
        setStage(event.stage)
        switch (event.stage) {
          case "uploading":
          case "uploaded":
            setUpload({ current: event.current, total: event.total })
            break
          case "extracted":
            setExtractedChars(event.chars)
            setExtractedFailed(event.failed)
            break
          case "done":
            setWorkspaceUrl(event.workspaceUrl)
            setWorkspaceId(event.workspaceId)
            break
          case "error":
            setErrorMessage(event.message)
            break
        }
      },
    )

    return () => {
      off()
    }
  }, [])

  const handleOpenWorkspace = async () => {
    if (!workspaceUrl) return
    // Must NOT use window.open here — in Electron's renderer that creates a
    // new in-app BrowserWindow (the workspace then renders inside the overlay
    // shell instead of the system browser). Delegate to shell.openExternal
    // via the preload bridge so Chrome (or whatever the user's default is)
    // handles the URL.
    const result = await window.electronAPI.openExternal(workspaceUrl)
    if (!result.ok) {
      console.error("Failed to open workspace URL externally:", result.error)
    }
  }

  const handleNewBatch = () => {
    setStage("creating-workspace")
    setUpload({ current: 0, total: 0 })
    setExtractedChars(0)
    setExtractedFailed(0)
    setWorkspaceUrl(null)
    setWorkspaceId(null)
    setErrorMessage(null)
    setView("queue")
  }

  const stageLabel = (s: SubmitProgress["stage"]) => {
    switch (s) {
      case "creating-workspace":
        return "Creating workspace…"
      case "workspace-created":
        return "Workspace ready"
      case "uploading":
        return `Uploading ${upload.current} / ${upload.total}…`
      case "uploaded":
        return `Uploaded ${upload.current} / ${upload.total}`
      case "extracting":
        return "Running vision extract…"
      case "extracted":
        return `Extracted ${extractedChars.toLocaleString()} chars${
          extractedFailed > 0 ? ` (${extractedFailed} failed)` : ""
        }`
      case "saving-chart-data":
        return "Saving chart data…"
      case "done":
        return "Submitted"
      case "error":
        return `Error: ${errorMessage}`
      default:
        return s
    }
  }

  const isError = stage === "error"
  const isDone = stage === "done"
  const isInProgress = !isError && !isDone

  return (
    <div className="select-none">
      <div
        className="hud-rail flex items-center h-9 px-3 border-b"
        style={{ borderColor: "rgba(255,255,255,0.07)" }}
      >
        <div className="hud-grip" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <span className="hud-caption ml-3">Submission</span>
      </div>

      <div className="px-3.5 pb-3.5 pt-3 flex flex-col gap-3">
        <div
          className="hud-panel px-3 py-2.5 flex items-center gap-2.5 text-[12.5px]"
          style={{
            borderColor: isError
              ? "rgba(240,148,148,0.3)"
              : isDone
                ? "rgba(122,230,197,0.3)"
                : undefined,
          }}
        >
          {isInProgress && (
            <span className="hud-blip w-2 h-2 rounded-full bg-[rgb(122,230,197)]" />
          )}
          {isDone && (
            <Check className="w-4 h-4 text-[rgb(122,230,197)]" aria-hidden />
          )}
          {isError && (
            <AlertTriangle
              className="w-4 h-4 text-[rgb(240,148,148)]"
              aria-hidden
            />
          )}
          <span className="text-white/85">{stageLabel(stage)}</span>
        </div>

        {isDone && workspaceUrl && (
          <div className="flex flex-col gap-2">
            <button
              onClick={handleOpenWorkspace}
              className="hud-btn hud-btn-primary"
              type="button"
            >
              Open in CasePanel
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden />
            </button>
            {workspaceId && (
              <div className="hud-caption normal-case tracking-normal text-white/35">
                {workspaceId}
              </div>
            )}
          </div>
        )}

        {(isDone || isError) && (
          <button
            onClick={handleNewBatch}
            className="hud-btn"
            type="button"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden />
            Start new batch
          </button>
        )}
      </div>
    </div>
  )
}

export default Solutions
