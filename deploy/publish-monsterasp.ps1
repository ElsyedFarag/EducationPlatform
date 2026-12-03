# Builds the React app, copies it into the API's wwwroot and publishes everything to ./deploy/publish.
# Run from the repository root in PowerShell:   .\deploy\publish-monsterasp.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$api  = Join-Path $root "src\EducationPlatform.API"
$out  = Join-Path $PSScriptRoot "publish"

Write-Host "1/3 Building the front end..." -ForegroundColor Cyan
Push-Location (Join-Path $root "frontend")
$env:VITE_API_URL = ""            # same origin: the API serves the site
npm install
npm run build
Pop-Location

Write-Host "2/3 Copying the build into wwwroot..." -ForegroundColor Cyan
$www = Join-Path $api "wwwroot"
if (Test-Path $www) { Remove-Item $www -Recurse -Force }
Copy-Item (Join-Path $root "frontend\dist") $www -Recurse

Write-Host "3/3 Publishing the API..." -ForegroundColor Cyan
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
dotnet publish (Join-Path $api "EducationPlatform.API.csproj") -c Release -o $out

Write-Host "Done. Upload the contents of: $out" -ForegroundColor Green
Write-Host "Do NOT overwrite or delete App_Data on the server (uploaded files live there) or appsettings.Production.json." -ForegroundColor Yellow
