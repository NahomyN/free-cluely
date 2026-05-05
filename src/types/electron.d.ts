import type { SubmitProgress } from "./casepanel"

export interface ElectronAPI {
  updateContentDimensions: (dimensions: {
    width: number
    height: number
  }) => Promise<void>
  getScreenshots: () => Promise<Array<{ path: string; preview: string }>>
  deleteScreenshot: (path: string) => Promise<{ success: boolean; error?: string }>
  onScreenshotTaken: (callback: (data: { path: string; preview: string }) => void) => () => void
  onSolutionsReady: (callback: (solutions: string) => void) => () => void
  onResetView: (callback: () => void) => () => void
  onSolutionStart: (callback: () => void) => () => void
  onDebugStart: (callback: () => void) => () => void
  onDebugSuccess: (callback: (data: any) => void) => () => void
  onSolutionError: (callback: (error: string) => void) => () => void
  onProcessingNoScreenshots: (callback: () => void) => () => void
  onProblemExtracted: (callback: (data: any) => void) => () => void
  onSolutionSuccess: (callback: (data: any) => void) => () => void
  onUnauthorized: (callback: () => void) => () => void
  onDebugError: (callback: (error: string) => void) => () => void
  takeScreenshot: () => Promise<void>
  moveWindowLeft: () => Promise<void>
  moveWindowRight: () => Promise<void>
  moveWindowUp: () => Promise<void>
  moveWindowDown: () => Promise<void>
  quitApp: () => Promise<void>

  // CasePanel client
  getCasePanelConfig: () => Promise<{
    endpoint: string
    hasToken: boolean
    user: { id: string; email: string; display_name: string } | null
  }>
  setCasePanelEndpoint: (url: string) => Promise<{ ok: true }>
  casePanelPair: (
    pin: string
  ) => Promise<
    | { ok: true; user: { id: string; email: string; display_name: string } }
    | { ok: false; error: string }
  >
  casePanelUnpair: () => Promise<{ ok: true }>
  submitBatch: (args: {
    chiefComplaint: string
    patientLabel: string
  }) => Promise<{ ok: true }>
  onSubmitProgress: (callback: (event: SubmitProgress) => void) => () => void
  onSubmitShortcut: (callback: () => void) => () => void

  invoke: (channel: string, ...args: any[]) => Promise<any>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
