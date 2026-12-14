#!/usr/bin/env bash
source /dev/stdin <<<"$FUNCTIONS_FILE_PATH"
color
verb_ip6
catch_errors
setting_up_container
network_check
update_os

msg_info "ReelStreamer installeren"
ensure_dependencies ca-certificates curl python3 tar coreutils
werk="$(mktemp -d)"
mkdir -p "$werk/deploy/lxc"
for bestand in ReelStreamer-lxc.sh install.sh install-client.sh overzetten.sh reelstreamer.service reelstreamer-update.sh; do
  curl -fsSL --retry 3 "${COMMUNITY_SCRIPTS_URL}/deploy/lxc/$bestand" -o "$werk/deploy/lxc/$bestand"
done
bash "$werk/deploy/lxc/ReelStreamer-lxc.sh" --install-in-container </dev/null
rm -rf "$werk"
msg_ok "ReelStreamer geïnstalleerd"

motd_ssh
customize
cleanup_lxc
