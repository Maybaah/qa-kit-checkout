import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/forms";
import { currentUser } from "@/lib/session";
import { loginAction } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/kit");

  return (
    <div className="auth-wrap fade-up">
      <span className="plate">QA KIT</span>
      <h1>Sign in</h1>
      <p className="lead" style={{ marginTop: 8, marginBottom: 24 }}>
        Devkits, phones and test accounts, checked out to the people testing with them.
      </p>
      <ActionForm action={loginAction}>
        <label className="label">
          Email
          <input className="input" name="email" type="email" autoComplete="username" required />
        </label>
        <label className="label">
          Password
          <input className="input" name="password" type="password" autoComplete="current-password" required />
        </label>
        <div className="form-actions">
          <SubmitButton pendingLabel="Signing in...">Sign in</SubmitButton>
        </div>
      </ActionForm>
      <p className="switch">
        New tester? <Link href="/register">Create an account</Link>
      </p>
    </div>
  );
}
