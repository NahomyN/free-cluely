# CasePanel Overlay Release Checklist

## Inputs

- Release version:
- Commit:
- Signing certificate source:
- Backend endpoint target:
- QA checklist result:

## Required Checks

- [ ] `npm ci`
- [ ] `npm run build`
- [ ] `npm run smoke:mock`
- [ ] `npm run dist`
- [ ] Windows QA checklist completed against packaged artifact.
- [ ] Signed release artifacts verified with `Get-AuthenticodeSignature`.

## Signing

Do not commit certificates or passwords. Provide one of these pairs in the
release environment:

- `CSC_LINK` and `CSC_KEY_PASSWORD`
- `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD`

`CSC_LINK` may be a local path to a `.pfx` file or a base64-encoded certificate
payload supported by electron-builder. The certificate publisher should match
`Aclera-AI`.

For a no-cost handoff to a known tester, use the self-signed dev flow:

```powershell
npm run signing:dev-cert
npm run signing:trust-dev-cert
npm run dist:dev-signed
npm run release:handoff
```

That creates `release/handoff/` with the installer, public certificate, and
trust/install launcher. Do not use this path for public distribution.

## Artifacts

Expected Windows outputs under `release/`:

- `CasePanel Setup <version>.exe`
- `CasePanel <version>.exe`
- `CasePanel Setup <version>.exe.blockmap`
- `latest.yml`

Do not commit `release/`, `dist/`, or `dist-electron/`; they are build outputs.

## Post-Release

- [ ] Attach artifacts to the release record.
- [ ] Record the commit hash and artifact hashes.
- [ ] Confirm the CasePanel backend deployed version supports the desktop overlay endpoints.
- [ ] Smoke pair one installed desktop overlay against the intended backend.
