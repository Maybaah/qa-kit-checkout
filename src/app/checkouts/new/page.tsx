import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { fullName } from "@/lib/checkouts";
import { listKit } from "@/lib/kit";
import { requireAdmin } from "@/lib/session";
import { LOAN_DAYS, MAX_ACTIVE_CHECKOUTS } from "@/lib/types";
import { listUsers } from "@/lib/users";
import { lendAction } from "../../actions";

export const metadata: Metadata = { title: "Lend item" };

export default async function LendPage() {
  await requireAdmin();
  const [available, testers] = await Promise.all([listKit({ availability: "available" }), listUsers()]);

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <header className="page-head fade-up">
        <div>
          <span className="eyebrow">Checkouts</span>
          <h1>Lend item</h1>
          <p className="lead">
            Type the item name or tag and the tester ID, email or full name. Loans last {LOAN_DAYS} days and a tester holds at most {MAX_ACTIVE_CHECKOUTS} items.
          </p>
        </div>
      </header>
      <div className="fade-up" style={{ ["--d" as string]: 1 }}>
        <ActionForm action={lendAction} className="form card" resetOnOk>
          <div className="form-grid">
            <label className="label">
              Item
              <input className="input" name="kit" list="kit-options" placeholder="PS5 Testkit JP or DEV-002" required />
              <datalist id="kit-options">
                {available.map((k) => (
                  <option key={k._id.toHexString()} value={k.tag}>{`${k.name} · ${k.platform}`}</option>
                ))}
              </datalist>
              <span className="hint">{available.length} available right now.</span>
            </label>
            <label className="label">
              Tester
              <input className="input" name="tester" list="tester-options" placeholder="Anna Kowalska" required />
              <datalist id="tester-options">
                {testers.map((t) => (
                  <option key={t._id.toHexString()} value={fullName(t)}>{`${t.email} · ${t.activeCount}/${MAX_ACTIVE_CHECKOUTS} out`}</option>
                ))}
              </datalist>
            </label>
          </div>
          <div className="form-actions">
            <SubmitButton pendingLabel="Lending...">Lend item</SubmitButton>
            <Link className="btn btn-ghost" href="/checkouts">Back to checkouts</Link>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
