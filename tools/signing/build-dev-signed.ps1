param(
  [string]$PfxPath = ".certs/aclera-ai-dev-code-signing.pfx",
  [string]$Password = $env:CASEPANEL_DEV_CERT_PASSWORD
)

$ErrorActionPreference = "Stop"

if (-not $Password) {
  $Password = "casepanel-dev-cert"
}

if (-not (Test-Path $PfxPath) -or -not (Test-Path ".certs/aclera-ai-dev-root-ca.cer")) {
  Write-Host "Dev signing certificate chain not found. Creating one first..."
  & powershell -NoProfile -ExecutionPolicy Bypass -File tools/signing/create-dev-cert.ps1 -Password $Password
}

$resolvedPfx = Resolve-Path $PfxPath
$env:CSC_LINK = $resolvedPfx
$env:CSC_KEY_PASSWORD = $Password

if ($env:CASEPANEL_DEV_SIGN_WITH_TIMESTAMP -ne "1") {
  # Self-signed local handoff builds do not need a trusted timestamp, and the
  # public timestamp service can fail on locked-down or offline networks.
  $env:ELECTRON_BUILDER_OFFLINE = "true"
  Write-Host "Timestamping disabled for dev signing. Set CASEPANEL_DEV_SIGN_WITH_TIMESTAMP=1 to re-enable it."
}

Write-Host "Building signed Windows artifacts with $resolvedPfx"
& npm.cmd run dist
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

$targets = @(
  "release/CasePanel Setup 1.0.0.exe",
  "release/CasePanel 1.0.0.exe",
  "release/win-unpacked/CasePanel.exe"
)

Write-Host ""
Write-Host "Signature status:"
foreach ($target in $targets) {
  if (Test-Path $target) {
    $sig = Get-AuthenticodeSignature $target
    Write-Host "  $target -> $($sig.Status)"
  }
}

Write-Host ""
Write-Host "If status is not Valid on this machine, run:"
Write-Host "  npm run signing:trust-dev-cert"
