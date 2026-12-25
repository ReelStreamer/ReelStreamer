#!/bin/sh
# Installeert ReelStreamer (linux-x64 of linux-arm64) en optioneel generieke plugin-ZIP's.
# Gebruik: install.sh [--meilisearch] [--inrichting <bestand.json>] <map-met-build> [plugin-id,plugin-id,...] [serverpoort] [bindadres]
# Met --inrichting (of een inrichting.json in de map met de build) is een nieuwe server meteen ingericht.
set -eu
inrichting=""
meilisearch=""
while :; do
  case "${1:-}" in
    --meilisearch) meilisearch=ja; shift ;;
    --inrichting)
      inrichting="${2:?Geef het inrichtingsbestand}"
      [ -f "$inrichting" ] || { echo "Inrichtingsbestand niet gevonden: $inrichting" >&2; exit 1; }
      shift 2 ;;
    *) break ;;
  esac
done
bron="$(cd "${1:?Geef de map met reelstreamer en appsettings.json}" && pwd)"
keuze="${2:-}"
poort="${3:-8100}"
bindadres="${4:-0.0.0.0}"
if [ -f "$bron/reelstreamer" ]; then chmod +x "$bron/reelstreamer"; fi
case "$poort" in ''|*[!0-9]*) echo "Ongeldige serverpoort: $poort" >&2; exit 1;; esac
[ "$poort" -ge 1 ] && [ "$poort" -le 65535 ] || { echo "Serverpoort moet tussen 1 en 65535 liggen." >&2; exit 1; }
case "$bindadres" in 0.0.0.0|127.0.0.1) ;; *) echo "Ongeldig bindadres: $bindadres" >&2; exit 1;; esac
if [ ! -x "$bron/reelstreamer" ] || [ ! -f "$bron/appsettings.json" ]; then
  echo "De buildmap mist reelstreamer of appsettings.json: $bron" >&2
  exit 1
fi
if [ -f "$bron/reelstreamer.runtimeconfig.json" ] || [ -f "$bron/libhostpolicy.so" ]; then
  for bestand in reelstreamer.dll reelstreamer.deps.json reelstreamer.runtimeconfig.json; do
    if [ ! -s "$bron/$bestand" ]; then
      echo "Onvolledig .NET-releasepakket: $bestand ontbreekt in $bron." >&2
      exit 1
    fi
  done
fi

command -v apt-get >/dev/null 2>&1 || { echo "De serverinstallatie verwacht een Debian-LXC met apt-get." >&2; exit 1; }
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y 7zip par2 ffmpeg unzip ca-certificates wget curl python3 sudo
# Zonder 7zip-rar (Debian non-free) kan 7-Zip gecomprimeerde RAR-bestanden niet uitpakken.
DEBIAN_FRONTEND=noninteractive apt-get install -y 7zip-rar || echo "7zip-rar niet geinstalleerd: zet non-free aan en draai apt-get install 7zip-rar."
# Met unrar begint een gecomprimeerde film al tijdens het downloaden; zonder unrar pas daarna.
DEBIAN_FRONTEND=noninteractive apt-get install -y unrar || echo "unrar niet geinstalleerd: zet non-free aan en draai apt-get install unrar."

plugins=""
if [ -d "$bron/plugins" ]; then
  for zip in "$bron"/plugins/plugin-*.zip; do
    [ -f "$zip" ] || continue
    naam=${zip##*/}
    id=${naam#plugin-}
    id=${id%-*.zip}
    plugins="$plugins $id"
  done
fi
if [ -n "$plugins" ]; then
  if [ -z "$keuze" ] && [ -t 0 ]; then
    echo "Beschikbare plugins:$plugins"
    printf "Plugin-id's om mee te installeren, komma-gescheiden (leeg = geen): "
    IFS= read -r keuze || keuze=""
  fi
  if [ -n "$keuze" ]; then
    if [ ! -f "$bron/SHA256SUMS" ]; then echo "SHA256SUMS ontbreekt; pluginbestanden worden niet geïnstalleerd." >&2; exit 1; fi
    (cd "$bron" && sha256sum -c SHA256SUMS)
  fi
fi

runtimes=$(dotnet --list-runtimes 2>/dev/null || true)
if { [ -n "$keuze" ] || { [ -f "$bron/reelstreamer.runtimeconfig.json" ] && [ ! -f "$bron/libhostpolicy.so" ]; }; } &&
   ! printf '%s\n' "$runtimes" | grep -q '^Microsoft.AspNetCore.App 10\.'; then
  . /etc/os-release
  if [ "$ID" != debian ]; then echo "ASP.NET Core Runtime 10 wordt hier alleen op Debian ondersteund." >&2; exit 1; fi
  case "$VERSION_ID" in 12|13) ;; *) echo "ASP.NET Core Runtime 10 wordt op Debian 12/13 geïnstalleerd; versie $VERSION_ID wordt niet ondersteund." >&2; exit 1;; esac
  pakket="$(mktemp)"
  wget -q "https://packages.microsoft.com/config/debian/$VERSION_ID/packages-microsoft-prod.deb" -O "$pakket"
  dpkg -i "$pakket"
  rm -f "$pakket"
  apt-get update
  DEBIAN_FRONTEND=noninteractive apt-get install -y aspnetcore-runtime-10.0
fi

# Stond hier nog NZBstreamer, dan gaan gebruiker, gegevens en poort eerst mee naar de nieuwe naam.
sh "$(dirname "$0")/overzetten.sh"
if [ -z "${3:-}" ] && [ -f /etc/reelstreamer.env ]; then
  oude_poort=$(sed -n 's/^ASPNETCORE_URLS=http:\/\/[^:]*:\([0-9][0-9]*\).*$/\1/p' /etc/reelstreamer.env | head -n 1)
  poort=${oude_poort:-$poort}
fi
id reelstreamer >/dev/null 2>&1 || useradd --system --home /var/lib/reelstreamer --shell /usr/sbin/nologin reelstreamer

# GPU doorgegeven: stuurprogramma's voor omzetten van video, en toegang voor de dienst. Mag mislukken.
if ls /dev/dri/renderD* >/dev/null 2>&1; then
  DEBIAN_FRONTEND=noninteractive apt-get install -y va-driver-all || echo "Geen VA-API-stuurprogramma's; video wordt niet op de GPU omgezet."
  for apparaat in /dev/dri/renderD*; do usermod -aG "$(stat -c %g "$apparaat")" reelstreamer || true; done
fi
for apparaat in /dev/dri/renderD* /dev/dri/card* /dev/nvidia[0-9]*; do
  [ -c "$apparaat" ] || continue
  for groep in render video; do
    if getent group "$groep" >/dev/null; then usermod -aG "$groep" reelstreamer; fi
  done
  break
done
install -d -o reelstreamer -g reelstreamer /var/lib/reelstreamer /var/lib/reelstreamer/download
install -d -m 755 /opt/ReelStreamer/Server
# De .NET-apphost laadt de DLL's en runtimebestanden naast het uitvoerbare bestand.
find "$bron" -mindepth 1 -maxdepth 1 \
  ! -name deploy ! -name plugins ! -name webclient ! -name SHA256SUMS \
  ! -name reelstreamer ! -name appsettings.json ! -name inrichting.json \
  -exec cp -Rt /opt/ReelStreamer/Server/ -- {} +
install -m 755 "$bron/reelstreamer" /opt/ReelStreamer/Server/reelstreamer
install -m 644 "$bron/appsettings.json" /opt/ReelStreamer/Server/appsettings.json
install -m 644 "$(dirname "$0")/reelstreamer.service" /etc/systemd/system/reelstreamer.service
install -o root -g root -m 755 "$(dirname "$0")/reelstreamer-update.sh" /usr/local/sbin/reelstreamer-update
printf 'reelstreamer ALL=(root) NOPASSWD: /usr/local/sbin/reelstreamer-update *\n' > /etc/sudoers.d/reelstreamer-update
chmod 440 /etc/sudoers.d/reelstreamer-update
visudo -cf /etc/sudoers.d/reelstreamer-update >/dev/null
# Alleen het luisteradres vervangen: eigen regels (Meilisearch, DevLogin, ...) blijven staan.
env_nieuw=$(mktemp)
if [ -f /etc/reelstreamer.env ]; then grep -v '^ASPNETCORE_URLS=' /etc/reelstreamer.env > "$env_nieuw" || true; fi
printf 'ASPNETCORE_URLS=http://%s:%s\n' "$bindadres" "$poort" >> "$env_nieuw"
install -m 600 "$env_nieuw" /etc/reelstreamer.env
rm -f "$env_nieuw"
if [ -z "$meilisearch" ] && [ -t 0 ] && ! grep -q '^MEILI_URL=.' /etc/reelstreamer.env; then
  printf "Meilisearch mee installeren (sneller zoeken)? [j/N] "
  IFS= read -r antwoord || antwoord=""
  case "$antwoord" in j|J|ja|JA) meilisearch=ja ;; esac
fi
# Mislukt dit, dan werkt ReelStreamer gewoon verder met de eigen zoekindex.
if [ -n "$meilisearch" ]; then
  sh "$(dirname "$0")/meilisearch.sh" || echo "Meilisearch is niet geinstalleerd; later opnieuw: sh $(dirname "$0")/meilisearch.sh && systemctl restart reelstreamer" >&2
fi

if [ -n "$keuze" ]; then
  systemctl stop reelstreamer 2>/dev/null || true
  install -d -o reelstreamer -g reelstreamer /var/lib/reelstreamer/plugins
  oude_ifs=$IFS
  IFS=,
  for id in $keuze; do
    IFS=$oude_ifs
    case "$id" in ''|*[!a-z0-9-]*) echo "Ongeldig plugin-id: $id" >&2; exit 1;; esac
    zip=$(find "$bron/plugins" -maxdepth 1 -type f -name "plugin-$id-*.zip" -print -quit)
    [ -n "$zip" ] || { echo "Geen lokale ZIP gevonden voor plugin $id." >&2; exit 1; }
    tmp=$(mktemp -d)
    while IFS= read -r entry; do
      case "$entry" in /*|..|../*|*/../*|*\\*|[A-Za-z]:*) echo "Ongeldig pad in plugin-ZIP: $entry" >&2; rm -rf "$tmp"; exit 1;; esac
    done <<EOF_ENTRIES
$(unzip -Z -1 "$zip")
EOF_ENTRIES
    unzip -q "$zip" -d "$tmp"
    grep -Eq '"id"[[:space:]]*:[[:space:]]*"'"$id"'"' "$tmp/plugin.json" || { echo "Plugin-id in $zip komt niet overeen." >&2; rm -rf "$tmp"; exit 1; }
    doel="/var/lib/reelstreamer/plugins/$id"
    oud="${doel}.oud"
    rm -rf "$oud"
    if [ -d "$doel" ]; then mv "$doel" "$oud"; fi
    if mv "$tmp" "$doel"; then rm -rf "$oud"; else [ ! -d "$oud" ] || mv "$oud" "$doel"; exit 1; fi
    # Een ZIP die op Windows is gemaakt, kent geen uitvoerrecht.
    if [ -f "$doel/$id" ]; then chmod 755 "$doel/$id"; fi
    chown -R reelstreamer:reelstreamer "$doel"
    IFS=,
  done
  IFS=$oude_ifs
fi

nieuwe_installatie=0
if [ ! -f /var/lib/reelstreamer/settings.json ] && [ ! -f /var/lib/reelstreamer/gebruikers.db ]; then nieuwe_installatie=1; fi
if [ -z "$inrichting" ] && [ -f "$bron/inrichting.json" ]; then inrichting="$bron/inrichting.json"; fi
# Alleen een nieuwe server leest het bestand; na het inlezen wist de server zijn kopie.
if [ -n "$inrichting" ]; then
  if [ "$nieuwe_installatie" -eq 1 ]; then
    install -o reelstreamer -g reelstreamer -m 600 "$inrichting" /var/lib/reelstreamer/inrichting.json
    echo "Inrichtingsbestand klaargezet. Haal het origineel ($inrichting) zelf weg: er staan wachtwoorden in."
  else
    echo "Er is al een installatie; het inrichtingsbestand wordt niet gebruikt."
  fi
fi
systemctl daemon-reload
systemctl enable --now reelstreamer
systemctl restart reelstreamer
for poging in $(seq 1 60); do
  if curl -fsS --max-time 2 "http://127.0.0.1:$poort/api/health" >/dev/null 2>&1; then break; fi
  if [ "$poging" -eq 60 ] || ! systemctl is-active --quiet reelstreamer; then
    journalctl -u reelstreamer -n 30 --no-pager >&2
    exit 1
  fi
  sleep 1
done
if [ -t 0 ] && [ "$nieuwe_installatie" -eq 1 ] && [ -z "$inrichting" ]; then
  printf "Wil je ReelStreamer nu instellen? [j/N] "
  IFS= read -r antwoord || antwoord=""
  case "$antwoord" in
    j|J|ja|JA)
      systemctl stop reelstreamer
      if runuser -u reelstreamer -- /opt/ReelStreamer/Server/reelstreamer --wizard --Data /var/lib/reelstreamer; then
        systemctl start reelstreamer
      else
        echo "De wizard is niet afgerond; je kunt hem later uitvoeren met: systemctl stop reelstreamer && runuser -u reelstreamer -- /opt/ReelStreamer/Server/reelstreamer --wizard --Data /var/lib/reelstreamer && systemctl start reelstreamer"
        systemctl start reelstreamer
      fi
      ;;
  esac
fi
echo "ReelStreamer draait op $bindadres poort $poort"
