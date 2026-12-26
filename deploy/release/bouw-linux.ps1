# Het Linux-pakket voor één processortype. Heeft een eigen werkmap nodig: builds delen anders hun obj-mappen.
param([string]$Werk, [string]$Uit, [string]$Versie, [string]$Rid, [string]$Webroot, [string]$Voorraad)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
. (Join-Path $PSScriptRoot 'gedeeld.ps1')
. (Join-Path $PSScriptRoot 'werkmap.ps1')
Set-Location $Werk
Clear-Uitvoer $Werk @("uit-$Rid", "plugins-$Rid")
$linuxApp = Join-Path $werk "uit-$Rid"
dotnet publish src/ReelStreamer.Server -c Release -r $Rid --self-contained true -p:PublishAot=false -o $linuxApp "-p:ServerVersie=$Versie" -maxcpucount
Copy-Inhoud $Webroot (Join-Path $linuxApp 'wwwroot')
$linuxPlugins = Join-Path $werk "plugins-$Rid"
& ./plugins.ps1 -Uit $linuxPlugins -Rid $Rid -Versie $Versie -Voorraad $Voorraad
Copy-Inhoud $linuxPlugins (Join-Path $linuxApp 'plugins')
Copy-Item README.md, THIRD-PARTY.md $linuxApp
$lxc = Join-Path $linuxApp 'deploy/lxc'
New-Item -ItemType Directory -Force $lxc | Out-Null
Copy-Item deploy/lxc/install.sh, deploy/lxc/install-client.sh, deploy/lxc/overzetten.sh, deploy/lxc/meilisearch.sh, deploy/lxc/reelstreamer.service, deploy/lxc/reelstreamer-update.sh $lxc
Get-ChildItem -LiteralPath (Join-Path $linuxApp 'plugins') -Filter *.zip -File | ForEach-Object {
    $hash = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLower()
    "$hash  plugins/$($_.Name)"
} | Set-Content (Join-Path $linuxApp 'SHA256SUMS')
$tar = Join-Path $uit "reelstreamer-$Versie-$Rid.tar.gz"
tar -czf $tar -C $linuxApp .
