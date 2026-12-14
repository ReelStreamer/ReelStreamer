#!/bin/sh
# Zet een installatie onder de oude naam (NZBstreamer) over naar ReelStreamer. Draait als root vanuit install.sh.
# Doet niets als er geen oude installatie is. Op de oude datamap blijft een koppeling staan,
# zodat opgeslagen paden blijven werken.
set -eu
oud=nzbstreamer
nieuw=reelstreamer

[ -f "/etc/systemd/system/$oud.service" ] || id "$oud" >/dev/null 2>&1 || exit 0
echo "Bestaande NZBstreamer-installatie gevonden; overzetten naar ReelStreamer."
systemctl disable --now "$oud" 2>/dev/null || true

if id "$oud" >/dev/null 2>&1 && ! id "$nieuw" >/dev/null 2>&1; then
  usermod -l "$nieuw" -d "/var/lib/$nieuw" "$oud"
  if getent group "$oud" >/dev/null; then groupmod -n "$nieuw" "$oud"; fi
fi
if [ -d "/var/lib/$oud" ] && [ ! -L "/var/lib/$oud" ] && [ ! -e "/var/lib/$nieuw" ]; then
  mv "/var/lib/$oud" "/var/lib/$nieuw"
  ln -s "/var/lib/$nieuw" "/var/lib/$oud"
fi
if [ -f "/etc/$oud.env" ] && [ ! -f "/etc/$nieuw.env" ]; then mv "/etc/$oud.env" "/etc/$nieuw.env"; fi

# Eigen aanvullingen op de dienst (zoals extra schrijfbare mappen) verhuizen mee.
if [ -d "/etc/systemd/system/$oud.service.d" ] && [ ! -e "/etc/systemd/system/$nieuw.service.d" ]; then
  mv "/etc/systemd/system/$oud.service.d" "/etc/systemd/system/$nieuw.service.d"
fi

# De webclient met zijn nginx-site verhuist mee.
if [ -d /opt/NZBstreamer/client ] && [ ! -e /opt/ReelStreamer/client ]; then
  install -d -m 755 /opt/ReelStreamer
  mv /opt/NZBstreamer/client /opt/ReelStreamer/client
fi
site="/etc/nginx/sites-available/$oud-client"
if [ -f "$site" ]; then
  sed 's#/opt/NZBstreamer/#/opt/ReelStreamer/#g' "$site" > "/etc/nginx/sites-available/$nieuw-client"
  rm -f "$site" "/etc/nginx/sites-enabled/$oud-client"
  ln -sfn "/etc/nginx/sites-available/$nieuw-client" "/etc/nginx/sites-enabled/$nieuw-client"
  nginx -t && systemctl reload nginx
fi

rm -f "/etc/systemd/system/$oud.service" "/usr/local/sbin/$oud-update" "/etc/sudoers.d/$oud-update" "/etc/profile.d/zz-$oud-adressen.sh"
rm -rf /opt/NZBstreamer
