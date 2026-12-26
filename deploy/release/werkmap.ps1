# Vaste werkmappen voor controleren en bouwen. Wat niet veranderd is, hoeft daardoor niet opnieuw gebouwd te worden,
# en Windows ziet testhost.exe steeds op dezelfde plek (dus maar één firewallvraag).
$BouwBasis = Join-Path $(if ($env:REELSTREAMER_BOUW) { $env:REELSTREAMER_BOUW } elseif ($IsWindows) { $env:LOCALAPPDATA } else { Join-Path $HOME '.cache' }) 'ReelStreamer-bouw'
$BouwStempel = Join-Path $BouwBasis 'gecontroleerd.txt'

# Eén tegelijk: twee builds in dezelfde map lopen elkaar in de weg. Een open bestand werkt ook tussen processen en
# komt vanzelf vrij als een build wordt afgebroken.
function Open-BouwSlot {
    New-Item -ItemType Directory -Force $BouwBasis | Out-Null
    $gemeld = $false
    while ($true) {
        try { return [IO.File]::Open((Join-Path $BouwBasis 'bezig.lock'), 'OpenOrCreate', 'ReadWrite', 'None') }
        catch [IO.IOException] {
            if (-not $gemeld) { Write-Host 'Er loopt al een andere controle of build; even wachten.'; $gemeld = $true }
            Start-Sleep -Seconds 2
        }
    }
}

# Zet de map op precies deze commit. Bouwresultaten (bin, obj, node_modules) blijven staan, de rest is schoon.
function Get-Werkmap([string]$Naam, [string]$Commit) {
    $map = Join-Path $BouwBasis $Naam
    git worktree prune
    if (Test-Path -LiteralPath (Join-Path $map '.git')) {
        git -C $map checkout --quiet --force --detach $Commit
        git -C $map clean -fdq
    }
    else {
        if (Test-Path -LiteralPath $map) { Remove-Item -LiteralPath $map -Recurse -Force }
        git worktree add --quiet --force --detach $map $Commit
    }
    return $map
}

# Een uitvoermap van de vorige keer mag geen oude bestanden in een nieuw pakket achterlaten.
function Clear-Uitvoer([string]$Werk, [string[]]$Namen) {
    foreach ($naam in $Namen) {
        $pad = Join-Path $Werk $naam
        if (Test-Path -LiteralPath $pad) { Remove-Item -LiteralPath $pad -Recurse -Force }
    }
}
