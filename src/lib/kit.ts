import { ObjectId, type Filter, type Sort } from "mongodb";
import { z } from "zod";
import { collections } from "./db";
import { DomainError, isDuplicateKey } from "./errors";
import { escapeRegex } from "./query";
import type { Kit, KitType } from "./types";

const text = (max: number) => z.string().trim().max(max);

const base = z.object({
  name: text(120).min(2, "Name needs at least 2 characters."),
  platform: text(40).min(1, "Pick a platform."),
  region: text(20).min(1, "Pick a region."),
  languages: text(200).transform((s) =>
    Array.from(new Set(s.split(/[,\s]+/).map((l) => l.trim()).filter(Boolean))),
  ),
  condition: z.coerce
    .number({ message: "Condition must be a number." })
    .int("Condition must be a whole number.")
    .min(1, "Condition is rated 1 to 10.")
    .max(10, "Condition is rated 1 to 10."),
  notes: text(2000),
});

const device = base.extend({
  type: z.literal("device"),
  model: text(80).min(1, "Model is required for a device."),
  firmware: text(60),
  serial: text(80),
});

const account = base.extend({
  type: z.literal("account"),
  service: text(60).min(1, "Service is required for an account."),
  handle: text(120).min(1, "Handle or login ID is required for an account."),
  environment: text(60),
  vaultRef: text(200),
});

const kitInput = z.discriminatedUnion("type", [device, account], {
  error: () => "Pick whether this is a device or an account.",
});

export type KitInput = z.infer<typeof kitInput>;

export function parseKitForm(form: FormData): KitInput {
  const raw = Object.fromEntries(form.entries());
  const result = kitInput.safeParse(raw);
  if (!result.success) throw new DomainError(result.error.issues[0]?.message ?? "Check the form.");
  return result.data;
}

function shape(input: KitInput) {
  const common = {
    name: input.name,
    platform: input.platform,
    region: input.region,
    languages: input.languages,
    condition: input.condition,
    notes: input.notes,
  };
  return input.type === "device"
    ? { ...common, type: "device" as const, specs: { model: input.model, firmware: input.firmware, serial: input.serial } }
    : {
        ...common,
        type: "account" as const,
        specs: { service: input.service, handle: input.handle, environment: input.environment, vaultRef: input.vaultRef },
      };
}

async function nextTag(type: KitType) {
  const { counters } = await collections();
  const key = type === "device" ? "DEV" : "ACC";
  const row = await counters.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return `${key}-${String(row?.seq ?? 1).padStart(3, "0")}`;
}

export async function createKit(input: KitInput) {
  const { kit } = await collections();
  const doc = {
    _id: new ObjectId(),
    tag: await nextTag(input.type),
    ...shape(input),
    addedAt: new Date(),
    holder: null,
  } as Kit;
  try {
    await kit.insertOne(doc);
  } catch (err) {
    if (isDuplicateKey(err, "name_unique")) throw new DomainError(`An item named "${input.name}" already exists.`);
    throw err;
  }
  return doc;
}

export async function updateKit(id: ObjectId, input: KitInput) {
  const { kit, checkouts } = await collections();
  const current = await kit.findOne({ _id: id });
  if (!current) throw new DomainError("That item no longer exists.");
  if (current.type !== input.type) throw new DomainError("An item cannot change between device and account.");

  try {
    await kit.updateOne({ _id: id }, { $set: shape(input) });
  } catch (err) {
    if (isDuplicateKey(err, "name_unique")) throw new DomainError(`An item named "${input.name}" already exists.`);
    throw err;
  }
  if (current.name !== input.name || current.platform !== input.platform) {
    await checkouts.updateMany(
      { "kit._id": id },
      { $set: { "kit.name": input.name, "kit.platform": input.platform } },
    );
  }
}

export async function deleteKit(id: ObjectId) {
  const { kit } = await collections();
  const res = await kit.deleteOne({ _id: id, holder: null });
  if (res.deletedCount === 1) return;
  const item = await kit.findOne({ _id: id });
  if (!item) throw new DomainError("That item no longer exists.");
  throw new DomainError(`${item.name} is checked out by ${item.holder?.name}. Return it before deleting.`);
}

export type KitSort = "name" | "platform" | "newest" | "condition" | "tag";
export type KitAvailability = "all" | "available" | "out";

export async function listKit(opts: {
  q?: string;
  type?: KitType | "all";
  availability?: KitAvailability;
  sort?: KitSort;
}) {
  const { kit } = await collections();
  const and: Filter<Kit>[] = [];
  const q = opts.q?.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    and.push({
      $or: [{ name: rx }, { tag: rx }, { platform: rx }, { region: rx }, { languages: rx }, { "specs.model": rx }, { "specs.service": rx }],
    });
  }
  if (opts.type && opts.type !== "all") and.push({ type: opts.type });
  if (opts.availability === "available") and.push({ holder: null });
  if (opts.availability === "out") and.push({ holder: { $ne: null } });

  const sorts: Record<KitSort, Sort> = {
    name: { name: 1 },
    platform: { platform: 1, name: 1 },
    newest: { addedAt: -1 },
    condition: { condition: -1, name: 1 },
    tag: { tag: 1 },
  };

  return kit
    .find(and.length ? { $and: and } : {})
    .sort(sorts[opts.sort ?? "name"] ?? sorts.name)
    .collation({ locale: "en", strength: 2 })
    .toArray();
}

export async function getKit(id: ObjectId) {
  const { kit } = await collections();
  return kit.findOne({ _id: id });
}

export async function findKitByNameOrTag(value: string) {
  const { kit } = await collections();
  const v = value.trim();
  return kit.findOne(
    { $or: [{ name: v }, { tag: v.toUpperCase() }] },
    { collation: { locale: "en", strength: 2 } },
  );
}
