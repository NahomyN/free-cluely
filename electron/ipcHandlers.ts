// ipcHandlers.ts

import { ipcMain, app } from "electron"
import { AppState } from "./main"

export function initializeIpcHandlers(appState: AppState): void {
  ipcMain.handle(
    "update-content-dimensions",
    async (event, { width, height }: { width: number; height: number }) => {
      if (width && height) {
        appState.setWindowDimensions(width, height)
      }
    }
  )

  ipcMain.handle("delete-screenshot", async (event, path: string) => {
    return appState.deleteScreenshot(path)
  })

  ipcMain.handle("take-screenshot", async () => {
    try {
      const screenshotPath = await appState.takeScreenshot()
      const preview = await appState.getImagePreview(screenshotPath)
      return { path: screenshotPath, preview }
    } catch (error) {
      if ((error as Error)?.message !== AppState.CAPTURE_IN_PROGRESS) {
        console.error("Error taking screenshot:", error)
      }
      throw error
    }
  })

  ipcMain.handle("get-screenshots", async () => {
    console.log({ view: appState.getView() })
    try {
      let previews = []
      if (appState.getView() === "queue") {
        previews = await Promise.all(
          appState.getScreenshotQueue().map(async (path) => ({
            path,
            preview: await appState.getImagePreview(path)
          }))
        )
      } else {
        previews = await Promise.all(
          appState.getExtraScreenshotQueue().map(async (path) => ({
            path,
            preview: await appState.getImagePreview(path)
          }))
        )
      }
      previews.forEach((preview: any) => console.log(preview.path))
      return previews
    } catch (error) {
      console.error("Error getting screenshots:", error)
      throw error
    }
  })

  ipcMain.handle("toggle-window", async () => {
    appState.toggleMainWindow()
  })

  ipcMain.handle("reset-queues", async () => {
    try {
      appState.clearQueues()
      console.log("Screenshot queues have been cleared.")
      return { success: true }
    } catch (error: any) {
      console.error("Error resetting queues:", error)
      return { success: false, error: error.message }
    }
  })

  // CasePanel client config
  ipcMain.handle("get-casepanel-config", async () => {
    const client = appState.processingHelper.getCasePanelClient()
    return {
      endpoint: client.getEndpoint(),
      hasToken: client.hasToken(),
      user: client.getUser(),
      isLocalDev: client.isLocalDevAuth(),
      localDevAvailable: client.isLocalDevConnectAvailable(),
    }
  })

  ipcMain.handle("set-casepanel-endpoint", async (_event, url: string) => {
    try {
      appState.processingHelper.getCasePanelClient().setEndpoint(url)
      return { ok: true }
    } catch (e: any) {
      return { ok: false, error: e?.message ?? "Endpoint save failed" }
    }
  })

  ipcMain.handle("casepanel-pair", async (_event, pin: string) => {
    try {
      const result = await appState.processingHelper.getCasePanelClient().pair(pin)
      return { ok: true, user: result.user }
    } catch (e: any) {
      return { ok: false, error: e?.message ?? "Pairing failed" }
    }
  })

  ipcMain.handle("casepanel-connect-local-dev", async () => {
    try {
      const client = appState.processingHelper.getCasePanelClient()
      const result = await client.pairLocalDev()
      return { ok: true, user: result.user, endpoint: client.getEndpoint() }
    } catch (e: any) {
      return { ok: false, error: e?.message ?? "Local dev connection failed" }
    }
  })

  ipcMain.handle("casepanel-unpair", async () => {
    appState.processingHelper.getCasePanelClient().clearAuth()
    return { ok: true }
  })

  ipcMain.handle(
    "submit-batch",
    async (_event, args: { chiefComplaint: string; patientLabel: string }) => {
      await appState.processingHelper.submitBatch(args)
      return { ok: true }
    }
  )

  ipcMain.handle("quit-app", () => {
    app.quit()
  })

  // Window movement handlers
  ipcMain.handle("move-window-left", async () => {
    appState.moveWindowLeft()
  })

  ipcMain.handle("move-window-right", async () => {
    appState.moveWindowRight()
  })

  ipcMain.handle("move-window-up", async () => {
    appState.moveWindowUp()
  })

  ipcMain.handle("move-window-down", async () => {
    appState.moveWindowDown()
  })

  ipcMain.handle("center-and-show-window", async () => {
    appState.centerAndShowWindow()
  })

}
