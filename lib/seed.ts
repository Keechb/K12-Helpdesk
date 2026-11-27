import type Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import type { Priority, TicketStatus, EventStatus } from "./types";

const PASSWORD = "demo1234";

const COLORS = [
  "#0e7a5f",
  "#2563eb",
  "#7c3aed",
  "#c2410c",
  "#0e7490",
  "#be123c",
  "#4d7c0f",
  "#a16207",
  "#9333ea",
  "#0369a1",
  "#b45309",
  "#047857",
  "#1d4ed8",
  "#b91c1c",
  "#0f766e",
];

function ago(days: number, hour = 9, minute = 15) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function at(days: number, hour = 9, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function dueFrom(created: string, priority: Priority) {
  const hours = priority === "URGENT" ? 2 : priority === "HIGH" ? 8 : priority === "MEDIUM" ? 48 : 120;
  return new Date(new Date(created).getTime() + hours * 3600_000).toISOString();
}

function slaDue(created: string, priority: Priority, status: TicketStatus, index: number) {
  const due = dueFrom(created, priority);
  const isOpen = ["OPEN", "IN_PROGRESS", "ON_HOLD"].includes(status);
  if (!isOpen || new Date(due).getTime() >= Date.now()) return due;
  const keepOverdue = (priority === "URGENT" && index % 2 === 0) || (priority === "HIGH" && index % 4 === 0);
  if (keepOverdue) return due;
  const extraHours = priority === "HIGH" ? 8 : priority === "MEDIUM" ? 30 : 72;
  return new Date(Date.now() + extraHours * 3600_000).toISOString();
}

const teams = [
  {
    id: "team-tech",
    name: "Tech Support Team",
    description: "Tier 1 technology triage, accounts, hardware, software, and printing.",
    product: "TICKET",
    color: "#2563eb",
    location_note: "District Office · Technology Suite",
  },
  {
    id: "team-network",
    name: "Network Operations",
    description: "Campus connectivity, wireless, switching, phones, PA, and security systems.",
    product: "TICKET",
    color: "#0e7490",
    location_note: "District Office · Network Lab",
  },
  {
    id: "team-device",
    name: "Student Device Team",
    description: "Chromebook, iPad, and MacBook repair, replacement, and assignment.",
    product: "TICKET",
    color: "#7c3aed",
    location_note: "Oliver Winch Middle · Device Depot",
  },
  {
    id: "team-classroom",
    name: "Classroom Technology",
    description: "Projectors, interactive panels, audio, and classroom AV installs.",
    product: "TICKET",
    color: "#c026d3",
    location_note: "Ballard Elementary · Tech Office",
  },
  {
    id: "team-hvac",
    name: "HVAC Crew",
    description: "Heating, ventilation, air conditioning, and boiler systems.",
    product: "WORK_ORDER",
    color: "#d97706",
    location_note: "Transportation · Facilities Shop",
  },
  {
    id: "team-plumbing",
    name: "Plumbing Crew",
    description: "Restrooms, drinking fountains, leaks, and drainage.",
    product: "WORK_ORDER",
    color: "#0284c7",
    location_note: "Transportation · Facilities Shop",
  },
  {
    id: "team-electrical",
    name: "Electrical Crew",
    description: "Power, lighting, panels, and low-voltage rough-ins.",
    product: "WORK_ORDER",
    color: "#ca8a04",
    location_note: "Transportation · Facilities Shop",
  },
  {
    id: "team-custodial",
    name: "Custodial Crew",
    description: "Daily custodial coverage, deep cleans, and event turnover.",
    product: "WORK_ORDER",
    color: "#16a34a",
    location_note: "Transportation · Facilities Shop",
  },
  {
    id: "team-grounds",
    name: "Grounds Crew",
    description: "Fields, playgrounds, landscaping, parking lots, and exterior repairs.",
    product: "WORK_ORDER",
    color: "#65a30d",
    location_note: "Transportation · Grounds Shop",
  },
  {
    id: "team-facilities",
    name: "Facilities General",
    description: "General repairs, locks, furniture, safety, and roofing triage.",
    product: "WORK_ORDER",
    color: "#78716c",
    location_note: "Transportation · Facilities Shop",
  },
  {
    id: "team-events",
    name: "Event Setup Crew",
    description: "Room setups, tables, chairs, AV, and post-event turnover.",
    product: "EVENT",
    color: "#7c3aed",
    location_note: "District Office · Facilities",
  },
];

interface SeedUser {
  id: string;
  name: string;
  email: string;
  role: string;
  title: string;
  building: string;
  phone: string;
  color: string;
  buildings?: string[];
  products?: string[];
  roles?: string[];
}

const users: SeedUser[] = [
  // Ballard Elementary
  { id: "u-mike-huchro", name: "Mike Huchro", email: "mike.huchro@sgls.org", role: "BUILDING_ADMIN", title: "Principal, Ballard Elementary", building: "ballard", phone: "(518) 555-0111", color: "#b45309" },
  { id: "u-steven-santiago", name: "Steven Santiago", email: "steven.santiago@sgls.org", role: "IT_TECHNICIAN", title: "IT Technician", building: "ballard", phone: "(518) 555-0211", color: "#2563eb", buildings: ["ballard"], products: ["TICKET"] },
  { id: "u-beth-harrington", name: "Beth Harrington", email: "beth.harrington@sgls.org", role: "GROUNDSKEEPER", title: "Groundskeeper", building: "ballard", phone: "(518) 555-0311", color: "#0e7490", buildings: ["ballard"], products: ["WORK_ORDER"] },
  { id: "u-allison-hudson", name: "Allison Hudson", email: "allison.hudson@sgls.org", role: "STAFF", title: "5th Grade Teacher", building: "ballard", phone: "(518) 555-0411", color: "#c2410c" },
  { id: "u-jane-doe", name: "Jane Doe", email: "jane.doe@student.sgls.org", role: "STUDENT", title: "5th Grade", building: "ballard", phone: "", color: "#be123c" },

  // Moreau Elementary
  { id: "u-caitlin-vigliotti", name: "Caitlin Vigliotti", email: "caitlin.vigliotti@sgls.org", role: "BUILDING_ADMIN", title: "Principal, Moreau Elementary", building: "moreau", phone: "(518) 555-0112", color: "#7c3aed" },
  { id: "u-chuck-stone", name: "Chuck Stone", email: "chuck.stone@sgls.org", role: "IT_TECHNICIAN", title: "IT Technician", building: "moreau", phone: "(518) 555-0212", color: "#0369a1", buildings: ["moreau"], products: ["TICKET"] },
  { id: "u-saul-schaefer", name: "Saul Schaefer", email: "saul.schaefer@sgls.org", role: "MECHANIC", title: "Maintenance Mechanic", building: "moreau", phone: "(518) 555-0312", color: "#4d7c0f", buildings: ["moreau"], products: ["WORK_ORDER"] },
  { id: "u-nicole-dutch", name: "Nicole Dutch", email: "nicole.dutch@sgls.org", role: "STAFF", title: "Teacher", building: "moreau", phone: "(518) 555-0412", color: "#9333ea" },
  { id: "u-john-doe", name: "John Doe", email: "john.doe@student.sgls.org", role: "STUDENT", title: "5th Grade", building: "moreau", phone: "", color: "#0f766e" },

  // Harrison Elementary
  { id: "u-jerry-gibson", name: "Jerry Gibson", email: "jerry.gibson@sgls.org", role: "BUILDING_ADMIN", title: "Principal, Harrison Elementary", building: "harrison", phone: "(518) 555-0113", color: "#1d4ed8" },
  { id: "u-danielle-scacchetti", name: "Danielle Scacchetti", email: "danielle.scacchetti@sgls.org", role: "IT_TECHNICIAN", title: "IT Technician", building: "harrison", phone: "(518) 555-0213", color: "#be123c", buildings: ["harrison"], products: ["TICKET"] },
  { id: "u-elizabeth-bosley", name: "Elizabeth Bosley", email: "elizabeth.bosley@sgls.org", role: "CUSTODIAN", title: "Custodian", building: "harrison", phone: "(518) 555-0313", color: "#047857", buildings: ["harrison"], products: ["WORK_ORDER"] },
  { id: "u-kaitlyn-quick", name: "Kaitlyn Quick", email: "kaitlyn.quick@sgls.org", role: "STAFF", title: "Teacher", building: "harrison", phone: "(518) 555-0413", color: "#a16207" },
  { id: "u-mark-scout", name: "Mark Scout", email: "mark.scout@student.sgls.org", role: "STUDENT", title: "5th Grade", building: "harrison", phone: "", color: "#2563eb" },

  // Tanglewood Elementary
  { id: "u-elizabeth-sedacca", name: "Elizabeth Sedacca", email: "elizabeth.sedacca@sgls.org", role: "BUILDING_ADMIN", title: "Principal, Tanglewood Elementary", building: "tanglewood", phone: "(518) 555-0114", color: "#0e7490" },
  { id: "u-mary-dalaba", name: "Mary Dalaba", email: "mary.dalaba@sgls.org", role: "IT_TECHNICIAN", title: "IT Technician", building: "tanglewood", phone: "(518) 555-0214", color: "#9333ea", buildings: ["tanglewood"], products: ["TICKET"] },
  { id: "u-william-parker", name: "William Parker", email: "william.parker@sgls.org", role: "GROUNDSKEEPER", title: "Groundskeeper", building: "tanglewood", phone: "(518) 555-0314", color: "#65a30d", buildings: ["tanglewood"], products: ["WORK_ORDER"] },
  { id: "u-matthew-talbot", name: "Matthew Talbot", email: "matthew.talbot@sgls.org", role: "STAFF", title: "Teacher", building: "tanglewood", phone: "(518) 555-0414", color: "#b45309" },
  { id: "u-michael-scott", name: "Michael Scott", email: "michael.scott@student.sgls.org", role: "STUDENT", title: "5th Grade", building: "tanglewood", phone: "", color: "#c2410c" },

  // Oliver Winch Middle School
  { id: "u-michael-hammond", name: "Michael Hammond", email: "michael.hammond@sgls.org", role: "BUILDING_ADMIN", title: "Principal, Oliver Winch Middle School", building: "owms", phone: "(518) 555-0121", color: "#0f766e" },
  { id: "u-jaclynn-dumoulin", name: "Jaclynn Dumoulin", email: "jaclynn.dumoulin@sgls.org", role: "BUILDING_ADMIN", title: "Assistant Principal, Oliver Winch Middle School", building: "owms", phone: "(518) 555-0122", color: "#b91c1c" },
  { id: "u-stephanie-marcinko", name: "Stephanie Marcinko", email: "stephanie.marcinko@sgls.org", role: "BUILDING_ADMIN", title: "Assistant Principal, Oliver Winch Middle School", building: "owms", phone: "(518) 555-0123", color: "#7c3aed" },
  { id: "u-heath-mccoy", name: "Heath Mccoy", email: "heath.mccoy@sgls.org", role: "SYSTEM_ADMIN", title: "Technology Director", building: "owms", phone: "(518) 555-0101", color: "#0e7a5f" },
  { id: "u-babs-james", name: "Babs James", email: "babs.james@sgls.org", role: "IT_TECHNICIAN", title: "IT Technician", building: "owms", phone: "(518) 555-0221", color: "#2563eb", buildings: ["owms"], products: ["TICKET"] },
  { id: "u-jeremy-dunn", name: "Jeremy Dunn", email: "jeremy.dunn@sgls.org", role: "MECHANIC", title: "Maintenance Mechanic", building: "owms", phone: "(518) 555-0321", color: "#d97706", buildings: ["owms"], products: ["WORK_ORDER"] },
  { id: "u-brett-lange", name: "Brett Lange", email: "brett.lange@sgls.org", role: "STAFF", title: "Teacher", building: "owms", phone: "(518) 555-0421", color: "#0369a1" },
  { id: "u-emerson-powers", name: "Emerson Powers", email: "emerson.powers@student.sgls.org", role: "STUDENT", title: "7th Grade", building: "owms", phone: "", color: "#4d7c0f" },

  // South Glens Falls High School
  { id: "u-kevin-warren", name: "Kevin Warren", email: "kevin.warren@sgls.org", role: "BUILDING_ADMIN", title: "Principal, South Glens Falls High School", building: "sgfhs", phone: "(518) 555-0131", color: "#1d4ed8" },
  { id: "u-derick-gilmour", name: "Derick Gilmour", email: "derick.gilmour@sgls.org", role: "BUILDING_ADMIN", title: "Assistant Principal, South Glens Falls High School", building: "sgfhs", phone: "(518) 555-0132", color: "#be123c" },
  { id: "u-elise-britt-gaeta", name: "Elise Britt-Gaeta", email: "elise.britt-gaeta@sgls.org", role: "BUILDING_ADMIN", title: "Assistant Principal, South Glens Falls High School", building: "sgfhs", phone: "(518) 555-0133", color: "#9333ea" },
  { id: "u-brett-keech", name: "Brett Keech", email: "brett.keech@sgls.org", role: "SYSTEM_ADMIN", title: "Network Administrator", building: "sgfhs", phone: "(518) 555-0102", roles: ["SYSTEM_ADMIN", "IT_ADMIN"], color: "#0e7490" },
  { id: "u-alessandro-spada", name: "Alessandro Spada", email: "alessandro.spada@sgls.org", role: "SYSTEM_ADMIN", title: "Systems Administrator", building: "sgfhs", phone: "(518) 555-0103", roles: ["SYSTEM_ADMIN", "IT_ADMIN"], color: "#7c3aed" },
  { id: "u-shelly-ramsey", name: "Shelly Ramsey", email: "shelly.ramsey@sgls.org", role: "IT_TECHNICIAN", title: "IT Technician", building: "sgfhs", phone: "(518) 555-0231", color: "#c026d3", buildings: ["sgfhs"], products: ["TICKET"] },
  { id: "u-andrew-rich", name: "Andrew Rich", email: "andrew.rich@sgls.org", role: "MECHANIC", title: "Maintenance Mechanic", building: "sgfhs", phone: "(518) 555-0331", color: "#0284c7", buildings: ["sgfhs"], products: ["WORK_ORDER"] },
  { id: "u-paul-stoutenger", name: "Paul Stoutenger", email: "paul.stoutenger@sgls.org", role: "STAFF", title: "Teacher", building: "sgfhs", phone: "(518) 555-0431", color: "#047857" },
  { id: "u-kora-albert", name: "Kora Albert", email: "kora.albert@student.sgls.org", role: "STUDENT", title: "10th Grade", building: "sgfhs", phone: "", color: "#a16207" },

  // Transportation
  { id: "u-fred-strassburg", name: "Fred Strassburg", email: "fred.strassburg@sgls.org", role: "BUILDING_ADMIN", title: "Bus Director", building: "transportation", phone: "(518) 555-0141", color: "#b45309" },
  { id: "u-chris-mcmore", name: "Chris McMore", email: "chris.mcmore@sgls.org", role: "SYSTEM_ADMIN", title: "Maintenance Director", building: "transportation", phone: "(518) 555-0104", color: "#78716c" },
  { id: "u-theresa-lum", name: "Theresa Lum", email: "theresa.lum@sgls.org", role: "CUSTODIAN", title: "Custodial Supervisor", building: "transportation", phone: "(518) 555-0241", color: "#16a34a", buildings: ["transportation", "district-office"], products: ["WORK_ORDER", "EVENT"] },
  { id: "u-laura-ruane", name: "Laura Ruane", email: "laura.ruane@sgls.org", role: "STAFF", title: "Dispatcher", building: "transportation", phone: "(518) 555-0441", color: "#0e7490" },

  // District Office
  { id: "u-michele-whitley", name: "Michele Whitley", email: "michele.whitley@sgls.org", role: "DISTRICT_ADMIN", title: "Superintendent", building: "district-office", phone: "(518) 555-0105", color: "#0e7a5f" },
  { id: "u-tim-dawkins", name: "Tim Dawkins", email: "tim.dawkins@sgls.org", role: "DISTRICT_ADMIN", title: "Assistant Superintendent", building: "district-office", phone: "(518) 555-0106", color: "#2563eb" },
  { id: "u-kevin-fottrell", name: "Kevin Fottrell", email: "kevin.fottrell@sgls.org", role: "DISTRICT_ADMIN", title: "Assistant Superintendent", building: "district-office", phone: "(518) 555-0107", color: "#7c3aed" },
  { id: "u-kami-storrs", name: "Kami Storrs", email: "kami.storrs@sgls.org", role: "MAINTENANCE_TECHNICIAN", title: "Maintenance Technician", building: "district-office", phone: "(518) 555-0251", color: "#be123c", buildings: ["district-office"], products: ["TICKET", "WORK_ORDER"], roles: ["MAINTENANCE_TECHNICIAN", "IT_TECHNICIAN"] },
  { id: "u-tammi-edwards", name: "Tammi Edwards", email: "tammi.edwards@sgls.org", role: "STAFF", title: "Accountant", building: "district-office", phone: "(518) 555-0451", color: "#a16207" },
];

const memberships: [string, string][] = [
  ["team-tech", "u-heath-mccoy"],
  ["team-tech", "u-babs-james"],
  ["team-tech", "u-kami-storrs"],
  ["team-network", "u-brett-keech"],
  ["team-network", "u-alessandro-spada"],
  ["team-network", "u-shelly-ramsey"],
  ["team-device", "u-steven-santiago"],
  ["team-device", "u-danielle-scacchetti"],
  ["team-device", "u-mary-dalaba"],
  ["team-device", "u-chuck-stone"],
  ["team-classroom", "u-babs-james"],
  ["team-classroom", "u-shelly-ramsey"],
  ["team-hvac", "u-jeremy-dunn"],
  ["team-hvac", "u-chris-mcmore"],
  ["team-plumbing", "u-andrew-rich"],
  ["team-plumbing", "u-saul-schaefer"],
  ["team-electrical", "u-chris-mcmore"],
  ["team-electrical", "u-jeremy-dunn"],
  ["team-custodial", "u-theresa-lum"],
  ["team-custodial", "u-elizabeth-bosley"],
  ["team-grounds", "u-william-parker"],
  ["team-grounds", "u-beth-harrington"],
  ["team-facilities", "u-chris-mcmore"],
  ["team-facilities", "u-jeremy-dunn"],
  ["team-facilities", "u-andrew-rich"],
  ["team-facilities", "u-theresa-lum"],
  ["team-facilities", "u-william-parker"],
  ["team-events", "u-theresa-lum"],
  ["team-events", "u-kami-storrs"],
  ["team-events", "u-laura-ruane"],
  ["team-events", "u-elizabeth-bosley"],
];

const teamByCategory: Record<string, string> = {
  Hardware: "team-tech",
  Software: "team-tech",
  Network: "team-network",
  "Accounts & Access": "team-tech",
  "Classroom Technology": "team-classroom",
  Printing: "team-tech",
  "Student Device": "team-device",
  "Phone & PA": "team-network",
  Security: "team-network",
  HVAC: "team-hvac",
  Plumbing: "team-plumbing",
  Electrical: "team-electrical",
  Custodial: "team-custodial",
  Grounds: "team-grounds",
  Furniture: "team-facilities",
  "Doors & Locks": "team-facilities",
  Safety: "team-facilities",
  Roofing: "team-facilities",
};

const ruleByTechCategory: Record<string, string> = {
  Hardware: "rule-tech-general",
  Software: "rule-tech-general",
  Network: "rule-network",
  "Accounts & Access": "rule-accounts",
  "Classroom Technology": "rule-classroom",
  Printing: "rule-tech-general",
  "Student Device": "rule-student-device",
  "Phone & PA": "rule-network-phone",
  Security: "rule-network",
};

const ruleByWorkCategory: Record<string, string> = {
  HVAC: "rule-hvac",
  Plumbing: "rule-plumbing",
  Electrical: "rule-electrical",
  Custodial: "rule-custodial",
  Grounds: "rule-grounds",
  Furniture: "rule-general",
  "Doors & Locks": "rule-general",
  Safety: "rule-safety",
  Roofing: "rule-general",
};

const defaultAssigneeByTeam: Record<string, string> = {
  "team-tech": "u-babs-james",
  "team-network": "u-shelly-ramsey",
  "team-device": "u-steven-santiago",
  "team-classroom": "u-babs-james",
  "team-hvac": "u-jeremy-dunn",
  "team-plumbing": "u-andrew-rich",
  "team-electrical": "u-chris-mcmore",
  "team-custodial": "u-theresa-lum",
  "team-grounds": "u-william-parker",
  "team-facilities": "u-chris-mcmore",
  "team-events": "u-theresa-lum",
};

interface TicketSeed {
  title: string;
  description: string;
  category: string;
  priority: Priority;
  status: TicketStatus;
  requester: string;
  building: string;
  location: string;
  age: number;
  assignee?: string;
  device?: { name: string; tag: string; type: string };
  resolution?: string;
  comments?: { author: string; body: string; daysAgo: number; internal?: boolean }[];
}

const ticketSeeds: TicketSeed[] = [
  // Ballard Elementary
  { title: "Projector in Room 12 won't connect", description: "The ceiling projector is not detecting the teacher laptop over HDMI or wireless. Tried a second cable and restarted the projector. Class starts at 9:10 and we have a slideshow ready.", category: "Classroom Technology", priority: "HIGH", status: "IN_PROGRESS", requester: "u-allison-hudson", building: "ballard", location: "Room 12", age: 2, assignee: "u-babs-james", comments: [{ author: "u-babs-james", body: "On site now. The HDMI wall plate appears to be loose behind the faceplate. Testing with a known-good cable.", daysAgo: 1 }, { author: "u-allison-hudson", body: "Thank you! I can use the cart projector until it's fixed.", daysAgo: 1 }] },
  { title: "Chromebook won't charge after cart update", description: "My Chromebook shows 3% and will not charge with the cart cable or my charger at home. It worked before the device update last week.", category: "Student Device", priority: "MEDIUM", status: "OPEN", requester: "u-jane-doe", building: "ballard", location: "Room 7", age: 0, device: { name: "Jane's Chromebook", tag: "CD-BES-1101", type: "Chromebook" } },
  { title: "Front office printer will not scan to email", description: "Scanning from the front office copier fails with a server connection error. Printing itself works. Staff need to scan enrollment forms today.", category: "Printing", priority: "MEDIUM", status: "RESOLVED", requester: "u-mike-huchro", building: "ballard", location: "Front Office", age: 6, assignee: "u-babs-james", resolution: "Updated the SMTP relay settings on the copier and confirmed test scans to two mailboxes.", comments: [{ author: "u-babs-james", body: "The copier had an old relay address. Updated it and test scans are going through.", daysAgo: 5 }] },
  { title: "Need access to new reading intervention software", description: "Our grade-level team was trained on the new reading intervention platform, but my account does not have the teacher dashboard.", category: "Software", priority: "LOW", status: "CLOSED", requester: "u-allison-hudson", building: "ballard", location: "Room 12", age: 12, assignee: "u-babs-james", resolution: "License assigned and teacher role enabled. Confirmed access with requester." },
  { title: "Wi-Fi drops in portable 4", description: "The wireless connection drops every few minutes in portable 4. Students lose their work in the reading program. Other portables seem fine.", category: "Network", priority: "HIGH", status: "OPEN", requester: "u-allison-hudson", building: "ballard", location: "Portable 4", age: 1 },
  { title: "Staff laptop running very slow", description: "My district laptop takes several minutes to start and freezes when opening Google Drive. It is a 2021 MacBook Air.", category: "Hardware", priority: "MEDIUM", status: "IN_PROGRESS", requester: "u-allison-hudson", building: "ballard", location: "Room 12", age: 4, assignee: "u-steven-santiago" },
  { title: "PA announcement volume too low", description: "Morning announcements are hard to hear in the kindergarten wing. The office microphone seems fine but the hallway speakers are very quiet.", category: "Phone & PA", priority: "LOW", status: "OPEN", requester: "u-mike-huchro", building: "ballard", location: "Kindergarten Wing", age: 3 },

  // Moreau Elementary
  { title: "Science lab network switch offline", description: "The network switch in the science lab is showing an amber status light and none of the lab devices have connectivity. Testing begins this afternoon.", category: "Network", priority: "URGENT", status: "IN_PROGRESS", requester: "u-nicole-dutch", building: "moreau", location: "Science Lab 2", age: 0, assignee: "u-shelly-ramsey", comments: [{ author: "u-shelly-ramsey", body: "Switch is up but port 14 is flapping. Replaced the patch cable and monitoring for packet loss.", daysAgo: 0 }] },
  { title: "Student unable to sign in to Google Classroom", description: "I keep getting 'account not found' when I sign in, but I can sign in on my phone. I need to turn in an assignment today.", category: "Accounts & Access", priority: "HIGH", status: "RESOLVED", requester: "u-john-doe", building: "moreau", location: "Room 214", age: 3, assignee: "u-chuck-stone", resolution: "Cleared the cached browser profile and reset the student's password. Sign-in confirmed." },
  { title: "Interactive panel freezes during lessons", description: "The panel in Room 208 freezes after about 20 minutes and needs a hard restart. Happens with both the built-in apps and HDMI input.", category: "Classroom Technology", priority: "MEDIUM", status: "ON_HOLD", requester: "u-nicole-dutch", building: "moreau", location: "Room 208", age: 8, assignee: "u-babs-james", comments: [{ author: "u-babs-james", body: "Firmware update did not resolve it. Parts quote requested for a main board replacement; device is usable with a restart for now.", daysAgo: 4, internal: true }] },
  { title: "Library printer streaks on every page", description: "The library printer leaves a vertical black streak on every page. We have tried replacing the toner cartridge.", category: "Printing", priority: "LOW", status: "CLOSED", requester: "u-caitlin-vigliotti", building: "moreau", location: "Library", age: 15, assignee: "u-chuck-stone", resolution: "Replaced the drum unit and ran a cleaning cycle. Test pages are clean." },
  { title: "New staff account and email for long-term sub", description: "Please create a district account and email for our long-term science substitute starting Monday. HR paperwork has been approved.", category: "Accounts & Access", priority: "MEDIUM", status: "CLOSED", requester: "u-caitlin-vigliotti", building: "moreau", location: "Main Office", age: 9, assignee: "u-chuck-stone", resolution: "Account provisioned, added to the science department group, and credentials delivered to the site admin." },
  { title: "Chromebook screen cracked in advisory", description: "My Chromebook fell out of my backpack in advisory and the screen is cracked. The display works but there are black lines across the top.", category: "Student Device", priority: "HIGH", status: "IN_PROGRESS", requester: "u-john-doe", building: "moreau", location: "Room 214", age: 2, assignee: "u-chuck-stone", device: { name: "John's Chromebook", tag: "CD-MES-2201", type: "Chromebook" }, comments: [{ author: "u-chuck-stone", body: "Loaner issued. Replacement panel is in stock and repair is scheduled for tomorrow morning.", daysAgo: 1 }] },
  { title: "Door access reader not syncing with bell schedule", description: "The east entrance reader unlocks on the old schedule. Staff are finding the door locked during passing periods.", category: "Security", priority: "HIGH", status: "OPEN", requester: "u-caitlin-vigliotti", building: "moreau", location: "East Entrance", age: 1 },

  // Harrison Elementary
  { title: "STEM lab 3D printer offline", description: "The Prusa printer in the STEM lab shows a thermal error and will not start a print. We have a class project due next week.", category: "Hardware", priority: "HIGH", status: "IN_PROGRESS", requester: "u-kaitlyn-quick", building: "harrison", location: "STEM Lab", age: 2, assignee: "u-danielle-scacchetti" },
  { title: "iPad cart #2 not charging overnight", description: "Six of the ten iPads in cart #2 were dead this morning. The cart was plugged into the wall all night.", category: "Student Device", priority: "MEDIUM", status: "OPEN", requester: "u-kaitlyn-quick", building: "harrison", location: "Room 9", age: 0, device: { name: "Mark's iPad", tag: "CD-HES-3301", type: "iPad" } },
  { title: "Interactive display HDMI port broken", description: "The HDMI port on the front of the display is loose and the signal cuts out when the cable moves.", category: "Classroom Technology", priority: "MEDIUM", status: "CLOSED", requester: "u-kaitlyn-quick", building: "harrison", location: "Room 9", age: 14, assignee: "u-babs-james", resolution: "Replaced the input board and tested both HDMI ports with the classroom PC." },
  { title: "Guest Wi-Fi for family STEM night", description: "We need a guest Wi-Fi network for families during STEM night. About 150 devices expected in the multipurpose room.", category: "Network", priority: "MEDIUM", status: "RESOLVED", requester: "u-kaitlyn-quick", building: "harrison", location: "Multipurpose Room", age: 4, assignee: "u-shelly-ramsey", resolution: "Enabled the event SSID with a rotating password and posted signage at the entrance." },
  { title: "New student device assignment", description: "New student enrolled this week and needs a Chromebook assigned and labeled.", category: "Student Device", priority: "LOW", status: "CLOSED", requester: "u-mark-scout", building: "harrison", location: "Room 9", age: 11, assignee: "u-danielle-scacchetti", resolution: "Chromebook assigned, labeled, and added to the student's device record.", device: { name: "Mark's iPad", tag: "CD-HES-3301", type: "iPad" } },
  { title: "Front office copier offline", description: "The front office copier is showing an offline error and cannot print or scan. We need it for attendance letters today.", category: "Printing", priority: "HIGH", status: "IN_PROGRESS", requester: "u-jerry-gibson", building: "harrison", location: "Front Office", age: 1, assignee: "u-danielle-scacchetti" },

  // Tanglewood Elementary
  { title: "Classroom tablet won't pair with display", description: "The classroom tablet will not connect to the display for morning circle. It was working yesterday.", category: "Classroom Technology", priority: "LOW", status: "OPEN", requester: "u-matthew-talbot", building: "tanglewood", location: "Room 2", age: 2 },
  { title: "Staff email on iPhone stopped syncing", description: "District email stopped syncing on my phone after the iOS update. It says the password is incorrect.", category: "Accounts & Access", priority: "LOW", status: "CLOSED", requester: "u-matthew-talbot", building: "tanglewood", location: "Room 2", age: 8, assignee: "u-mary-dalaba", resolution: "Removed and re-added the Exchange profile with modern authentication. Mail and calendar are syncing." },
  { title: "Student iPad screen unresponsive", description: "My iPad screen does not respond to touch on the left side. The home button still works.", category: "Student Device", priority: "MEDIUM", status: "RESOLVED", requester: "u-michael-scott", building: "tanglewood", location: "Room 2", age: 5, assignee: "u-mary-dalaba", device: { name: "Michael's iPad", tag: "CD-TES-4401", type: "iPad" }, resolution: "Replaced the iPad with a loaner and sent the device to Apple for depot repair." },
  { title: "Chromebook keyboard replacement (library cart)", description: "Three Chromebooks from the library cart have missing or stuck keys. Tags are on the devices, currently locked in the library office.", category: "Student Device", priority: "MEDIUM", status: "ON_HOLD", requester: "u-michael-scott", building: "tanglewood", location: "Library", age: 6, assignee: "u-mary-dalaba", device: { name: "Tanglewood library cart", tag: "CD-TES-4402", type: "Chromebook" } },
  { title: "Front office printer jams on cardstock", description: "The front office printer jams every time we print on cardstock for student awards. Regular paper is fine.", category: "Printing", priority: "MEDIUM", status: "OPEN", requester: "u-elizabeth-sedacca", building: "tanglewood", location: "Front Office", age: 3 },

  // Oliver Winch Middle School
  { title: "Wi-Fi authentication failures in C wing", description: "Dozens of students and staff cannot connect in C wing. Devices see the network but fail authentication. This started around 8:15 this morning.", category: "Network", priority: "URGENT", status: "IN_PROGRESS", requester: "u-brett-lange", building: "owms", location: "C Wing", age: 0, assignee: "u-shelly-ramsey", comments: [{ author: "u-shelly-ramsey", body: "Radius server is rejecting a subset of devices. Rolling back last night's certificate change now.", daysAgo: 0 }] },
  { title: "Chromebook screen cracked in advisory", description: "My Chromebook screen cracked when my water bottle fell on it in advisory. The display still works but there are black lines.", category: "Student Device", priority: "HIGH", status: "IN_PROGRESS", requester: "u-emerson-powers", building: "owms", location: "Room 118", age: 2, assignee: "u-babs-james", device: { name: "Emerson's Chromebook", tag: "CD-OWMS-5501", type: "Chromebook" } },
  { title: "Smartboard in Room 204 won't calibrate", description: "The smartboard touch points are off by several inches after the interactive panel was cleaned. Calibration will not stick after a restart.", category: "Classroom Technology", priority: "MEDIUM", status: "OPEN", requester: "u-brett-lange", building: "owms", location: "Room 204", age: 1 },
  { title: "Yearbook lab Adobe licenses expired", description: "Photoshop and InDesign are showing expired license warnings in the yearbook lab. Deadline for the printer is Friday.", category: "Software", priority: "HIGH", status: "OPEN", requester: "u-brett-lange", building: "owms", location: "Yearbook Lab", age: 1 },
  { title: "New student account and device setup", description: "New student enrolled this week and needs a network account, email, and a Chromebook assigned.", category: "Accounts & Access", priority: "LOW", status: "CLOSED", requester: "u-michael-hammond", building: "owms", location: "Main Office", age: 9, assignee: "u-babs-james", resolution: "Student account created, email enabled, and Chromebook assigned and labeled." },
  { title: "Gym scoreboard network offline", description: "The scoreboard controller cannot reach the network and the shot clock is not syncing with the main clock.", category: "Network", priority: "MEDIUM", status: "RESOLVED", requester: "u-michael-hammond", building: "owms", location: "Main Gym", age: 5, assignee: "u-shelly-ramsey", resolution: "Replaced the PoE injector and reconnected the scoreboard controller. Clock sync verified." },
  { title: "Library printer color mismatch", description: "The library printer is printing everything with a green tint. Color calibration from the panel did not help.", category: "Printing", priority: "LOW", status: "OPEN", requester: "u-brett-lange", building: "owms", location: "Library", age: 4 },

  // South Glens Falls High School
  { title: "Widespread Wi-Fi authentication failures in B wing", description: "Dozens of students and staff cannot connect in B wing. Devices see the network but fail authentication. This started around 8:15 this morning.", category: "Network", priority: "URGENT", status: "IN_PROGRESS", requester: "u-paul-stoutenger", building: "sgfhs", location: "B Wing", age: 0, assignee: "u-shelly-ramsey", comments: [{ author: "u-shelly-ramsey", body: "Radius server is rejecting a subset of devices. Rolling back last night's certificate change now.", daysAgo: 0 }] },
  { title: "Yearbook lab Adobe licenses expired", description: "Photoshop and InDesign are showing expired license warnings in the yearbook lab. Deadline for the printer is Friday.", category: "Software", priority: "HIGH", status: "OPEN", requester: "u-paul-stoutenger", building: "sgfhs", location: "Yearbook Lab", age: 1 },
  { title: "Projector lamp replacement in auditorium", description: "The auditorium projector is very dim and has a lamp warning. We have a dress rehearsal next week.", category: "Classroom Technology", priority: "MEDIUM", status: "OPEN", requester: "u-paul-stoutenger", building: "sgfhs", location: "Auditorium", age: 2 },
  { title: "MacBook won't boot before testing window", description: "My MacBook shows a folder with a question mark when I start it. I have testing on Thursday and need my notes.", category: "Hardware", priority: "HIGH", status: "IN_PROGRESS", requester: "u-kora-albert", building: "sgfhs", location: "Library", age: 1, assignee: "u-shelly-ramsey", device: { name: "Kora's MacBook Air", tag: "CD-SGFHS-6601", type: "MacBook Air" } },
  { title: "Counseling office phone has no dial tone", description: "The phone in the counseling office has no dial tone. Voicemail still works but we cannot make outside calls.", category: "Phone & PA", priority: "MEDIUM", status: "RESOLVED", requester: "u-kevin-warren", building: "sgfhs", location: "Counseling Office", age: 5, assignee: "u-shelly-ramsey", resolution: "Re-seated the handset cable and reprovisioned the extension. Outbound calling confirmed." },
  { title: "Student portal password reset loop", description: "The portal asks me to reset my password every time I log in, then says the new password is incorrect. I need to register for classes.", category: "Accounts & Access", priority: "MEDIUM", status: "CLOSED", requester: "u-kora-albert", building: "sgfhs", location: "Library", age: 7, assignee: "u-shelly-ramsey", resolution: "Removed the stale password sync job for the account and set a temporary password. Student confirmed access." },
  { title: "Replace failed access point in gym", description: "The access point above the gym scoreboard is offline. Coaches cannot use the scoring tablet on the network.", category: "Network", priority: "HIGH", status: "RESOLVED", requester: "u-paul-stoutenger", building: "sgfhs", location: "Main Gym", age: 10, assignee: "u-shelly-ramsey", resolution: "Replaced the PoE injector and remounted the access point. Signal verified across the gym." },
  { title: "Art room printer color mismatch", description: "The art room printer is printing everything with a green tint. Color calibration from the panel did not help.", category: "Printing", priority: "LOW", status: "OPEN", requester: "u-paul-stoutenger", building: "sgfhs", location: "Art Room", age: 4 },
  { title: "Auditorium microphone feedback", description: "The auditorium ceiling microphones produce loud feedback when the podium mic is active. Concert is next week.", category: "Phone & PA", priority: "HIGH", status: "OPEN", requester: "u-kevin-warren", building: "sgfhs", location: "Auditorium", age: 1 },

  // Transportation
  { title: "Bus garage Wi-Fi dead zone", description: "The wireless network drops completely in the back half of the bus garage. Mechanics cannot update inspection tablets there.", category: "Network", priority: "HIGH", status: "OPEN", requester: "u-laura-ruane", building: "transportation", location: "Bus Garage", age: 1 },
  { title: "Fuel island camera offline", description: "The camera covering the fuel island is not showing in the security console. We need it for fuel reconciliation.", category: "Security", priority: "HIGH", status: "IN_PROGRESS", requester: "u-fred-strassburg", building: "transportation", location: "Fuel Island", age: 2, assignee: "u-shelly-ramsey" },
  { title: "Dispatcher radio console static", description: "The dispatch radio console has constant static on the primary channel. Drivers are having trouble hearing instructions.", category: "Phone & PA", priority: "MEDIUM", status: "OPEN", requester: "u-laura-ruane", building: "transportation", location: "Dispatch Office", age: 3 },
  { title: "Driver tablets won't sync routes", description: "Several driver tablets are showing yesterday's routes and will not sync. The buses leave in two hours.", category: "Software", priority: "MEDIUM", status: "IN_PROGRESS", requester: "u-fred-strassburg", building: "transportation", location: "Transportation Office", age: 1, assignee: "u-kami-storrs" },

  // District Office
  { title: "Email quarantine digest not delivering", description: "The daily quarantine digest has not arrived for three days. Users are not seeing held messages.", category: "Software", priority: "MEDIUM", status: "IN_PROGRESS", requester: "u-tammi-edwards", building: "district-office", location: "Business Office", age: 3, assignee: "u-kami-storrs" },
  { title: "Board room microphone feedback", description: "The board room ceiling microphones produce loud feedback when the podium mic is active. Board meeting is next week.", category: "Phone & PA", priority: "HIGH", status: "OPEN", requester: "u-michele-whitley", building: "district-office", location: "Board Room", age: 1 },
  { title: "New HR onboarding accounts (5 users)", description: "Five new hires start Monday. Please create accounts, email, and Google Workspace access based on the attached HR roster.", category: "Accounts & Access", priority: "MEDIUM", status: "RESOLVED", requester: "u-tim-dawkins", building: "district-office", location: "HR Office", age: 6, assignee: "u-kami-storrs", resolution: "All five accounts provisioned and credentials delivered to HR through the secure intake form." },
  { title: "Finance shared drive permissions audit", description: "Please review who has access to the finance shared drive. We need a report of external and departed users by Friday.", category: "Security", priority: "HIGH", status: "ON_HOLD", requester: "u-kevin-fottrell", building: "district-office", location: "Business Office", age: 9, assignee: "u-shelly-ramsey", comments: [{ author: "u-shelly-ramsey", body: "Export complete. Waiting on HR for the separation list before removing access.", daysAgo: 5, internal: true }] },
  { title: "Superintendent office printer offline", description: "The printer in the superintendent's office is showing offline. We have a board packet to print this afternoon.", category: "Printing", priority: "MEDIUM", status: "OPEN", requester: "u-michele-whitley", building: "district-office", location: "Superintendent's Office", age: 2 },
];

interface WorkSeed {
  title: string;
  description: string;
  category: string;
  priority: Priority;
  status: TicketStatus;
  requester: string;
  building: string;
  location: string;
  age: number;
  assignee?: string;
  resolution?: string;
  comments?: { author: string; body: string; daysAgo: number; internal?: boolean }[];
}

const workSeeds: WorkSeed[] = [
  // Ballard Elementary
  { title: "Boiler making loud banging noise", description: "The boiler in the mechanical room is making a loud banging noise and the radiators in the east wing are cold. Building is occupied.", category: "HVAC", priority: "URGENT", status: "IN_PROGRESS", requester: "u-mike-huchro", building: "ballard", location: "Mechanical Room", age: 0, assignee: "u-jeremy-dunn", comments: [{ author: "u-jeremy-dunn", body: "On site with the boiler vendor. Isolating the east loop and checking the circulator pump.", daysAgo: 0 }] },
  { title: "Girls restroom sink leaking under cabinet", description: "Water is pooling under the sink in the 2nd grade restroom. We have placed a bucket and blocked the sink.", category: "Plumbing", priority: "HIGH", status: "OPEN", requester: "u-mike-huchro", building: "ballard", location: "2nd Grade Restroom", age: 1 },
  { title: "Playground wood chips need replenishment", description: "The wood chip depth is below the fall zone line at the swings and climbing structure. Needs delivery and spreading.", category: "Grounds", priority: "MEDIUM", status: "OPEN", requester: "u-allison-hudson", building: "ballard", location: "Playground", age: 4 },
  { title: "Room 8 light flickers constantly", description: "The center fluorescent light in Room 8 flickers all day and gives several students headaches.", category: "Electrical", priority: "MEDIUM", status: "RESOLVED", requester: "u-allison-hudson", building: "ballard", location: "Room 8", age: 7, assignee: "u-chris-mcmore", resolution: "Replaced the ballast and lamps. Verified steady operation for 24 hours." },
  { title: "Exterior door closer slamming", description: "The side door by the staff parking lot slams shut and has pinched fingers twice this week.", category: "Doors & Locks", priority: "MEDIUM", status: "IN_PROGRESS", requester: "u-mike-huchro", building: "ballard", location: "Staff Parking Entrance", age: 2, assignee: "u-chris-mcmore" },

  // Moreau Elementary
  { title: "Gym HVAC not heating", description: "The gym is 58 degrees and the unit is blowing cold air. PE classes are inside today.", category: "HVAC", priority: "HIGH", status: "IN_PROGRESS", requester: "u-caitlin-vigliotti", building: "moreau", location: "Main Gym", age: 1, assignee: "u-jeremy-dunn" },
  { title: "Water fountain by gym leaking", description: "The fountain is leaking from the base and the floor is wet. Cones are up but it needs attention before dismissal.", category: "Plumbing", priority: "MEDIUM", status: "OPEN", requester: "u-nicole-dutch", building: "moreau", location: "Gym Hallway", age: 0 },
  { title: "Parking lot pothole near bus loop", description: "A pothole about two feet wide is forming in the bus loop. Buses are swerving around it.", category: "Grounds", priority: "HIGH", status: "OPEN", requester: "u-caitlin-vigliotti", building: "moreau", location: "Bus Loop", age: 2 },

  // Harrison Elementary
  { title: "Bleacher repair - loose railing", description: "The top row railing on the visitor side is loose. We have taped it off and are not using that section.", category: "Safety", priority: "URGENT", status: "ON_HOLD", requester: "u-jerry-gibson", building: "harrison", location: "Main Gym", age: 3, assignee: "u-chris-mcmore", comments: [{ author: "u-chris-mcmore", body: "Replacement bracket is on order. Area remains blocked and is not in use.", daysAgo: 2 }] },
  { title: "Stage curtain track stuck", description: "The center stage curtain will not close all the way. The track seems to bind near the middle.", category: "Furniture", priority: "LOW", status: "OPEN", requester: "u-kaitlyn-quick", building: "harrison", location: "Auditorium", age: 6 },
  { title: "Restroom auto flush sensor malfunction", description: "The sensor in the boys restroom flushes continuously and the fixture is running.", category: "Plumbing", priority: "LOW", status: "RESOLVED", requester: "u-jerry-gibson", building: "harrison", location: "Boys Restroom · C Wing", age: 9, assignee: "u-andrew-rich", resolution: "Replaced the flush sensor and adjusted the range. Flush cycle is normal." },

  // Tanglewood Elementary
  { title: "Cafeteria dishwasher not draining", description: "The dishwasher is full of standing water and will not drain. We are using disposable trays for lunch.", category: "Plumbing", priority: "HIGH", status: "OPEN", requester: "u-elizabeth-sedacca", building: "tanglewood", location: "Cafeteria", age: 1 },
  { title: "Portable classroom heater noisy", description: "The heater in portable 3 rattles loudly and the fan cycles on and off every few minutes.", category: "HVAC", priority: "MEDIUM", status: "OPEN", requester: "u-matthew-talbot", building: "tanglewood", location: "Portable 3", age: 3 },
  { title: "Sidewalk cracked at drop-off", description: "A section of sidewalk at the drop-off curb has cracked and lifted about an inch.", category: "Safety", priority: "MEDIUM", status: "CLOSED", requester: "u-elizabeth-sedacca", building: "tanglewood", location: "Front Drop-off", age: 20, assignee: "u-chris-mcmore", resolution: "Removed and replaced the lifted sidewalk section. Area reopened after cure time." },

  // Oliver Winch Middle School
  { title: "Auditorium AC failure before concert", description: "The auditorium cooling is not working and the space reached 82 degrees during rehearsal. Concert is next week.", category: "HVAC", priority: "URGENT", status: "IN_PROGRESS", requester: "u-michael-hammond", building: "owms", location: "Auditorium", age: 0, assignee: "u-jeremy-dunn" },
  { title: "Science wing outlet sparking", description: "An outlet in the science prep room sparked when a hot plate was plugged in. The breaker has been shut off.", category: "Electrical", priority: "URGENT", status: "OPEN", requester: "u-brett-lange", building: "owms", location: "Science Prep Room", age: 0 },
  { title: "Roof leak above library", description: "Water is dripping from the ceiling tile above the reference section. Two buckets are catching water and the tile is sagging.", category: "Roofing", priority: "HIGH", status: "IN_PROGRESS", requester: "u-michael-hammond", building: "owms", location: "Library", age: 2, assignee: "u-chris-mcmore" },
  { title: "Weight room equipment bolts loose", description: "Several rack bolts in the weight room are loose and the equipment wobbles. We have removed the bars from those racks.", category: "Safety", priority: "MEDIUM", status: "ON_HOLD", requester: "u-brett-lange", building: "owms", location: "Weight Room", age: 4, assignee: "u-chris-mcmore" },
  { title: "Custodial closet sink backed up", description: "The mop sink in the custodial closet is backing up when it drains. Water is not reaching the floor drain.", category: "Plumbing", priority: "MEDIUM", status: "OPEN", requester: "u-jaclynn-dumoulin", building: "owms", location: "Custodial Closet", age: 2 },

  // South Glens Falls High School
  { title: "Auditorium AC failure before concert", description: "The auditorium cooling is not working and the space reached 82 degrees during rehearsal. Concert is next week.", category: "HVAC", priority: "URGENT", status: "IN_PROGRESS", requester: "u-kevin-warren", building: "sgfhs", location: "Auditorium", age: 0, assignee: "u-jeremy-dunn" },
  { title: "Science wing outlet sparking", description: "An outlet in the chemistry prep room sparked when a hot plate was plugged in. The breaker has been shut off.", category: "Electrical", priority: "URGENT", status: "OPEN", requester: "u-paul-stoutenger", building: "sgfhs", location: "Chemistry Prep Room", age: 0 },
  { title: "Roof leak above library", description: "Water is dripping from the ceiling tile above the reference section. Two buckets are catching water and the tile is sagging.", category: "Roofing", priority: "HIGH", status: "IN_PROGRESS", requester: "u-kevin-warren", building: "sgfhs", location: "Library", age: 2, assignee: "u-chris-mcmore" },
  { title: "Track lane resurfacing request", description: "Lane 4 is separating at the curve and has become a trip hazard. Please assess for resurfacing.", category: "Grounds", priority: "LOW", status: "CLOSED", requester: "u-paul-stoutenger", building: "sgfhs", location: "Track", age: 18, assignee: "u-william-parker", resolution: "Patched and sealed the affected lane section. Athletic director confirmed the surface is safe." },
  { title: "Main entrance door lock failing", description: "The main entrance door lock does not always engage from the outside. Staff have been checking it manually.", category: "Doors & Locks", priority: "HIGH", status: "RESOLVED", requester: "u-derick-gilmour", building: "sgfhs", location: "Main Entrance", age: 5, assignee: "u-chris-mcmore", resolution: "Rebuilt the panic hardware and replaced the strike plate. Lock engages reliably in three tests." },
  { title: "Weight room equipment bolts loose", description: "Several rack bolts in the weight room are loose and the equipment wobbles. We have removed the bars from those racks.", category: "Safety", priority: "MEDIUM", status: "ON_HOLD", requester: "u-paul-stoutenger", building: "sgfhs", location: "Weight Room", age: 4, assignee: "u-chris-mcmore" },

  // Transportation
  { title: "Bus garage exhaust fan not working", description: "The exhaust fan above the maintenance bay is not pulling air. The bay is unusable for running engines.", category: "HVAC", priority: "HIGH", status: "IN_PROGRESS", requester: "u-fred-strassburg", building: "transportation", location: "Bus Garage", age: 2, assignee: "u-jeremy-dunn" },
  { title: "Fuel island concrete cracked", description: "A section of concrete at the fuel island has cracked and lifted, creating a trip hazard for drivers.", category: "Grounds", priority: "MEDIUM", status: "OPEN", requester: "u-fred-strassburg", building: "transportation", location: "Fuel Island", age: 5 },
  { title: "Transportation office roof leak", description: "Water is coming through the ceiling near the dispatch desk during heavy rain. A bucket is catching the drip.", category: "Roofing", priority: "HIGH", status: "OPEN", requester: "u-laura-ruane", building: "transportation", location: "Transportation Office", age: 1 },

  // District Office
  { title: "Board room HVAC thermostat unresponsive", description: "The board room thermostat screen is blank and the room stays at 75 degrees. The control panel has no display.", category: "HVAC", priority: "MEDIUM", status: "OPEN", requester: "u-michele-whitley", building: "district-office", location: "Board Room", age: 2 },
  { title: "Elevator inspection follow-up", description: "The annual elevator inspection noted a loose door track. Please schedule the repair and provide documentation for the inspector.", category: "Safety", priority: "HIGH", status: "IN_PROGRESS", requester: "u-tim-dawkins", building: "district-office", location: "Main Elevator", age: 5, assignee: "u-chris-mcmore" },
  { title: "Landscaping refresh at main entrance", description: "The flower beds at the main entrance need new mulch and seasonal plantings before the board meeting.", category: "Grounds", priority: "LOW", status: "CLOSED", requester: "u-kevin-fottrell", building: "district-office", location: "Main Entrance", age: 16, assignee: "u-william-parker", resolution: "Mulch refreshed and seasonal plantings installed. Irrigation checked." },
  { title: "Custodial closet sink backed up", description: "The mop sink in the custodial closet is backing up when it drains. Water is not reaching the floor drain.", category: "Plumbing", priority: "MEDIUM", status: "OPEN", requester: "u-tammi-edwards", building: "district-office", location: "Custodial Closet", age: 2 },
];

const eventSeeds: {
  title: string;
  description: string;
  type: string;
  building: string;
  location: string;
  days: number;
  startHour: number;
  endHour: number;
  status: EventStatus;
  requester: string;
  attendance: number;
  setup: string;
  decisionNote?: string;
}[] = [
  { title: "Ballard Family Science Night", description: "Hands-on science stations for families in grades K-5, with student demonstrations and a light dinner in the cafeteria.", type: "Family & Community", building: "ballard", location: "Multipurpose Room & Cafeteria", days: 8, startHour: 17.5, endHour: 19.5, status: "APPROVED", requester: "u-allison-hudson", attendance: 180, setup: "12 tables, 40 chairs, projector, microphone, and access to the cafeteria warming kitchen." },
  { title: "Moreau Kindergarten Open House", description: "Incoming families tour kindergarten classrooms, meet teachers, and learn about enrollment.", type: "Family & Community", building: "moreau", location: "Kindergarten Wing", days: 13, startHour: 17, endHour: 18.5, status: "APPROVED", requester: "u-nicole-dutch", attendance: 90, setup: "Sign-in table, classroom displays, 20 chairs, and refreshments in the lobby." },
  { title: "Harrison Fall Festival", description: "Annual fall festival with games, food trucks, and a student costume parade.", type: "Family & Community", building: "harrison", location: "Blacktop & Multipurpose Room", days: -5, startHour: 16, endHour: 19, status: "COMPLETED", requester: "u-kaitlyn-quick", attendance: 300, setup: "Game booths, 20 tables, sound system, and food truck power." },
  { title: "Tanglewood Parent-Teacher Conferences", description: "Evening conferences for all grade levels. Translators will be available in the library.", type: "Family & Community", building: "tanglewood", location: "Classrooms & Library", days: 15, startHour: 15, endHour: 19, status: "APPROVED", requester: "u-matthew-talbot", attendance: 140, setup: "Directional signage, 20 waiting chairs in the library, and translator tables." },
  { title: "Middle School Glow Dance", description: "Student council fall dance with DJ and glow decorations.", type: "Other", building: "owms", location: "Cafeteria & Gym", days: -11, startHour: 18, endHour: 21, status: "COMPLETED", requester: "u-michael-hammond", attendance: 350, setup: "DJ table, black lights, gym mats, 20 tables, and 350 chairs." },
  { title: "Science Fair Setup & Judging", description: "Project setup in the morning followed by judging and family viewing in the afternoon.", type: "Other", building: "owms", location: "Gym & Cafeteria", days: 30, startHour: 8, endHour: 16, status: "REQUESTED", requester: "u-brett-lange", attendance: 300, setup: "60 project tables, power strips, judging room, and family viewing barriers." },
  { title: "Veterans Day Assembly", description: "School-wide assembly honoring local veterans, including the choir and student speakers.", type: "Assembly", building: "sgfhs", location: "Main Gym", days: 7, startHour: 9, endHour: 10, status: "APPROVED", requester: "u-kevin-warren", attendance: 800, setup: "Gym floor seating, stage, sound system, 4 wireless mics, and flag presentation setup." },
  { title: "Winter Instrumental Concert", description: "Band and orchestra winter concert featuring students in grades 9-12.", type: "Fine Arts", building: "sgfhs", location: "Auditorium", days: 36, startHour: 18.5, endHour: 20.5, status: "APPROVED", requester: "u-paul-stoutenger", attendance: 400, setup: "Stage risers, music stands, tuned piano, lobby table, and 2 microphones." },
  { title: "Regional Football Playoff (Host)", description: "South Glens Falls hosts a regional playoff game. Gates open at 5:30 PM; expected large visitor crowd.", type: "Athletics", building: "sgfhs", location: "Stadium & Main Gym", days: 9, startHour: 18, endHour: 21, status: "REQUESTED", requester: "u-paul-stoutenger", attendance: 1200, setup: "Ticket tables, extra trash cans, portable restrooms, field lighting check, and traffic support." },
  { title: "Bus Driver Training", description: "Annual safety and route training for transportation staff, including defensive driving and student management.", type: "Staff Development", building: "transportation", location: "Transportation Training Room", days: 11, startHour: 8, endHour: 12, status: "APPROVED", requester: "u-fred-strassburg", attendance: 60, setup: "60 chairs, projector, coffee service, and parking for personal vehicles." },
  { title: "Board of Education Regular Meeting", description: "Regular monthly meeting of the South Glens Falls Board of Education. Open session begins at 6:00 PM.", type: "Board Meeting", building: "district-office", location: "Board Room", days: 6, startHour: 18, endHour: 20, status: "APPROVED", requester: "u-michele-whitley", attendance: 45, setup: "Board table configuration, podium mic, live stream setup, and 30 audience chairs." },
  { title: "Staff Professional Development Day", description: "District-wide PD with breakout sessions on literacy, math intervention, and inclusive classrooms.", type: "Staff Development", building: "district-office", location: "Board Room & Conference Rooms", days: 2, startHour: 8, endHour: 15, status: "APPROVED", requester: "u-tim-dawkins", attendance: 120, setup: "Breakout room signage, coffee service, 8 tables, 120 chairs, and AV in the board room." },
  { title: "Superintendent Coffee & Conversation", description: "Informal community conversation with the superintendent about district priorities and upcoming budget planning.", type: "Family & Community", building: "district-office", location: "Board Room", days: 19, startHour: 9, endHour: 10.5, status: "REQUESTED", requester: "u-michele-whitley", attendance: 40, setup: "Round tables for 40, coffee service, podium, and lobby sign-in table." },
  { title: "New Teacher Orientation", description: "Orientation for mid-year hires covering benefits, technology, and classroom systems.", type: "Staff Development", building: "district-office", location: "Conference Room B", days: 25, startHour: 8.5, endHour: 15.5, status: "REQUESTED", requester: "u-kevin-fottrell", attendance: 35, setup: "Classroom-style seating for 35, projector, coffee, and lunch setup." },
  { title: "Ballard Thanksgiving Family Feast", description: "Families join students for a Thanksgiving meal in the cafeteria. Two seating times.", type: "Family & Community", building: "ballard", location: "Cafeteria", days: 16, startHour: 11, endHour: 13, status: "APPROVED", requester: "u-allison-hudson", attendance: 220, setup: "Long tables, 220 chairs, serving line access, and additional trash stations." },
  { title: "Moreau Family Reading Night", description: "Evening reading celebration with guest readers, book swaps, and grade-level activities.", type: "Family & Community", building: "moreau", location: "Library & Gym", days: 22, startHour: 17, endHour: 19, status: "REQUESTED", requester: "u-nicole-dutch", attendance: 120, setup: "20 tables, 80 chairs, reading nook setup, and a microphone." },
  { title: "Harrison STEM Night", description: "Family STEM challenge night with robotics demonstrations and hands-on engineering stations.", type: "Family & Community", building: "harrison", location: "Multipurpose Room & STEM Lab", days: 17, startHour: 17.5, endHour: 19.5, status: "REQUESTED", requester: "u-kaitlyn-quick", attendance: 250, setup: "18 tables, 60 chairs, power strips, and access to the STEM lab." },
  { title: "Community Soccer Field Use", description: "Local youth league requests field use for a Saturday tournament.", type: "Athletics", building: "sgfhs", location: "Soccer Field", days: 4, startHour: 9, endHour: 12, status: "DENIED", requester: "u-kevin-warren", attendance: 100, setup: "Field access, portable restrooms, and parking support.", decisionNote: "Field is already reserved for district maintenance and reseeding that weekend. Please request an alternate date." },
  { title: "Tanglewood Art Show", description: "Student art show in the gym with family viewing and a reception in the cafeteria.", type: "Fine Arts", building: "tanglewood", location: "Gym & Cafeteria", days: 28, startHour: 17, endHour: 19, status: "APPROVED", requester: "u-matthew-talbot", attendance: 150, setup: "24 art display panels, 12 tables, 60 chairs, and a refreshment station." },
  { title: "Cybersecurity Awareness Night", description: "Family workshop on online safety, passwords, and responsible device use.", type: "Family & Community", building: "owms", location: "Library", days: -7, startHour: 18, endHour: 19.5, status: "COMPLETED", requester: "u-heath-mccoy", attendance: 55, setup: "Projector, 55 chairs, and a sign-in table." },
  { title: "Board of Education Retreat", description: "Board planning retreat focused on the strategic plan and facilities priorities.", type: "Board Meeting", building: "district-office", location: "Board Room", days: 40, startHour: 9, endHour: 14, status: "REQUESTED", requester: "u-michele-whitley", attendance: 25, setup: "U-shaped table, 25 chairs, projector, and lunch service." },
];

export function seedDatabase(db: Database.Database) {
  const passwordHash = bcrypt.hashSync(PASSWORD, 8);
  const now = new Date().toISOString();

  const insertDistrict = db.prepare(`INSERT INTO districts (id, name) VALUES (?, ?)`);
  const insertBuilding = db.prepare(
    `INSERT INTO buildings (id, name, code, type, address, phone, district_id, website_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertUser = db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, title, building_id, district_id, phone, avatar_color, active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  );
  const insertUserRole = db.prepare(
    `INSERT INTO user_roles (user_id, role) VALUES (?, ?)`
  );
  const insertUserBuilding = db.prepare(
    `INSERT INTO user_buildings (user_id, building_id) VALUES (?, ?)`
  );
  const insertUserProduct = db.prepare(
    `INSERT INTO user_products (user_id, product) VALUES (?, ?)`
  );
  const insertTeam = db.prepare(
    `INSERT INTO teams (id, name, description, product, color, location_note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insertMember = db.prepare(
    `INSERT INTO team_members (team_id, user_id) VALUES (?, ?)`
  );
  const insertEntrance = db.prepare(
    `INSERT INTO building_entrances (id, building_id, name, description, sort_order, active) VALUES (?, ?, ?, ?, ?, 1)`
  );
  const insertDevice = db.prepare(
    `INSERT INTO devices (id, user_id, name, asset_tag, device_type, building_id, status) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insertRule = db.prepare(
    `INSERT INTO routing_rules (id, name, description, product, sort_order, active, conditions, target_team_id, target_user_id, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`
  );
  const insertTicket = db.prepare(
    `INSERT INTO tickets (id, seq, number, product, title, description, category, priority, status, requester_id, building_id, location, device_name, device_tag, device_type, entrance_id, entrance_name, assigned_team_id, assigned_to_id, routing_rule_id, resolution, created_at, updated_at, due_at, closed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertEvent = db.prepare(
    `INSERT INTO events (id, seq, number, title, description, event_type, building_id, location, start_at, end_at, status, requester_id, expected_attendance, setup_notes, assigned_team_id, created_at, updated_at, decided_by, decided_at, decision_note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertComment = db.prepare(
    `INSERT INTO comments (id, item_type, item_id, author_id, body, is_internal, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insertActivity = db.prepare(
    `INSERT INTO activity (id, item_type, item_id, actor_id, kind, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  let commentIndex = 0;
  let activityIndex = 0;
  const comment = (type: string, id: string, author: string, body: string, internal: boolean, createdAt: string) => {
    insertComment.run(`c-${++commentIndex}`, type, id, author, body, internal ? 1 : 0, createdAt);
  };
  const activity = (type: string, id: string, actor: string | null, kind: string, message: string, createdAt: string) => {
    insertActivity.run(`a-${++activityIndex}`, type, id, actor, kind, message, createdAt);
  };

  const runSeed = db.transaction(() => {
    insertDistrict.run("dist-sgfsd", "South Glens Falls Central School District");

    const buildings: [string, string, string, string, string, string][] = [
      ["ballard", "Ballard Elementary", "BES", "Elementary", "300 Ballard Road, Moreau, NY 12828", "(518) 555-0111"],
      ["moreau", "Moreau Elementary", "MES", "Elementary", "25 Main Street, Moreau, NY 12828", "(518) 555-0112"],
      ["harrison", "Harrison Elementary", "HES", "Elementary", "180 Harrison Avenue, South Glens Falls, NY 12803", "(518) 555-0113"],
      ["tanglewood", "Tanglewood Elementary", "TES", "Elementary", "60 Tanglewood Drive, South Glens Falls, NY 12803", "(518) 555-0114"],
      ["owms", "Oliver Winch Middle School", "OWMS", "Middle School", "99 Hudson Street, South Glens Falls, NY 12803", "(518) 555-0121"],
      ["sgfhs", "South Glens Falls High School", "SGFHS", "High School", "42 Merritt Road, South Glens Falls, NY 12803", "(518) 555-0131"],
      ["transportation", "Transportation", "TRANS", "Transportation", "15 Bus Garage Road, South Glens Falls, NY 12803", "(518) 555-0141"],
      ["district-office", "District Office", "DO", "Administration", "6 Bluebird Road, South Glens Falls, NY 12803", "(518) 555-0100"],
    ];
    for (const b of buildings) {
      insertBuilding.run(b[0], b[1], b[2], b[3], b[4], b[5], "dist-sgfsd", null);
    }

    const entrances: [string, string, string, string, number][] = [
      ["ent-ballard-main", "ballard", "Main Entrance", "Front office entrance", 10],
      ["ent-ballard-bus", "ballard", "Bus Loop", "Drop-off and pick-up loop", 20],
      ["ent-ballard-playground", "ballard", "Playground Gate", "Gate by the playground", 30],
      ["ent-moreau-main", "moreau", "Main Entrance", "Front office entrance", 10],
      ["ent-moreau-bus", "moreau", "Bus Loop", "Drop-off and pick-up loop", 20],
      ["ent-moreau-gym", "moreau", "Gym Entrance", "Exterior gym doors", 30],
      ["ent-harrison-main", "harrison", "Main Entrance", "Front office entrance", 10],
      ["ent-harrison-bus", "harrison", "Bus Loop", "Drop-off and pick-up loop", 20],
      ["ent-harrison-playground", "harrison", "Playground Gate", "Gate by the playground", 30],
      ["ent-tanglewood-main", "tanglewood", "Main Entrance", "Front office entrance", 10],
      ["ent-tanglewood-bus", "tanglewood", "Bus Loop", "Drop-off and pick-up loop", 20],
      ["ent-tanglewood-playground", "tanglewood", "Playground Gate", "Gate by the playground", 30],
      ["ent-owms-main", "owms", "Main Entrance", "Front office entrance", 10],
      ["ent-owms-bus", "owms", "Bus Loop", "Drop-off and pick-up loop", 20],
      ["ent-owms-gym", "owms", "Gym Entrance", "Exterior gym doors", 30],
      ["ent-owms-auditorium", "owms", "Auditorium Entrance", "Exterior auditorium doors", 40],
      ["ent-sgfhs-main", "sgfhs", "Main Entrance", "Front office entrance", 10],
      ["ent-sgfhs-bus", "sgfhs", "Bus Loop", "Drop-off and pick-up loop", 20],
      ["ent-sgfhs-gym", "sgfhs", "Gym Entrance", "Exterior gym doors", 30],
      ["ent-sgfhs-auditorium", "sgfhs", "Auditorium Entrance", "Exterior auditorium doors", 40],
      ["ent-sgfhs-stadium", "sgfhs", "Stadium Gate", "Stadium and field access", 50],
      ["ent-trans-main", "transportation", "Dispatch Entrance", "Main office entrance", 10],
      ["ent-trans-garage", "transportation", "Bus Garage Bay", "Maintenance bay access", 20],
      ["ent-trans-fuel", "transportation", "Fuel Island", "Fuel island access", 30],
      ["ent-do-main", "district-office", "Main Entrance", "Front lobby entrance", 10],
      ["ent-do-board", "district-office", "Board Room Entrance", "Board room exterior doors", 20],
      ["ent-do-employee", "district-office", "Employee Entrance", "Staff entrance", 30],
    ];
    for (const entrance of entrances) {
      insertEntrance.run(entrance[0], entrance[1], entrance[2], entrance[3], entrance[4]);
    }

    for (const u of users) {
      insertUser.run(u.id, u.name, u.email, passwordHash, u.role, u.title, u.building, "dist-sgfsd", u.phone, u.color, now);
      const roleSet = new Set<string>([u.role, ...(u.roles ?? [])]);
      for (const role of roleSet) insertUserRole.run(u.id, role);
      if (u.buildings) {
        for (const b of u.buildings) insertUserBuilding.run(u.id, b);
      }
      if (u.products) {
        for (const p of u.products) insertUserProduct.run(u.id, p);
      }
    }

    for (const t of teams) {
      insertTeam.run(t.id, t.name, t.description, t.product, t.color, t.location_note, now);
    }
    for (const m of memberships) {
      insertMember.run(m[0], m[1]);
    }

    const devices: [string, string, string, string, string, string][] = [
      ["dev-1", "u-jane-doe", "Jane's Chromebook", "CD-BES-1101", "Chromebook", "ballard"],
      ["dev-2", "u-john-doe", "John's Chromebook", "CD-MES-2201", "Chromebook", "moreau"],
      ["dev-3", "u-mark-scout", "Mark's iPad", "CD-HES-3301", "iPad", "harrison"],
      ["dev-4", "u-michael-scott", "Michael's iPad", "CD-TES-4401", "iPad", "tanglewood"],
      ["dev-5", "u-emerson-powers", "Emerson's Chromebook", "CD-OWMS-5501", "Chromebook", "owms"],
      ["dev-6", "u-kora-albert", "Kora's MacBook Air", "CD-SGFHS-6601", "MacBook Air", "sgfhs"],
      ["dev-7", "u-kora-albert", "Kora's iPad (Testing)", "CD-SGFHS-6602", "iPad", "sgfhs"],
    ];
    for (const d of devices) {
      insertDevice.run(d[0], d[1], d[2], d[3], d[4], d[5], "Active");
    }

    const rules = [
      { id: "rule-student-device", name: "Student device incidents", description: "Route student device damage and repair requests to the device team.", product: "TICKET", sort: 10, conditions: { category: "Student Device" }, team: "team-device" },
      { id: "rule-network", name: "Campus network & phones", description: "Connectivity, wireless, phone, PA, and security system issues.", product: "TICKET", sort: 20, conditions: { category: "Network" }, team: "team-network" },
      { id: "rule-network-phone", name: "Phones, PA & security systems", description: "Voice and physical security devices route to Network Operations.", product: "TICKET", sort: 25, conditions: { category: "Phone & PA" }, team: "team-network" },
      { id: "rule-av-projector", name: "Projector & display keyword", description: "Any request mentioning a projector is sent to Classroom Technology.", product: "TICKET", sort: 30, conditions: { keyword: "projector" }, team: "team-classroom" },
      { id: "rule-classroom", name: "Classroom technology", description: "Interactive panels, classroom audio, and AV installs.", product: "TICKET", sort: 40, conditions: { category: "Classroom Technology" }, team: "team-classroom" },
      { id: "rule-accounts", name: "Accounts & access", description: "New accounts, password resets, licenses, and permissions.", product: "TICKET", sort: 50, conditions: { category: "Accounts & Access" }, team: "team-tech" },
      { id: "rule-sgfhs", name: "SGFHS on-site queue", description: "Building-specific catch-all for South Glens Falls High School technology requests.", product: "TICKET", sort: 60, conditions: { buildingId: "sgfhs" }, team: "team-tech" },
      { id: "rule-tech-general", name: "General technology queue", description: "Catch-all for any technology ticket not matched above.", product: "TICKET", sort: 100, conditions: {}, team: "team-tech" },
      { id: "rule-hvac", name: "HVAC & temperature", description: "Heating, cooling, boilers, and ventilation work orders.", product: "WORK_ORDER", sort: 10, conditions: { category: "HVAC" }, team: "team-hvac" },
      { id: "rule-plumbing", name: "Plumbing & restrooms", description: "Leaks, fixtures, fountains, and drain issues.", product: "WORK_ORDER", sort: 20, conditions: { category: "Plumbing" }, team: "team-plumbing" },
      { id: "rule-electrical", name: "Electrical", description: "Outlets, lighting, panels, and power issues.", product: "WORK_ORDER", sort: 30, conditions: { category: "Electrical" }, team: "team-electrical" },
      { id: "rule-custodial", name: "Custodial services", description: "Deep cleans, floor care, and custodial support.", product: "WORK_ORDER", sort: 40, conditions: { category: "Custodial" }, team: "team-custodial" },
      { id: "rule-grounds", name: "Grounds & fields", description: "Playgrounds, fields, landscaping, and pavement.", product: "WORK_ORDER", sort: 50, conditions: { category: "Grounds" }, team: "team-grounds" },
      { id: "rule-safety", name: "Safety hazards", description: "Safety concerns route to the facilities supervisor for immediate triage.", product: "WORK_ORDER", sort: 60, conditions: { category: "Safety" }, team: "team-facilities" },
      { id: "rule-general", name: "General facilities queue", description: "Catch-all for repairs, locks, furniture, and roofing.", product: "WORK_ORDER", sort: 100, conditions: {}, team: "team-facilities" },
    ];
    for (const r of rules) {
      insertRule.run(r.id, r.name, r.description, r.product, r.sort, JSON.stringify(r.conditions), r.team, null, now);
    }

    ticketSeeds.forEach((seed, index) => {
      const id = `tkt-${String(index + 1).padStart(3, "0")}`;
      const seq = 1000 + index;
      const team = teamByCategory[seed.category] ?? "team-tech";
      const createdAt = ago(seed.age, 8 + (index % 7), 10 + (index % 40));
      const assignee = seed.assignee ?? (seed.status === "OPEN" ? null : defaultAssigneeByTeam[team] ?? null);
      const status = seed.status;
      const closedAt = status === "CLOSED" ? ago(Math.max(0, seed.age - 2), 15, 0) : null;
      const updatedAt = closedAt ?? (seed.comments?.[0] ? ago(seed.comments[0].daysAgo, 14, 0) : createdAt);
      const dueAt = slaDue(createdAt, seed.priority, status, index);
      const number = `TKT-${seq}`;
      insertTicket.run(
        id, seq, number, "TICKET", seed.title, seed.description, seed.category, seed.priority, status,
        seed.requester, seed.building, seed.location, seed.device?.name ?? null, seed.device?.tag ?? null,
        seed.device?.type ?? null, null, null, team, assignee, ruleByTechCategory[seed.category] ?? "rule-tech-general",
        seed.resolution ?? null, createdAt, updatedAt, dueAt, closedAt
      );
      activity("TICKET", id, seed.requester, "created", "submitted this ticket.", createdAt);
      activity("TICKET", id, null, "routed", `Automatically routed to ${teams.find((t) => t.id === team)?.name}.`, createdAt);
      if (assignee) {
        const tech = users.find((u) => u.id === assignee);
        activity("TICKET", id, null, "assigned", `Assigned to ${tech?.name ?? "a staff member"}.`, createdAt);
      }
      if (status !== "OPEN") {
        activity("TICKET", id, assignee, "status", `moved this ticket to ${status === "IN_PROGRESS" ? "In progress" : status === "ON_HOLD" ? "On hold" : status === "RESOLVED" ? "Resolved" : "Closed"}.`, updatedAt);
      }
      if (seed.resolution) {
        activity("TICKET", id, assignee, "note", `Resolution: ${seed.resolution}`, updatedAt);
      }
      for (const c of seed.comments ?? []) {
        const when = ago(c.daysAgo, 11, 20);
        comment("TICKET", id, c.author, c.body, Boolean(c.internal), when);
        activity("TICKET", id, c.author, "comment", "added a note.", when);
      }
    });

    workSeeds.forEach((seed, index) => {
      const id = `wo-${String(index + 1).padStart(3, "0")}`;
      const seq = 2000 + index;
      const team = teamByCategory[seed.category] ?? "team-facilities";
      const createdAt = ago(seed.age, 7 + (index % 6), 5 + (index % 45));
      const assignee = seed.assignee ?? (seed.status === "OPEN" ? null : defaultAssigneeByTeam[team] ?? null);
      const status = seed.status;
      const closedAt = status === "CLOSED" ? ago(Math.max(0, seed.age - 2), 16, 0) : null;
      const updatedAt = closedAt ?? (seed.comments?.[0] ? ago(seed.comments[0].daysAgo, 13, 0) : createdAt);
      const dueAt = slaDue(createdAt, seed.priority, status, index);
      const number = `WO-${seq}`;
      insertTicket.run(
        id, seq, number, "WORK_ORDER", seed.title, seed.description, seed.category, seed.priority, status,
        seed.requester, seed.building, seed.location, null, null, null, null, null, team, assignee,
        ruleByWorkCategory[seed.category] ?? "rule-general", seed.resolution ?? null,
        createdAt, updatedAt, dueAt, closedAt
      );
      activity("WORK_ORDER", id, seed.requester, "created", "submitted this work order.", createdAt);
      activity("WORK_ORDER", id, null, "routed", `Automatically routed to ${teams.find((t) => t.id === team)?.name}.`, createdAt);
      if (assignee) {
        const tech = users.find((u) => u.id === assignee);
        activity("WORK_ORDER", id, null, "assigned", `Assigned to ${tech?.name ?? "a staff member"}.`, createdAt);
      }
      if (status !== "OPEN") {
        activity("WORK_ORDER", id, assignee, "status", `moved this work order to ${status === "IN_PROGRESS" ? "In progress" : status === "ON_HOLD" ? "On hold" : status === "RESOLVED" ? "Resolved" : "Closed"}.`, updatedAt);
      }
      if (seed.resolution) {
        activity("WORK_ORDER", id, assignee, "note", `Resolution: ${seed.resolution}`, updatedAt);
      }
      for (const c of seed.comments ?? []) {
        const when = ago(c.daysAgo, 10, 45);
        comment("WORK_ORDER", id, c.author, c.body, Boolean(c.internal), when);
        activity("WORK_ORDER", id, c.author, "comment", "added a note.", when);
      }
    });

    eventSeeds.forEach((seed, index) => {
      const id = `evt-${String(index + 1).padStart(3, "0")}`;
      const seq = 3000 + index;
      const number = `EVT-${seq}`;
      const start = at(seed.days, Math.floor(seed.startHour), Math.round((seed.startHour % 1) * 60));
      const end = at(seed.days, Math.floor(seed.endHour), Math.round((seed.endHour % 1) * 60));
      const createdAt = ago(Math.max(1, 20 - index * 2), 10, 0);
      const decided = seed.status === "APPROVED" || seed.status === "DENIED" || seed.status === "COMPLETED";
      insertEvent.run(
        id, seq, number, seed.title, seed.description, seed.type, seed.building, seed.location,
        start, end, seed.status, seed.requester, seed.attendance, seed.setup, "team-events",
        createdAt, decided ? ago(Math.max(0, 18 - index * 2), 14, 0) : createdAt,
        decided ? "u-michele-whitley" : null, decided ? ago(Math.max(0, 18 - index * 2), 14, 0) : null,
        seed.decisionNote ?? null
      );
      activity("EVENT", id, seed.requester, "created", "submitted this event request.", createdAt);
      activity("EVENT", id, null, "routed", "Event Setup Crew added to the request.", createdAt);
      if (decided && seed.status !== "COMPLETED") {
        activity("EVENT", id, "u-michele-whitley", "decision", seed.status === "APPROVED" ? "approved this event request." : "declined this event request.", ago(Math.max(0, 18 - index * 2), 14, 0));
      }
      if (seed.status === "COMPLETED") {
        activity("EVENT", id, "u-theresa-lum", "status", "marked this event as completed.", start);
      }
    });
  });

  runSeed();
}
