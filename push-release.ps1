# Push de lokale main en start daarna de releasebuild op deze pc. Met -Windows ook de Windows-pakketten.
param([switch]$Windows)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

Push-Location $PSScriptRoot
try {
    if ((git branch --show-current) -ne 'main') {
        throw 'Push en release kan alleen vanaf main.'
    }

    git fetch origin main
    if ($LASTEXITCODE -ne 0) { throw 'De actuele main kon niet van GitHub worden opgehaald.' }
    git merge-base --is-ancestor origin/main HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Lokale main loopt achter op GitHub-main. Werk main eerst bij.' }

    $basis = (git merge-base origin/main HEAD).Trim()
    $gewijzigd = @(git diff --name-only "$basis...HEAD" -- src/Plugins)
    if ($LASTEXITCODE -ne 0) { throw 'De gewijzigde plugins konden niet worden bepaald.' }

    $pluginMappen = @($gewijzigd | ForEach-Object {
        if ($_ -match '^src/Plugins/([^/]+)/') { $Matches[1] }
    } | Sort-Object -Unique)
    $versieBestanden = @()
    foreach ($pluginMap in $pluginMappen) {
        $relatiefPad = "src/Plugins/$pluginMap/plugin.json"
        $extern = git show "origin/main:$relatiefPad" 2>$null
        if ($LASTEXITCODE -ne 0) { continue }
        $huidigPad = Join-Path $PSScriptRoot $relatiefPad
        if (-not (Test-Path -LiteralPath $huidigPad)) { continue }

        $basisVersie = [version](($extern -join "`n" | ConvertFrom-Json).versie)
        $inhoud = Get-Content -LiteralPath $huidigPad -Raw
        $manifest = $inhoud | ConvertFrom-Json
        $huidigeVersie = [version]$manifest.versie
        if ($huidigeVersie -gt $basisVersie) { continue }

        $nieuweVersie = '{0}.{1}.{2}' -f $basisVersie.Major, $basisVersie.Minor, ($basisVersie.Build + 1)
        $patroon = '("versie"\s*:\s*")[^"]+(")'
        $inhoud = [regex]::Replace($inhoud, $patroon, [System.Text.RegularExpressions.MatchEvaluator]{
            param($match)
            $match.Groups[1].Value + $nieuweVersie + $match.Groups[2].Value
        }, 1)
        Set-Content -LiteralPath $huidigPad -Value $inhoud -NoNewline -Encoding utf8NoBOM
        $versieBestanden += $relatiefPad
        Write-Host "$pluginMap automatisch verhoogd naar $nieuweVersie"
    }

    if ($versieBestanden.Count -gt 0) {
        git add -- $versieBestanden
        git commit -m 'Verhoog automatisch pluginversies'
        if ($LASTEXITCODE -ne 0) { throw 'De automatische pluginversies konden niet worden vastgelegd.' }
    }

    git push origin HEAD:refs/heads/main
    if ($LASTEXITCODE -ne 0) { throw 'Push naar GitHub-main is mislukt.' }
    & (Join-Path $PSScriptRoot 'release.ps1') -Publiceer -Windows:$Windows
}
finally {
    Pop-Location
}
