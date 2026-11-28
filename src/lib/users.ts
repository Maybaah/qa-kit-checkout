import bcrypt from "bcryptjs";
import { ObjectId, type Filter, type Sort } from "mongodb";
import { z } from "zod";
import { collections } from "./db";
import { DomainError, isDuplicateKey } from "./errors";
import { escapeRegex, toObjectId } from "./query";
import type { Role, User } from "./types";

const text = (max: number) => z.string().trim().max(max);

const profile = z.object({
  firstName: text(60).min(1, "First name is required."),
  lastName: text(60).min(1, "Last name is required."),
  email: text(160).toLowerCase().pipe(z.email("Enter a valid email.")),
  phone: text(40).regex(/^[+\d\s()-]*$/, "Phone can hold digits, spaces, +, - and brackets."),
  location: text(200),
});

const password = z.string().min(8, "Password needs at least 8 characters.").max(200);

export type ProfileInput = z.infer<typeof profile>;

function fail(err: z.ZodError): never {
  throw new DomainError(err.issues[0]?.message ?? "Check the form.");
}

export function parseProfile(form: FormData): ProfileInput {
  const r = profile.safeParse(Object.fromEntries(form.entries()));
  if (!r.success) fail(r.error);
  return r.data;
}

export function parsePassword(value: FormDataEntryValue | null, optional = false): string | null {
  if (optional && (value === null || value === "")) return null;
  const r = password.safeParse(value ?? "");
  if (!r.success) fail(r.error);
  return r.data;
}

export async function createUser(input: ProfileInput, plainPassword: string | null, role: Role = "tester") {
  const { users } = await collections();
  const doc: User = {
    _id: new ObjectId(),
    ...input,
    role,
    passwordHash: plainPassword ? await bcrypt.hash(plainPassword, 10) : null,
    registeredAt: new Date(),
    activeCount: 0,
  };
  try {
    await users.insertOne(doc);
  } catch (err) {
    if (isDuplicateKey(err, "email_unique")) throw new DomainError(`${input.email} is already registered.`);
    throw err;
  }
  return doc;
}

export async function updateUser(id: ObjectId, input: ProfileInput, plainPassword: string | null) {
  const { users, checkouts, kit } = await collections();
  const set: Partial<User> = { ...input };
  if (plainPassword) set.passwordHash = await bcrypt.hash(plainPassword, 10);
  try {
    const res = await users.updateOne({ _id: id }, { $set: set });
    if (res.matchedCount === 0) throw new DomainError("That tester no longer exists.");
  } catch (err) {
    if (isDuplicateKey(err, "email_unique")) throw new DomainError(`${input.email} is already registered.`);
    throw err;
  }
  await checkouts.updateMany(
    { "tester._id": id },
    {
      $set: {
        "tester.firstName": input.firstName,
        "tester.lastName": input.lastName,
        "tester.email": input.email,
        "tester.phone": input.phone,
      },
    },
  );
  await kit.updateMany({ "holder.testerId": id }, { $set: { "holder.name": `${input.firstName} ${input.lastName}` } });
}

export async function deleteUser(id: ObjectId, actorId: ObjectId) {
  const { users } = await collections();
  if (id.equals(actorId)) throw new DomainError("You cannot delete your own account.");
  const res = await users.deleteOne({ _id: id, activeCount: 0 });
  if (res.deletedCount === 1) return;
  const u = await users.findOne({ _id: id });
  if (!u) throw new DomainError("That tester no longer exists.");
  throw new DomainError(
    `${u.firstName} ${u.lastName} still has ${u.activeCount} item${u.activeCount === 1 ? "" : "s"} out. Return them first.`,
  );
}

export async function verifyLogin(email: string, plain: string) {
  const { users } = await collections();
  const u = await users.findOne({ email: email.trim().toLowerCase() }, { collation: { locale: "en", strength: 2 } });
  if (!u?.passwordHash) return null;
  return (await bcrypt.compare(plain, u.passwordHash)) ? u : null;
}

export type UserSort = "name" | "newest" | "active";

export async function listUsers(opts: { q?: string; sort?: UserSort } = {}) {
  const { users } = await collections();
  const filter: Filter<User> = {};
  const q = opts.q?.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { phone: rx }, { location: rx }];
  }
  const sorts: Record<UserSort, Sort> = {
    name: { lastName: 1, firstName: 1 },
    newest: { registeredAt: -1 },
    active: { activeCount: -1, lastName: 1 },
  };
  return users
    .find(filter, { projection: { passwordHash: 0 } })
    .sort(sorts[opts.sort ?? "name"] ?? sorts.name)
    .collation({ locale: "en", strength: 2 })
    .toArray();
}

export async function getUser(id: ObjectId) {
  const { users } = await collections();
  return users.findOne({ _id: id }, { projection: { passwordHash: 0 } });
}

export async function resolveTester(value: string) {
  const { users } = await collections();
  const v = value.trim();
  if (!v) throw new DomainError("Enter a tester ID, email or full name.");
  const id = toObjectId(v);
  if (id) {
    const u = await users.findOne({ _id: id });
    if (u) return u;
  }
  if (v.includes("@")) {
    const u = await users.findOne({ email: v.toLowerCase() }, { collation: { locale: "en", strength: 2 } });
    if (u) return u;
  }
  const parts = v.split(/\s+/);
  if (parts.length >= 2) {
    const matches = await users
      .find(
        { firstName: parts[0], lastName: parts.slice(1).join(" ") },
        { collation: { locale: "en", strength: 2 } },
      )
      .limit(2)
      .toArray();
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) throw new DomainError(`More than one tester is called ${v}. Use their ID or email.`);
  }
  throw new DomainError(`No tester matches "${v}".`);
}
