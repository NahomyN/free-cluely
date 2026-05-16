// Solutions.tsx
//
// Submission status pane: listens to onSubmitProgress and renders the current
// stage. On 'done', shows an "Open in CasePanel" deep link.

import React, { useEffect, useRef, useState } from "react"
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
  const contentRef = useRef<HTMLDivElement>(null)

  const [stage, setStage] = useState<SubmitProgress["stage"]>("creating-workspace")
  const [upload, setUpload] = useState<UploadProgress>({ current: 0, total: 0 })
  const [extractedChars, setExtractedChars] = useState(0)
  const [extractedFailed, setExtractedFailed] = useState(0)
  const [workspaceUrl, setWorkspaceUrl] = useState<string | null>(null)
  const [workspaceId, setWorkspaceId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const updateDimensions = () => {
      if (contentRef.current) {
        window.electronAPI.updateContentDimensions({
          width: contentRef.current.scrollWidth,
          height: contentRef.current.scrollHeight,
        })
      }
    }

    const resizeObserver = new ResizeObserver(updateDimensions)
    if (contentRef.current) resizeObserver.observe(contentRef.current)
    updateDimensions()

    const off = window.electronAPI.onSubmitProgress((event: SubmitProgress) => {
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
    })

    return () => {
      resizeObserver.disconnect()
      off()
    }
  }, [])

  const handleOpenWorkspace = () => {
    if (workspaceUrl) {
      // Open in default browser via shell
      window.open(workspaceUrl, "_blank")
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
      case "creating-workspace": return "Creating workspace..."
      case "workspace-created": return "Workspace ready"
      case "uploading": return `Uploading screenshot ${upload.current} / ${upload.total}...`
      case "uploaded": return `Uploaded ${upload.current} / ${upload.total}`
      case "extracting": return "Running vision extract..."
      case "extracted": return `Extracted ${extractedChars.toLocaleString()} chars${extractedFailed > 0 ? ` (${extractedFailed} failed)` : ""}`
      case "saving-chart-data": return "Saving chart data..."
      case "done": return "Submitted"
      case "error": return `Error: ${errorMessage}`
      default: return s
    }
  }

  const isError = stage === "error"
  const isDone = stage === "done"
  const isInProgress = !isError && !isDone

  return (
    <div ref={contentRef} className="p-4 flex flex-col gap-3 text-white max-w-md">
      <h2 className="text-lg font-semibold">Submission</h2>

      <div
        className={`px-3 py-2 rounded text-sm ${
          isError
            ? "bg-red-900/40 border border-red-700"
            : isDone
            ? "bg-green-900/40 border border-green-700"
            : "bg-white/5 border border-white/10"
        }`}
      >
        <div className="flex items-center gap-2">
          {isInProgress && (
            <span className="inline-block w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
          )}
          {isDone && <span className="text-green-400">OK</span>}
          {isError && <span className="text-red-400">!</span>}
          <span>{stageLabel(stage)}</span>
        </div>
      </div>

      {isDone && workspaceUrl && (
        <div className="flex flex-col gap-2">
          <button
            onClick={handleOpenWorkspace}
            className="px-4 py-2 bg-blue-600 rounded hover:bg-blue-700 text-sm"
          >
            Open in CasePanel -&gt;
          </button>
          {workspaceId && (
            <div className="text-xs text-white/40 font-mono">{workspaceId}</div>
          )}
        </div>
      )}

      {(isDone || isError) && (
        <button
          onClick={handleNewBatch}
          className="px-4 py-2 bg-white/10 rounded hover:bg-white/20 text-sm"
        >
          Start new batch
        </button>
      )}
    </div>
  )
}

export default Solutions
