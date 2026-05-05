import { globalShortcut, app } from "electron"
import { AppState } from "./main"

export class ShortcutsHelper {
  private appState: AppState

  constructor(appState: AppState) {
    this.appState = appState
  }

  public registerGlobalShortcuts(): void {
    globalShortcut.register("CommandOrControl+Shift+Space", () => {
      this.appState.centerAndShowWindow()
    })

    // Add screenshot to batch
    globalShortcut.register("CommandOrControl+H", async () => {
      const mainWindow = this.appState.getMainWindow()
      if (!mainWindow) return
      try {
        const screenshotPath = await this.appState.takeScreenshot()
        const preview = await this.appState.getImagePreview(screenshotPath)
        mainWindow.webContents.send("screenshot-taken", {
          path: screenshotPath,
          preview,
        })
      } catch (error) {
        console.error("Error capturing screenshot:", error)
      }
    })

    // Submit batch — fires the renderer's confirm-modal flow
    globalShortcut.register("CommandOrControl+Enter", () => {
      const mainWindow = this.appState.getMainWindow()
      mainWindow?.webContents.send("submit-shortcut")
    })

    // Esc: abort in-flight submission + clear batch + return to queue
    globalShortcut.register("Escape", () => {
      this.appState.processingHelper.cancelOngoingRequests()
      this.appState.clearQueues()
      this.appState.setView("queue")
      const mainWindow = this.appState.getMainWindow()
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("reset-view")
      }
    })

    // Window movement
    globalShortcut.register("CommandOrControl+Left", () => this.appState.moveWindowLeft())
    globalShortcut.register("CommandOrControl+Right", () => this.appState.moveWindowRight())
    globalShortcut.register("CommandOrControl+Down", () => this.appState.moveWindowDown())
    globalShortcut.register("CommandOrControl+Up", () => this.appState.moveWindowUp())

    // Toggle visibility
    globalShortcut.register("CommandOrControl+B", () => {
      this.appState.toggleMainWindow()
      const mainWindow = this.appState.getMainWindow()
      if (mainWindow && !this.appState.isVisible()) {
        if (process.platform === "darwin") {
          mainWindow.setAlwaysOnTop(true, "normal")
          setTimeout(() => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.setAlwaysOnTop(true, "floating")
            }
          }, 100)
        }
      }
    })

    // Quit
    globalShortcut.register("CommandOrControl+Q", () => {
      app.quit()
    })

    app.on("will-quit", () => {
      globalShortcut.unregisterAll()
    })
  }
}
