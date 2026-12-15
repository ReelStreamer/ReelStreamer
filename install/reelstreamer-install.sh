#!/usr/bin/env bash
# Voor community-scripts.org: draait in de nieuwe container en wordt opgehaald door ct/reelstreamer.sh.
# Alles onder de streep komt letterlijk uit deploy/lxc/ReelStreamer-lxc.sh (CommunityScriptsTests bewaakt dat).
onderdeel=server
serverpoort=8100
clientpoort=''
serveradres=''
serverplugins=''
meilisearch="${MEILISEARCH:-}"
if [ -z "$meilisearch" ] && [ -t 0 ]; then
  read -r -p "Meilisearch mee installeren (sneller zoeken, zet de container op 4 GB geheugen)? [j/N] " antwoord || antwoord=""
  case "$antwoord" in j|J|ja|JA) meilisearch=ja ;; esac
fi
# ---------------------------------------------------------------------------
source /dev/stdin <<<"$FUNCTIONS_FILE_PATH"
color
verb_ip6
catch_errors
setting_up_container
network_check
update_os

case "$(arch_resolve 'amd64' 'arm64')" in
  amd64) rid=linux-x64 ;;
  arm64) rid=linux-arm64 ;;
  *) echo "Deze CPU-architectuur wordt niet ondersteund." >&2; exit 1 ;;
esac

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
apt-get install -y ca-certificates curl python3 coreutils tar
curl -fsSL --retry 3 -H 'Accept: application/vnd.github+json' -H 'User-Agent: ReelStreamer-LXC-installer' \
  'https://api.github.com/repos/ReelStreamer/ReelStreamer/releases?per_page=100' -o "$work/releases.json"
mapfile -t release_info < <(python3 - "$work/releases.json" "$rid" "$onderdeel" <<'PY'
import json, re, sys
with open(sys.argv[1], encoding="utf-8") as f:
    releases = json.load(f)
pattern = re.compile(r"^(?:pc|lxc)-v([0-9]+(?:\.[0-9]+){2,3})$")
releases = [r for r in releases if pattern.fullmatch(r.get("tag_name", "")) and not r.get("draft")]
if not releases:
    raise SystemExit("Geen ReelStreamer-release gevonden.")
release = max(releases, key=lambda r: tuple(int(p) for p in pattern.fullmatch(r["tag_name"])[1].split(".")))
version = pattern.fullmatch(release["tag_name"])[1]
names = [f"reelstreamer-{version}-{sys.argv[2]}.tar.gz"]
assets = {a.get("name"): a for a in release.get("assets", [])}
print(release["tag_name"])
for name in names:
    asset = assets.get(name)
    if not asset or not re.fullmatch(r"sha256:[0-9a-fA-F]{64}", asset.get("digest", "")):
        raise SystemExit(f"Release {release['tag_name']} mist {name} of een geldige SHA-256.")
    print(name)
    print(asset["browser_download_url"])
    print(asset["digest"][7:])
PY
)
[ "${#release_info[@]}" -ge 4 ] || { echo "Kon de nieuwste release niet bepalen." >&2; exit 1; }

download_asset() {
  local name="$1" url="$2" digest="$3" doel="$4"
  msg_info "Downloading $name"
  curl -fL --retry 3 -H 'User-Agent: ReelStreamer-LXC-installer' "$url" -o "$doel"
  echo "$digest  $doel" | sha256sum --check --status || { echo "SHA-256-controle van $name is mislukt." >&2; exit 1; }
  msg_ok "Verified $name"
}

serverpakket="$work/server.tar.gz"
download_asset "${release_info[1]}" "${release_info[2]}" "${release_info[3]}" "$serverpakket"
mkdir -p "$work/server"
tar -xzf "$serverpakket" -C "$work/server"
if [ -f "$work/server/reelstreamer" ]; then chmod +x "$work/server/reelstreamer"; fi

if [ "$onderdeel" != client ]; then
  installer="$work/server/deploy/lxc/install.sh"
  [ -f "$installer" ] || { echo "Release mist deploy/lxc/install.sh." >&2; exit 1; }
  if [ "${release_info[0]}" = pc-v2026.12.09.5 ]; then
    # Deze release bevat de .NET-bestanden, maar het verpakte installatiescript kopieert ze niet.
    curl -fsSL --retry 3 'https://raw.githubusercontent.com/ReelStreamer/ReelStreamer/1360301dbcf03a3da6ce7b75f4a05486a631567a/deploy/lxc/install.sh' \
      -o "$installer" || exit 1
  fi
  opties=()
  if [ -n "$meilisearch" ]; then
    # Oudere releases kennen de optie nog niet.
    if grep -q -- '--meilisearch' "$installer"; then opties=(--meilisearch); else echo "Deze release kan Meilisearch nog niet mee installeren." >&2; fi
  fi
  bash "$installer" ${opties[@]+"${opties[@]}"} "$work/server" "$serverplugins" "$serverpoort" 0.0.0.0 </dev/null || exit 1
  install -d -o reelstreamer -g reelstreamer /var/lib/reelstreamer/download
fi

if [ "$onderdeel" != server ]; then
  [ -f "$work/server/wwwroot/index.html" ] || { echo "Release mist de webclient in wwwroot." >&2; exit 1; }
  [ -f "$work/server/deploy/lxc/install-client.sh" ] || { echo "Release mist deploy/lxc/install-client.sh." >&2; exit 1; }
  bash "$work/server/deploy/lxc/install-client.sh" "$work/server/wwwroot" "$clientpoort" "$serveradres" || exit 1
  if [ "$onderdeel" = beide ]; then
    curl -fsS --max-time 5 "http://127.0.0.1:$clientpoort/api/health" >/dev/null || exit 1
  fi
fi

ip="$(hostname -I | awk '{print $1}')"
if [ "$onderdeel" != client ]; then echo "ReelStreamer-server: http://$ip:$serverpoort"; fi
if [ "$onderdeel" != server ]; then echo "ReelStreamer-client: http://$ip:$clientpoort"; fi
motd_ssh
customize
cleanup_lxc

# Een laat profielscript plaatst de adressen onder de containerbanner.
{
  printf "serverpoort='%s'\nclientpoort='%s'\n" "$serverpoort" "$clientpoort"
  cat <<'EOF_LOGIN'
case "$-" in
  *i*)
    nzb_adres=$(hostname -I 2>/dev/null | awk '{print $1}')
    if [ -n "$nzb_adres" ]; then
      case "$nzb_adres" in *:*) nzb_adres="[$nzb_adres]" ;; esac
      if [ -n "$serverpoort" ]; then
        nzb_status=Offline
        if curl -fsS --max-time 2 "http://127.0.0.1:$serverpoort/api/aanmelden/status" >/dev/null 2>&1; then
          nzb_status=Online
        fi
        printf '  Server: http://%s:%s [%s]\n' "$nzb_adres" "$serverpoort" "$nzb_status"
      fi
      if [ -n "$clientpoort" ]; then
        nzb_status=Offline
        if curl -fsS --max-time 2 "http://127.0.0.1:$clientpoort/api/aanmelden/status" >/dev/null 2>&1; then
          nzb_status=Online
        fi
        printf '  Client: http://%s:%s [%s]\n' "$nzb_adres" "$clientpoort" "$nzb_status"
      fi
    fi
    unset nzb_adres nzb_status
    ;;
esac
unset serverpoort clientpoort
EOF_LOGIN
} > /etc/profile.d/zz-reelstreamer-adressen.sh || exit 1
