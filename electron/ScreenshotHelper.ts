// ScreenshotHelper.ts

import path from "node:path"
import fs from "node:fs"
import { app } from "electron"
import { v4 as uuidv4 } from "uuid"
import screenshot from "screenshot-desktop"

export class ScreenshotHelper {
  private screenshotQueue: string[] = []
  private extraScreenshotQueue: string[] = []
  // Matches backend MAX_SCREENSHOTS_PER_BATCH (backend/routes/case_panel.py).
  // When this drifts above the backend cap, /extract-screenshots returns 413
  // and the user only learns after submitting.
  private readonly MAX_SCREENSHOTS = 30

  private readonly screenshotDir: string
  private readonly extraScreenshotDir: string

  private view: "queue" | "solutions" = "queue"

  constructor(view: "queue" | "solutions" = "queue") {
    this.view = view

    // Initialize directories
    this.screenshotDir = path.join(app.getPath("userData"), "screenshots")
    this.extraScreenshotDir = path.join(
      app.getPath("userData"),
      "extra_screenshots"
    )

    // Create directories if they don't exist
    if (!fs.existsSync(this.screenshotDir)) {
      fs.mkdirSync(this.screenshotDir)
    }
    if (!fs.existsSync(this.extraScreenshotDir)) {
      fs.mkdirSync(this.extraScreenshotDir)
    }
  }

  public getView(): "queue" | "solutions" {
    return this.view
  }

  public setView(view: "queue" | "solutions"): void {
    this.view = view
  }

  public getScreenshotQueue(): string[] {
    return this.screenshotQueue
  }

  public getExtraScreenshotQueue(): string[] {
    return this.extraScreenshotQueue
  }

  public clearQueues(): void {
    const queuedScreenshots = [...this.screenshotQueue]
    const queuedExtraScreenshots = [...this.extraScreenshotQueue]

    this.screenshotQueue = []
    this.extraScreenshotQueue = []

    queuedScreenshots.forEach((screenshotPath) => {
      this.removeFileIfPresent(screenshotPath, "screenshot")
    })
    queuedExtraScreenshots.forEach((screenshotPath) => {
      this.removeFileIfPresent(screenshotPath, "extra screenshot")
    })
  }

  public async takeScreenshot(
    hideMainWindow: () => void,
    showMainWindow: () => void
  ): Promise<string> {
    try {
      hideMainWindow()
      
      // Add a small delay to ensure window is hidden
      await new Promise(resolve => setTimeout(resolve, 100))
      
      let screenshotPath = ""

      if (this.view === "queue") {
        screenshotPath = path.join(this.screenshotDir, `${uuidv4()}.png`)
        await screenshot({ filename: screenshotPath })

        this.screenshotQueue.push(screenshotPath)
        if (this.screenshotQueue.length > this.MAX_SCREENSHOTS) {
          const removedPath = this.screenshotQueue.shift()
          if (removedPath) {
            try {
              await fs.promises.unlink(removedPath)
            } catch (error) {
              console.error("Error removing old screenshot:", error)
            }
          }
        }
      } else {
        screenshotPath = path.join(this.extraScreenshotDir, `${uuidv4()}.png`)
        await screenshot({ filename: screenshotPath })

        this.extraScreenshotQueue.push(screenshotPath)
        if (this.extraScreenshotQueue.length > this.MAX_SCREENSHOTS) {
          const removedPath = this.extraScreenshotQueue.shift()
          if (removedPath) {
            try {
              await fs.promises.unlink(removedPath)
            } catch (error) {
              console.error("Error removing old screenshot:", error)
            }
          }
        }
      }

      return screenshotPath
    } catch (error) {
      console.error("Error taking screenshot:", error)
      throw new Error(`Failed to take screenshot: ${error.message}`)
    } finally {
      // Ensure window is always shown again
      showMainWindow()
    }
  }

  public async getImagePreview(filepath: string): Promise<string> {
    try {
      const data = await fs.promises.readFile(filepath)
      return `data:image/png;base64,${data.toString("base64")}`
    } catch (error) {
      console.error("Error reading image:", error)
      throw error
    }
  }

  public async deleteScreenshot(
    filePath: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      await fs.promises.unlink(filePath)
      this.removeFromQueues(filePath)
      return { success: true }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === "ENOENT") {
        this.removeFromQueues(filePath)
        return { success: true }
      }
      console.error("Error deleting file:", error)
      return { success: false, error: (error as Error).message }
    }
  }

  private removeFromQueues(filePath: string): void {
    this.screenshotQueue = this.screenshotQueue.filter(
      (queuedPath) => queuedPath !== filePath
    )
    this.extraScreenshotQueue = this.extraScreenshotQueue.filter(
      (queuedPath) => queuedPath !== filePath
    )
  }

  private removeFileIfPresent(filePath: string, label: string): void {
    fs.unlink(filePath, (err) => {
      if (err && (err as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error(`Error deleting ${label} at ${filePath}:`, err)
      }
    })
  }
}
