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

    globalShortcut.register("CommandOrControl+H", async () => {
      const mainWindow = this.appState.getMainWindow()
      if (!mainWindow) {
        console.warn("Cannot capture screenshot: no main window.")
        return
      }

      try {
        const screenshotPath = await this.appState.takeScreenshot()
        const preview = await this.appState.getImagePreview(screenshotPath)
        mainWindow.webContents.send("screenshot-taken", {
          path: screenshotPath,
          preview
        })
      } catch (error) {
        console.error("Error capturing screenshot:", error)
      }
    })

    globalShortcut.register("CommandOrControl+Enter", () => {
      const mainWindow = this.appState.getMainWindow()
      mainWindow?.webContents.send("submit-shortcut")
    })

    globalShortcut.register("Escape", () => {
      this.appState.processingHelper.cancelOngoingRequests()
      this.appState.clearQueues()
      this.appState.setView("queue")
      const mainWindow = this.appState.getMainWindow()
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("reset-view")
      }
    })

    globalShortcut.register("CommandOrControl+Left", () =>
      this.appState.moveWindowLeft()
    )
    globalShortcut.register("CommandOrControl+Right", () =>
      this.appState.moveWindowRight()
    )
    globalShortcut.register("CommandOrControl+Down", () =>
      this.appState.moveWindowDown()
    )
    globalShortcut.register("CommandOrControl+Up", () =>
      this.appState.moveWindowUp()
    )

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

    globalShortcut.register("CommandOrControl+Q", () => {
      app.quit()
    })

    app.on("will-quit", () => {
      globalShortcut.unregisterAll()
    })
  }
}
