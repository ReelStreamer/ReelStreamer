<#
Zelfde controles als GitHub, lokaal en vóór de push. Draait vanzelf via .githooks/pre-push; los: pwsh pushcheck.ps1
Controleert de commit zelf (in een eigen werkmap), niet wat nog niet gecommit is.
Is precies deze commit al goedgekeurd, dan hoeft het niet nog een keer; toch doen: pwsh pushcheck.ps1 -Opnieuw
Eenmalig aanzetten na een verse clone: git config core.hooksPath .githooks      Overslaan: git push --no-verify
#>
param([string]$Commit = 'HEAD', [switch]$Opnieuw)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location $PSScriptRoot
# Variabelen die git aan een hook meegeeft, zouden de werkmap in de war brengen.
Remove-Item Env:GIT_DIR, Env:GIT_WORK_TREE, Env:GIT_INDEX_FILE -ErrorAction SilentlyContinue
$installer = "${env:ProgramFiles(x86)}/Microsoft Visual Studio/Installer"
if (Test-Path $installer) { $env:PATH = "$installer;$env:PATH" }
. (Join-Path $PSScriptRoot 'deploy/release/werkmap.ps1')
. (Join-Path $PSScriptRoot 'deploy/release/naast.ps1')

$Commit = (git rev-parse "$Commit^{commit}").Trim()
function Test-Goedgekeurd { (Test-Path -LiteralPath $BouwStempel) -and (Get-Content -LiteralPath $BouwStempel -Raw).Trim() -eq $Commit }
if (-not $Opnieuw -and (Test-Goedgekeurd)) { Write-Host "== OK: $($Commit.Substring(0, 7)) is al gecontroleerd." -ForegroundColor Green; return }

$slot = Open-BouwSlot
try {
    if (-not $Opnieuw -and (Test-Goedgekeurd)) { return }
    Remove-Item -LiteralPath $BouwStempel -ErrorAction SilentlyContinue
    $werk = Get-Werkmap 'controle' $Commit
    Clear-Uitvoer $werk @('uit', 'web/dist')
    Write-Host '== [1/2] Webclient en servertests' -ForegroundColor Cyan
    Start-Naast @(
        @{ naam = 'webclient'; opdracht = @('-File', (Join-Path $werk 'deploy/release/controle-web.ps1'), '-Werk', $werk) }
        @{ naam = 'tests'; opdracht = @('-Command', "Set-Location '$werk'; dotnet test -c Release --nologo -maxcpucount; exit `$LASTEXITCODE") }
    )
    Write-Host '== [2/2] AOT-bouw van de server' -ForegroundColor Cyan
    if (-not $IsWindows -or (Test-Path "$installer/vswhere.exe")) {
        dotnet publish (Join-Path $werk 'src/ReelStreamer.Server') -c Release --nologo -o (Join-Path $werk 'uit')
    }
    else { Write-Host 'Overgeslagen: C++-buildtools niet gevonden.' }
    Set-Content -LiteralPath $BouwStempel $Commit
    Write-Host '== OK: klaar om te pushen.' -ForegroundColor Green
}
finally { $slot.Dispose() }
