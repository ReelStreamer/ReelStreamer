param([string]$Werk)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location $Werk
npm ci --prefix web --no-audit --no-fund
npm run lint --prefix web
npm test --prefix web
npm run build --prefix web
