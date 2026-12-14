import type { Document } from "mongodb";
import { MAX_ACTIVE_CHECKOUTS } from "./types";

const str = (min = 0, max?: number) => ({ bsonType: "string", minLength: min, ...(max ? { maxLength: max } : {}) });
const date = { bsonType: "date" };
const oid = { bsonType: "objectId" };
const actor = { bsonType: "object", required: ["_id", "name"], properties: { _id: oid, name: str(1) } };

const holder = {
  bsonType: "object",
  required: ["checkoutId", "testerId", "name", "dueAt"],
  properties: { checkoutId: oid, testerId: oid, name: str(1), dueAt: date },
};

const kit = {
  bsonType: "object",
  required: ["tag", "name", "type", "platform", "region", "languages", "condition", "notes", "addedAt", "holder", "specs"],
  properties: {
    tag: { bsonType: "string", pattern: "^(DEV|ACC)-[0-9]{3,}$" },
    name: str(2, 120),
    type: { enum: ["device", "account"] },
    platform: str(1, 40),
    region: str(1, 20),
    languages: { bsonType: "array", items: { bsonType: "string" } },
    condition: { bsonType: "int", minimum: 1, maximum: 10 },
    notes: str(0, 2000),
    addedAt: date,
    holder: { oneOf: [{ bsonType: "null" }, holder] },
    specs: { bsonType: "object" },
  },
  oneOf: [
    {
      properties: {
        type: { enum: ["device"] },
        specs: { bsonType: "object", required: ["model", "firmware", "serial"], properties: { model: str(1), firmware: str(), serial: str() } },
      },
    },
    {
      properties: {
        type: { enum: ["account"] },
        specs: {
          bsonType: "object",
          required: ["service", "handle", "environment", "vaultRef"],
          properties: { service: str(1), handle: str(1), environment: str(), vaultRef: str() },
        },
      },
    },
  ],
};

const users = {
  bsonType: "object",
  required: ["firstName", "lastName", "email", "phone", "location", "role", "passwordHash", "registeredAt", "activeCount"],
  properties: {
    firstName: str(1, 60),
    lastName: str(1, 60),
    email: { bsonType: "string", pattern: "^[^@\\s]+@[^@\\s]+$", maxLength: 160 },
    phone: str(0, 40),
    location: str(0, 200),
    role: { enum: ["admin", "tester"] },
    passwordHash: { bsonType: ["string", "null"] },
    registeredAt: date,
    activeCount: { bsonType: "int", minimum: 0, maximum: MAX_ACTIVE_CHECKOUTS },
  },
};

const checkouts = {
  bsonType: "object",
  required: ["kit", "tester", "active", "checkedOutAt", "dueAt", "returnedAt", "checkedOutBy", "returnedBy"],
  properties: {
    kit: {
      bsonType: "object",
      required: ["_id", "tag", "name", "type", "platform"],
      properties: { _id: oid, tag: str(1), name: str(1), type: { enum: ["device", "account"] }, platform: str(1) },
    },
    tester: {
      bsonType: "object",
      required: ["_id", "firstName", "lastName", "email", "phone"],
      properties: { _id: oid, firstName: str(1), lastName: str(1), email: str(1), phone: str() },
    },
    active: { bsonType: "bool" },
    checkedOutAt: date,
    dueAt: date,
    returnedAt: { bsonType: ["date", "null"] },
    checkedOutBy: actor,
    returnedBy: { oneOf: [{ bsonType: "null" }, actor] },
  },
  oneOf: [
    { properties: { active: { enum: [true] }, returnedAt: { bsonType: "null" }, returnedBy: { bsonType: "null" } } },
    { properties: { active: { enum: [false] }, returnedAt: date, returnedBy: actor } },
  ],
};

const counters = {
  bsonType: "object",
  required: ["_id", "seq"],
  properties: { _id: { enum: ["DEV", "ACC"] }, seq: { bsonType: "int", minimum: 0 } },
};

export const validators: Record<string, Document> = {
  kit: { $jsonSchema: kit },
  users: { $jsonSchema: users },
  checkouts: { $jsonSchema: checkouts },
  counters: { $jsonSchema: counters },
};
