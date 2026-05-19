// src/components/Queue/ScreenshotItem.tsx
import React from "react"
import { X } from "lucide-react"

interface Screenshot {
  path: string
  preview: string
}

interface ScreenshotItemProps {
  screenshot: Screenshot
  onDelete: (index: number) => void
  index: number
  isLoading: boolean
}

const ScreenshotItem: React.FC<ScreenshotItemProps> = ({
  screenshot,
  onDelete,
  index,
  isLoading,
}) => {
  const handleDelete = async () => {
    await onDelete(index)
  }

  return (
    <div className="hud-thumb">
      {isLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/55">
          <div className="w-5 h-5 rounded-full border-2 border-white/80 border-t-transparent animate-spin" />
        </div>
      )}
      <img src={screenshot.preview} alt={`Screenshot ${index + 1}`} />
      {!isLoading && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            handleDelete()
          }}
          className="hud-thumb-x"
          aria-label="Remove screenshot"
          type="button"
        >
          <X size={12} />
        </button>
      )}
    </div>
  )
}

export default ScreenshotItem
