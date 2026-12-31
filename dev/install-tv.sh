#!/bin/sh
# Updates in place. `tz install` uninstalls first, which wipes the login and favourites, and `sdb install` only copies the file.
set -eu
[ $# -eq 1 ] || { echo "Usage: npm run tv -- <TV IP address>"; exit 1; }
cd "$(dirname "$0")/.."
sdk="$HOME/.tizen-extension-platform/server/sdktools"
sdb="$sdk/data/tools/sdb"
tz="$sdk/data/tools/tizen-core/tz"
tv="$1:26101"

mkdir -p dist
rm -f dist/unsigned.wgt dist/LiveTV.wgt
(cd app && zip -qr ../dist/unsigned.wgt config.xml index.html icon.png css js -x '*.DS_Store' 'js/account.example.js')
"$tz" pack -t wgt -b "$PWD/dist/unsigned.wgt" -o "$PWD/dist/LiveTV.wgt" -s "${PROFILE:-tvapp}" -p "$sdk/sdk-data/profile/profiles.xml"
"$sdb" connect "$tv"
remote=/home/owner/share/tmp/sdk_tools/LiveTV.wgt
"$sdb" -s "$tv" push "$PWD/dist/LiveTV.wgt" "$remote"
result=$("$sdb" -s "$tv" shell 0 vd_appinstall LiveTvMK01.LiveTV "$remote")
case "$result" in
  *"install completed"*) echo "Installed" ;;
  *) echo "$result"; exit 1 ;;
esac
"$tz" run -p LiveTvMK01 -e "$tv"
