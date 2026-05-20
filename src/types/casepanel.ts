// CasePanel API response types. Mirrors CASEPANEL_BACKEND_SPEC.md.

export interface PairingResponse {
  overlay_token: string
  user: {
    id: string
    email: string
    display_name: string
  }
  expires_at: string
}

export interface WorkspaceCreateResponse {
  public_id: string
  display_name: string
  type: string
  active_phase: string | null
  created_at: string
}

export interface FileUploadResponse {
  file_id: string
  filename: string
  status: 'processing' | 'ready' | 'error'
  content_category: 'image' | 'text'
  extracted_text_length: number
}

export interface ExtractResponse {
  extracted_chars: number
  files_processed: number
  files_failed: Array<{ file_id: string; reason: string }>
  files_failed_count?: number
}

// Submit-batch progress events. Streamed from main to renderer over the
// 'submit-progress' IPC channel.
export type SubmitProgress =
  | { stage: 'creating-workspace' }
  | { stage: 'workspace-created'; workspaceId: string }
  | { stage: 'uploading'; current: number; total: number; filename: string }
  | { stage: 'uploaded'; current: number; total: number }
  | { stage: 'extracting'; fileCount: number }
  | { stage: 'extracted'; chars: number; failed: number }
  | { stage: 'saving-chart-data' }
  | { stage: 'done'; workspaceUrl: string; workspaceId: string }
  | { stage: 'error'; message: string; recoverable: boolean }

export interface CasePanelConfig {
  endpoint: string
  hasToken: boolean
  user: PairingResponse['user'] | null
}
