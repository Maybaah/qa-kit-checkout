import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/forms";
import { ProfileFields } from "@/components/profile-fields";
import { currentUser } from "@/lib/session";
import { registerAction } from "../actions";

export const metadata: Metadata = { title: "Register" };

export default async function RegisterPage() {
  if (await currentUser()) redirect("/kit");

  return (
    <div className="auth-wrap fade-up" style={{ maxWidth: 560 }}>
      <span className="plate">NEW TESTER</span>
      <h1>Create an account</h1>
      <p className="lead" style={{ marginTop: 8, marginBottom: 24 }}>
        You can browse the kit, check items out to yourself and see your own checkouts. Returns go through a lead.
      </p>
      <ActionForm action={registerAction}>
        <ProfileFields />
        <div className="form-grid">
          <label className="label">
            Password
            <input className="input" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </label>
          <label className="label">
            Repeat password
            <input className="input" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
          </label>
        </div>
        <div className="form-actions">
          <SubmitButton pendingLabel="Creating...">Create account</SubmitButton>
        </div>
      </ActionForm>
      <p className="switch">
        Already registered? <Link href="/login">Sign in</Link>
      </p>
    </div>
  );
}
