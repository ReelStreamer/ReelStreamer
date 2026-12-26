# De Windows-pakketten (exe, zip, msi). Wordt door release.ps1 naast de Linux-builds gestart.
param([string]$Werk, [string]$Uit, [string]$Versie)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
. (Join-Path $PSScriptRoot 'gedeeld.ps1')
Set-Location $Werk
$app = Join-Path $werk 'uit'
dotnet publish src/ReelStreamer.Server -c Release -r win-x64 -o $app "-p:Version=$Versie" -maxcpucount
$webroot = Join-Path $app 'wwwroot'
Copy-Inhoud (Join-Path $Werk 'web/dist') $webroot
$tray = Join-Path $werk 'tray-out'
dotnet publish src/ReelStreamer.Desktop -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:DebugType=None -p:DebugSymbols=false -o $tray -maxcpucount
$bundel = Join-Path $werk 'single-exe-bundle'
dotnet publish src/ReelStreamer.Server -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o $bundel "-p:Version=$Versie" -maxcpucount
Copy-Inhoud (Join-Path $webroot '') (Join-Path $bundel 'wwwroot')
$bundelZip = Join-Path $werk 'single-exe-bundle.zip'
Compress-Archive -Path (Join-Path $bundel '*') -DestinationPath $bundelZip
$los = Join-Path $werk 'single-exe-out'
dotnet publish src/ReelStreamer.Desktop -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:DebugType=None -p:DebugSymbols=false "-p:BundleArchive=$bundelZip" -o $los -maxcpucount
$losPad = Join-Path $uit "ReelStreamer-$Versie.exe"
Copy-Item (Join-Path $los 'reelstreamer.exe') $losPad
& (Join-Path $werk 'deploy/smoke-desktop-bundle.ps1') -Bestand $losPad
Move-Item (Join-Path $app 'reelstreamer.exe') (Join-Path $app 'reelstreamer-server.exe')
Copy-Item (Join-Path $tray 'reelstreamer.exe') (Join-Path $app 'reelstreamer.exe')
Get-ChildItem $app -Recurse -Include *.pdb, *.dbg | Remove-Item
Copy-Item README.md, THIRD-PARTY.md $app
Copy-Item deploy/windows/LEESMIJ.txt $app
Copy-Item deploy/windows/reelstreamer-update.ps1 $app
Copy-Item deploy/windows/LEESMIJ.txt $uit
Copy-Item deploy/lxc/ReelStreamer-lxc.sh $uit
$plugins = Join-Path $uit 'plugins'
& ./plugins.ps1 -Uit $plugins -Versie $Versie
Copy-Item (Join-Path $plugins 'plugins-catalogus.json') $uit
Copy-Inhoud $plugins (Join-Path $app 'plugins')
# Een GitHub-release kent geen mappen: alle plugins samen in een zip met de map plugins erin. De catalogus blijft
# ook los staan, want de installatiewizard leest die van de release.
Compress-Archive -Path $plugins -DestinationPath (Join-Path $uit "plugins-$Versie.zip")
Get-ChildItem -LiteralPath (Join-Path $app 'plugins') -Filter *.zip -File | ForEach-Object {
    $hash = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLower()
    "$hash  plugins/$($_.Name)"
} | Set-Content (Join-Path $app 'SHA256SUMS')
$zip = Join-Path $uit "reelstreamer-$Versie-win-x64.zip"
Compress-Archive -Path (Join-Path $app '*') -DestinationPath $zip
$uitgepakt = Join-Path $werk 'rooktest-uitgepakt'
Expand-Archive -LiteralPath $zip -DestinationPath $uitgepakt
& (Join-Path $werk 'deploy/smoke-server.ps1') -Map $uitgepakt
node (Join-Path $werk 'deploy/browser-smoke.mjs') $uitgepakt
if (Get-Command wix -ErrorAction SilentlyContinue) {
    & (Join-Path $werk 'src/ReelStreamer.Setup/build.ps1') -PublishDir $app -OutputPath (Join-Path $uit "reelstreamer-$Versie-x64.msi") -Version $Versie
    Get-ChildItem -LiteralPath $uit -Filter '*.wixpdb' -File | Remove-Item
}
