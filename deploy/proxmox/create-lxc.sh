#!/usr/bin/env bash
#
# Create a Debian 12/13 LXC container on a Proxmox VE host and install CampusDesk
# inside it. Run this on the Proxmox host from a copy of the project:
#
#   cd CampusDesk
#   bash deploy/proxmox/create-lxc.sh
#
# Everything is free and local: a Debian LXC, a private Node runtime, and a
# SQLite database. No external database or hosted service is used.
#
# Optional environment variables:
#   CTID=120 HOSTNAME=campusdesk STORAGE=local-lvm TEMPLATE_STORAGE=local
#   BRIDGE=vmbr0 IP_CONFIG="ip=10.0.10.50/24,gw=10.0.10.1"
#   MEMORY=2048 CORES=2 DISK_SIZE=8
#   ADMIN_EMAIL=... ADMIN_PASSWORD=... DISTRICT_NAME=... BUILDING_NAME=...
#   COOKIE_SECURE=false
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

CTID="${CTID:-}"
CT_HOSTNAME="${CT_HOSTNAME:-campusdesk}"
STORAGE="${STORAGE:-local-lvm}"
TEMPLATE_STORAGE="${TEMPLATE_STORAGE:-local}"
BRIDGE="${BRIDGE:-vmbr0}"
IP_CONFIG="${IP_CONFIG:-ip=dhcp}"
MEMORY="${MEMORY:-2048}"
CORES="${CORES:-2}"
DISK_SIZE="${DISK_SIZE:-8}"
COOKIE_SECURE="${COOKIE_SECURE:-false}"

log() { printf '\033[1;32m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mWARN:\033[0m %s\n' "$*" >&2; }
die() { printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Run this on the Proxmox host as root."
command -v pct >/dev/null 2>&1 || die "pct not found. This script must run on a Proxmox VE host."
command -v pveam >/dev/null 2>&1 || die "pveam not found. This script must run on a Proxmox VE host."
[ -f "$SOURCE_DIR/package.json" ] || die "Could not find package.json in $SOURCE_DIR"

if [ -z "${ADMIN_EMAIL:-}" ]; then
  [ -t 0 ] || die "Set ADMIN_EMAIL and ADMIN_PASSWORD for an unattended install."
  read -r -p "Initial administrator email: " ADMIN_EMAIL
fi
if [ -z "${ADMIN_PASSWORD:-}" ]; then
  [ -t 0 ] || die "Set ADMIN_EMAIL and ADMIN_PASSWORD for an unattended install."
  read -r -s -p "Initial administrator password (minimum 8 characters): " ADMIN_PASSWORD
  printf '\n'
  read -r -s -p "Confirm administrator password: " ADMIN_PASSWORD_CONFIRM
  printf '\n'
  [ "$ADMIN_PASSWORD" = "$ADMIN_PASSWORD_CONFIRM" ] || die "Passwords do not match."
fi
[ "${#ADMIN_PASSWORD}" -ge 8 ] || die "The administrator password must be at least 8 characters."

if [ -z "${DISTRICT_NAME:-}" ] && [ -t 0 ]; then
  read -r -p "District name [My School District]: " DISTRICT_NAME
fi
DISTRICT_NAME="${DISTRICT_NAME:-My School District}"

if [ -z "${BUILDING_NAME:-}" ] && [ -t 0 ]; then
  read -r -p "First building name [District Office]: " BUILDING_NAME
fi
BUILDING_NAME="${BUILDING_NAME:-District Office}"

if [ -z "${EMAIL_DOMAIN:-}" ]; then
  EMAIL_DOMAIN="${ADMIN_EMAIL#*@}"
fi

if [ -z "$CTID" ]; then
  CTID="$(pvesh get /cluster/nextid)"
fi
if pct status "$CTID" >/dev/null 2>&1; then
  die "Container $CTID already exists. Set CTID to a free container ID."
fi

log "Looking for a Debian LXC template"
pveam update >/dev/null 2>&1 || warn "Could not refresh the Proxmox template list; using locally available templates."
TEMPLATE_NAME=""
for DEBIAN_MAJOR in 12 13; do
  TEMPLATE_NAME="$(
    pveam available --section system 2>/dev/null \
      | awk -v pattern="debian-${DEBIAN_MAJOR}-standard_.*_amd64\\.tar\\.(zst|gz)\$" '$2 ~ pattern {print $2; exit}'
  )"
  [ -n "$TEMPLATE_NAME" ] && break
done
if [ -z "$TEMPLATE_NAME" ]; then
  for DEBIAN_MAJOR in 12 13; do
    LOCAL_TEMPLATE_PATH="$(
      pveam list "$TEMPLATE_STORAGE" 2>/dev/null \
        | awk -v pattern="debian-${DEBIAN_MAJOR}-standard_.*_amd64\\.tar\\.(zst|gz)\$" '$1 ~ pattern {print $1; exit}'
    )"
    if [ -n "$LOCAL_TEMPLATE_PATH" ]; then
      TEMPLATE_NAME="${LOCAL_TEMPLATE_PATH##*/}"
      break
    fi
  done
fi
[ -n "$TEMPLATE_NAME" ] || die "No Debian 12/13 template found. Download one in the Proxmox UI or with: pveam available --section system"

if ! pveam list "$TEMPLATE_STORAGE" 2>/dev/null | grep -q "$TEMPLATE_NAME"; then
  log "Downloading $TEMPLATE_NAME to $TEMPLATE_STORAGE"
  pveam download "$TEMPLATE_STORAGE" "$TEMPLATE_NAME"
fi

TEMPLATE_PATH="$(
  pveam list "$TEMPLATE_STORAGE" | awk -v name="$TEMPLATE_NAME" '$1 ~ name"$" {print $1; exit}'
)"
[ -n "$TEMPLATE_PATH" ] || die "Could not resolve the downloaded template path."

ROOT_PASSWORD="${CT_ROOT_PASSWORD:-$(openssl rand -hex 10)}"

log "Creating container $CTID ($CT_HOSTNAME)"
pct create "$CTID" "$TEMPLATE_PATH" \
  --hostname "$CT_HOSTNAME" \
  --ostype debian \
  --cores "$CORES" \
  --memory "$MEMORY" \
  --rootfs "${STORAGE}:${DISK_SIZE}" \
  --net0 "name=eth0,bridge=${BRIDGE},${IP_CONFIG}" \
  --unprivileged 1 \
  --features nesting=1 \
  --onboot 1 \
  --password "$ROOT_PASSWORD"

log "Starting container and waiting for networking"
pct start "$CTID"

READY=0
for _ in $(seq 1 60); do
  if pct exec "$CTID" -- getent hosts deb.debian.org >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 2
done
[ "$READY" -eq 1 ] || die "Container did not get working network/DNS within 120 seconds."

log "Installing base packages inside the container"
pct exec "$CTID" -- env DEBIAN_FRONTEND=noninteractive apt-get update -qq
pct exec "$CTID" -- env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq curl ca-certificates tar

TMP_ARCHIVE="$(mktemp /tmp/campusdesk-src.XXXXXX)"
cleanup() {
  rm -f "$TMP_ARCHIVE"
  if [ -n "${ADMIN_PASSWORD:-}" ]; then unset ADMIN_PASSWORD ADMIN_PASSWORD_CONFIRM; fi
}
trap cleanup EXIT

log "Packing and copying the application"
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
  -czf "$TMP_ARCHIVE" .

pct push "$CTID" "$TMP_ARCHIVE" /tmp/campusdesk-src.tar.gz
pct exec "$CTID" -- mkdir -p /opt/campusdesk-src
pct exec "$CTID" -- tar -xzf /tmp/campusdesk-src.tar.gz -C /opt/campusdesk-src
pct exec "$CTID" -- rm -f /tmp/campusdesk-src.tar.gz

log "Installing CampusDesk inside container $CTID"
pct exec "$CTID" -- env \
  ADMIN_EMAIL="$ADMIN_EMAIL" \
  ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  DISTRICT_NAME="$DISTRICT_NAME" \
  BUILDING_NAME="$BUILDING_NAME" \
  EMAIL_DOMAIN="$EMAIL_DOMAIN" \
  COOKIE_SECURE="$COOKIE_SECURE" \
  bash /opt/campusdesk-src/deploy/linux/install.sh

IP_ADDRESS="$(pct exec "$CTID" -- hostname -I 2>/dev/null | awk '{print $1}')"
[ -n "$IP_ADDRESS" ] || IP_ADDRESS="<container-ip>"

unset ADMIN_PASSWORD ADMIN_PASSWORD_CONFIRM

printf '\n'
log "CampusDesk LXC is ready"
printf '  Container: %s (%s)\n' "$CTID" "$CT_HOSTNAME"
printf '  URL:       http://%s:3000\n' "$IP_ADDRESS"
printf '  Login:     %s\n' "$ADMIN_EMAIL"
printf '  Root pw:   %s  (change it with `passwd` after `pct enter %s`)\n' "$ROOT_PASSWORD" "$CTID"
printf '  Console:   pct enter %s\n' "$CTID"
printf '  Service:   pct exec %s -- systemctl status campusdesk\n' "$CTID"
printf '  Logs:      pct exec %s -- journalctl -u campusdesk -f\n' "$CTID"
printf '\n'
printf 'The database lives at /var/lib/campusdesk inside the container.\n'
printf 'Back it up with: pct exec %s -- runuser -u campusdesk -- env CAMPUSDESK_DATA_DIR=/var/lib/campusdesk /opt/campusdesk/runtime/bin/node /opt/campusdesk/scripts/backup-db.mjs\n' "$CTID"
printf 'Or use `pct pull %s /var/lib/campusdesk/backups/<file> ./` after running a backup.\n' "$CTID"
printf '\n'
if [ "$COOKIE_SECURE" = "false" ]; then
  printf 'Plain HTTP was selected for LAN access. If you put an HTTPS proxy in front of this\n'
  printf 'container, set COOKIE_SECURE=true in /opt/campusdesk/.env.production and restart.\n'
fi
