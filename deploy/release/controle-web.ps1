param([string]$Werk)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location $Werk
# Alleen opnieuw installeren als de lijst met pakketten (of Node zelf) veranderd is.
$merk = Join-Path $Werk 'web/node_modules/.reelstreamer-lock'
$nu = "$((Get-FileHash web/package-lock.json).Hash) $(node --version)"
if (-not (Test-Path -LiteralPath $merk) -or (Get-Content -LiteralPath $merk -Raw).Trim() -ne $nu) {
    npm ci --prefix web --no-audit --no-fund
    Set-Content -LiteralPath $merk $nu
}
npm run lint --prefix web
npm test --prefix web
npm run build --prefix web
