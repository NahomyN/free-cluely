# CasePanel Overlay Windows QA Checklist

Run this checklist against a packaged build before distributing an installer.

## Build Under Test

- Version:
- Commit:
- Artifact:
- Windows version:
- Tester:
- Date:

## Install And First Launch

- [ ] `CasePanel Setup <version>.exe` launches without SmartScreen or installer errors.
- [ ] Installer shows CasePanel/Aclera iconography, not the default Electron icon.
- [ ] Installed app is named `CasePanel`.
- [ ] Publisher/version metadata shows `Aclera-AI` where Windows exposes it.
- [ ] App starts hidden after first launch.
- [ ] `Ctrl+Shift+Space` centers and shows the overlay.
- [ ] `Ctrl+B` hides and shows the overlay.
- [ ] Tray menu shows CasePanel actions and can show/toggle/quit the app.

## Mock Backend Flow

Start the mock backend:

```powershell
npm run mock-backend
```

Use endpoint `http://localhost:7777` and pairing PIN `12345`.

- [ ] Settings opens from the overlay toolbar.
- [ ] Endpoint saves and persists after closing/reopening Settings.
- [ ] Pairing succeeds and displays the paired mock user.
- [ ] Unpair removes the token and user display.
- [ ] Pairing still succeeds after app restart.

## Screenshot Batch

- [ ] With the overlay visible, `Ctrl+H` hides the overlay, captures the desktop, restores the overlay, and adds one screenshot thumbnail.
- [ ] With the overlay hidden, `Ctrl+H` captures the desktop and keeps the overlay hidden.
- [ ] Multiple screenshots append to the queue.
- [ ] Deleting a screenshot removes it from the queue.
- [ ] Queue cap behavior works after 20 screenshots.
- [ ] `Esc` clears the queue and returns to the queue screen.

## Submit Flow

- [ ] Submit is disabled until screenshots, patient label, and chief complaint are present.
- [ ] `Ctrl+Enter` opens the confirmation modal when the batch is valid.
- [ ] Confirmation modal shows patient label, chief complaint, and screenshot count.
- [ ] Cancel returns to the queue without submitting.
- [ ] Confirm creates a new workspace, uploads screenshots, extracts screenshots, saves chief complaint, and reaches Submitted state.
- [ ] `Open in CasePanel ->` opens the expected workspace URL in the default browser.
- [ ] `Start new batch` returns to a clean queue.

## Abort And Error Handling

- [ ] `Esc` during submission aborts any in-flight request and clears local queues.
- [ ] Invalid endpoint shows a useful pairing/submission error.
- [ ] Wrong PIN returns a useful pairing error without storing a token.
- [ ] Mock backend stopped during submit surfaces an error and allows starting a new batch.

## Persistence And Security

- [ ] Pairing survives app restart.
- [ ] Pairing token is not visible in app UI or logs.
- [ ] Token is removed after Unpair.
- [ ] Screenshots are deleted after successful submit.
- [ ] Screenshots are deleted after `Esc` clear.
- [ ] Uninstall does not remove app data unless explicitly requested by a future release policy.

## Release Metadata

- [ ] File properties show product name `CasePanel`.
- [ ] File properties show company `Aclera-AI`.
- [ ] File properties show copyright `Copyright (c) 2026 Aclera-AI. All rights reserved.`
- [ ] Installer and portable executable have valid signatures when signing secrets are configured.
- [ ] `Get-AuthenticodeSignature` returns `Valid` for signed release artifacts.

Example signature check:

```powershell
Get-AuthenticodeSignature ".\release\CasePanel Setup 1.0.0.exe" | Format-List
```
