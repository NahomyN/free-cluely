// CasePanelClient talks to the CasePanel backend per CASEPANEL_BACKEND_SPEC.md.
//
// Responsibilities:
//   - Persist endpoint URL (plaintext) and overlay token (encrypted via safeStorage)
//   - Pair with backend by exchanging a 5-digit PIN for a long-lived token
//   - Create workspace, upload files, trigger vision extract, save chart data
//   - Compose those into a single submitBatch flow that streams progress events
//
// Wire format mirrors the backend spec exactly. When the spec changes, update
// both this file and CASEPANEL_BACKEND_SPEC.md in lockstep.

import { safeStorage } from "electron"
import Store from "electron-store"
import * as fs from "fs"
import * as path from "path"

import type {
  PairingResponse,
  WorkspaceCreateResponse,
  FileUploadResponse,
  ExtractResponse,
  SubmitProgress,
} from "../src/types/casepanel"

interface PersistedConfig {
  endpoint: string
  tokenEncrypted: string  // base64 of safeStorage.encryptString output
  user: PairingResponse["user"] | null
}

interface SubmitBatchArgs {
  chiefComplaint: string
  patientLabel: string
  screenshotPaths: string[]
}

const LOCAL_DEV_ENDPOINT = (
  process.env.CASEPANEL_LOCAL_API_URL || "http://localhost:8000"
).replace(/\/+$/, "")
const LOCAL_DEV_TOKEN = process.env.CASEPANEL_LOCAL_DEV_TOKEN || "dev-token"
const LOCAL_DEV_CONNECT_ENABLED =
  process.env.NODE_ENV === "development" ||
  process.env.CASEPANEL_ENABLE_LOCAL_DEV_CONNECT === "1"

// We type the Store loosely because electron-store's generics confuse TS when
// the persisted shape includes optional fields. Operationally we always read
// through these accessors which enforce the shape.
type LooseStore = {
  get: (key: string) => unknown
  set: (key: string, value: unknown) => void
  delete: (key: string) => void
}

export class CasePanelClient {
  private store: LooseStore
  private abortController: AbortController | null = null

  constructor() {
    this.store = new Store<PersistedConfig>({
      name: "casepanel-config",
      defaults: {
        endpoint: "",
        tokenEncrypted: "",
        user: null,
      },
    }) as unknown as LooseStore
  }

  // ----- Endpoint -----

  getEndpoint(): string {
    return (this.store.get("endpoint") as string) || ""
  }

  setEndpoint(url: string): void {
    // Strip trailing slash so we can concat paths without doubling.
    const normalized = url.replace(/\/+$/, "")
    this.assertSafeEndpoint(normalized)
    this.store.set("endpoint", normalized)
  }

  // ----- Token -----

  getToken(): string | null {
    const encrypted = this.store.get("tokenEncrypted") as string
    if (!encrypted) return null
    try {
      return safeStorage.decryptString(Buffer.from(encrypted, "base64"))
    } catch {
      return null
    }
  }

  hasToken(): boolean {
    return this.getToken() !== null
  }

  getUser(): PairingResponse["user"] | null {
    return (this.store.get("user") as PairingResponse["user"]) ?? null
  }

  isLocalDevAuth(): boolean {
    return this.isLocalDevEndpoint(this.getEndpoint()) && this.hasToken()
  }

  isLocalDevConnectAvailable(): boolean {
    return LOCAL_DEV_CONNECT_ENABLED
  }

  clearAuth(): void {
    this.store.delete("tokenEncrypted")
    this.store.delete("user")
  }

  private setToken(token: string): void {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("safeStorage encryption is not available on this platform.")
    }
    const encrypted = safeStorage.encryptString(token)
    this.store.set("tokenEncrypted", encrypted.toString("base64"))
  }

  async pairLocalDev(): Promise<PairingResponse> {
    if (!LOCAL_DEV_CONNECT_ENABLED) {
      throw new Error("Local dev connect is disabled outside the dev app.")
    }

    const res = await fetch(`${LOCAL_DEV_ENDPOINT}/api/v1/pairing/generate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOCAL_DEV_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ device_name: "CasePanel desktop overlay (local dev)" }),
    })

    if (!res.ok) {
      const detail = await this.readErrorDetail(res)
      throw new Error(`Local dev pairing failed (${res.status}): ${detail}`)
    }

    const data = (await res.json()) as { code?: string }
    if (!data.code) {
      throw new Error("Local dev pairing failed: backend did not return a pairing code.")
    }

    this.setEndpoint(LOCAL_DEV_ENDPOINT)
    return this.pair(data.code)
  }

  // ----- Pairing -----

  async pair(pin: string): Promise<PairingResponse> {
    const endpoint = this.getEndpoint()
    if (!endpoint) {
      throw new Error("Endpoint not configured. Set the CasePanel base URL first.")
    }
    if (!/^\d{5}$/.test(pin)) {
      throw new Error("Pairing code must be exactly 5 digits.")
    }

    const res = await fetch(`${endpoint}/api/v1/pairing/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: pin }),
    })

    if (!res.ok) {
      const detail = await this.readErrorDetail(res)
      throw new Error(`Pairing failed (${res.status}): ${detail}`)
    }

    const data = (await res.json()) as PairingResponse
    this.setToken(data.overlay_token)
    this.store.set("user", data.user)
    return data
  }

  // ----- API calls -----

  private async authedFetch(
    pathname: string,
    init: RequestInit & { isFormData?: boolean } = {},
  ): Promise<Response> {
    const endpoint = this.getEndpoint()
    const token = this.getToken()
    if (!endpoint) throw new Error("Endpoint not configured.")
    if (!token) throw new Error("Not paired. Run pairing flow first.")

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      ...((init.headers as Record<string, string>) ?? {}),
    }
    // Only set Content-Type for JSON bodies. fetch sets the multipart boundary
    // itself when the body is FormData.
    if (!init.isFormData && init.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json"
    }

    const { isFormData, ...rest } = init
    return fetch(`${endpoint}${pathname}`, {
      ...rest,
      headers,
      signal: this.abortController?.signal,
    })
  }

  async createWorkspace(displayName: string): Promise<WorkspaceCreateResponse> {
    const res = await this.authedFetch("/api/v1/workspaces", {
      method: "POST",
      body: JSON.stringify({ type: "admission", display_name: displayName }),
    })
    if (!res.ok) {
      throw new Error(`Workspace create failed (${res.status}): ${await this.readErrorDetail(res)}`)
    }
    return (await res.json()) as WorkspaceCreateResponse
  }

  async uploadScreenshot(workspaceId: string, filePath: string): Promise<FileUploadResponse> {
    const fileBuffer = await fs.promises.readFile(filePath)
    const filename = path.basename(filePath)
    // Node's fetch supports Blob/FormData natively in Electron 33+ via undici.
    const blob = new Blob([fileBuffer], { type: "image/png" })
    const form = new FormData()
    form.append("file", blob, filename)

    const res = await this.authedFetch(`/api/v1/workspaces/${workspaceId}/files`, {
      method: "POST",
      body: form,
      isFormData: true,
    })
    if (!res.ok) {
      throw new Error(`Upload failed (${res.status}): ${await this.readErrorDetail(res)}`)
    }
    return (await res.json()) as FileUploadResponse
  }

  async extractScreenshots(workspaceId: string, fileIds: string[]): Promise<ExtractResponse> {
    const res = await this.authedFetch(
      `/api/v1/workspaces/${workspaceId}/extract-screenshots`,
      {
        method: "POST",
        body: JSON.stringify({ file_ids: fileIds }),
      },
    )
    if (!res.ok) {
      throw new Error(`Extract failed (${res.status}): ${await this.readErrorDetail(res)}`)
    }
    return (await res.json()) as ExtractResponse
  }

  async saveChartData(workspaceId: string, text: string): Promise<void> {
    const res = await this.authedFetch(`/api/v1/workspaces/${workspaceId}/chart-data`, {
      method: "POST",
      body: JSON.stringify({ text }),
    })
    if (!res.ok) {
      throw new Error(`Save chart data failed (${res.status}): ${await this.readErrorDetail(res)}`)
    }
  }

  getWorkspaceUrl(workspaceId: string): string {
    // Convention: web app at the same host, /workspace/{id}. If your deployment
    // splits API and web onto different domains, override via WEB_BASE_URL env.
    const apiBase = this.getEndpoint()
    const webBase = process.env.CASEPANEL_WEB_BASE_URL || this.defaultWebBase(apiBase)
    return `${webBase}/workspace/${workspaceId}`
  }

  private defaultWebBase(apiBase: string): string {
    if (this.isLocalDevEndpoint(apiBase)) {
      return "http://localhost:3000"
    }
    return apiBase
  }

  private isLocalDevEndpoint(apiBase: string): boolean {
    try {
      const parsed = new URL(apiBase)
      return (
        parsed.protocol === "http:" &&
        (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
        parsed.port === "8000"
      )
    } catch {
      return false
    }
  }

  private assertSafeEndpoint(apiBase: string): void {
    let parsed: URL
    try {
      parsed = new URL(apiBase)
    } catch {
      throw new Error("CasePanel endpoint must be a valid URL.")
    }

    if (parsed.protocol === "https:") return
    if (parsed.protocol === "http:" && this.isLocalDevEndpoint(apiBase)) return
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return
    }

    throw new Error("CasePanel endpoint must use HTTPS outside localhost.")
  }

  // ----- Composite flow: submitBatch -----
  // Yields progress events as it goes. Callers iterate this and forward each
  // chunk to the renderer.

  async *submitBatch(args: SubmitBatchArgs): AsyncIterable<SubmitProgress> {
    this.abortController = new AbortController()

    try {
      yield { stage: "creating-workspace" }
      const ws = await this.createWorkspace(args.patientLabel || "New Patient")
      yield { stage: "workspace-created", workspaceId: ws.public_id }

      const fileIds: string[] = []
      for (let i = 0; i < args.screenshotPaths.length; i++) {
        const filePath = args.screenshotPaths[i]
        yield {
          stage: "uploading",
          current: i + 1,
          total: args.screenshotPaths.length,
          filename: path.basename(filePath),
        }
        const uploaded = await this.uploadScreenshot(ws.public_id, filePath)
        fileIds.push(uploaded.file_id)
        yield {
          stage: "uploaded",
          current: i + 1,
          total: args.screenshotPaths.length,
        }
      }

      if (fileIds.length > 0) {
        yield { stage: "extracting", fileCount: fileIds.length }
        const extract = await this.extractScreenshots(ws.public_id, fileIds)
        yield {
          stage: "extracted",
          chars: extract.extracted_chars,
          failed: extract.files_failed.length,
        }
      }

      if (args.chiefComplaint.trim()) {
        yield { stage: "saving-chart-data" }
        await this.saveChartData(
          ws.public_id,
          `Chief complaint: ${args.chiefComplaint.trim()}`,
        )
      }

      yield {
        stage: "done",
        workspaceUrl: this.getWorkspaceUrl(ws.public_id),
        workspaceId: ws.public_id,
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown error"
      const recoverable = e instanceof Error && e.name === "AbortError"
      yield { stage: "error", message, recoverable }
    } finally {
      this.abortController = null
    }
  }

  abort(): void {
    this.abortController?.abort()
  }

  // ----- Helpers -----

  private async readErrorDetail(res: Response): Promise<string> {
    try {
      const body = await res.json()
      return (body && (body.detail || body.message)) || res.statusText
    } catch {
      return res.statusText
    }
  }
}
