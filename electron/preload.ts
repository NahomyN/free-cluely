import { contextBridge, ipcRenderer } from "electron"

interface ScreenshotPreview {
  path: string
  preview: string
}

interface CasePanelUser {
  id: string
  email: string
  display_name: string
}

interface SubmitArgs {
  chiefComplaint: string
  patientLabel: string
}

interface ElectronAPI {
  updateContentDimensions: (dimensions: {
    width: number
    height: number
  }) => Promise<void>
  takeScreenshot: () => Promise<{ path: string; preview: string }>
  getScreenshots: () => Promise<ScreenshotPreview[]>
  deleteScreenshot: (
    path: string
  ) => Promise<{ success: boolean; error?: string }>
  onScreenshotTaken: (
    callback: (data: ScreenshotPreview) => void
  ) => () => void
  onScreenshotQueueCleared: (callback: () => void) => () => void
  onResetView: (callback: () => void) => () => void
  moveWindowLeft: () => Promise<void>
  moveWindowRight: () => Promise<void>
  moveWindowUp: () => Promise<void>
  moveWindowDown: () => Promise<void>
  quitApp: () => Promise<void>
  getCasePanelConfig: () => Promise<{
    endpoint: string
    hasToken: boolean
    user: CasePanelUser | null
    isLocalDev: boolean
    localDevAvailable: boolean
  }>
  setCasePanelEndpoint: (
    url: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>
  casePanelPair: (
    pin: string
  ) => Promise<
    | { ok: true; user: CasePanelUser }
    | { ok: false; error: string }
  >
  casePanelConnectLocalDev: () => Promise<
    | { ok: true; user: CasePanelUser; endpoint: string }
    | { ok: false; error: string }
  >
  casePanelUnpair: () => Promise<{ ok: true }>
  submitBatch: (args: SubmitArgs) => Promise<{ ok: true }>
  onSubmitProgress: (
    callback: (event: {
      stage: string
      [key: string]: unknown
    }) => void
  ) => () => void
  onSubmitShortcut: (callback: () => void) => () => void
  openExternal: (
    url: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}

contextBridge.exposeInMainWorld("electronAPI", {
  updateContentDimensions: (dimensions: { width: number; height: number }) =>
    ipcRenderer.invoke("update-content-dimensions", dimensions),
  takeScreenshot: () => ipcRenderer.invoke("take-screenshot"),
  getScreenshots: () => ipcRenderer.invoke("get-screenshots"),
  deleteScreenshot: (path: string) =>
    ipcRenderer.invoke("delete-screenshot", path),
  onScreenshotTaken: (callback: (data: ScreenshotPreview) => void) => {
    const subscription = (_event: Electron.IpcRendererEvent, data: ScreenshotPreview) =>
      callback(data)
    ipcRenderer.on("screenshot-taken", subscription)
    return () => {
      ipcRenderer.removeListener("screenshot-taken", subscription)
    }
  },
  onScreenshotQueueCleared: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("screenshot-queue-cleared", subscription)
    return () => {
      ipcRenderer.removeListener("screenshot-queue-cleared", subscription)
    }
  },
  onResetView: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("reset-view", subscription)
    return () => {
      ipcRenderer.removeListener("reset-view", subscription)
    }
  },
  moveWindowLeft: () => ipcRenderer.invoke("move-window-left"),
  moveWindowRight: () => ipcRenderer.invoke("move-window-right"),
  moveWindowUp: () => ipcRenderer.invoke("move-window-up"),
  moveWindowDown: () => ipcRenderer.invoke("move-window-down"),
  quitApp: () => ipcRenderer.invoke("quit-app"),
  getCasePanelConfig: () => ipcRenderer.invoke("get-casepanel-config"),
  setCasePanelEndpoint: (url: string) =>
    ipcRenderer.invoke("set-casepanel-endpoint", url),
  casePanelPair: (pin: string) => ipcRenderer.invoke("casepanel-pair", pin),
  casePanelConnectLocalDev: () =>
    ipcRenderer.invoke("casepanel-connect-local-dev"),
  casePanelUnpair: () => ipcRenderer.invoke("casepanel-unpair"),
  submitBatch: (args: SubmitArgs) => ipcRenderer.invoke("submit-batch", args),
  onSubmitProgress: (callback: (event: any) => void) => {
    const subscription = (_event: Electron.IpcRendererEvent, event: any) =>
      callback(event)
    ipcRenderer.on("submit-progress", subscription)
    return () => {
      ipcRenderer.removeListener("submit-progress", subscription)
    }
  },
  onSubmitShortcut: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("submit-shortcut", subscription)
    return () => {
      ipcRenderer.removeListener("submit-shortcut", subscription)
    }
  },
  openExternal: (url: string) => ipcRenderer.invoke("open-external", url),
} as ElectronAPI)
