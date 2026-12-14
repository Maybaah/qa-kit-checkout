import { MongoClient, type Db, type Collection } from "mongodb";
import { validators } from "./schema";
import type { Checkout, Counter, Kit, User } from "./types";

const uri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27018/?replicaSet=rs0";
const dbName = process.env.MONGODB_DB ?? "qa_kit_checkout";

const globalForMongo = globalThis as unknown as {
  mongoClient?: Promise<MongoClient>;
  mongoIndexes?: Promise<void>;
};

export function getClient(): Promise<MongoClient> {
  globalForMongo.mongoClient ??= new MongoClient(uri).connect();
  return globalForMongo.mongoClient;
}

export async function getDb(): Promise<Db> {
  const client = await getClient();
  const db = client.db(dbName);
  globalForMongo.mongoIndexes ??= ensureIndexes(db);
  await globalForMongo.mongoIndexes;
  return db;
}

export async function collections() {
  const db = await getDb();
  return {
    kit: db.collection<Kit>("kit"),
    users: db.collection<User>("users"),
    checkouts: db.collection<Checkout>("checkouts"),
    counters: db.collection<Counter>("counters"),
  };
}

const caseInsensitive = { locale: "en", strength: 2 } as const;

export async function ensureValidators(db: Db) {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  for (const [name, validator] of Object.entries(validators)) {
    const options = { validator, validationLevel: "strict", validationAction: "error" } as const;
    if (existing.has(name)) await db.command({ collMod: name, ...options });
    else await db.createCollection(name, options);
  }
}

export async function ensureIndexes(db: Db) {
  await ensureValidators(db);
  const kit: Collection<Kit> = db.collection("kit");
  const users: Collection<User> = db.collection("users");
  const checkouts: Collection<Checkout> = db.collection("checkouts");

  await Promise.all([
    kit.createIndex({ name: 1 }, { unique: true, collation: caseInsensitive, name: "name_unique" }),
    kit.createIndex({ tag: 1 }, { unique: true, name: "tag_unique" }),
    kit.createIndex({ type: 1, platform: 1 }, { name: "type_platform" }),
    kit.createIndex({ "holder.testerId": 1 }, { name: "holder" }),
    users.createIndex({ email: 1 }, { unique: true, collation: caseInsensitive, name: "email_unique" }),
    users.createIndex({ lastName: 1, firstName: 1 }, { name: "name" }),
    checkouts.createIndex(
      { "kit._id": 1 },
      { unique: true, partialFilterExpression: { active: true }, name: "one_active_per_kit" },
    ),
    checkouts.createIndex({ "tester._id": 1, active: 1 }, { name: "tester_active" }),
    checkouts.createIndex({ checkedOutAt: -1 }, { name: "checked_out_at" }),
    checkouts.createIndex({ active: 1, dueAt: 1 }, { name: "active_due" }),
  ]);
}
