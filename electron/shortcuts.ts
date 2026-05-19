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
        // Ignore the single-flight guard: a second Ctrl+H while a capture is
        // already running is a no-op, not an error worth logging.
        if ((error as Error)?.message !== AppState.CAPTURE_IN_PROGRESS) {
          console.error("Error capturing screenshot:", error)
        }
      }
    })

    globalShortcut.register("CommandOrControl+Enter", () => {
      const mainWindow = this.appState.getMainWindow()
      mainWindow?.webContents.send("submit-shortcut")
    })

    // Escape is scoped to the overlay's own webContents via before-input-event
    // (see registerWindowInputShortcuts). It is intentionally NOT a global
    // shortcut: registering Escape globally swallowed it system-wide for every
    // other application while this app was running.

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

    this.registerWindowInputShortcuts()
  }

  // Keys that should only fire when the overlay itself is focused, so they
  // don't hijack the rest of the desktop.
  private registerWindowInputShortcuts(): void {
    const mainWindow = this.appState.getMainWindow()
    if (!mainWindow) return

    mainWindow.webContents.on("before-input-event", (_event, input) => {
      if (input.type === "keyDown" && input.key === "Escape") {
        this.appState.processingHelper.cancelOngoingRequests()
        this.appState.clearQueues()
        this.appState.setView("queue")
        if (!mainWindow.isDestroyed()) {
          mainWindow.webContents.send("reset-view")
        }
      }
    })
  }
}
