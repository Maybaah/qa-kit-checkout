import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";
import { collections, ensureIndexes, getClient, getDb } from "../src/lib/db";
import { LOAN_DAYS, type Checkout, type Kit, type User } from "../src/lib/types";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = Date.now();
const ago = (ms: number) => new Date(now - ms);

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@qakit.test";
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "checkout-admin";
const testerPassword = process.env.SEED_TESTER_PASSWORD ?? "checkout-tester";

type KitSeed = Omit<Kit, "_id" | "tag" | "holder" | "addedAt"> & { addedDaysAgo: number };

const kitSeed: KitSeed[] = [
  { type: "device", name: "PS5 Devkit EU 1", platform: "PS5", region: "EU", languages: ["en", "fr", "de", "es", "it", "pl"], condition: 9, notes: "Main EU devkit. Debug settings unlocked, system language switchable from the debug menu.", specs: { model: "DFI-T1000AA", firmware: "10.20", serial: "DK-EU-00412" }, addedDaysAgo: 210 },
  { type: "device", name: "PS5 Testkit JP", platform: "PS5", region: "JP", languages: ["ja", "en"], condition: 8, notes: "Japanese testkit for JP and Asian SKU checks. Circle confirms on this one.", specs: { model: "DFI-D1000AA", firmware: "10.20", serial: "TK-JP-00087" }, addedDaysAgo: 180 },
  { type: "device", name: "Xbox Series X Devkit", platform: "Xbox Series", region: "US", languages: ["en", "es", "fr"], condition: 7, notes: "Sandbox XDKS.1. Fan is loud, keep the vents clear.", specs: { model: "Series X Dev", firmware: "10.0.26100", serial: "XSX-DEV-1180" }, addedDaysAgo: 300 },
  { type: "device", name: "Xbox Series S Devkit", platform: "Xbox Series", region: "EU", languages: ["en", "de", "pl", "ru"], condition: 9, notes: "Used for 1080p text truncation passes on the smaller target.", specs: { model: "Series S Dev", firmware: "10.0.26100", serial: "XSS-DEV-0421" }, addedDaysAgo: 95 },
  { type: "device", name: "Switch SDEV", platform: "Switch", region: "JP", languages: ["ja", "en", "ko", "zh"], condition: 6, notes: "Dock HDMI port is worn, use the spare dock in drawer B.", specs: { model: "SDEV 1.8", firmware: "19.0.1", serial: "SDEV-7731" }, addedDaysAgo: 400 },
  { type: "device", name: "Switch OLED Retail EU", platform: "Switch", region: "EU", languages: ["en", "fr", "de", "es", "it", "nl", "ru"], condition: 10, notes: "Retail unit for store page and eShop text checks.", specs: { model: "HEG-001", firmware: "19.0.1", serial: "XTW50021455" }, addedDaysAgo: 30 },
  { type: "device", name: "iPhone 15", platform: "iOS", region: "Global", languages: ["en", "ar", "he", "ja"], condition: 9, notes: "Right to left layout checks. Dynamic Type set to the largest size.", specs: { model: "A3090", firmware: "iOS 18.5", serial: "F2LXK9ABCD12" }, addedDaysAgo: 120 },
  { type: "device", name: "Pixel 8", platform: "Android", region: "Global", languages: ["en", "pt-BR", "es-MX", "hi"], condition: 8, notes: "Font scale 130 percent for overflow checks.", specs: { model: "GKWS6", firmware: "Android 15", serial: "38291FDJH0012" }, addedDaysAgo: 150 },
  { type: "device", name: "Galaxy Tab S9", platform: "Android", region: "KR", languages: ["ko", "en"], condition: 7, notes: "Korean tablet build with Samsung keyboard for IME tests.", specs: { model: "SM-X710", firmware: "Android 14", serial: "R54W102KQ9P" }, addedDaysAgo: 260 },
  { type: "device", name: "Steam Deck OLED", platform: "PC", region: "EU", languages: ["en", "pl", "uk", "cs"], condition: 9, notes: "Big Picture and on screen keyboard checks for Cyrillic and Czech input.", specs: { model: "1010", firmware: "SteamOS 3.7", serial: "FVAA30402331" }, addedDaysAgo: 60 },
  { type: "account", name: "PSN Test Account EU", platform: "PS5", region: "EU", languages: ["en", "fr", "de"], condition: 10, notes: "Clean save. Restore the cloud save from the vault entry after a progression test.", specs: { service: "PSN", handle: "qa_eu_tester_01", environment: "sp-int", vaultRef: "vault://lqa/psn/eu-01" }, addedDaysAgo: 200 },
  { type: "account", name: "PSN Test Account JP", platform: "PS5", region: "JP", languages: ["ja"], condition: 10, notes: "JP store region, needed for age rating and store text checks.", specs: { service: "PSN", handle: "qa_jp_tester_02", environment: "sp-int", vaultRef: "vault://lqa/psn/jp-02" }, addedDaysAgo: 170 },
  { type: "account", name: "Xbox Sandbox Account", platform: "Xbox Series", region: "US", languages: ["en", "es"], condition: 9, notes: "Bound to sandbox XDKS.1. Do not use it on retail consoles.", specs: { service: "Xbox Live", handle: "QA Sandbox 07", environment: "XDKS.1", vaultRef: "vault://lqa/xbox/sbx-07" }, addedDaysAgo: 140 },
  { type: "account", name: "Steam Test Account PL", platform: "PC", region: "EU", languages: ["pl", "en"], condition: 10, notes: "Polish storefront and achievements text.", specs: { service: "Steam", handle: "qa_pl_steam", environment: "beta branch", vaultRef: "vault://lqa/steam/pl-01" }, addedDaysAgo: 45 },
];

const testerSeed = [
  { firstName: "Anna", lastName: "Kowalska", email: "anna.kowalska@qakit.test", phone: "+48 512 340 118", location: "Warsaw, desk 4B", login: true, daysAgo: 320 },
  { firstName: "Maksym", lastName: "Shevchenko", email: "maksym.shevchenko@qakit.test", phone: "+380 67 220 4410", location: "Kyiv, remote", login: true, daysAgo: 290 },
  { firstName: "Yuki", lastName: "Tanaka", email: "yuki.tanaka@qakit.test", phone: "+81 90 1234 5678", location: "Warsaw, desk 2A", login: false, daysAgo: 240 },
  { firstName: "Lucas", lastName: "Moreau", email: "lucas.moreau@qakit.test", phone: "+33 6 12 34 56 78", location: "Krakow, lab 1", login: false, daysAgo: 180 },
  { firstName: "Sofia", lastName: "Rossi", email: "sofia.rossi@qakit.test", phone: "+39 333 123 4567", location: "Warsaw, desk 4C", login: false, daysAgo: 90 },
  { firstName: "Omar", lastName: "Haddad", email: "omar.haddad@qakit.test", phone: "+971 50 123 4567", location: "Dubai, remote", login: false, daysAgo: 20 },
];

async function main() {
  const db = await getDb();
  for (const name of ["kit", "users", "checkouts", "counters"]) {
    await db.collection(name).drop().catch(() => undefined);
  }
  await ensureIndexes(db);
  const { kit, users, checkouts, counters } = await collections();

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const testerHash = await bcrypt.hash(testerPassword, 10);

  const admin: User = {
    _id: new ObjectId(),
    firstName: "Lead",
    lastName: "Admin",
    email: adminEmail,
    phone: "+48 600 000 000",
    location: "Warsaw, LQA office",
    role: "admin",
    passwordHash: adminHash,
    registeredAt: ago(400 * DAY),
    activeCount: 0,
  };

  const testers: User[] = testerSeed.map((t) => ({
    _id: new ObjectId(),
    firstName: t.firstName,
    lastName: t.lastName,
    email: t.email,
    phone: t.phone,
    location: t.location,
    role: "tester",
    passwordHash: t.login ? testerHash : null,
    registeredAt: ago(t.daysAgo * DAY),
    activeCount: 0,
  }));

  const seq = { DEV: 0, ACC: 0 };
  const items: Kit[] = kitSeed.map(({ addedDaysAgo, ...k }) => {
    const prefix = k.type === "device" ? "DEV" : "ACC";
    seq[prefix] += 1;
    return {
      ...k,
      _id: new ObjectId(),
      tag: `${prefix}-${String(seq[prefix]).padStart(3, "0")}`,
      addedAt: ago(addedDaysAgo * DAY),
      holder: null,
    } as Kit;
  });

  const byName = (n: string) => items.find((i) => i.name === n)!;
  const byEmail = (e: string) => testers.find((t) => t.email.startsWith(e))!;
  const adminRef = { _id: admin._id, name: "Lead Admin" };

  const plan: { item: string; tester: string; outHoursAgo: number; returnedHoursAgo?: number }[] = [
    { item: "PS5 Devkit EU 1", tester: "anna", outHoursAgo: 3 },
    { item: "PSN Test Account EU", tester: "anna", outHoursAgo: 3 },
    { item: "Switch SDEV", tester: "yuki", outHoursAgo: 26 },
    { item: "Xbox Series X Devkit", tester: "lucas", outHoursAgo: 75 },
    { item: "Pixel 8", tester: "sofia", outHoursAgo: 8 },
    { item: "iPhone 15", tester: "maksym", outHoursAgo: 240, returnedHoursAgo: 200 },
    { item: "PS5 Testkit JP", tester: "yuki", outHoursAgo: 180, returnedHoursAgo: 150 },
    { item: "Xbox Series X Devkit", tester: "maksym", outHoursAgo: 120, returnedHoursAgo: 80 },
    { item: "Steam Deck OLED", tester: "omar", outHoursAgo: 60, returnedHoursAgo: 10 },
    { item: "Galaxy Tab S9", tester: "anna", outHoursAgo: 400, returnedHoursAgo: 330 },
  ];

  const history: Checkout[] = plan.map((p) => {
    const item = byName(p.item);
    const tester = byEmail(p.tester);
    const checkedOutAt = ago(p.outHoursAgo * HOUR);
    const dueAt = new Date(checkedOutAt.getTime() + LOAN_DAYS * DAY);
    const active = p.returnedHoursAgo === undefined;
    const doc: Checkout = {
      _id: new ObjectId(),
      kit: { _id: item._id, tag: item.tag, name: item.name, type: item.type, platform: item.platform },
      tester: { _id: tester._id, firstName: tester.firstName, lastName: tester.lastName, email: tester.email, phone: tester.phone },
      active,
      checkedOutAt,
      dueAt,
      returnedAt: active ? null : ago(p.returnedHoursAgo! * HOUR),
      checkedOutBy: adminRef,
      returnedBy: active ? null : adminRef,
    };
    if (active) {
      item.holder = { checkoutId: doc._id, testerId: tester._id, name: `${tester.firstName} ${tester.lastName}`, dueAt };
      tester.activeCount += 1;
    }
    return doc;
  });

  await users.insertMany([admin, ...testers]);
  await kit.insertMany(items);
  await checkouts.insertMany(history);
  await counters.insertMany([
    { _id: "DEV", seq: seq.DEV },
    { _id: "ACC", seq: seq.ACC },
  ]);

  const active = history.filter((h) => h.active).length;
  console.log(`Seeded ${items.length} kit items, ${testers.length} testers + 1 admin, ${history.length} checkouts (${active} active).`);
  console.log(`Admin login: ${adminEmail} / ${adminPassword}`);
  console.log(`Tester logins: ${testerSeed.filter((t) => t.login).map((t) => t.email).join(", ")} / ${testerPassword}`);

  await (await getClient()).close();
}

main().catch(async (err) => {
  console.error(err);
  await (await getClient()).close().catch(() => undefined);
  process.exit(1);
});
