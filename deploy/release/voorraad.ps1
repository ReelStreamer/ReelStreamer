# Hulpfuncties voor plugins.ps1: herkennen of een plugin veranderd is en de vorige ZIP hergebruiken.

# Alles wat de ZIP kan veranderen: de plugin, de projecten waar hij naar verwijst, de gedeelde instellingen en de SDK.
function Get-Bronafdruk([string]$PluginMap) {
    $wortel = (git -C $PluginMap rev-parse --show-toplevel).Trim()
    $mappen = [Collections.Generic.HashSet[string]]::new()
    $teDoen = [Collections.Generic.Queue[string]]::new()
    $teDoen.Enqueue([IO.Path]::GetFullPath($PluginMap))
    while ($teDoen.Count) {
        $map = $teDoen.Dequeue()
        if (-not $mappen.Add($map)) { continue }
        foreach ($project in Get-ChildItem -LiteralPath $map -Filter *.csproj) {
            foreach ($m in [regex]::Matches((Get-Content -LiteralPath $project.FullName -Raw), 'ProjectReference Include="([^"]+)"')) {
                $teDoen.Enqueue([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath((Join-Path $map $m.Groups[1].Value.Replace('\', '/')))))
            }
        }
    }
    $delen = @(foreach ($map in $mappen | Sort-Object) {
        $pad = [IO.Path]::GetRelativePath($wortel, $map).Replace('\', '/')
        # Niet vastgelegde wijzigingen zitten niet in de commit; dan is hergebruik niet veilig.
        if (git -C $wortel status --porcelain -- $pad) { [guid]::NewGuid().ToString('N') }
        git -C $wortel rev-parse "HEAD:$pad"
    })
    foreach ($pad in 'Directory.Build.props', 'global.json', 'plugins.ps1', 'deploy/release/voorraad.ps1') {
        $delen += (Get-FileHash -LiteralPath (Join-Path $wortel $pad) -Algorithm SHA256).Hash
    }
    $delen += (dotnet --version)
    $bytes = [Text.Encoding]::UTF8.GetBytes($delen -join "`n")
    return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).Substring(0, 24).ToLowerInvariant()
}

function Get-PluginVersie([string]$Zip) {
    $archief = [IO.Compression.ZipFile]::OpenRead($Zip)
    try {
        $lezer = [IO.StreamReader]::new($archief.GetEntry('plugin.json').Open())
        try { return ($lezer.ReadToEnd() | ConvertFrom-Json).versie } finally { $lezer.Dispose() }
    }
    finally { $archief.Dispose() }
}

# Alleen de laatste bewaren: een oudere ZIP terughalen zou ook een lager versienummer teruggeven.
function Save-Voorraad([string]$Voorraad, [string]$Begin, [string]$Doel, [string]$Zip) {
    New-Item -ItemType Directory -Force $Voorraad | Out-Null
    Get-ChildItem -LiteralPath $Voorraad -Directory | Where-Object { $_.Name -match "^$([regex]::Escape($Begin))[0-9a-f]{24}$" } | Remove-Item -Recurse -Force
    $tijdelijk = "$Doel.nieuw"
    New-Item -ItemType Directory -Force $tijdelijk | Out-Null
    Copy-Item -LiteralPath $Zip $tijdelijk
    Move-Item -LiteralPath $tijdelijk $Doel
}

function Get-CatalogusRegel($Manifest, [string]$Zip) {
    [pscustomobject]@{
        id = $Manifest.id
        naam = $Manifest.naam
        omschrijving = $Manifest.omschrijving
        versie = $Manifest.versie
        bestand = [IO.Path]::GetFileName($Zip)
        bytes = (Get-Item -LiteralPath $Zip).Length
        sha256 = (Get-FileHash -LiteralPath $Zip -Algorithm SHA256).Hash.ToLowerInvariant()
    }
}
