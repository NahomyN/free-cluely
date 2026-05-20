# CasePanel Overlay

A Windows-first Electron overlay that captures clinical encounters from your
screen and ships them to a paired CasePanel server for chart-data extraction.

> **Proprietary.** This repository is proprietary CasePanel software. It
> includes Apache-2.0 material derived from
> [`Prat011/free-cluely`](https://github.com/Prat011/free-cluely); see
> [`NOTICE`](NOTICE) and [`LICENSE`](LICENSE).

The overlay is intentionally narrow in scope: it is a **data-collection
client**, not a synthesis tool. It takes screenshots, uploads them to a fresh
workspace on your CasePanel server, asks the server to extract chart data,
saves the result, and hands you a link to open the workspace in CasePanel.

## How it works

```
[ Ctrl+H screenshot ]  ->  [ patient + CC ]  ->  [ Ctrl+Enter submit ]
       |                                                  |
       v                                                  v
  local PNG queue                    POST /workspaces  ->  upload PNGs
                                                                |
                                                                v
                                                    POST /extract-screenshots
                                                                |
                                                                v
                                                       POST /chart-data
                                                                |
                                                                v
                                                  "Open in CasePanel ->"
```

A fresh workspace is created per submit. There is no workspace selection UI
in the overlay.

## Install

Download `CasePanel Setup <version>.exe` from a release artifact and run it.
On first launch the overlay is hidden; press `Ctrl+Shift+Space` to center it
on screen.

The first time you open Settings, paste your CasePanel server URL (for
example `https://casepanel.example.com`), click **Pair**, and enter the
5-digit pairing PIN your CasePanel server shows you. The pairing token is
encrypted on disk via Electron's `safeStorage` and persisted in
`electron-store`.

There are no API keys. There is no Gemini, Ollama, or local OCR. All vision
work runs server-side at the paired CasePanel.

## Hotkeys

All hotkeys are global - they work whether or not the overlay window has
focus.

| Hotkey | Action |
| --- | --- |
| `Ctrl+H` | Take a screenshot and add it to the batch |
| `Ctrl+Enter` | Open the submit-confirm modal for the current batch |
| `Esc` | Abort an in-flight submit, clear the batch, return to the queue |
| `Ctrl+B` | Toggle overlay visibility |
| `Ctrl+Shift+Space` | Center the overlay window on screen |
| `Ctrl+Left` / `Right` / `Up` / `Down` | Move the overlay window |
| `Ctrl+Q` | Quit |

## Local development

Requires Node.js (tested on 20+) and npm.

```powershell
git clone <this-repo>
cd free-cluely
npm install
```

The repo ships with a zero-dependency mock CasePanel backend for local
development. Run it in one terminal and the overlay in another:

```powershell
# terminal 1
npm run mock-backend

# terminal 2
npm start
```

The mock listens on `http://localhost:7777` and accepts pairing PIN `12345`.
In the overlay, set the endpoint to `http://localhost:7777` and pair with
that PIN. Submits will exercise the full workspace -> upload ->
extract-screenshots -> chart-data flow against fake responses. The mock also
serves `/workspace/<id>` so the **Open in CasePanel** button opens a simple
local workspace page during QA.

To test against the real local CasePanel dev environment, start CasePanel's
backend on `http://localhost:8000` and frontend on `http://localhost:3000`,
then open the overlay settings and click **Connect local dev**. This uses the
CasePanel local `dev-token` only to mint a normal overlay token, so the rest of
the desktop flow matches production pairing.

The same contract can be checked without the UI:

```powershell
npm run smoke:casepanel-local
```

By default this verifies pairing, workspace creation, screenshot upload, chart
save, and the workspace deep link. Set `CASEPANEL_LOCAL_RUN_OCR=1` to also run
the Document Intelligence -> `gpt-5.4-nano` screenshot OCR endpoint when those
Azure credentials are configured locally.

## Build

```powershell
npm run dist
```

Produces an NSIS installer under `release/` (e.g.
`release/CasePanel Setup 1.0.0.exe`). The app and installer use the
CasePanel/Aclera desktop icon in `build/icon.ico`. Release metadata is owned by
Aclera-AI and uses an all-rights-reserved copyright line.

## Verification

```powershell
npm run build
npm run smoke:mock
npm run dist
```

`npm run smoke:mock` starts the included mock backend on an isolated local port
and verifies the pair -> workspace -> upload -> extract -> chart-data contract,
including the mock workspace page used by **Open in CasePanel**.

Manual Windows release QA is tracked in
[`docs/windows-qa-checklist.md`](docs/windows-qa-checklist.md). Release process
notes are in [`docs/release-checklist.md`](docs/release-checklist.md). The
latest non-interactive local smoke result is documented in
[`docs/windows-local-smoke.md`](docs/windows-local-smoke.md).

## Release signing

Windows signing is configured through electron-builder. Do not commit signing
certificates or passwords. Provide them in the release environment:

```powershell
$env:CSC_LINK="C:\path\to\casepanel-code-signing.pfx"
$env:CSC_KEY_PASSWORD="<pfx password>"
npm run dist
```

`WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` may be used instead for Windows-only
release jobs. If these variables are absent, electron-builder will still build
unsigned local artifacts.

The GitHub Actions workflow `.github/workflows/release-windows.yml` uses the
same variables from repository secrets and uploads the Windows artifacts.

For no-cost trusted handoff to a small number of known machines, use the
self-signed dev certificate flow in
[`docs/free-dev-signing.md`](docs/free-dev-signing.md):

```powershell
npm run signing:dev-cert
npm run signing:trust-dev-cert
npm run dist:dev-signed
npm run release:handoff
```

## Third-party attribution

This project includes Apache-2.0 material derived from
[`Prat011/free-cluely`](https://github.com/Prat011/free-cluely). The Apache
License 2.0 text covering that material is preserved in
[`LICENSE`](LICENSE); see [`NOTICE`](NOTICE) for the upstream commit
reference and attribution.

## License

This project is proprietary. All rights reserved.

The Apache-2.0 third-party material described in [`NOTICE`](NOTICE) remains
under its original terms.
