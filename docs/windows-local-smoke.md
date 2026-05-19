# Local Windows Smoke Result

This is the non-interactive local smoke pass that can be run without a human
using the desktop UI.

## Result

- `npm run smoke:mock`: passed.
- `npm run build`: passed.
- `npm run dist`: passed.
- Packaged app launch: passed.
- Packaged app process: `CasePanel`, responding.
- Packaged `resources/icon.png`: present.
- Packaged executable metadata:
  - Product name: `CasePanel`
  - Company name: `Aclera-AI`
  - Copyright: `Copyright (c) 2026 Aclera-AI. All rights reserved.`
- Local signing status: unsigned because no signing certificate environment
  variables were provided.

## Still Requires Human QA

The checklist in `docs/windows-qa-checklist.md` still needs a hands-on pass for
global hotkeys, tray menu behavior, screenshot capture semantics, pairing
persistence, and the visual installer experience. Those behaviors require
interactive control of the Windows desktop.
