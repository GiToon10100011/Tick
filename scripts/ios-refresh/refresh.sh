#!/bin/zsh
# 무료 Apple ID로 설치한 iPhone 앱은 7일 뒤 열리지 않는다. 만료되기 전에 새로 서명해 다시 설치한다.
#
#   refresh.sh save <Tick.app> <기기 UDID>   앱을 보관하고, 1시간마다 확인하는 작업을 등록한다
#   refresh.sh run                           만료가 가까우면 새로 서명해 설치한다(등록한 작업이 부른다)
#   refresh.sh remove                        작업과 보관한 앱을 지운다
#
# 앱을 다시 빌드하지 않는다. 이름이 같은 빈 앱(Stub)을 빌드해 새 서명 파일만 받고, 보관한 앱에 붙인다.
set -eu
setopt null_glob

ROOT="$HOME/Library/Application Support/Tick"
APP="$ROOT/Tick.app"
NEXT="$ROOT/next.app"
WORK="$ROOT/work"
PROFILES="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
LABEL=com.tick.refresh
AGENT="$HOME/Library/LaunchAgents/$LABEL.plist"
HERE="${0:A:h}"
DAY=86400

log() { print -r -- "$(date '+%F %T') $1" }

# 알림은 하루에 한 번만 띄운다.
alert() {
  log "$1"
  local stamp="$ROOT/notified"
  if [[ -f $stamp ]] && (( $(date +%s) - $(<"$stamp") < DAY )); then return 0; fi
  date +%s > "$stamp"
  osascript -e 'on run a' -e 'display notification (item 1 of a) with title "Tick"' -e 'end run' "$1" || true
}
fail() { alert "$1"; exit 1 }

# 서명 파일에서 값 하나를 읽는다.
field() { security cms -D -i "$1" 2>/dev/null | plutil -extract "$2" raw - 2>/dev/null }

# 앱의 서명이 만료될 때까지 남은 초. 만료됐으면 음수.
left() {
  local expiry
  expiry=$(field "$1/embedded.mobileprovision" ExpirationDate)
  print $(( $(date -j -u -f %Y-%m-%dT%H:%M:%SZ "$expiry" +%s) - $(date +%s) ))
}

# 새 서명을 못 받고 끝나면 옮겨 둔 서명 파일을 되돌린다.
cleanup() {
  local f
  for f in "$WORK"/old/*; do mv -n "$f" "$PROFILES/"; done
  rm -rf "$WORK"
}

# $2의 권한은 그대로 두고 서명 파일만 $3의 것으로 바꾼다.
replace_signature() {
  codesign -d --entitlements - --xml "$2" > "$WORK/entitlements.plist" 2>> "$ROOT/sign.log"
  cp "$3/embedded.mobileprovision" "$2/embedded.mobileprovision"
  codesign --sign "$1" --force --entitlements "$WORK/entitlements.plist" "$2" 2>> "$ROOT/sign.log" \
    || fail '앱에 새 서명을 붙이지 못했습니다.'
}

sign() {
  if ! curl -s -o /dev/null --max-time 10 https://developer.apple.com; then
    log '인터넷에 연결되지 않아 다음에 다시 합니다.'
    exit 0
  fi
  rm -rf "$WORK"
  mkdir -p "$WORK/old"

  # Xcode는 가지고 있는 서명 파일을 다시 쓴다. Tick의 것만 치워야 새 7일짜리를 받는다.
  local f
  for f in "$PROFILES"/*.mobileprovision; do
    case "$(field "$f" Entitlements.application-identifier)" in
      *.com.tick.tick|*.com.tick.tick.TickWidget) mv "$f" "$WORK/old/" ;;
    esac
  done
  local out="$WORK/build/Release-iphoneos"
  xcodebuild -project "$ROOT/Stub/Stub.xcodeproj" -alltargets -configuration Release -sdk iphoneos \
    -allowProvisioningUpdates SYMROOT="$WORK/build" OBJROOT="$WORK/obj" build > "$ROOT/sign.log" 2>&1 \
    || fail '새 서명을 받지 못했습니다. Xcode의 Settings > Accounts에서 Apple 계정을 확인해 주세요.'
  (( $(left "$out/App.app") > 3 * DAY )) || fail 'Apple이 예전 서명을 다시 줬습니다. Xcode에서 Tick을 직접 설치해 주세요.'
  rm -rf "$WORK/old"

  # 새 서명 파일에 든 인증서 가운데 이 Mac에 있는 것을 고른다.
  security cms -D -i "$out/App.app/embedded.mobileprovision" > "$WORK/profile.plist"
  local known cert hash id='' i=0
  known=$(security find-identity -v -p codesigning)
  while cert=$(plutil -extract "DeveloperCertificates.$i" raw "$WORK/profile.plist" 2>/dev/null); do
    hash=$(print -rn -- "$cert" | base64 -d | shasum | cut -c1-40 | tr a-f A-F)
    if [[ $known == *$hash* ]]; then id=$hash; break; fi
    i=$((i + 1))
  done
  [[ -n $id ]] || fail '이 Mac에서 서명 인증서를 찾지 못했습니다. Xcode에서 Tick을 직접 설치해 주세요.'

  # 안쪽부터 서명한다: 프레임워크 → 위젯 → 앱
  local app="$WORK/next.app" widget
  ditto "$APP" "$app"
  for f in "$app"/Frameworks/* "$app"/PlugIns/*.appex/*.dylib; do
    codesign --sign "$id" --force "$f" 2>> "$ROOT/sign.log" || fail '앱에 새 서명을 붙이지 못했습니다.'
  done
  for widget in "$app"/PlugIns/*.appex; do
    replace_signature "$id" "$widget" "$out/Widget.appex"
  done
  replace_signature "$id" "$app" "$out/App.app"
  rm -rf "$NEXT"
  mv "$app" "$NEXT"
}

run() {
  if [[ ! -d $APP ]]; then log '보관한 앱이 없습니다. save를 먼저 실행하세요.'; exit 1; fi
  local remain
  remain=$(left "$APP")
  if (( remain > 3 * DAY )); then return 0; fi

  # 지난번에 서명까지 끝내고 설치만 못 했으면 그 앱을 그대로 쓴다.
  if [[ ! -d $NEXT ]] || (( $(left "$NEXT") <= 3 * DAY )); then sign; fi

  if ! xcrun devicectl device install app --timeout 300 --device "$(<"$ROOT/device")" "$NEXT" > "$ROOT/install.log" 2>&1; then
    local message='iPhone에 Tick을 다시 설치하지 못했습니다. iPhone을 켜고 이 Mac과 같은 Wi-Fi에 연결해 주세요.'
    if (( remain < DAY )); then fail "$message"; fi
    log "$message"
    exit 1
  fi
  rm -rf "$APP"
  mv "$NEXT" "$APP"
  rm -f "$ROOT/notified"
  log "다시 설치했습니다. 새 만료 시각(UTC): $(field "$APP/embedded.mobileprovision" ExpirationDate)"
}

save() {
  field "$1/embedded.mobileprovision" ExpirationDate > /dev/null || { print -u2 "서명된 iPhone 앱이 아닙니다: $1"; exit 1 }
  launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || true
  mkdir -p "$ROOT" "${AGENT:h}"
  rm -rf "$ROOT/Stub" "$NEXT" "$APP"
  cp "$HERE/refresh.sh" "$ROOT/refresh.sh"
  ditto "$HERE/Stub" "$ROOT/Stub"
  ditto "$1" "$APP"
  print -r -- "$2" > "$ROOT/device"

  rm -f "$AGENT"
  plutil -create xml1 "$AGENT"
  plutil -insert Label -string "$LABEL" "$AGENT"
  plutil -insert ProgramArguments -json '["/bin/zsh"]' "$AGENT"
  plutil -insert ProgramArguments.1 -string "$ROOT/refresh.sh" "$AGENT"
  plutil -insert ProgramArguments.2 -string run "$AGENT"
  plutil -insert StartInterval -integer 3600 "$AGENT"
  plutil -insert RunAtLoad -bool true "$AGENT"
  plutil -insert StandardOutPath -string "$ROOT/refresh.log" "$AGENT"
  plutil -insert StandardErrorPath -string "$ROOT/refresh.log" "$AGENT"

  # 멈춘 작업이 완전히 내려가기 전에는 다시 등록되지 않을 수 있어 몇 번 시도한다.
  local try
  for try in 1 2 3 4 5; do
    if launchctl bootstrap "gui/$UID" "$AGENT"; then
      print "등록했습니다. 만료 시각(UTC): $(field "$APP/embedded.mobileprovision" ExpirationDate)"
      return 0
    fi
    sleep 1
  done
  print -u2 '작업을 등록하지 못했습니다.'
  exit 1
}

remove() {
  launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || true
  rm -f "$AGENT"
  rm -rf "$ROOT"
}

case "${1:-}" in
  save) [[ $# -eq 3 ]] || { print -u2 '사용법: refresh.sh save <Tick.app> <기기 UDID>'; exit 2 }; save "${2:A}" "$3" ;;
  run) trap cleanup EXIT; run ;;
  remove) remove ;;
  *) print -u2 '사용법: refresh.sh save <Tick.app> <기기 UDID> | run | remove'; exit 2 ;;
esac
