import React from "react"
import { Camera, LogOut, Send, Settings } from "lucide-react"

interface QueueCommandsProps {
  screenshots: Array<{ path: string; preview: string }>
  onSettingsToggle: () => void
}

const hotkeyClass =
  "bg-white/10 rounded px-1.5 py-1 text-[11px] leading-none text-white/70"

const QueueCommands: React.FC<QueueCommandsProps> = ({
  screenshots,
  onSettingsToggle
}) => {
  return (
    <div className="w-fit">
      <div className="text-xs text-white/90 liquid-glass-bar py-1 px-4 flex items-center justify-center gap-4 draggable-area">
        <div className="flex items-center gap-2">
          <Camera className="w-3.5 h-3.5 text-white/70" aria-hidden="true" />
          <span className="text-[11px] leading-none">Capture</span>
          <div className="flex gap-1" aria-label="Ctrl+H">
            <span className={hotkeyClass}>Ctrl</span>
            <span className={hotkeyClass}>H</span>
          </div>
        </div>

        {screenshots.length > 0 && (
          <div className="flex items-center gap-2">
            <Send className="w-3.5 h-3.5 text-white/70" aria-hidden="true" />
            <span className="text-[11px] leading-none">Submit</span>
            <div className="flex gap-1" aria-label="Ctrl+Enter">
              <span className={hotkeyClass}>Ctrl</span>
              <span className={hotkeyClass}>Enter</span>
            </div>
          </div>
        )}

        <button
          className="bg-white/10 hover:bg-white/20 transition-colors rounded-md px-2 py-1 text-[11px] leading-none text-white/70 flex items-center gap-1"
          onClick={onSettingsToggle}
          title="CasePanel settings"
          type="button"
        >
          <Settings className="w-3.5 h-3.5" aria-hidden="true" />
          Settings
        </button>

        <div className="mx-2 h-4 w-px bg-white/20" />

        <button
          className="text-red-500/70 hover:text-red-500/90 transition-colors hover:cursor-pointer"
          title="Quit CasePanel"
          onClick={() => window.electronAPI.quitApp()}
          type="button"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export default QueueCommands
