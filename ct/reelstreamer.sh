#!/usr/bin/env bash
# Voor community-scripts.org: maakt de container; install/reelstreamer-install.sh installeert de server erin.
# De eigen wizard met meer keuzes is deploy/lxc/ReelStreamer-lxc.sh.
export COMMUNITY_SCRIPTS_URL="${COMMUNITY_SCRIPTS_URL:-https://raw.githubusercontent.com/ReelStreamer/ReelStreamer/main}"
export COMMUNITY_SCRIPTS_CORE_URL="${COMMUNITY_SCRIPTS_CORE_URL:-https://raw.githubusercontent.com/community-scripts/core/main}"
_cs_boot="${COMMUNITY_SCRIPTS_CORE_DIR:-$(dirname "${BASH_SOURCE[0]}")/../../core}/core/build.func"
if [ -r "$_cs_boot" ]; then
  source "$_cs_boot" || exit 1
else
  _cs_build="$(curl -fsSL "$COMMUNITY_SCRIPTS_CORE_URL/core/build.func")" || exit 1
  source /dev/stdin <<<"$_cs_build" || exit 1
fi

APP="ReelStreamer"
var_tags="${var_tags:-media}"
var_cpu="${var_cpu:-2}"
var_ram="${var_ram:-2048}"
var_disk="${var_disk:-16}"
var_os="${var_os:-debian}"
var_version="${var_version:-13}"
var_arm64="${var_arm64:-yes}"
var_unprivileged="${var_unprivileged:-1}"
var_gpu="${var_gpu:-no}"

header_info "$APP"
variables
color
catch_errors

update_script() {
  echo "Werk ReelStreamer bij via de webinterface."
  exit 0
}

start
build_container
description
msg_ok "ReelStreamer is geïnstalleerd."
adres="$IP"
if [[ "$adres" == *:* ]]; then adres="[$adres]"; fi
echo "Server  http://$adres:8100"
