#!/usr/bin/env bash
# Draait als root in de NZBstreamer-LXC: stelt een nieuw wachtwoord in via de ingebouwde herstelfunctie.
set -euo pipefail

map=/run/systemd/system/nzbstreamer.service.d
env=/run/nzbstreamer-herstel.env

read -rp "Accountnaam [admin]: " naam
naam=${naam:-admin}
read -rsp "Nieuw wachtwoord (minstens 10 tekens): " een; echo
read -rsp "Herhaal het wachtwoord: " twee; echo
[ "$een" = "$twee" ] || { echo "De wachtwoorden zijn niet gelijk."; exit 1; }
[ ${#een} -ge 10 ] || { echo "Te kort: minstens 10 tekens."; exit 1; }
case "$een$naam" in *\"*|*\\*) echo 'Gebruik geen " of \ in dit script.'; exit 1;; esac

opruimen() {
    rm -rf "$env" "$map/herstel.conf"
    systemctl daemon-reload
    systemctl restart nzbstreamer
}
trap opruimen EXIT

umask 077
printf 'NZBSTREAMER_HERSTEL_NAAM="%s"\nNZBSTREAMER_HERSTEL_WACHTWOORD="%s"\n' "$naam" "$een" > "$env"
mkdir -p "$map"
printf '[Service]\nEnvironmentFile=%s\n' "$env" > "$map/herstel.conf"
chmod 644 "$map/herstel.conf"; chmod 755 "$map"
systemctl daemon-reload
systemctl restart nzbstreamer

# De eerste aanvraag voert het herstel uit; een foute naam geeft hier een fout.
for _ in $(seq 1 30); do
    code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8100/api/aanmelden/status || true)
    [ "$code" != "000" ] && break
    sleep 1
done
if [ "$code" = "200" ]; then
    echo "Gelukt. Log in met '$naam' en je nieuwe wachtwoord."
else
    echo "Niet gelukt (HTTP $code). Controleer de accountnaam."
    exit 1
fi
