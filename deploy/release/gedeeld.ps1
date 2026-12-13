function Copy-Inhoud($bron, $doel) {
    New-Item -ItemType Directory -Force $doel | Out-Null
    Get-ChildItem -LiteralPath $bron -File | Copy-Item -Destination $doel -Force
    foreach ($map in Get-ChildItem -LiteralPath $bron -Directory) {
        Copy-Inhoud $map.FullName (Join-Path $doel $map.Name)
    }
}
