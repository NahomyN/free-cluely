const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

const BASE_URL = process.env.CASEPANEL_LOCAL_API_URL || "http://localhost:8000"
const DEV_TOKEN = process.env.CASEPANEL_LOCAL_DEV_TOKEN || "dev-token"
const RUN_OCR = process.env.CASEPANEL_LOCAL_RUN_OCR === "1"

async function readJson(res) {
  const body = await res.text()
  const parsed = body ? JSON.parse(body) : {}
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

async function assertReachable(url, label) {
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`${label} is not reachable at ${url}: ${reason}`)
  }
}

async function main() {
  await assertReachable(`${BASE_URL}/healthz`, "CasePanel backend")
  await assertReachable(process.env.CASEPANEL_LOCAL_WEB_URL || "http://localhost:3000", "CasePanel frontend")

  const pairing = await postJson("/api/v1/pairing/generate", DEV_TOKEN, {})
  const paired = await postJson("/api/v1/pairing/exchange", null, {
    code: pairing.code,
  })
  if (!paired.overlay_token) throw new Error("Pairing response missing overlay_token")

  const workspace = await postJson("/api/v1/workspaces", paired.overlay_token, {
    type: "admission",
    display_name: "Local Overlay Smoke",
  })
  if (!workspace.public_id) throw new Error("Workspace response missing public_id")

  const oneByOnePng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  )
  const filePath = path.join(os.tmpdir(), `casepanel-local-smoke-${Date.now()}.png`)
  fs.writeFileSync(filePath, oneByOnePng)

  try {
    const form = new FormData()
    form.append("file", new Blob([oneByOnePng], { type: "image/png" }), path.basename(filePath))
    const upload = await readJson(await fetch(
      `${BASE_URL}/api/v1/workspaces/${workspace.public_id}/files`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${paired.overlay_token}` },
        body: form,
      },
    ))
    if (!upload.file_id) throw new Error("Upload response missing file_id")

    let extract = null
    if (RUN_OCR) {
      extract = await postJson(
        `/api/v1/workspaces/${workspace.public_id}/extract-screenshots`,
        paired.overlay_token,
        { file_ids: [upload.file_id] },
      )
    }

    const chart = await postJson(
      `/api/v1/workspaces/${workspace.public_id}/chart-data`,
      paired.overlay_token,
      { text: "Chief complaint: local smoke test" },
    )
    if (chart.status !== "saved") throw new Error("Chart save did not report saved")

    const workspacePage = await fetch(
      `${process.env.CASEPANEL_LOCAL_WEB_URL || "http://localhost:3000"}/workspace/${workspace.public_id}`,
    )
    if (!workspacePage.ok) throw new Error(`Workspace page failed: ${workspacePage.status}`)

    console.log(JSON.stringify({
      paired: true,
      workspace: workspace.public_id,
      uploaded: upload.file_id,
      ocrRan: RUN_OCR,
      extractedChars: extract?.extracted_chars ?? null,
      chartStatus: chart.status,
      workspacePage: workspacePage.status,
    }))
  } finally {
    fs.rmSync(filePath, { force: true })
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
