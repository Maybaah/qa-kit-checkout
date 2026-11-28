import { ObjectId, type Filter, type Sort } from "mongodb";
import { collections, getClient } from "./db";
import { DomainError, isDuplicateKey } from "./errors";
import { LOAN_DAYS, MAX_ACTIVE_CHECKOUTS, type Checkout, type User } from "./types";
import { escapeRegex, parseDay } from "./query";

type Actor = { _id: ObjectId; name: string };

export function fullName(u: { firstName: string; lastName: string }) {
  return `${u.firstName} ${u.lastName}`;
}

export async function lend(kitId: ObjectId, testerId: ObjectId, actor: Actor): Promise<Checkout> {
  const { kit, users, checkouts } = await collections();
  const client = await getClient();
  const session = client.startSession();

  try {
    return await session.withTransaction(async () => {
      const item = await kit.findOne({ _id: kitId }, { session });
      if (!item) throw new DomainError("That kit item no longer exists.");

      const tester = await users.findOne({ _id: testerId }, { session });
      if (!tester) throw new DomainError("That tester no longer exists.");

      const now = new Date();
      const dueAt = new Date(now.getTime() + LOAN_DAYS * 24 * 60 * 60 * 1000);
      const checkoutId = new ObjectId();

      const claimed = await users.updateOne(
        { _id: testerId, activeCount: { $lt: MAX_ACTIVE_CHECKOUTS } },
        { $inc: { activeCount: 1 } },
        { session },
      );
      if (claimed.modifiedCount === 0) {
        throw new DomainError(
          `${fullName(tester)} already has ${MAX_ACTIVE_CHECKOUTS} items out. Return one first.`,
        );
      }

      const locked = await kit.updateOne(
        { _id: kitId, holder: null },
        { $set: { holder: { checkoutId, testerId, name: fullName(tester), dueAt } } },
        { session },
      );
      if (locked.modifiedCount === 0) {
        throw new DomainError(`${item.name} is already checked out by ${item.holder?.name ?? "someone"}.`);
      }

      const doc: Checkout = {
        _id: checkoutId,
        kit: { _id: item._id, tag: item.tag, name: item.name, type: item.type, platform: item.platform },
        tester: snapshotOf(tester),
        active: true,
        checkedOutAt: now,
        dueAt,
        returnedAt: null,
        checkedOutBy: actor,
        returnedBy: null,
      };
      await checkouts.insertOne(doc, { session });
      return doc;
    });
  } catch (err) {
    if (isDuplicateKey(err, "one_active_per_kit")) {
      throw new DomainError("That item was just checked out by someone else.");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function returnItem(checkoutId: ObjectId, actor: Actor): Promise<Checkout> {
  const { kit, users, checkouts } = await collections();
  const client = await getClient();
  const session = client.startSession();

  try {
    return await session.withTransaction(async () => {
      const now = new Date();
      const closed = await checkouts.findOneAndUpdate(
        { _id: checkoutId, active: true },
        { $set: { active: false, returnedAt: now, returnedBy: actor } },
        { session, returnDocument: "after" },
      );
      if (!closed) throw new DomainError("That checkout is already returned.");

      await kit.updateOne(
        { _id: closed.kit._id, "holder.checkoutId": checkoutId },
        { $set: { holder: null } },
        { session },
      );
      await users.updateOne(
        { _id: closed.tester._id, activeCount: { $gt: 0 } },
        { $inc: { activeCount: -1 } },
        { session },
      );
      return closed;
    });
  } finally {
    await session.endSession();
  }
}

export function snapshotOf(u: User) {
  return { _id: u._id, firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone };
}

export type CheckoutStatus = "all" | "active" | "overdue" | "returned";
export type CheckoutSort = "newest" | "oldest" | "tester" | "due";

export type CheckoutQuery = {
  q?: string;
  day?: string;
  status?: CheckoutStatus;
  sort?: CheckoutSort;
  testerId?: ObjectId;
  kitId?: ObjectId;
};

export async function listCheckouts(query: CheckoutQuery) {
  const { checkouts } = await collections();
  const filter: Filter<Checkout> = {};
  const and: Filter<Checkout>[] = [];

  if (query.testerId) and.push({ "tester._id": query.testerId });
  if (query.kitId) and.push({ "kit._id": query.kitId });

  const q = query.q?.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    const or: Filter<Checkout>[] = [
      { "tester.firstName": rx },
      { "tester.lastName": rx },
      { "tester.email": rx },
      { "tester.phone": rx },
      { "kit.name": rx },
      { "kit.tag": rx },
    ];
    const parts = q.split(/\s+/);
    if (parts.length === 2) {
      or.push({
        "tester.firstName": new RegExp(escapeRegex(parts[0]), "i"),
        "tester.lastName": new RegExp(escapeRegex(parts[1]), "i"),
      });
    }
    if (ObjectId.isValid(q) && q.length === 24) {
      or.push({ "kit._id": new ObjectId(q) }, { "tester._id": new ObjectId(q) });
    }
    and.push({ $or: or });
  }

  const day = parseDay(query.day);
  if (day) {
    const end = new Date(day.getTime() + 24 * 60 * 60 * 1000);
    and.push({ checkedOutAt: { $gte: day, $lt: end } });
  }

  const now = new Date();
  switch (query.status) {
    case "active":
      and.push({ active: true });
      break;
    case "overdue":
      and.push({ active: true, dueAt: { $lt: now } });
      break;
    case "returned":
      and.push({ active: false });
      break;
  }

  if (and.length) filter.$and = and;

  const sorts: Record<CheckoutSort, Sort> = {
    newest: { checkedOutAt: -1 },
    oldest: { checkedOutAt: 1 },
    tester: { "tester.lastName": 1, "tester.firstName": 1, checkedOutAt: -1 },
    due: { active: -1, dueAt: 1 },
  };

  return checkouts
    .find(filter)
    .sort(sorts[query.sort ?? "newest"] ?? sorts.newest)
    .collation({ locale: "en", strength: 2 })
    .limit(500)
    .toArray();
}

export async function checkoutStats(testerId?: ObjectId) {
  const { checkouts } = await collections();
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const match: Filter<Checkout> = testerId ? { "tester._id": testerId } : {};

  const [row] = await checkouts
    .aggregate<{ active: number; overdue: number; returnedWeek: number; total: number }>([
      { $match: match },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: ["$active", 1, 0] } },
          overdue: { $sum: { $cond: [{ $and: ["$active", { $lt: ["$dueAt", now] }] }, 1, 0] } },
          returnedWeek: { $sum: { $cond: [{ $gte: ["$returnedAt", weekAgo] }, 1, 0] } },
        },
      },
    ])
    .toArray();

  return row ?? { active: 0, overdue: 0, returnedWeek: 0, total: 0 };
}
