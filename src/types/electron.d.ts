import type { SubmitProgress } from "./casepanel"

interface ScreenshotPreview {
  path: string
  preview: string
}

interface CasePanelUser {
  id: string
  email: string
  display_name: string
}

export interface ElectronAPI {
  updateContentDimensions: (dimensions: {
    width: number
    height: number
  }) => Promise<void>
  takeScreenshot: () => Promise<ScreenshotPreview>
  getScreenshots: () => Promise<ScreenshotPreview[]>
  deleteScreenshot: (path: string) => Promise<{ success: boolean; error?: string }>
  onScreenshotTaken: (callback: (data: ScreenshotPreview) => void) => () => void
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
  submitBatch: (args: {
    chiefComplaint: string
    patientLabel: string
  }) => Promise<{ ok: true }>
  onSubmitProgress: (callback: (event: SubmitProgress) => void) => () => void
  onSubmitShortcut: (callback: () => void) => () => void
  openExternal: (
    url: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
