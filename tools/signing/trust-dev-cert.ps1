param(
  [string]$RootCertificatePath = ".certs/aclera-ai-dev-root-ca.cer",
  [string]$PublisherCertificatePath = ".certs/aclera-ai-dev-code-signing.cer"
)

$ErrorActionPreference = "Stop"

function Import-IntoCurrentUserStore {
  param(
    [string]$CertificatePath,
    [string]$StoreName
  )

  $resolvedPath = Resolve-Path $CertificatePath
  $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($resolvedPath)
  $store = New-Object System.Security.Cryptography.X509Certificates.X509Store(
    $StoreName,
    [System.Security.Cryptography.X509Certificates.StoreLocation]::CurrentUser
  )

  try {
    $store.Open([System.Security.Cryptography.X509Certificates.OpenFlags]::ReadWrite)
    $alreadyTrusted = $store.Certificates |
      Where-Object { $_.Thumbprint -eq $cert.Thumbprint } |
      Select-Object -First 1
    if (-not $alreadyTrusted) {
      $store.Add($cert)
      Write-Host "Added $($cert.Subject) to CurrentUser\$StoreName."
    } else {
      Write-Host "Already trusted in CurrentUser\$StoreName."
    }
  } finally {
    $store.Close()
  }

  return $cert
}

$root = Import-IntoCurrentUserStore -CertificatePath $RootCertificatePath -StoreName "Root"
$publisher = Import-IntoCurrentUserStore -CertificatePath $PublisherCertificatePath -StoreName "TrustedPublisher"

Write-Host "Trusted CasePanel dev signing chain:"
Write-Host "  Root:      $($root.Subject)"
Write-Host "  Root TP:   $($root.Thumbprint)"
Write-Host "  Publisher: $($publisher.Subject)"
Write-Host "  Pub TP:    $($publisher.Thumbprint)"
