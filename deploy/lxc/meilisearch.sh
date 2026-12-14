#!/bin/sh
# Installeert Meilisearch als eigen dienst naast ReelStreamer en koppelt die via /etc/reelstreamer.env.
# Alleen op deze computer bereikbaar (127.0.0.1:7700). Aangeroepen door install.sh, ook los te draaien als root.
set -eu
versie=v1.60.1
rs_env=/etc/reelstreamer.env

if [ -f "$rs_env" ] && grep -q '^MEILI_URL=.' "$rs_env"; then
  echo "Meilisearch is al ingesteld in $rs_env; er verandert niets."
  exit 0
fi
if [ -f /etc/systemd/system/meilisearch.service ] && [ ! -f /etc/meilisearch.env ]; then
  echo "Er draait al een eigen Meilisearch-dienst. Koppel die via Instellingen in ReelStreamer." >&2
  exit 1
fi
case "$(uname -m)" in
  x86_64) bestand=meilisearch-linux-amd64; som=26c0be1309175050ce9b4d86b0f7653575af77595c1c4504a9892c1d1ecf7a27 ;;
  aarch64) bestand=meilisearch-linux-aarch64; som=c5a527e4b6eef3e1e31d557439388669711a4443f978899349cb50d8a47772a1 ;;
  *) echo "Meilisearch wordt op deze processor niet ondersteund." >&2; exit 1 ;;
esac

tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
curl -fL --retry 3 -o "$tmp" "https://github.com/meilisearch/meilisearch/releases/download/$versie/$bestand"
echo "$som  $tmp" | sha256sum -c - >/dev/null || { echo "De controle van de Meilisearch-download is mislukt." >&2; exit 1; }
install -m 755 "$tmp" /usr/local/bin/meilisearch

id meilisearch >/dev/null 2>&1 || useradd --system --home /var/lib/meilisearch --shell /usr/sbin/nologin meilisearch
install -d -o meilisearch -g meilisearch -m 750 /var/lib/meilisearch
if [ ! -f /etc/meilisearch.env ]; then
  sleutel=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')
  (umask 077; printf 'MEILI_MASTER_KEY=%s\n' "$sleutel" > /etc/meilisearch.env)
fi
cat > /etc/systemd/system/meilisearch.service <<'EOF_DIENST'
[Unit]
Description=Meilisearch (zoekindex van ReelStreamer)
After=network.target

[Service]
User=meilisearch
WorkingDirectory=/var/lib/meilisearch
EnvironmentFile=/etc/meilisearch.env
Environment=MEILI_ENV=production
Environment=MEILI_NO_ANALYTICS=true
Environment=MEILI_HTTP_ADDR=127.0.0.1:7700
Environment=MEILI_DB_PATH=/var/lib/meilisearch/data
ExecStart=/usr/local/bin/meilisearch
Restart=on-failure
ProtectSystem=strict
ReadWritePaths=/var/lib/meilisearch
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF_DIENST
systemctl daemon-reload
systemctl enable --now meilisearch

for poging in $(seq 1 30); do
  curl -fsS --max-time 2 http://127.0.0.1:7700/health >/dev/null 2>&1 && break
  [ "$poging" -lt 30 ] || { journalctl -u meilisearch -n 20 --no-pager >&2; exit 1; }
  sleep 1
done
(
  umask 077
  { if [ -f "$rs_env" ]; then grep -v -e '^MEILI_URL=' -e '^MEILI_MASTER_KEY=' "$rs_env" || true; fi
    echo 'MEILI_URL=http://127.0.0.1:7700'
    grep '^MEILI_MASTER_KEY=' /etc/meilisearch.env
  } > "$rs_env.nieuw"
)
mv "$rs_env.nieuw" "$rs_env"
echo "Meilisearch $versie draait en is aan ReelStreamer gekoppeld."
