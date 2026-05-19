import React from "react"
import { Camera, CornerDownLeft, LogOut, Settings } from "lucide-react"

interface QueueCommandsProps {
  screenshots: Array<{ path: string; preview: string }>
  onSettingsToggle: () => void
}

const QueueCommands: React.FC<QueueCommandsProps> = ({
  screenshots,
  onSettingsToggle,
}) => {
  return (
    <div
      className="hud-rail flex items-center gap-3 h-9 px-3 border-b"
      style={{ borderColor: "rgba(255,255,255,0.07)" }}
    >
      {/* Drag grip — the whole rail is draggable, this just signals it. */}
      <div className="hud-grip" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-white/55">
        <Camera className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Capture</span>
        <span className="flex items-center gap-1" aria-label="Ctrl+H">
          <span className="hud-key">Ctrl</span>
          <span className="hud-key">H</span>
        </span>
      </div>

      {screenshots.length > 0 && (
        <div className="flex items-center gap-1.5 text-[11px] text-white/55">
          <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Submit</span>
          <span className="flex items-center gap-1" aria-label="Ctrl+Enter">
            <span className="hud-key">Ctrl</span>
            <span className="hud-key">↵</span>
          </span>
        </div>
      )}

      <div className="flex-1" />

      <button
        className="hud-icon-btn"
        onClick={onSettingsToggle}
        title="CasePanel settings"
        type="button"
      >
        <Settings className="w-4 h-4" aria-hidden="true" />
      </button>

      <button
        className="hud-icon-btn hud-icon-btn-danger"
        title="Quit CasePanel  (Ctrl+Q)"
        onClick={() => window.electronAPI.quitApp()}
        type="button"
      >
        <LogOut className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  )
}

export default QueueCommands
