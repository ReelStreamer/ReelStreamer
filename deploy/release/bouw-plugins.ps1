# De losse plugin-ZIP's voor bij de release. Een plugin waarvan niets veranderd is, gaat als hetzelfde bestand mee.
param([string]$Werk, [string]$Uit, [string]$Versie, [string]$Voorraad)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location $Werk
$plugins = Join-Path $Uit 'plugins'
& ./plugins.ps1 -Uit $plugins -Versie $Versie -Voorraad $Voorraad
Copy-Item (Join-Path $plugins 'plugins-catalogus.json') $Uit
# Een GitHub-release kent geen mappen: alle plugins samen in een zip met de map plugins erin. De catalogus blijft
# ook los staan, want de installatiewizard leest die van de release.
Compress-Archive -Path $plugins -DestinationPath (Join-Path $Uit "plugins-$Versie.zip")
Copy-Item deploy/lxc/ReelStreamer-lxc.sh $Uit
