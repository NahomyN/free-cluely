# Free Dev Signing

This is the no-cost path for hobby/test distribution. It uses a self-signed
Aclera-AI code-signing certificate.

This is not the same as a public CA certificate. It becomes trusted only on
machines where the public `.cer` has been imported into the current user's
trusted certificate stores.

## Build A Dev-Signed Installer

```powershell
npm run signing:dev-cert
npm run signing:trust-dev-cert
npm run dist:dev-signed
npm run release:handoff
```

Outputs:

- `.certs/aclera-ai-dev-root-ca.cer` - public dev root CA cert
- `.certs/aclera-ai-dev-code-signing.cer` - public publisher cert
- `.certs/aclera-ai-dev-code-signing.pfx` - private key, ignored by git
- `release/CasePanel Setup 1.0.0.exe` - signed installer
- `release/handoff/` - folder to send to a trusted tester

## Hand This To A Non-Technical Tester

Send the whole `release/handoff/` folder. The tester runs:

```text
Install-CasePanel-Trusted.cmd
```

That command imports the public Aclera-AI dev root and publisher certificates
into the tester's CurrentUser certificate stores, then launches the CasePanel
installer.

Windows may show a certificate trust prompt the first time. Click **Yes**. That
is the one-time step that makes the dev-signed installer trusted for that
Windows user.

## Notes

- The default local dev PFX password is `casepanel-dev-cert`.
- To override it, set `CASEPANEL_DEV_CERT_PASSWORD` before generating/building.
- Dev-signed local builds skip public timestamping by default so they work on
  locked-down or offline networks. Set `CASEPANEL_DEV_SIGN_WITH_TIMESTAMP=1`
  before `npm run dist:dev-signed` if you explicitly want timestamping.
- Do not send or commit the `.pfx`.
- If Windows says the publisher is not trusted, the tester did not import the
  `.cer` successfully.
- This path is acceptable for a small trusted handoff. Public distribution needs
  a real CA-issued certificate or Azure Artifact Signing.
