# QA Kit Checkout

Check out test devices and test accounts to LQA testers. Who has the JP PS5 testkit, when it is due back, and who held it last week.

**Page:** https://maybaah.com/qa-kit-checkout/

- **Kit**: devkits, retail units, phones and shared test accounts (PSN, Xbox sandbox, Steam) in one catalog, with platform, region, system languages, condition and notes.
- **Testers**: everyone who can hold kit, with contact details and how many items they have out.
- **Checkouts**: every loan with checkout time, due time and actual return time.

A tester holds at most **3 items at once**, and a loan lasts **2 days**. Testers check items out to themselves. Only a lead (admin) takes returns.

## Stack

Next.js 16 (App Router, server actions), MongoDB 8 with a single-node replica set, plain CSS on the [maybaah.com](https://maybaah.com) design tokens.

## Run it

You need Node 20 or newer. Docker is optional.

```bash
npm install
cp .env.example .env.local
```

Start MongoDB, one of:

```bash
docker compose up -d     # MongoDB 8 in Docker, data in a named volume
npm run db:local         # no Docker: downloads mongod once, keeps data in .data/
```

Both listen on port **27018**, so they do not collide with a MongoDB service already on 27017.

Seed the demo data and start the app:

```bash
npm run seed
npm run dev
```

Open http://localhost:3000.

| Account | Email | Password |
| :-- | :-- | :-- |
| Admin | `admin@qakit.test` | `checkout-admin` |
| Tester | `anna.kowalska@qakit.test` | `checkout-tester` |
| Tester | `maksym.shevchenko@qakit.test` | `checkout-tester` |

The seed gives you 14 kit items, 6 testers, 1 admin and 10 checkouts, 5 of them active and one overdue. Change the passwords in `.env.local` before seeding anything that is not a laptop.

## What each role can do

| | Admin | Tester |
| :-- | :-- | :-- |
| Browse and search kit, see details | yes | yes |
| Check an item out | to anyone | to themselves |
| See checkouts | everyone's | their own |
| Take a return | yes | no |
| Add, edit, delete kit | yes | no |
| Add, edit, delete testers | yes | no |

Anyone can register as a tester from the sign-in page.

## Data model

Three collections, plus a counter for item tags.

**`kit`**: one document per item. Devices and accounts share a collection but carry different `specs`, which is the reason for a document store here: a PS5 devkit has a firmware and a serial, a PSN account has a service, a handle and a vault reference.

```js
{
  tag: "DEV-001", type: "device", name: "PS5 Devkit EU 1",
  platform: "PS5", region: "EU", languages: ["en", "pl"], condition: 9,
  notes: "...", addedAt: ISODate(),
  specs: { model: "DFI-T1000AA", firmware: "10.20", serial: "DK-EU-00412" },
  holder: { checkoutId, testerId, name: "Anna Kowalska", dueAt: ISODate() } // null when free
}
```

**`users`**: admins and testers. `activeCount` is how many items the person holds right now.

**`checkouts`**: one document per loan. It embeds a snapshot of the item and the tester, so the history reads without joins and survives deleting either of them. Renaming an item or editing a tester updates the snapshots with `updateMany`.

```js
{
  kit: { _id, tag, name, type, platform },
  tester: { _id, firstName, lastName, email, phone },
  active: true,
  checkedOutAt: ISODate(), dueAt: ISODate(), returnedAt: null,
  checkedOutBy: { _id, name }, returnedBy: null
}
```

### How the rules are enforced

The rules live in the database, not only in the UI.

| Rule | Where |
| :-- | :-- |
| At most 3 items per tester | `users.updateOne({ _id, activeCount: { $lt: 3 } }, { $inc: { activeCount: 1 } })` inside a transaction |
| An item goes to one person at a time | `kit.updateOne({ _id, holder: null }, ...)` in the same transaction, backed by a partial unique index on `checkouts.kit._id` where `active: true` |
| Unique item names | unique index on `kit.name` with a case-insensitive collation |
| Unique tester emails | unique index on `users.email`, case-insensitive |
| Cannot delete an item that is out | `deleteOne({ _id, holder: null })` |
| Cannot delete a tester holding kit | `deleteOne({ _id, activeCount: 0 })` |

Checkout and return each run as one multi-document transaction, which is why MongoDB has to run as a replica set, even a single node. Three simultaneous checkouts of the same item end with exactly one loan.

The checkout page totals (out now, overdue, returned this week) come from one aggregation pipeline.

## Scripts

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Next.js dev server |
| `npm run db:local` | MongoDB replica set without Docker |
| `npm run seed` | Drops and refills the database with demo data |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript |

## Environment

| Variable | Default |
| :-- | :-- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27018/?replicaSet=rs0` |
| `MONGODB_DB` | `qa_kit_checkout` |
| `SESSION_SECRET` | required in production, 16+ characters |
| `APP_TIMEZONE` | `Europe/Warsaw` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_TESTER_PASSWORD` | the demo values above |

## License

MIT
