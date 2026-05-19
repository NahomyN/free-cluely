param(
  [string]$RootSubject = "CN=Aclera-AI Dev Root CA",
  [string]$LeafSubject = "CN=Aclera-AI",
  [string]$RootFriendlyName = "Aclera-AI CasePanel Dev Root CA",
  [string]$LeafFriendlyName = "Aclera-AI CasePanel Dev Code Signing",
  [string]$CertDir = ".certs",
  [string]$Password = $env:CASEPANEL_DEV_CERT_PASSWORD
)

$ErrorActionPreference = "Stop"

if (-not $Password) {
  $Password = "casepanel-dev-cert"
}

$resolvedCertDir = Join-Path (Get-Location) $CertDir
New-Item -ItemType Directory -Force -Path $resolvedCertDir | Out-Null

$rootCerPath = Join-Path $resolvedCertDir "aclera-ai-dev-root-ca.cer"
$leafCerPath = Join-Path $resolvedCertDir "aclera-ai-dev-code-signing.cer"
$pfxPath = Join-Path $resolvedCertDir "aclera-ai-dev-code-signing.pfx"

$root = Get-ChildItem Cert:\CurrentUser\My |
  Where-Object { $_.Subject -eq $RootSubject -and $_.FriendlyName -eq $RootFriendlyName } |
  Sort-Object NotAfter -Descending |
  Select-Object -First 1

if (-not $root) {
  $root = New-SelfSignedCertificate `
    -Type Custom `
    -Subject $RootSubject `
    -FriendlyName $RootFriendlyName `
    -CertStoreLocation "Cert:\CurrentUser\My" `
    -KeyAlgorithm RSA `
    -KeyLength 3072 `
    -HashAlgorithm SHA256 `
    -KeyExportPolicy Exportable `
    -KeyUsage CertSign, CRLSign, DigitalSignature `
    -TextExtension @("2.5.29.19={critical}{text}ca=TRUE") `
    -NotAfter (Get-Date).AddYears(10)
}

$leaf = Get-ChildItem Cert:\CurrentUser\My |
  Where-Object {
    $_.Subject -eq $LeafSubject -and
    $_.FriendlyName -eq $LeafFriendlyName -and
    $_.Issuer -eq $RootSubject
  } |
  Sort-Object NotAfter -Descending |
  Select-Object -First 1

if (-not $leaf) {
  $leaf = New-SelfSignedCertificate `
    -Type CodeSigningCert `
    -Subject $LeafSubject `
    -FriendlyName $LeafFriendlyName `
    -Signer $root `
    -CertStoreLocation "Cert:\CurrentUser\My" `
    -KeyAlgorithm RSA `
    -KeyLength 3072 `
    -HashAlgorithm SHA256 `
    -KeyExportPolicy Exportable `
    -KeyUsage DigitalSignature `
    -NotAfter (Get-Date).AddYears(5)
}

$securePassword = ConvertTo-SecureString $Password -AsPlainText -Force
Export-Certificate -Cert $root -FilePath $rootCerPath -Force | Out-Null
Export-Certificate -Cert $leaf -FilePath $leafCerPath -Force | Out-Null
Export-PfxCertificate -Cert $leaf -FilePath $pfxPath -Password $securePassword -ChainOption EndEntityCertOnly -Force | Out-Null

Write-Host "Dev signing certificate chain ready."
Write-Host "Root thumbprint: $($root.Thumbprint)"
Write-Host "Leaf thumbprint: $($leaf.Thumbprint)"
Write-Host "Root CER:        $rootCerPath"
Write-Host "Leaf CER:        $leafCerPath"
Write-Host "Leaf PFX:        $pfxPath"
Write-Host ""
Write-Host "The PFX contains the private key and is ignored by git."
Write-Host "Password source: " -NoNewline
if ($env:CASEPANEL_DEV_CERT_PASSWORD) {
  Write-Host "CASEPANEL_DEV_CERT_PASSWORD"
} else {
  Write-Host "default local dev password"
}
