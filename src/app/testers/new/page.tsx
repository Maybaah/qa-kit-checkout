import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { ProfileFields } from "@/components/profile-fields";
import { requireAdmin } from "@/lib/session";
import { createTesterAction } from "../../actions";

export const metadata: Metadata = { title: "Add tester" };

export default async function NewTesterPage() {
  await requireAdmin();
  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <header className="page-head fade-up">
        <div>
          <span className="eyebrow">Testers</span>
          <h1>Add tester</h1>
          <p className="lead">Leave the password empty for someone who only receives kit and never signs in.</p>
        </div>
      </header>
      <div className="fade-up" style={{ ["--d" as string]: 1 }}>
        <ActionForm action={createTesterAction} className="form card">
          <ProfileFields />
          <div className="form-grid">
            <label className="label">
              Password
              <input className="input" name="password" type="password" autoComplete="new-password" minLength={8} />
              <span className="hint">Optional, at least 8 characters.</span>
            </label>
            <label className="label">
              Role
              <select className="select" name="role" defaultValue="tester">
                <option value="tester">Tester</option>
                <option value="admin">Admin</option>
              </select>
            </label>
          </div>
          <div className="form-actions">
            <SubmitButton>Add tester</SubmitButton>
            <Link className="btn btn-ghost" href="/testers">Cancel</Link>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
