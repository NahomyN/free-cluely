// Local mock for the CasePanel backend endpoints the overlay depends on.
// Implements CASEPANEL_BACKEND_SPEC.md just enough to drive the overlay
// end-to-end while the real backend ships.
//
// Run with: node tools/mock-backend/server.js
// Pair with PIN: 12345 (always valid in mock mode)
// Endpoint to set in the overlay: http://localhost:7777
//
// Deliberately uses Node http with no dependencies — keeps install lean.

const http = require("http")
const crypto = require("crypto")

const PORT = process.env.MOCK_PORT || 7777
const PAIRING_PIN = "12345"
const MOCK_TOKEN = "mock-overlay-token-" + crypto.randomBytes(8).toString("hex")
const MOCK_USER = {
  id: "mock-user-public-id",
  email: "mock@casepanel.local",
  display_name: "Mock User",
}

// In-memory state — workspace_id → { display_name, files: [...], chart_text }
const workspaces = new Map()
let workspaceSeq = 1
let fileSeq = 1

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  })
  res.end(JSON.stringify(body))
}

function sendError(res, status, detail) {
  send(res, status, { detail })
}

async function readJsonBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString("utf8")
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return null  // signal parse error
  }
}

async function readMultipartFile(req) {
  // Trivially extract the first uploaded file's filename + length. We don't
  // actually need to parse the bytes — the mock just records that an upload
  // happened.
  const contentType = req.headers["content-type"] || ""
  const boundaryMatch = contentType.match(/boundary=(.+)$/)
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks)
  if (!boundaryMatch) {
    return { filename: "unknown", size: raw.length }
  }
  // Filename is in the Content-Disposition header inside the part. Cheap parse:
  const text = raw.toString("binary")
  const filenameMatch = text.match(/filename="([^"]+)"/)
  return {
    filename: filenameMatch ? filenameMatch[1] : "unknown",
    size: raw.length,
  }
}

function checkAuth(req, res) {
  const auth = req.headers.authorization
  if (auth !== `Bearer ${MOCK_TOKEN}`) {
    sendError(res, 401, "Unauthorized — pair with PIN 12345 first.")
    return false
  }
  return true
}

const server = http.createServer(async (req, res) => {
  // CORS preflight, in case anything cares.
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    })
    res.end()
    return
  }

  const url = req.url || "/"
  const method = req.method || "GET"
  console.log(`[mock] ${method} ${url}`)

  // Pairing exchange — no auth required
  if (method === "POST" && url === "/api/v1/pairing/exchange") {
    const body = await readJsonBody(req)
    if (body === null) return sendError(res, 400, "Invalid JSON")
    if (!/^\d{5}$/.test(body.code || "")) {
      return sendError(res, 400, "code must be a 5-digit string")
    }
    if (body.code !== PAIRING_PIN) {
      return sendError(res, 401, "Invalid or expired pairing code")
    }
    return send(res, 200, {
      overlay_token: MOCK_TOKEN,
      user: MOCK_USER,
      expires_at: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
    })
  }

  // Pairing generate — auth required, but the mock accepts anything since the
  // overlay never calls this (it's called by the web UI). Still implement it
  // for completeness.
  if (method === "POST" && url === "/api/v1/pairing/generate") {
    return send(res, 200, {
      code: PAIRING_PIN,
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      expires_in_seconds: 300,
    })
  }

  // Everything below requires the mock token.
  if (!checkAuth(req, res)) return

  // Create workspace
  if (method === "POST" && url === "/api/v1/workspaces") {
    const body = await readJsonBody(req)
    if (body === null) return sendError(res, 400, "Invalid JSON")
    const id = `ws-${workspaceSeq++}`
    workspaces.set(id, {
      display_name: body.display_name || "New Patient",
      files: [],
      chart_text: "",
    })
    return send(res, 201, {
      public_id: id,
      display_name: workspaces.get(id).display_name,
      type: body.type || "admission",
      active_phase: null,
      created_at: new Date().toISOString(),
    })
  }

  // Upload file: POST /api/v1/workspaces/{id}/files
  let m = url.match(/^\/api\/v1\/workspaces\/([^/]+)\/files$/)
  if (method === "POST" && m) {
    const wsId = m[1]
    if (!workspaces.has(wsId)) return sendError(res, 404, "Workspace not found")
    const file = await readMultipartFile(req)
    const fileId = `file-${fileSeq++}`
    workspaces.get(wsId).files.push({ id: fileId, ...file })
    return send(res, 200, {
      file_id: fileId,
      filename: file.filename,
      status: "ready",
      content_category: "image",
      extracted_text_length: 0,
    })
  }

  // Extract screenshots: POST /api/v1/workspaces/{id}/extract-screenshots
  m = url.match(/^\/api\/v1\/workspaces\/([^/]+)\/extract-screenshots$/)
  if (method === "POST" && m) {
    const wsId = m[1]
    if (!workspaces.has(wsId)) return sendError(res, 404, "Workspace not found")
    const body = await readJsonBody(req)
    if (body === null) return sendError(res, 400, "Invalid JSON")
    const fileIds = Array.isArray(body.file_ids) ? body.file_ids : []
    if (fileIds.length > 30) return sendError(res, 413, "Maximum 30 files per extract request")
    // Pretend to extract ~250 chars per file.
    const chars = fileIds.length * 250
    workspaces.get(wsId).chart_text += `[mock vision extract: ${chars} chars]\n`
    return send(res, 200, {
      extracted_chars: chars,
      files_processed: fileIds.length,
      files_failed: [],
    })
  }

  // Save chart data: POST /api/v1/workspaces/{id}/chart-data
  m = url.match(/^\/api\/v1\/workspaces\/([^/]+)\/chart-data$/)
  if (method === "POST" && m) {
    const wsId = m[1]
    if (!workspaces.has(wsId)) return sendError(res, 404, "Workspace not found")
    const body = await readJsonBody(req)
    if (body === null) return sendError(res, 400, "Invalid JSON")
    const text = String(body.text || "")
    workspaces.get(wsId).chart_text += text + "\n"
    return send(res, 200, { status: "saved", length: text.length })
  }

  // Health check / debug
  if (method === "GET" && url === "/api/v1/_mock/state") {
    return send(res, 200, {
      workspaces: Array.from(workspaces.entries()).map(([id, ws]) => ({ id, ...ws })),
    })
  }

  sendError(res, 404, `No mock handler for ${method} ${url}`)
})

server.listen(PORT, () => {
  console.log(`Mock CasePanel backend listening at http://localhost:${PORT}`)
  console.log(`Pair with PIN: ${PAIRING_PIN}`)
  console.log(`Set the overlay endpoint to: http://localhost:${PORT}`)
  console.log(`Inspect mock state at:        GET /api/v1/_mock/state`)
})
