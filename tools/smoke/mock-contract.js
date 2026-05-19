const { spawn } = require("node:child_process")

const PORT = Number(process.env.MOCK_PORT || 17777)
const BASE_URL = `http://127.0.0.1:${PORT}`
const TIMEOUT_MS = 10_000

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForMock() {
  const started = Date.now()
  while (Date.now() - started < TIMEOUT_MS) {
    try {
      const res = await fetch(`${BASE_URL}/api/v1/pairing/generate`, {
        method: "POST",
      })
      if (res.ok) return
    } catch {
      // Server is not listening yet.
    }
    await sleep(150)
  }
  throw new Error(`Mock backend did not start at ${BASE_URL}`)
}

async function readJson(res) {
  const body = await res.text()
  let parsed
  try {
    parsed = body ? JSON.parse(body) : {}
  } catch {
    parsed = { raw: body }
  }
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}: ${JSON.stringify(parsed)}`)
  }
  return parsed
}

async function postJson(pathname, token, body) {
  const headers = { "Content-Type": "application/json" }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${BASE_URL}${pathname}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  })
  return readJson(res)
}

async function runSmoke() {
  const pair = await postJson("/api/v1/pairing/exchange", null, {
    code: "12345",
  })
  if (!pair.overlay_token) throw new Error("Pairing response missing token")

  const workspace = await postJson("/api/v1/workspaces", pair.overlay_token, {
    type: "admission",
    display_name: "Smoke Patient",
  })
  if (!workspace.public_id) throw new Error("Workspace response missing public_id")

  const form = new FormData()
  form.append(
    "file",
    new Blob([Buffer.from("casepanel-smoke")], { type: "image/png" }),
    "smoke.png",
  )
  const uploadRes = await fetch(
    `${BASE_URL}/api/v1/workspaces/${workspace.public_id}/files`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${pair.overlay_token}` },
      body: form,
    },
  )
  const upload = await readJson(uploadRes)
  if (!upload.file_id) throw new Error("Upload response missing file_id")

  const extract = await postJson(
    `/api/v1/workspaces/${workspace.public_id}/extract-screenshots`,
    pair.overlay_token,
    { file_ids: [upload.file_id] },
  )
  if (extract.files_processed !== 1) {
    throw new Error(`Expected one extracted file, got ${extract.files_processed}`)
  }

  const chart = await postJson(
    `/api/v1/workspaces/${workspace.public_id}/chart-data`,
    pair.overlay_token,
    { text: "Chief complaint: smoke test" },
  )
  if (chart.status !== "saved") {
    throw new Error(`Expected chart save status, got ${chart.status}`)
  }

  const workspacePage = await fetch(`${BASE_URL}/workspace/${workspace.public_id}`)
  const workspaceHtml = await workspacePage.text()
  if (!workspacePage.ok || !workspaceHtml.includes("Smoke Patient")) {
    throw new Error("Mock workspace page did not render submitted workspace")
  }

  console.log(
    JSON.stringify({
      paired: true,
      workspace: workspace.public_id,
      uploaded: upload.file_id,
      extractedChars: extract.extracted_chars,
      chartStatus: chart.status,
    }),
  )
}

async function main() {
  const mock = spawn(process.execPath, ["tools/mock-backend/server.js"], {
    cwd: process.cwd(),
    env: { ...process.env, MOCK_PORT: String(PORT) },
    stdio: ["ignore", "pipe", "pipe"],
  })

  let stderr = ""
  mock.stderr.on("data", (chunk) => {
    stderr += chunk.toString()
  })

  try {
    await waitForMock()
    await runSmoke()
  } finally {
    mock.kill()
  }

  if (mock.exitCode && mock.exitCode !== 0) {
    throw new Error(`Mock backend exited with ${mock.exitCode}: ${stderr}`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
