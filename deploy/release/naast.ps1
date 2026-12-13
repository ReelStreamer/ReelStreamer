# Start een aantal onderdelen tegelijk, elk in een eigen pwsh, en wacht op allemaal.
function Start-Naast($onderdelen) {
    $logs = New-Item -ItemType Directory -Force (Join-Path ([IO.Path]::GetTempPath()) "nzbs-naast-$([guid]::NewGuid().ToString('N'))")
    $lopend = foreach ($o in $onderdelen) {
        $uitvoer = Join-Path $logs "$($o.naam).log"
        $fouten = Join-Path $logs "$($o.naam).fout.log"
        $argumenten = @('-NoProfile') + ($o.opdracht | ForEach-Object { if ($_ -match '\s') { "`"$_`"" } else { $_ } })
        $proces = Start-Process pwsh -ArgumentList $argumenten -NoNewWindow -PassThru -RedirectStandardOutput $uitvoer -RedirectStandardError $fouten
        $null = $proces.Handle      # anders is de exitcode later leeg
        @{ naam = $o.naam; proces = $proces; uitvoer = $uitvoer; fouten = $fouten; begin = Get-Date }
    }
    $mislukt = @()
    foreach ($l in $lopend) {
        $l.proces.WaitForExit()
        Write-Host "==== $($l.naam) ($([int]($l.proces.ExitTime - $l.begin).TotalSeconds) s) ====" -ForegroundColor Cyan
        Get-Content $l.uitvoer, $l.fouten | ForEach-Object { Write-Host $_ }
        if ($l.proces.ExitCode -ne 0) { $mislukt += $l.naam }
    }
    Remove-Item $logs -Recurse -Force
    if ($mislukt) { throw "Mislukt: $($mislukt -join ', ')" }
}
