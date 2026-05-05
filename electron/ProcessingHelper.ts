// ProcessingHelper.ts
//
// Orchestrates the screenshot batch → CasePanel pipeline.

import { AppState } from "./main"
import { CasePanelClient } from "./CasePanelClient"

interface SubmitArgs {
  chiefComplaint: string
  patientLabel: string
}

export class ProcessingHelper {
  private appState: AppState
  private casePanel: CasePanelClient

  constructor(appState: AppState) {
    this.appState = appState
    this.casePanel = new CasePanelClient()
  }

  getCasePanelClient(): CasePanelClient {
    return this.casePanel
  }

  async submitBatch(args: SubmitArgs): Promise<void> {
    const mainWindow = this.appState.getMainWindow()
    if (!mainWindow) return

    const screenshotQueue = this.appState.getScreenshotHelper().getScreenshotQueue()
    if (screenshotQueue.length === 0) {
      mainWindow.webContents.send("submit-progress", {
        stage: "error",
        message: "No screenshots in batch.",
        recoverable: false,
      })
      return
    }

    this.appState.setView("solutions")

    for await (const event of this.casePanel.submitBatch({
      chiefComplaint: args.chiefComplaint,
      patientLabel: args.patientLabel,
      screenshotPaths: screenshotQueue,
    })) {
      mainWindow.webContents.send("submit-progress", event)
      if (event.stage === "done") {
        // Clear the local screenshot queue so the next patient starts clean.
        this.appState.clearQueues()
      }
    }
  }

  cancelOngoingRequests(): void {
    this.casePanel.abort()
  }

  // Legacy no-op; kept until AppState's PROCESSING_EVENTS-based callers are
  // rewritten in Phase 3. This shim preserves the existing API surface.
  async processScreenshots(): Promise<void> {
    return this.submitBatch({ chiefComplaint: "", patientLabel: "" })
  }
}
