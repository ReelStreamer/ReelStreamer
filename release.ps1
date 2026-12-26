<#
Release vanaf de eigen PC: vorige versie op GitHub opzoeken, changelog maken, bouwen, en op verzoek pushen en uploaden.

  pwsh release.ps1                    alleen bouwen in dist/release/<versie>; er gaat niets naar GitHub
  pwsh release.ps1 -Publiceer         ook main pushen en een pre-release met alle bestanden maken
  pwsh release.ps1 -Windows           ook de Windows-pakketten (exe, zip, msi); standaard alleen Linux en de plugins
  pwsh release.ps1 -Versie 2026.12.08.5   zelf een versienummer kiezen

Versienummer: jjjj.mm.dd; een tweede of latere release op dezelfde dag krijgt .2, .3, enzovoort.

Gebouwd wordt de laatste commit, in vaste werkmappen (deploy/release/werkmap.ps1): niet-gecommitte bestanden gaan niet
mee, en wat sinds de vorige keer niet veranderd is, wordt hergebruikt. De controles doet pushcheck.ps1, één keer per commit.
De tag heet pc-v<versie>, zodat de workflow op GitHub (tags v*) niet ook start.
#>
param([string]$Versie, [switch]$Publiceer, [switch]$Windows)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location $PSScriptRoot

if ($Publiceer) {
    if ((git rev-parse --abbrev-ref HEAD) -ne 'main') { throw 'Publiceren kan alleen vanaf main.' }
    $remoteMain = git ls-remote --exit-code origin refs/heads/main
    $remoteCommit = ($remoteMain -split '\s+')[0]
    try { git merge-base --is-ancestor $remoteCommit HEAD }
    catch {
        throw "De lokale main bevat GitHub-main ($remoteCommit) niet. Bouw de release vanuit een actuele checkout."
    }
}
# De AOT-linker zoekt vswhere.exe; die staat niet standaard in PATH.
$installer = "${env:ProgramFiles(x86)}/Microsoft Visual Studio/Installer"
if (Test-Path $installer) { $env:PATH = "$installer;$env:PATH" }

# 1. Releasenamen reserveren versies; alleen bestaande Git-tags begrenzen het changelog.
$tagPatroon = '^pc-v[0-9]+([.][0-9]+){2,3}$'
$gitTags = @(git ls-remote --tags --refs origin 'pc-v*' |
    ForEach-Object { ($_ -split '\s+')[1] -replace '^refs/tags/' } |
    Where-Object { $_ -match $tagPatroon })
$releaseTags = @()
if ($Publiceer) {
    $releaseTags = @(gh release list --limit 100 --json tagName --jq '.[].tagName' |
        Where-Object { $_ -match $tagPatroon })
}
$tags = $gitTags + $releaseTags
$vorige = $gitTags | Sort-Object { [version]($_ -replace '^pc-v') } | Select-Object -Last 1
if (-not $Versie) {
    # Al gebruikt: op GitHub, of lokaal al eens gebouwd.
    $gebruikt = @($tags -replace '^pc-v') + @(Get-ChildItem (Join-Path $PSScriptRoot 'dist/release') -Directory -ErrorAction SilentlyContinue | ForEach-Object Name)
    $vandaag = Get-Date -Format 'yyyy.MM.dd'
    $volgnummers = @(
        foreach ($naam in $gebruikt) {
            if ($naam -eq $vandaag) { 1 }
            elseif ($naam -match "^$([regex]::Escape($vandaag))\.(\d+)$") { [int]$Matches[1] }
        }
    )
    $Versie = if ($volgnummers.Count -eq 0) { $vandaag } else { "$vandaag.$(($volgnummers | Measure-Object -Maximum).Maximum + 1)" }
}
if ($Versie -notmatch '^[0-9]+([.][0-9]+){2,3}$') { throw "Ongeldig versienummer: $Versie" }
$tag = "pc-v$Versie"
if ($tags -contains $tag) { throw "$tag bestaat al op GitHub." }
$commit = git rev-parse HEAD
$uit = Join-Path $PSScriptRoot "dist/release/$Versie"
if (Test-Path $uit) { throw "$uit bestaat al; verwijder die map of kies een ander versienummer." }
Write-Host "Versie $Versie (vorige: $(if ($vorige) { $vorige } else { 'geen' })), commit $($commit.Substring(0, 7))" -ForegroundColor Cyan
if ($vorige) { git fetch --quiet origin "refs/tags/${vorige}:refs/tags/${vorige}" }

. (Join-Path $PSScriptRoot 'deploy/release/naast.ps1')
. (Join-Path $PSScriptRoot 'deploy/release/werkmap.ps1')

# 2. Alle controles (webclient, tests, AOT-bouw). Bij push-release.ps1 is dat bij het pushen al gebeurd voor deze commit.
& (Join-Path $PSScriptRoot 'pushcheck.ps1') -Commit $commit
$slot = Open-BouwSlot
try {
    if ((Get-Content -LiteralPath $BouwStempel -Raw).Trim() -ne $commit) { throw 'Ondertussen is een andere commit gecontroleerd; begin opnieuw.' }
    New-Item -ItemType Directory -Force $uit | Out-Null
    # Alles wat in beeld komt ook in een logbestand; dat blijft op deze PC (er kunnen mapnamen in staan).
    Start-Transcript (Join-Path $uit 'bouwlog.txt') | Out-Null

    # 3. Changelog
    $bereik = if ($vorige) { "$vorige..$commit" } else { $commit }
    $regels = @(git log $bereik --no-merges --pretty='- %s' | Where-Object { $_ -notmatch '^- (Opdracht|Nachtlijst|Takenlijst|Werk verslag|Open punten|Lijst met)' })
    $changelog = Join-Path $uit 'CHANGELOG.md'
    @("# ReelStreamer $Versie", '', "Datum: $(Get-Date -Format 'yyyy-MM-dd')", '', '## Wijzigingen', '') + $regels |
        Set-Content $changelog

    # 4. Bouwen. Wat los van elkaar kan, gaat tegelijk en heeft een eigen werkmap.
    $scripts = Join-Path $PSScriptRoot 'deploy/release'
    $voorraad = Join-Path $BouwBasis 'plugins-voorraad'
    $webroot = Join-Path $BouwBasis 'controle/web/dist'
    $builds = @(@{ naam = 'plugins'; opdracht = @('-File', (Join-Path $scripts 'bouw-plugins.ps1'), '-Werk', (Get-Werkmap 'plugins' $commit), '-Uit', $uit, '-Versie', $Versie, '-Voorraad', $voorraad) })
    foreach ($rid in @('linux-x64', 'linux-arm64')) {
        $builds += @{ naam = $rid; opdracht = @('-File', (Join-Path $scripts 'bouw-linux.ps1'), '-Werk', (Get-Werkmap $rid $commit), '-Uit', $uit, '-Versie', $Versie, '-Rid', $rid, '-Webroot', $webroot, '-Voorraad', $voorraad) }
    }
    Start-Naast $builds
    if ($Windows) {
        Start-Naast @(@{ naam = 'windows'; opdracht = @('-File', (Join-Path $scripts 'bouw-win.ps1'), '-Werk', (Get-Werkmap 'windows' $commit), '-Uit', $uit, '-Versie', $Versie, '-Webroot', $webroot) })
    }

    Get-ChildItem -LiteralPath $uit -Recurse -File | Where-Object { $_.Extension -in '.zip', '.gz', '.exe', '.msi', '.sh' } | Sort-Object FullName |
        ForEach-Object { "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower())  $([IO.Path]::GetRelativePath($uit, $_.FullName).Replace('\', '/'))" } |
        Set-Content (Join-Path $uit 'SHA256SUMS')
    Write-Host "Gebouwd: $uit" -ForegroundColor Green

    # 5. Pushen en uploaden
    if (-not $Publiceer) {
        Write-Host 'Niets naar GitHub gestuurd. Gebruik -Publiceer om te pushen en te uploaden.'
        return
    }
    $actueleMain = git ls-remote --exit-code origin refs/heads/main
    if (($actueleMain -split '\s+')[0] -ne $commit) {
        git push origin "${commit}:refs/heads/main"
    }
    $bestanden = @(Get-ChildItem $uit -File | Where-Object Name -ne 'bouwlog.txt' | ForEach-Object FullName)
    gh release create $tag @bestanden --target $commit --title "ReelStreamer $Versie" --notes-file $changelog --prerelease

    try {
        graphify update .
        $mergeGraph = Join-Path (Split-Path $PSScriptRoot -Parent) 'windowsscripts/Update-ProjectGraph.ps1'
        if (Test-Path -LiteralPath $mergeGraph) {
            pwsh -NoProfile -File $mergeGraph -MergeOnly
        }
    }
    catch {
        Write-Warning "Release $tag is gepubliceerd, maar Graphify bijwerken is mislukt: $($_.Exception.Message)"
    }
}
finally {
    try { Stop-Transcript | Out-Null } catch { }
    Set-Location $PSScriptRoot
    $slot.Dispose()
}
