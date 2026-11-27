# CampusDesk

An education operations helpdesk for **South Glens Falls Central School District**. CampusDesk combines three connected workspaces — **technology tickets**, **maintenance work orders**, and **campus events** — with role-scoped access, separate IT and maintenance roles, assignable teams, automated request routing, and system-aware dark mode.

Built with Next.js 15, React 19, TypeScript, and SQLite (better-sqlite3). In demo mode, the demo database is seeded automatically on first launch.

## Deploy it for real

CampusDesk runs entirely on school-owned hardware with no paid services or external database. One SQLite file holds all data.

- **Docker / Docker Compose** — cross-platform, one command
- **Proxmox LXC** — one script creates a Debian 12/13 container and installs the app
- **Linux** — systemd installer with a private Node runtime
- **Windows** — PowerShell installer with a startup task and firewall rule

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for copy-paste instructions, HTTPS setup, first-admin creation, upgrades, and backups.

Production installs run with `DEMO_MODE=false`. On first launch, CampusDesk opens a three-step setup wizard to create the administrator account, name the district, and add the first building. The new administrator then lands on a **Getting started** guide covering user imports, location imports, permissions, teams, and ticket templates.

`npm run admin:create` remains available for scripted installs and recovery.

## First-run setup

A fresh production database opens the setup wizard automatically:

1. **Administrator** — create the first system admin account.
2. **District** — set the name shown throughout CampusDesk.
3. **First building** — add the primary campus or district office.

After setup, the administrator is signed in and taken to **Admin → Getting started**, a short guide with automatic progress tracking for:

- Importing users
- Importing building locations
- Reviewing user permissions
- Creating teams
- Making ticket templates

The guide stays available from the admin navigation, and the demo instance is unchanged.

## Run the demo

A local Node 22 runtime is included in `.tools/node`, so no global install is needed on this machine.

```bash
./start-demo.sh
```

Open **http://localhost:3000**.

For development:

```bash
./dev-demo.sh
```

To reset the demo data (then restart the app):

```bash
npm run db:reset
```

The demo scripts set `DEMO_MODE=true` and `COOKIE_SECURE=false` so the seeded accounts and LAN access work out of the box. If you run `npm start` manually, set `DEMO_MODE=true` yourself or the database will start empty.

> If you move this project to another machine, install Node 22 and run `npm install && npm run dev` instead. Data lives in `data/` by default; set `CAMPUSDESK_DATA_DIR` to store it elsewhere.

## Signing in while testing

Every account uses the password **`demo1234`**.

- The login screen has one-click cards for eight representative roles.
- The **demo directory** at **`/switch-account`** lists all 46 accounts grouped by building. Click any card to switch instantly — no password needed. It is also available from the user menu as **Switch demo account**.
- Email convention: `first.last@sgls.org` for staff and `first.last@student.sgls.org` for students.

### Key accounts

| Role | Name | Email | Scope |
| --- | --- | --- | --- |
| System Admin | Heath Mccoy | `heath.mccoy@sgls.org` | Everything |
| System Admin + IT Admin | Brett Keech | `brett.keech@sgls.org` | Everything + district-wide technology |
| District Admin | Michele Whitley | `michele.whitley@sgls.org` | District-wide |
| Building Admin | Mike Huchro | `mike.huchro@sgls.org` | Ballard Elementary |
| IT Technician | Steven Santiago | `steven.santiago@sgls.org` | Ballard technology |
| Custodian | Theresa Lum | `theresa.lum@sgls.org` | Transportation / District Office work orders |
| Groundskeeper | Beth Harrington | `beth.harrington@sgls.org` | Ballard grounds work orders |
| Staff | Allison Hudson | `allison.hudson@sgls.org` | Ballard; own history |
| Student | Jane Doe | `jane.doe@student.sgls.org` | Own device tickets |

### Full directory

| Building | Name | Role | Email |
| --- | --- | --- | --- |
| Ballard Elementary | Mike Huchro | Building Admin | `mike.huchro@sgls.org` |
| Ballard Elementary | Steven Santiago | IT Technician | `steven.santiago@sgls.org` |
| Ballard Elementary | Beth Harrington | Groundskeeper | `beth.harrington@sgls.org` |
| Ballard Elementary | Allison Hudson | Staff | `allison.hudson@sgls.org` |
| Ballard Elementary | Jane Doe | Student | `jane.doe@student.sgls.org` |
| Moreau Elementary | Caitlin Vigliotti | Building Admin | `caitlin.vigliotti@sgls.org` |
| Moreau Elementary | Chuck Stone | IT Technician | `chuck.stone@sgls.org` |
| Moreau Elementary | Saul Schaefer | Mechanic | `saul.schaefer@sgls.org` |
| Moreau Elementary | Nicole Dutch | Staff | `nicole.dutch@sgls.org` |
| Moreau Elementary | John Doe | Student | `john.doe@student.sgls.org` |
| Harrison Elementary | Jerry Gibson | Building Admin | `jerry.gibson@sgls.org` |
| Harrison Elementary | Danielle Scacchetti | IT Technician | `danielle.scacchetti@sgls.org` |
| Harrison Elementary | Elizabeth Bosley | Custodian | `elizabeth.bosley@sgls.org` |
| Harrison Elementary | Kaitlyn Quick | Staff | `kaitlyn.quick@sgls.org` |
| Harrison Elementary | Mark Scout | Student | `mark.scout@student.sgls.org` |
| Tanglewood Elementary | Elizabeth Sedacca | Building Admin | `elizabeth.sedacca@sgls.org` |
| Tanglewood Elementary | Mary Dalaba | IT Technician | `mary.dalaba@sgls.org` |
| Tanglewood Elementary | William Parker | Groundskeeper | `william.parker@sgls.org` |
| Tanglewood Elementary | Matthew Talbot | Staff | `matthew.talbot@sgls.org` |
| Tanglewood Elementary | Michael Scott | Student | `michael.scott@student.sgls.org` |
| Oliver Winch Middle School | Michael Hammond | Building Admin | `michael.hammond@sgls.org` |
| Oliver Winch Middle School | Jaclynn Dumoulin | Building Admin | `jaclynn.dumoulin@sgls.org` |
| Oliver Winch Middle School | Stephanie Marcinko | Building Admin | `stephanie.marcinko@sgls.org` |
| Oliver Winch Middle School | Heath Mccoy | System Admin | `heath.mccoy@sgls.org` |
| Oliver Winch Middle School | Babs James | IT Technician | `babs.james@sgls.org` |
| Oliver Winch Middle School | Jeremy Dunn | Mechanic | `jeremy.dunn@sgls.org` |
| Oliver Winch Middle School | Brett Lange | Staff | `brett.lange@sgls.org` |
| Oliver Winch Middle School | Emerson Powers | Student | `emerson.powers@student.sgls.org` |
| South Glens Falls High School | Kevin Warren | Building Admin | `kevin.warren@sgls.org` |
| South Glens Falls High School | Derick Gilmour | Building Admin | `derick.gilmour@sgls.org` |
| South Glens Falls High School | Elise Britt-Gaeta | Building Admin | `elise.britt-gaeta@sgls.org` |
| South Glens Falls High School | Brett Keech | System Admin + IT Admin | `brett.keech@sgls.org` |
| South Glens Falls High School | Alessandro Spada | System Admin + IT Admin | `alessandro.spada@sgls.org` |
| South Glens Falls High School | Shelly Ramsey | IT Technician | `shelly.ramsey@sgls.org` |
| South Glens Falls High School | Andrew Rich | Mechanic | `andrew.rich@sgls.org` |
| South Glens Falls High School | Paul Stoutenger | Staff | `paul.stoutenger@sgls.org` |
| South Glens Falls High School | Kora Albert | Student | `kora.albert@student.sgls.org` |
| Transportation | Fred Strassburg | Building Admin | `fred.strassburg@sgls.org` |
| Transportation | Chris McMore | System Admin | `chris.mcmore@sgls.org` |
| Transportation | Theresa Lum | Custodian | `theresa.lum@sgls.org` |
| Transportation | Laura Ruane | Staff | `laura.ruane@sgls.org` |
| District Office | Michele Whitley | District Admin | `michele.whitley@sgls.org` |
| District Office | Tim Dawkins | District Admin | `tim.dawkins@sgls.org` |
| District Office | Kevin Fottrell | District Admin | `kevin.fottrell@sgls.org` |
| District Office | Kami Storrs | Maintenance Technician + IT Technician | `kami.storrs@sgls.org` |
| District Office | Tammi Edwards | Staff | `tammi.edwards@sgls.org` |

## Role capabilities

- **System Admin** — all products, all buildings, all requests; manage users, roles, IT/maintenance permissions, teams, routing rules, and buildings.
- **District Admin** — district-wide visibility and creation across tickets, work orders, and events; approve events.
- **Building Admin** — everything for their assigned building, including open/closed tickets, work orders, event approvals, and request creation.
- **IT Admin** — district-wide technology visibility and work management across every building; can submit, assign, work, and close technology tickets.
- **IT Technician** — works technology tickets for assigned buildings and product access; can submit, claim, assign, work, and close requests.
- **Maintenance Technician** — works general maintenance work orders for assigned buildings; can submit, claim, assign, work, and close requests.
- **Custodian** — works custodial work orders for assigned buildings.
- **Mechanic** — works mechanical, HVAC, plumbing, and electrical work orders for assigned buildings.
- **Groundskeeper** — works grounds, fields, and exterior work orders for assigned buildings.
- **Staff** — submit tech tickets, work orders, and event requests for their building; follow their own submission history.
- **Student** — submit technology tickets for school devices assigned to them; view only their own history.

## Multiple roles per user

Every user can hold **any combination of roles**. Permissions are combined across all assigned roles — for example, someone with **IT Technician + Maintenance Technician** gets technology tickets and maintenance work orders in their assigned buildings.

System admins assign or change roles from **Users & permissions**. The **primary** badge is used for display and directory ordering, while all assigned roles contribute access. Seed examples include:

- **Brett Keech** and **Alessandro Spada** — System Admin + IT Admin
- **Kami Storrs** — Maintenance Technician + IT Technician

## IT and maintenance coverage in the seed

- **IT Admins** (Brett Keech, Alessandro Spada) have district-wide **TICKET** access; both are also **System Admins**.
- **IT Technicians** (Steven Santiago, Chuck Stone, Danielle Scacchetti, Mary Dalaba, Babs James, Shelly Ramsey) cover **TICKET** in their home buildings.
- **Custodians** (Theresa Lum, Elizabeth Bosley) cover **WORK_ORDER** in their buildings; Theresa also has event access.
- **Mechanics** (Jeremy Dunn, Andrew Rich, Saul Schaefer) cover **WORK_ORDER** in their buildings.
- **Groundskeepers** (Beth Harrington, William Parker) cover **WORK_ORDER** in their buildings.
- **Maintenance Technician** (Kami Storrs) covers tickets and work orders at the District Office.
- A system admin can change any product or building assignment from **Users & permissions**.

## Dark mode

CampusDesk includes a native appearance control in the top bar (and on the login/demo directory screens). It supports:

- **System** — follows the device's `prefers-color-scheme` setting and updates live when the OS changes.
- **Light**
- **Dark**

The preference is stored locally and applied before first paint to avoid a flash.

## Product themes

Each workspace carries its own accent color across the shell, sidebar, buttons, links, focus states, and product-specific surfaces:

- **Technology Tickets** — green
- **Maintenance Work Orders** — blue
- **Events** — orange

The theme follows the workspace you are currently in and has matched light and dark variants. Global areas such as the new-request chooser, My requests, search, and administration use the default green accent.

## Building management

Each building has an optional **location website** link. Admins can add it from **Buildings → [building] → Building details**; when configured, it appears as a resource on the user's **New request** page.

Admins can also define **entrances** for each building. Entrances are available as an optional selector on technology tickets and maintenance work orders, and the chosen entrance is stored on the ticket and shown in its details. New demo databases include common entrances such as main, bus loop, gym, and auditorium access points.

The building detail page also includes a **Building users** list. It includes users whose home building is that location and IT/maintenance staff with coverage there, excludes students, and sorts by the highest assigned role first.

Admins can import building locations from CSV at **Buildings → Import locations**. The required columns are:

- **Room #**
- **Alternate Location Name** (optional)
- **Building** (must exactly match a building name in CampusDesk)
- **Floor**

Re-importing the same room number for a building updates its alternate name and floor instead of creating a duplicate. Imported locations are listed on each building page.

## Automated routing

Routing rules are evaluated per product from lowest order number to highest; the first match wins. Conditions are combined with AND and can include:

- Building
- Category
- Priority
- Keyword in title/description

Each rule targets a team and can optionally assign a default assignee. Every new ticket/work order records the matched rule and writes the assignment to its activity timeline. The admin console includes a **routing simulator** and the submission forms show a **live routing preview**.

Seed examples include student device → Student Device Team, network → Network Operations, projector keyword → Classroom Technology, HVAC → HVAC Crew, and catch-all queues for both products.

## Teams

- **Tech Support Team** — Heath Mccoy, Babs James, Kami Storrs
- **Network Operations** — Shelly Ramsey, Brett Keech, Alessandro Spada
- **Student Device Team** — Steven Santiago, Danielle Scacchetti, Mary Dalaba, Chuck Stone
- **Classroom Technology** — Babs James, Shelly Ramsey
- **HVAC Crew** — Jeremy Dunn, Chris McMore
- **Plumbing Crew** — Andrew Rich, Saul Schaefer
- **Electrical Crew** — Chris McMore, Jeremy Dunn
- **Custodial Crew** — Theresa Lum, Elizabeth Bosley
- **Grounds Crew** — William Parker, Beth Harrington
- **Facilities General** — Chris McMore, Jeremy Dunn, Andrew Rich, Theresa Lum, William Parker
- **Event Setup Crew** — Theresa Lum, Kami Storrs, Laura Ruane, Elizabeth Bosley

Teams are assignable from a request's detail page and usable as routing targets.

## Project structure

```
app/                    Next.js routes (login, tickets, work orders, events, admin, demo directory)
components/             UI, workspace, event, admin, theme, and demo directory components
lib/
  db.ts                 SQLite schema + connection
  env.ts                Data dir, session secret, cookie, and branding config
  seed.ts               South Glens Falls buildings, users, requests, events, rules
  auth.ts               Signed-cookie sessions + password auth
  permissions.ts        Role, product, building, and record-level scope
  queries.ts            Scoped reads and aggregate stats
  routing-engine.ts     Shared rule matching (server + live preview)
  routing.ts            Server-side routing resolution
  actions/              Server actions (auth, tickets, events, admin)
data/campusdesk.db      Auto-created local database
scripts/                create-admin and backup-db utilities
deploy/                 Linux, Proxmox, and Windows installers
Dockerfile              Production container image
docker-compose.yml      One-command Docker deployment
DEPLOYMENT.md           Full deployment, HTTPS, upgrade, and backup guide
```

## Notes

- Sessions use an HMAC-signed, httpOnly cookie. Set `SESSION_SECRET` in production, or let CampusDesk generate and persist one in the data directory.
- Set `COOKIE_SECURE=false` when serving over plain HTTP on a trusted LAN. Keep it `true` behind HTTPS.
- All role and building checks are enforced in server components and server actions, not just the UI.
- Internal comments are hidden from staff and students.
- In demo mode the database seeds automatically when empty. Production databases start empty and open the browser setup wizard on first launch. `npm run admin:create` remains available for automation and recovery.
- `DEMO_MODE=true` enables passwordless demo account switching and the `demo1234` password. Never enable it on a real deployment.
- SQLite is the only data store. Run one app instance per database and back up with `npm run db:backup`.
