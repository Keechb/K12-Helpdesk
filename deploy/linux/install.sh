#!/usr/bin/env bash
#
# Install or upgrade CampusDesk as a systemd service on Debian/Ubuntu or
# another systemd-based Linux distribution.
#
# Run from a copy of the CampusDesk source tree:
#   sudo bash deploy/linux/install.sh
#
# Unattended installs can supply ADMIN_EMAIL, ADMIN_PASSWORD, DISTRICT_NAME,
# BUILDING_NAME, COOKIE_SECURE, and EMAIL_DOMAIN as environment variables.
#
set -euo pipefail

APP_NAME="CampusDesk"
APP_DIR="${APP_DIR:-/opt/campusdesk}"
DATA_DIR="${DATA_DIR:-/var/lib/campusdesk}"
SERVICE_USER="${SERVICE_USER:-campusdesk}"
SERVICE_NAME="${SERVICE_NAME:-campusdesk}"
PORT="${PORT:-3000}"
NODE_MAJOR="${NODE_MAJOR:-22}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
ENV_FILE="$APP_DIR/.env.production"
RUNTIME_DIR="$APP_DIR/runtime"
NODE_BIN="$RUNTIME_DIR/bin/node"
NPM_BIN="$RUNTIME_DIR/bin/npm"

TMP_DIR=""
cleanup() {
  if [ -n "$TMP_DIR" ] && [ -d "$TMP_DIR" ]; then
    rm -rf "$TMP_DIR"
  fi
}
trap cleanup EXIT

log() { printf '\033[1;32m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mWARN:\033[0m %s\n' "$*" >&2; }
die() { printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Run this installer as root: sudo bash deploy/linux/install.sh"
[ -f "$SOURCE_DIR/package.json" ] || die "Could not find package.json in $SOURCE_DIR"
[ -f "$SOURCE_DIR/package-lock.json" ] || die "Could not find package-lock.json in $SOURCE_DIR"

command -v curl >/dev/null 2>&1 || die "curl is required. Install it and run again."
command -v tar >/dev/null 2>&1 || die "tar is required. Install it and run again."
command -v sha256sum >/dev/null 2>&1 || die "sha256sum is required. Install coreutils and run again."
command -v systemctl >/dev/null 2>&1 || die "systemd is required for this installer."
command -v runuser >/dev/null 2>&1 || die "runuser is required (usually part of util-linux)."

if ! command -v systemctl >/dev/null 2>&1 || [ ! -d /run/systemd/system ]; then
  die "This installer expects a systemd host. On Proxmox, use a Debian LXC or VM with systemd."
fi

if ! id "$SERVICE_USER" >/dev/null 2>&1; then
  log "Creating service account $SERVICE_USER"
  useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin "$SERVICE_USER"
fi
SERVICE_GROUP="$(id -gn "$SERVICE_USER")"

log "Preparing $APP_DIR and $DATA_DIR"
install -d -m 0755 "$APP_DIR"
install -d -m 0750 -o "$SERVICE_USER" -g "$SERVICE_GROUP" "$DATA_DIR"
chown -R "$SERVICE_USER:$SERVICE_GROUP" "$DATA_DIR"

if [ "$SOURCE_DIR" != "$APP_DIR" ]; then
  log "Copying application files"
  tar -C "$SOURCE_DIR" \
    --exclude='./node_modules' \
    --exclude='./.next' \
    --exclude='./.tools' \
    --exclude='./data' \
    --exclude='./.git' \
    --exclude='./.env' \
    --exclude='./.env.local' \
    --exclude='./.env.production' \
    --exclude='./server.log' \
    --exclude='./server.pid' \
    --exclude='./tsconfig.tsbuildinfo' \
    -cf - . | tar -C "$APP_DIR" -xf -
fi

chown -R "$SERVICE_USER:$SERVICE_GROUP" "$APP_DIR"

node_is_usable() {
  [ -x "$NODE_BIN" ] || return 1
  "$NODE_BIN" -e "process.exit(Number(process.versions.node.split('.')[0]) >= $NODE_MAJOR ? 0 : 1)" >/dev/null 2>&1
}

if ! node_is_usable; then
  case "$(uname -m)" in
    x86_64|amd64) NODE_ARCH="x64" ;;
    aarch64|arm64) NODE_ARCH="arm64" ;;
    *) die "Unsupported CPU architecture: $(uname -m)" ;;
  esac

  log "Downloading Node.js $NODE_MAJOR (private runtime, no system changes)"
  NODE_BASE="https://nodejs.org/dist/latest-v${NODE_MAJOR}.x"
  NODE_SUMS="$(curl -fsSL "$NODE_BASE/SHASUMS256.txt")" || die "Could not download Node.js checksums."
  NODE_FILE="$(printf '%s\n' "$NODE_SUMS" | awk -v suffix="-linux-${NODE_ARCH}.tar.gz" '$2 ~ suffix"$" {print $2; exit}')"
  [ -n "$NODE_FILE" ] || die "Could not find a linux-${NODE_ARCH} Node.js archive."
  NODE_HASH="$(printf '%s\n' "$NODE_SUMS" | awk -v file="$NODE_FILE" '$2 == file {print $1; exit}')"

  TMP_DIR="$(mktemp -d)"
  curl -fsSL "$NODE_BASE/$NODE_FILE" -o "$TMP_DIR/node.tar.gz" || die "Could not download Node.js."
  printf '%s  %s\n' "$NODE_HASH" "$TMP_DIR/node.tar.gz" | sha256sum -c - >/dev/null \
    || die "Node.js download failed checksum verification."

  rm -rf "$RUNTIME_DIR"
  install -d -m 0755 "$RUNTIME_DIR"
  tar -xzf "$TMP_DIR/node.tar.gz" -C "$RUNTIME_DIR" --strip-components=1
  rm -rf "$TMP_DIR"
  TMP_DIR=""
fi
chown -R root:root "$RUNTIME_DIR"

log "Node.js $("$NODE_BIN" --version) is ready"

if systemctl is-active --quiet "$SERVICE_NAME"; then
  log "Stopping the existing service for the upgrade"
  systemctl stop "$SERVICE_NAME"
fi

log "Installing npm dependencies (this can take a few minutes)"
runuser -u "$SERVICE_USER" -- env \
  HOME="$APP_DIR" \
  PATH="$RUNTIME_DIR/bin:$PATH" \
  NEXT_TELEMETRY_DISABLED=1 \
  "$NPM_BIN" ci --no-audit --no-fund

USER_COUNT="$(
  runuser -u "$SERVICE_USER" -- env CAMPUSDESK_DATA_DIR="$DATA_DIR" \
    "$NODE_BIN" "$APP_DIR/scripts/create-admin.mjs" --check 2>/dev/null || echo 0
)"
USER_COUNT="${USER_COUNT//[^0-9]/}"
[ -n "$USER_COUNT" ] || USER_COUNT=0

if [ -f "$ENV_FILE" ]; then
  log "Keeping existing configuration at $ENV_FILE"
  DISTRICT_NAME="${DISTRICT_NAME:-$(sed -n 's/^DISTRICT_NAME="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p' "$ENV_FILE" | head -n 1)}"
  BUILDING_NAME="${BUILDING_NAME:-$(sed -n 's/^BUILDING_NAME="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p' "$ENV_FILE" | head -n 1)}"
  EMAIL_DOMAIN="${EMAIL_DOMAIN:-$(sed -n 's/^EMAIL_DOMAIN="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p' "$ENV_FILE" | head -n 1)}"
else
  DISTRICT_NAME="${DISTRICT_NAME:-}"
  BUILDING_NAME="${BUILDING_NAME:-}"
  EMAIL_DOMAIN="${EMAIL_DOMAIN:-}"

  if [ -z "$DISTRICT_NAME" ] && [ -t 0 ]; then
    read -r -p "District name [My School District]: " DISTRICT_NAME
  fi
  DISTRICT_NAME="${DISTRICT_NAME:-My School District}"

  if [ -z "$BUILDING_NAME" ] && [ -t 0 ]; then
    read -r -p "First building name [District Office]: " BUILDING_NAME
  fi
  BUILDING_NAME="${BUILDING_NAME:-District Office}"
fi

if [ "$USER_COUNT" = "0" ]; then
  ADMIN_EMAIL="${ADMIN_EMAIL:-}"
  ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"

  if [ -z "$ADMIN_EMAIL" ]; then
    [ -t 0 ] || die "No accounts exist. Set ADMIN_EMAIL and ADMIN_PASSWORD, or run interactively."
    read -r -p "Initial administrator email: " ADMIN_EMAIL
  fi
  if [ -z "$ADMIN_PASSWORD" ]; then
    [ -t 0 ] || die "No accounts exist. Set ADMIN_EMAIL and ADMIN_PASSWORD, or run interactively."
    read -r -s -p "Initial administrator password (minimum 8 characters): " ADMIN_PASSWORD
    printf '\n'
    read -r -s -p "Confirm administrator password: " ADMIN_PASSWORD_CONFIRM
    printf '\n'
    [ "$ADMIN_PASSWORD" = "$ADMIN_PASSWORD_CONFIRM" ] || die "Passwords do not match."
  fi
  [ "${#ADMIN_PASSWORD}" -ge 8 ] || die "The administrator password must be at least 8 characters."

  if [ -z "$EMAIL_DOMAIN" ]; then
    EMAIL_DOMAIN="${ADMIN_EMAIL#*@}"
  fi
fi

dotenv_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

if [ ! -f "$ENV_FILE" ]; then
  log "Writing production configuration"
  SESSION_SECRET="${SESSION_SECRET:-$("$NODE_BIN" -e "console.log(require('crypto').randomBytes(32).toString('hex'))")}"
  if [ -z "${COOKIE_SECURE:-}" ]; then
    if [ -t 0 ]; then
      read -r -p "Will users reach CampusDesk over HTTPS? [Y/n] " HTTPS_ANSWER
      case "$HTTPS_ANSWER" in
        [nN]*) COOKIE_SECURE=false ;;
        *) COOKIE_SECURE=true ;;
      esac
    else
      COOKIE_SECURE=true
    fi
  fi

  {
    printf 'DEMO_MODE=false\n'
    printf 'SESSION_SECRET=%s\n' "$SESSION_SECRET"
    printf 'COOKIE_SECURE=%s\n' "$COOKIE_SECURE"
    printf 'CAMPUSDESK_DATA_DIR=%s\n' "$DATA_DIR"
    printf 'DISTRICT_NAME="%s"\n' "$(dotenv_escape "$DISTRICT_NAME")"
    printf 'BUILDING_NAME="%s"\n' "$(dotenv_escape "$BUILDING_NAME")"
    if [ -n "$EMAIL_DOMAIN" ]; then
      printf 'EMAIL_DOMAIN="%s"\n' "$(dotenv_escape "$EMAIL_DOMAIN")"
    fi
  } > "$ENV_FILE"
  chown "$SERVICE_USER:$SERVICE_GROUP" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
fi

log "Building CampusDesk"
runuser -u "$SERVICE_USER" -- env \
  HOME="$APP_DIR" \
  PATH="$RUNTIME_DIR/bin:$PATH" \
  NEXT_TELEMETRY_DISABLED=1 \
  CAMPUSDESK_DATA_DIR="$DATA_DIR" \
  "$NPM_BIN" run build

log "Installing systemd service"
cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<EOF
[Unit]
Description=${APP_NAME} education helpdesk
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${SERVICE_USER}
Group=${SERVICE_GROUP}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=NEXT_TELEMETRY_DISABLED=1
Environment=CAMPUSDESK_DATA_DIR=${DATA_DIR}
Environment=HOME=${DATA_DIR}
ExecStart="${NODE_BIN}" "${APP_DIR}/node_modules/next/dist/bin/next" start -p ${PORT} -H 0.0.0.0
Restart=on-failure
RestartSec=5
TimeoutStopSec=30
KillSignal=SIGTERM
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=full
SyslogIdentifier=${SERVICE_NAME}

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable "$SERVICE_NAME" >/dev/null
systemctl restart "$SERVICE_NAME"

log "Waiting for CampusDesk to start"
HEALTHY=0
for _ in $(seq 1 60); do
  if curl -fsS --max-time 3 "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
    HEALTHY=1
    break
  fi
  sleep 1
done
if [ "$HEALTHY" -ne 1 ]; then
  journalctl -u "$SERVICE_NAME" -n 40 --no-pager || true
  die "CampusDesk did not become healthy. Check: journalctl -u $SERVICE_NAME -n 100"
fi

if [ "$USER_COUNT" = "0" ]; then
  log "Creating the initial administrator"
  runuser -u "$SERVICE_USER" -- env \
    CAMPUSDESK_DATA_DIR="$DATA_DIR" \
    ADMIN_EMAIL="$ADMIN_EMAIL" \
    ADMIN_PASSWORD="$ADMIN_PASSWORD" \
    ADMIN_NAME="${ADMIN_NAME:-System Administrator}" \
    DISTRICT_NAME="$DISTRICT_NAME" \
    BUILDING_NAME="$BUILDING_NAME" \
    PORT="$PORT" \
    "$NODE_BIN" "$APP_DIR/scripts/create-admin.mjs"
  unset ADMIN_PASSWORD ADMIN_PASSWORD_CONFIRM
fi

IP_ADDRESS="$(hostname -I 2>/dev/null | awk '{print $1}')"
[ -n "$IP_ADDRESS" ] || IP_ADDRESS="<server-ip>"

log "CampusDesk is running"
printf '\n'
printf '  URL:      http://%s:%s\n' "$IP_ADDRESS" "$PORT"
if [ "$USER_COUNT" = "0" ]; then
  printf '  Login:    %s\n' "$ADMIN_EMAIL"
fi
printf '  Config:   %s\n' "$ENV_FILE"
printf '  Database: %s/campusdesk.db\n' "$DATA_DIR"
printf '  Logs:     journalctl -u %s -f\n' "$SERVICE_NAME"
printf '  Backup:   sudo -u %s env CAMPUSDESK_DATA_DIR=%s %s %s/scripts/backup-db.mjs\n' \
  "$SERVICE_USER" "$DATA_DIR" "$NODE_BIN" "$APP_DIR"
printf '\n'

if command -v ufw >/dev/null 2>&1; then
  printf 'If the firewall is enabled, allow the port: sudo ufw allow %s/tcp\n' "$PORT"
elif command -v firewall-cmd >/dev/null 2>&1; then
  printf 'If firewalld is enabled, allow the port: sudo firewall-cmd --permanent --add-port=%s/tcp && sudo firewall-cmd --reload\n' "$PORT"
fi
printf 'If users connect over plain HTTP, set COOKIE_SECURE=false in %s and restart the service.\n' "$ENV_FILE"
