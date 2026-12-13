# De Windows-pakketten (exe, zip, msi). Wordt door release.ps1 naast de Linux-builds gestart.
param([string]$Werk, [string]$Uit, [string]$Versie)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
. (Join-Path $PSScriptRoot 'gedeeld.ps1')
Set-Location $Werk
$app = Join-Path $werk 'uit'
dotnet publish src/NZBstreamer.Server -c Release -r win-x64 -o $app "-p:Version=$Versie"
$webroot = Join-Path $app 'wwwroot'
Copy-Inhoud (Join-Path $Werk 'web/dist') $webroot
$tray = Join-Path $werk 'tray-out'
dotnet publish src/NZBstreamer.Desktop -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:DebugType=None -p:DebugSymbols=false -o $tray
$bundel = Join-Path $werk 'single-exe-bundle'
dotnet publish src/NZBstreamer.Server -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o $bundel "-p:Version=$Versie"
Copy-Inhoud (Join-Path $webroot '') (Join-Path $bundel 'wwwroot')
$bundelZip = Join-Path $werk 'single-exe-bundle.zip'
Compress-Archive -Path (Join-Path $bundel '*') -DestinationPath $bundelZip
$los = Join-Path $werk 'single-exe-out'
dotnet publish src/NZBstreamer.Desktop -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:DebugType=None -p:DebugSymbols=false "-p:BundleArchive=$bundelZip" -o $los
$losPad = Join-Path $uit "NZBstreamer-$Versie.exe"
Copy-Item (Join-Path $los 'nzbstreamer.exe') $losPad
& (Join-Path $werk 'deploy/smoke-desktop-bundle.ps1') -Bestand $losPad
Move-Item (Join-Path $app 'nzbstreamer.exe') (Join-Path $app 'nzbstreamer-server.exe')
Copy-Item (Join-Path $tray 'nzbstreamer.exe') (Join-Path $app 'nzbstreamer.exe')
Get-ChildItem $app -Recurse -Include *.pdb, *.dbg | Remove-Item
Copy-Item README.md, THIRD-PARTY.md $app
Copy-Item deploy/windows/LEESMIJ.txt $app
Copy-Item deploy/windows/nzbstreamer-update.ps1 $app
Copy-Item deploy/windows/LEESMIJ.txt $uit
Copy-Item deploy/lxc/NZBstreamer-lxc.sh $uit
$plugins = Join-Path $uit 'plugins'
& ./plugins.ps1 -Uit $plugins
Copy-Item (Join-Path $plugins 'plugins-catalogus.json') $uit
Copy-Inhoud $plugins (Join-Path $app 'plugins')
Get-ChildItem -LiteralPath $plugins -Filter *.zip -File | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $uit $_.Name)
}
Get-ChildItem -LiteralPath (Join-Path $app 'plugins') -Filter *.zip -File | ForEach-Object {
    $hash = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLower()
    "$hash  plugins/$($_.Name)"
} | Set-Content (Join-Path $app 'SHA256SUMS')
$zip = Join-Path $uit "nzbstreamer-$Versie-win-x64.zip"
Compress-Archive -Path (Join-Path $app '*') -DestinationPath $zip
$uitgepakt = Join-Path $werk 'rooktest-uitgepakt'
Expand-Archive -LiteralPath $zip -DestinationPath $uitgepakt
& (Join-Path $werk 'deploy/smoke-server.ps1') -Map $uitgepakt
node (Join-Path $werk 'deploy/browser-smoke.mjs') $uitgepakt
if (Get-Command wix -ErrorAction SilentlyContinue) {
    & (Join-Path $werk 'src/NZBstreamer.Setup/build.ps1') -PublishDir $app -OutputPath (Join-Path $uit "nzbstreamer-$Versie-x64.msi") -Version $Versie
    Get-ChildItem -LiteralPath $uit -Filter '*.wixpdb' -File | Remove-Item
}
