"use server";

import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { lend, returnItem } from "@/lib/checkouts";
import { DomainError, messageOf } from "@/lib/errors";
import { fmtDateTime } from "@/lib/format";
import { createKit, deleteKit, findKitByNameOrTag, parseKitForm, updateKit } from "@/lib/kit";
import { toObjectId } from "@/lib/query";
import { endSession, requireAdmin, requireUser, startSession } from "@/lib/session";
import {
  createUser,
  deleteUser,
  parsePassword,
  parseProfile,
  resolveTester,
  updateUser,
  verifyLogin,
} from "@/lib/users";
import type { FormState } from "@/lib/types";

function actorOf(u: { id: string; firstName: string; lastName: string }) {
  return { _id: new ObjectId(u.id), name: `${u.firstName} ${u.lastName}` };
}

function idOrFail(id: string) {
  const oid = toObjectId(id);
  if (!oid) throw new DomainError("Unknown record.");
  return oid;
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const user = await verifyLogin(email, password);
  if (!user) return { error: "Wrong email or password." };
  await startSession(user._id.toHexString());
  redirect("/kit");
}

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    const profile = parseProfile(form);
    const password = parsePassword(form.get("password"));
    if (password !== form.get("confirm")) throw new DomainError("Passwords do not match.");
    const user = await createUser(profile, password, "tester");
    id = user._id.toHexString();
  } catch (err) {
    return { error: messageOf(err) };
  }
  await startSession(id);
  redirect("/kit");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

export async function createKitAction(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  let id: string;
  try {
    const doc = await createKit(parseKitForm(form));
    id = doc._id.toHexString();
  } catch (err) {
    return { error: messageOf(err) };
  }
  refresh();
  redirect(`/kit/${id}`);
}

export async function updateKitAction(id: string, _: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  try {
    await updateKit(idOrFail(id), parseKitForm(form));
  } catch (err) {
    return { error: messageOf(err) };
  }
  refresh();
  redirect(`/kit/${id}`);
}

export async function deleteKitAction(id: string): Promise<FormState> {
  await requireAdmin();
  try {
    await deleteKit(idOrFail(id));
  } catch (err) {
    return { error: messageOf(err) };
  }
  refresh();
  redirect("/kit");
}

export async function lendAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  try {
    const kitValue = String(form.get("kit") ?? "").trim();
    if (!kitValue) throw new DomainError("Enter an item name or tag.");
    const item = toObjectId(kitValue) ? { _id: toObjectId(kitValue)! } : await findKitByNameOrTag(kitValue);
    if (!item) throw new DomainError(`No item matches "${kitValue}".`);
    const tester = await resolveTester(String(form.get("tester") ?? ""));
    const c = await lend(item._id, tester._id, actorOf(admin));
    refresh();
    return { ok: `${c.kit.name} lent to ${c.tester.firstName} ${c.tester.lastName}. Due back ${fmtDateTime(c.dueAt)}.` };
  } catch (err) {
    return { error: messageOf(err) };
  }
}

export async function selfCheckoutAction(kitId: string): Promise<FormState> {
  const user = await requireUser();
  try {
    await lend(idOrFail(kitId), new ObjectId(user.id), actorOf(user));
  } catch (err) {
    return { error: messageOf(err) };
  }
  refresh();
  redirect("/checkouts");
}

export async function returnAction(checkoutId: string): Promise<FormState> {
  const admin = await requireAdmin();
  try {
    await returnItem(idOrFail(checkoutId), actorOf(admin));
  } catch (err) {
    return { error: messageOf(err) };
  }
  refresh();
  return { ok: "Returned." };
}

export async function createTesterAction(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  let id: string;
  try {
    const profile = parseProfile(form);
    const password = parsePassword(form.get("password"), true);
    const user = await createUser(profile, password, form.get("role") === "admin" ? "admin" : "tester");
    id = user._id.toHexString();
  } catch (err) {
    return { error: messageOf(err) };
  }
  refresh();
  redirect(`/testers/${id}`);
}

export async function updateTesterAction(id: string, _: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  try {
    await updateUser(idOrFail(id), parseProfile(form), parsePassword(form.get("password"), true));
  } catch (err) {
    return { error: messageOf(err) };
  }
  refresh();
  return { ok: "Saved." };
}

export async function deleteTesterAction(id: string): Promise<FormState> {
  const admin = await requireAdmin();
  try {
    await deleteUser(idOrFail(id), new ObjectId(admin.id));
  } catch (err) {
    return { error: messageOf(err) };
  }
  refresh();
  redirect("/testers");
}
