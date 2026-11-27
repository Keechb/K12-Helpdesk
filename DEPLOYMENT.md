# Deploying CampusDesk

CampusDesk is designed to run entirely on hardware a school already owns. It
uses a single SQLite file and a Node.js process. There is **no external
database, object storage, message queue, or paid hosting dependency**.

The same application can be deployed four ways:

| Target | Best for | What you need |
| --- | --- | --- |
| Docker / Docker Compose | A spare Linux server, NAS, or lab machine | Docker Engine (free) or Docker Desktop |
| Proxmox LXC | A Proxmox cluster | A Debian 12/13 template and 2 GB RAM |
| Linux service | A physical/virtual Linux server | systemd and internet access during install |
| Windows service | A Windows Server or lab PC | Windows Server 2016+ / Windows 10+ |

All options keep the database on the local disk. A backup is just a copy of
`campusdesk.db` or a Proxmox/hypervisor snapshot.

## Before you expose it

1. **Do not run demo mode in production.** `DEMO_MODE=true` enables the seeded
   South Glens Falls demo district, one-click account switching, and the known
   `demo1234` password. Production installers set this to `false`.
2. **Complete first-run setup in the browser.** A fresh non-demo database has
   no accounts, so CampusDesk opens a setup wizard for the administrator
   account, district name, and first building. For unattended installs, the
   `admin:create` command remains available as an alternative.
3. **Choose HTTP or HTTPS deliberately.** Session cookies default to `Secure`
   in production. If users reach the app over plain `http://` (common on a
   school LAN), set `COOKIE_SECURE=false` or sign-in will fail. Use HTTPS when
   the app is reachable outside a trusted network.
4. **Back up the database.** The built-in backup command is safe to run while
   the app is running. Take a fresh backup before each upgrade.
5. **Open only the port you need.** The app listens on TCP 3000 by default.

## Docker

Docker is the quickest cross-platform option. On a Linux server, install Docker
Engine and the Compose plugin from Docker's free repository. Docker Desktop is
also free for education use. Building the image needs internet access for the
Node base image and npm packages; running it does not.

```bash
cp .env.example .env
```

Edit `.env`:

- Leave `DEMO_MODE=false`.
- `COOKIE_SECURE=false` is the default for direct plain-HTTP LAN access. Set it
  to `true` when the site is behind HTTPS.
- Optionally set `DISTRICT_NAME`, `EMAIL_DOMAIN`, and a generated
  `SESSION_SECRET` (`openssl rand -hex 32`). If the secret is blank, CampusDesk
  generates one under the data volume.

Start it:

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f --tail=100 campusdesk
```

Open `http://<server-ip>:3000`. The first page load or Docker health check
creates the database schema. Wait until `docker compose ps` reports `healthy`,
then complete the setup wizard in the browser: administrator account, district
name, and first building.

For automated deployments, the command-line path still works:

```bash
docker compose exec campusdesk node scripts/create-admin.mjs --email you@school.org
```

The command prompts for a password without echoing it. You can also pass
`ADMIN_EMAIL` and `ADMIN_PASSWORD` as environment variables for automation.

### Update

```bash
docker compose build --pull
docker compose up -d
```

The named volume `campusdesk-data` holds the database and is preserved.

### Backup and restore

Create a consistent backup while the container is running:

```bash
docker compose exec campusdesk npm run db:backup
```

The command prints a path such as
`/app/data/backups/campusdesk-2026-11-16T17-00-00-000Z.db`. Copy it out:

```bash
docker cp campusdesk:/app/data/backups/<file>.db ./campusdesk-backup.db
```

To restore, stop the app and replace the database using a one-off container
that mounts the same volume:

```bash
docker compose stop campusdesk
docker compose run --rm --no-deps --entrypoint sh \
  -v "$PWD":/backup campusdesk -c \
  'rm -f /app/data/campusdesk.db /app/data/campusdesk.db-wal /app/data/campusdesk.db-shm; cp /backup/<file>.db /app/data/campusdesk.db'
docker compose start campusdesk
```

Do not run multiple CampusDesk containers against the same SQLite file. One
instance per database is the supported configuration. Avoid
`docker compose down -v`; the `-v` flag deletes the data volume.

For a manual copy of the volume, stop the container and copy `campusdesk.db`
from the `campusdesk-data` volume using the same one-off container pattern.

## Proxmox LXC

Run this on the Proxmox VE host, from a copy of the project. The script creates
an unprivileged Debian 12/13 container, installs a private Node 22 runtime, builds
CampusDesk, and configures a systemd service inside the container. It does not
need Docker.

```bash
# Copy the project to the Proxmox host first, for example:
#   scp -r "Custom Helpdesk" root@pve:/root/CampusDesk
ssh root@pve
cd /root/CampusDesk
bash deploy/proxmox/create-lxc.sh
```

Defaults:

- Next free container ID
- Hostname `campusdesk`
- 2 vCPU, 2 GB RAM, 8 GB disk
- DHCP on `vmbr0`
- `local-lvm` for the container disk and `local` for templates
- Plain HTTP, so `COOKIE_SECURE=false`

Override any of them with environment variables:

```bash
CTID=120 \
CT_HOSTNAME=helpdesk \
STORAGE=local-zfs \
IP_CONFIG="ip=10.0.10.50/24,gw=10.0.10.1" \
MEMORY=4096 CORES=4 DISK_SIZE=16 \
bash deploy/proxmox/create-lxc.sh
```

The script prints the URL, container ID, and root password. A Debian 12/13
template must be available; the script downloads one if necessary. Internet
access is required during installation for the Debian packages and Node.js.

Useful commands:

```bash
pct enter <ctid>
pct exec <ctid> -- systemctl status campusdesk
pct exec <ctid> -- journalctl -u campusdesk -f
pct exec <ctid> -- runuser -u campusdesk -- env CAMPUSDESK_DATA_DIR=/var/lib/campusdesk \
  /opt/campusdesk/runtime/bin/node /opt/campusdesk/scripts/backup-db.mjs
```

To upgrade, copy the new source into the container and rerun the Linux
installer. It preserves `/var/lib/campusdesk` and
`/opt/campusdesk/.env.production`.

```bash
# From the Proxmox host, with an updated source tree in ./CampusDesk:
tar -C CampusDesk --exclude='./node_modules' --exclude='./.next' \
  --exclude='./data' --exclude='./.git' --exclude='./.tools' \
  -czf /tmp/campusdesk-update.tar.gz .
pct push <ctid> /tmp/campusdesk-update.tar.gz /tmp/campusdesk-update.tar.gz
pct exec <ctid> -- mkdir -p /opt/campusdesk-src
pct exec <ctid> -- tar -xzf /tmp/campusdesk-update.tar.gz -C /opt/campusdesk-src
pct exec <ctid> -- bash /opt/campusdesk-src/deploy/linux/install.sh
```

Proxmox snapshots and `vzdump` backups include the container disk, so they are
a valid secondary backup method.

## Linux systemd service

Copy the project to the server (for example `/root/CampusDesk`), then:

```bash
sudo bash deploy/linux/install.sh
```

The server needs internet access during installation to download Node.js and
npm packages. The running helpdesk does not call the internet.

The installer:

- Creates a `campusdesk` system user
- Installs a private Node 22 runtime under `/opt/campusdesk/runtime` (no system
  Node upgrade required)
- Copies the application to `/opt/campusdesk`
- Stores the database in `/var/lib/campusdesk`
- Creates `/opt/campusdesk/.env.production` with a generated session secret
- Builds the app and installs a `campusdesk.service` systemd unit
- Prompts for the first administrator, district name, building name, and
  whether users will connect over HTTPS
- Creates the first administrator without writing the password to disk

For an unattended install:

```bash
sudo env \
  ADMIN_EMAIL="admin@school.org" \
  ADMIN_PASSWORD="a-long-password" \
  DISTRICT_NAME="Example Central School District" \
  BUILDING_NAME="District Office" \
  COOKIE_SECURE=false \
  bash deploy/linux/install.sh
```

URL: `http://<server-ip>:3000`

```bash
systemctl status campusdesk
journalctl -u campusdesk -f
```

Configuration lives in `/opt/campusdesk/.env.production`. Data lives in
`/var/lib/campusdesk`.

### Update

Copy the new source tree to the server and rerun the installer. The installer
stops the service, preserves the existing config and data, rebuilds, and starts
it again.

### Backup

```bash
sudo -u campusdesk env CAMPUSDESK_DATA_DIR=/var/lib/campusdesk \
  /opt/campusdesk/runtime/bin/node /opt/campusdesk/scripts/backup-db.mjs
```

Backups are written to `/var/lib/campusdesk/backups` by default. Restore by
stopping the service, replacing `campusdesk.db` (and removing `-wal`/`-shm`),
then starting the service.

## Windows

Run PowerShell **as Administrator** in a copy of the project:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\windows\install.ps1
```

The server needs internet access during installation to download Node.js and
npm packages. The running helpdesk does not call the internet.

The installer:

- Installs Node.js 22 from nodejs.org if Node 22+ is not already present
- Copies the app to `C:\Program Files\CampusDesk`
- Stores the database and logs under `C:\ProgramData\CampusDesk`
- Creates a scheduled task named `CampusDesk` that starts at boot as SYSTEM
  and restarts after a crash
- Adds a Windows Firewall rule for TCP 3000 on Domain/Private profiles
- Prompts for the first administrator, district name, and building name
- Creates the first administrator without writing the password to disk

Useful commands (run these from an elevated PowerShell prompt, because the
data and log directories are restricted to SYSTEM and local administrators):

```powershell
Get-ScheduledTask -TaskName CampusDesk
Start-ScheduledTask -TaskName CampusDesk
Stop-ScheduledTask -TaskName CampusDesk
Get-Content "C:\ProgramData\CampusDesk\logs\server.log" -Tail 100 -Wait
```

URL: `http://<server-name>:3000`

Configuration lives in `C:\Program Files\CampusDesk\.env.production`. Data
lives in `C:\ProgramData\CampusDesk\data`.

### Update

Copy the new source tree to the server and rerun `install.ps1`. It stops the
task, preserves the existing `.env.production` and ProgramData database, and
rebuilds.

### Backup

From an elevated PowerShell prompt:

```powershell
$env:CAMPUSDESK_DATA_DIR = "C:\ProgramData\CampusDesk\data"
& "C:\Program Files\nodejs\node.exe" "C:\Program Files\CampusDesk\scripts\backup-db.mjs"
```

Backups are written under `C:\ProgramData\CampusDesk\data\backups`.

### Uninstall

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\windows\install.ps1 -Uninstall
```

This removes the scheduled task and firewall rule. Application files, the
database, and logs are left in place.

## HTTPS

For a school-owned domain with public DNS, [Caddy](https://caddyserver.com/) is
a free reverse proxy with automatic Let's Encrypt certificates:

```caddyfile
helpdesk.school.org {
    reverse_proxy 127.0.0.1:3000
}
```

Then:

- Keep `COOKIE_SECURE=true`.
- Restrict direct access to port 3000 at the firewall; only expose 80/443.
- If using Docker, put Caddy on the same Docker network and proxy to
  `campusdesk:3000` instead.
- If the school already has an HTTPS reverse proxy, use it the same way.

For an isolated LAN with no domain name, plain HTTP plus
`COOKIE_SECURE=false` is the pragmatic option, but credentials and ticket
contents are unencrypted on that network. Do not expose plain HTTP to the
internet.

## First administrator and user management

A fresh install normally creates the first administrator through the browser
setup wizard. The built-in command remains available for automation and
recovery; it creates a system administrator and, if the database is empty, one
district and one building:

```bash
npm run admin:create -- --email you@school.org
```

Options:

```
--email <email>         Administrator email (or ADMIN_EMAIL)
--name <name>           Display name (or ADMIN_NAME)
--district <name>       District name for a new database (or DISTRICT_NAME)
--building <name>       First building (or BUILDING_NAME)
--building-code <code>  Short code such as DO (or BUILDING_CODE)
--check                 Print the number of user accounts
```

After signing in, add buildings, users, teams, and routing rules from the
**Admin console**. Additional system administrators can be created in the UI.

If the database was previously used in demo mode, it already contains the 46
demo accounts. For a clean production instance, start with a new empty data
directory (or delete `campusdesk.db` and the WAL files while the app is
stopped) and run the administrator command again.

## Routine operations

### Reset demo data

Only for demo mode:

```bash
npm run db:reset
```

Restart the app to reseed. Production installs should not use this.

### Database safety

- Use the built-in `db:backup` command instead of copying a live SQLite file.
- Schedule that command nightly with cron, a systemd timer, Windows Task
  Scheduler, or your existing backup agent, and copy backups off the host.
- Keep one app process per database.
- Put the data directory on local disk, not a network share.
- Test a restore before relying on backups.

### Health check

Every deployment exposes:

```
GET /api/health
```

It returns `200` with `{"status":"ok"}` when the app and database are healthy.
This is suitable for Docker, uptime monitors, or a load balancer.

### Logs

| Target | Command |
| --- | --- |
| Docker | `docker compose logs -f --tail=100 campusdesk` |
| Linux | `journalctl -u campusdesk -f` |
| Proxmox LXC | `pct exec <ctid> -- journalctl -u campusdesk -f` |
| Windows | `Get-Content "C:\ProgramData\CampusDesk\logs\server.log" -Tail 100 -Wait` |

## Troubleshooting

**Sign-in succeeds but the next page redirects to login.**
The browser is not sending the session cookie. This is almost always
`COOKIE_SECURE=true` while users access the site over plain HTTP. Set
`COOKIE_SECURE=false` and restart.

**"This helpdesk has no accounts yet."**
The app is running but the database has no users. Run the administrator
command for your platform.

**Port 3000 is already in use.**
Set a different host port (Docker `CAMPUSDESK_PORT`, Linux `PORT`, Windows
`-Port`), or stop the process using it. Keep the internal container port at
3000 unless you also change the compose mapping.

**`npm ci` fails while installing or upgrading on Windows.**
If the old process is still running, stop the `CampusDesk` task, wait a few
seconds, and rerun. If the error comes from `better-sqlite3`, install the free
Microsoft Visual C++ Redistributable, or the free Visual Studio Build Tools
with the C++ workload, and rerun. Node.js 22 is required for the bundled
prebuilt SQLite binary.

**Windows users cannot connect from another computer.**
The firewall rule applies to Domain and Private network profiles. If Windows
classifies the server's network as Public, move it to the correct profile, or
add an explicit inbound rule for the helpdesk port on the profile you use.
Also confirm the port passed with `-Port` matches the URL.

**Proxmox container has no network.**
Check the `IP_CONFIG` and bridge. For DHCP, verify the container received an
address with `pct exec <ctid> -- ip addr`. For static addressing, include the
gateway in the form above.

**I need to move to another machine.**
Back up the database, install CampusDesk on the new host, stop it, restore the
database file, and start it. If `SESSION_SECRET` changes, users simply sign in
again.

## Why this is free

| Component | Cost |
| --- | --- |
| CampusDesk application | Free |
| Database | SQLite, embedded in a local file |
| Node.js runtime | Free/open source |
| Docker Engine / Compose | Free/open source |
| Proxmox VE | Free/open source |
| Windows scheduled task + firewall | Built into Windows |
| HTTPS certificates (Caddy + Let's Encrypt) | Free |
| Backups | Local disk, Proxmox snapshots, or any existing backup system |

No account, license, cloud database, or subscription is required.
