@echo off
setlocal

set "HERE=%~dp0"
set "ROOT_CERT=%HERE%aclera-ai-dev-root-ca.cer"
set "PUBLISHER_CERT=%HERE%aclera-ai-dev-code-signing.cer"
set "TRUST_SCRIPT=%HERE%trust-dev-cert.ps1"

if not exist "%ROOT_CERT%" (
  echo Missing root certificate: %ROOT_CERT%
  pause
  exit /b 1
)

if not exist "%PUBLISHER_CERT%" (
  echo Missing publisher certificate: %PUBLISHER_CERT%
  pause
  exit /b 1
)

if not exist "%TRUST_SCRIPT%" (
  echo Missing trust script: %TRUST_SCRIPT%
  pause
  exit /b 1
)

echo CasePanel will add a local Aclera-AI dev certificate to this Windows user.
echo If Windows asks whether to trust the certificate, click Yes.
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%TRUST_SCRIPT%" -RootCertificatePath "%ROOT_CERT%" -PublisherCertificatePath "%PUBLISHER_CERT%"
if errorlevel 1 (
  echo Failed to trust the CasePanel publisher certificate.
  pause
  exit /b 1
)

for %%F in ("%HERE%CasePanel Setup "*.exe) do (
  echo Starting %%~nxF
  start "" "%%~fF"
  exit /b 0
)

echo Could not find CasePanel Setup installer in %HERE%
pause
exit /b 1
