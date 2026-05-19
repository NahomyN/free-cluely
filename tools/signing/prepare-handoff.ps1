param(
  [string]$OutDir = "release/handoff",
  [string]$RootCertificatePath = ".certs/aclera-ai-dev-root-ca.cer",
  [string]$PublisherCertificatePath = ".certs/aclera-ai-dev-code-signing.cer"
)

$ErrorActionPreference = "Stop"

$package = Get-Content package.json | ConvertFrom-Json
$version = $package.version
$installer = "release/CasePanel Setup $version.exe"

if (-not (Test-Path $installer)) {
  throw "Installer not found at '$installer'. Run npm run dist:dev-signed first."
}

if (-not (Test-Path $RootCertificatePath)) {
  throw "Root certificate not found at '$RootCertificatePath'. Run npm run signing:dev-cert first."
}

if (-not (Test-Path $PublisherCertificatePath)) {
  throw "Publisher certificate not found at '$PublisherCertificatePath'. Run npm run signing:dev-cert first."
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

Copy-Item $installer -Destination $OutDir -Force
Copy-Item $RootCertificatePath -Destination (Join-Path $OutDir "aclera-ai-dev-root-ca.cer") -Force
Copy-Item $PublisherCertificatePath -Destination (Join-Path $OutDir "aclera-ai-dev-code-signing.cer") -Force
Copy-Item "tools/signing/trust-dev-cert.ps1" -Destination $OutDir -Force
Copy-Item "tools/signing/Install-CasePanel-Trusted.cmd" -Destination $OutDir -Force

Write-Host "Handoff folder ready: $OutDir"
Write-Host ""
Write-Host "Send your brother this folder. He should run:"
Write-Host "  Install-CasePanel-Trusted.cmd"
